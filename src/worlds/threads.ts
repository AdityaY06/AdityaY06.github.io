/** Skills on one side, the projects that used them on the other, and a thread for every pair. */
export function initThreads(o: { calm: boolean; light: () => boolean; onPick: (n: number) => void }) {
  const box = document.getElementById('skills')
  const canvas = box?.querySelector('canvas')
  if (!box || !canvas) return null
  const g = canvas.getContext('2d')!
  const left = [...box.querySelectorAll<HTMLElement>('[data-in]')]
  const right = [...box.querySelectorAll<HTMLElement>('[data-to]')]
  const links = left.flatMap((l, a) => l.dataset.in!.split(' ').map((id) => ({ a, b: right.findIndex((r) => r.dataset.to === id), k: 0, seed: Math.random() * 7 })))
  let pick: { a?: number; b?: number } | null = null
  let pinned = false
  /** With nothing chosen, the project level with the reader's eye is lit. Scrolling moves the light. */
  let near = -1
  const now = () => pick ?? (near >= 0 ? { b: near } : null) as typeof pick
  const mark = () => {
    const p = now()
    left.forEach((l, a) => l.classList.toggle('hot', !!p && links.some((q) => q.a === a && (q.a === p.a || q.b === p.b))))
    right.forEach((r, b) => r.classList.toggle('hot', !!p && links.some((q) => q.b === b && (q.a === p.a || q.b === p.b))))
    box.classList.toggle('picked', !!p)
  }
  const set = (p: typeof pick) => {
    if (p?.a === pick?.a && p?.b === pick?.b) return
    pick = p
    mark()
    if (p) o.onPick(p.a ?? p.b ?? 0)
    if (o.calm) draw(0, 1)
  }
  const wire = (el: HTMLElement, p: NonNullable<typeof pick>) => {
    el.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && !pinned && set(p))
    el.addEventListener('pointerleave', () => !pinned && set(null))
    el.addEventListener('focus', () => set(p))
    el.addEventListener('blur', () => {
      pinned = false
      set(null)
    })
    el.addEventListener('click', () => set(p))
  }
  left.forEach((l, a) => wire(l, { a }))
  right.forEach((r, b) => wire(r, { b }))

  function draw(t: number, dt: number) {
    const dpr = Math.min(devicePixelRatio || 1, 2)
    const c = canvas!.getBoundingClientRect()
    const [w, h] = [Math.round(c.width * dpr), Math.round(c.height * dpr)]
    if (canvas!.width !== w || canvas!.height !== h) {
      canvas!.width = w
      canvas!.height = h
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, c.width, c.height)
    const lite = o.light()
    const A = left.map((l) => {
      const r = l.getBoundingClientRect()
      return [r.right - c.left + 10, r.top + r.height / 2 - c.top] as const
    })
    const B = right.map((l) => {
      const r = l.getBoundingClientRect()
      return [r.left - c.left - 10, r.top + r.height / 2 - c.top] as const
    })
    const eye = innerHeight * 0.46 - c.top
    const best = B.reduce((m, p, i) => (Math.abs(p[1] - eye) < Math.abs(B[m][1] - eye) ? i : m), 0)
    // Hold on to the current one until the next is clearly closer, so it never flickers between two.
    if (near < 0 || (best !== near && Math.abs(B[best][1] - eye) + 8 < Math.abs(B[near][1] - eye))) {
      near = best
      if (!pick) mark()
    }
    const p = now()
    g.lineCap = 'round'
    for (const q of links) {
      const on = p && (q.a === p.a || q.b === p.b) ? 1 : 0
      q.k += (on - q.k) * Math.min(1, dt * 8)
      const [x0, y0] = A[q.a]
      const [x1, y1] = B[q.b]
      const m = (x1 - x0) * 0.5
      const sway = o.calm ? 0 : Math.sin(t * 0.8 + q.seed) * 9
      const hot = on
      const hue = hot ? (lite ? '124,77,0' : '239,189,84') : lite ? '8,101,60' : '52,224,142'
      g.beginPath()
      g.moveTo(x0, y0)
      g.bezierCurveTo(x0 + m, y0 + sway, x1 - m, y1 - sway, x1, y1)
      g.setLineDash([])
      g.lineWidth = 1.2 + q.k * 1.8
      g.strokeStyle = `rgba(${hue},${0.07 + q.k * 0.78})`
      g.stroke()
      if (o.calm || q.k < 0.05) continue
      // Light travels from the skill to the thing it built.
      g.setLineDash([26, 900])
      g.lineDashOffset = -((t * 210 + q.seed * 200) % 926) + 26
      g.lineWidth = 2 + q.k * 2.4
      g.strokeStyle = hot ? (lite ? '#7c4d00' : '#fff1cf') : lite ? 'rgba(8,101,60,.8)' : 'rgba(200,255,222,.85)'
      g.stroke()
    }
  }
  return { draw, get state() { return { links: links.length, pick, near } } }
}
