/** The name on the last screen. Letters come up one after another with the scroll, and grow toward the cursor like plants to light. */
export function initLast(calm: boolean, note: (i: number, force?: number) => void) {
  const foot = document.querySelector<HTMLElement>('.last')!
  const sign = foot.querySelector<HTMLElement>('.sign')!
  const chars = [...sign.querySelectorAll<HTMLElement>('.ch')]
  if (calm) return () => {}
  const up = chars.map(() => 0)
  const tall = chars.map(() => 1)
  const speed = chars.map(() => 0)
  let boxes: { x: number; w: number }[] = []
  let mx = -1e4
  let near = 0
  let risen = 0
  let raf = 0
  let before = 0
  let lastKey = -1
  const measure = () => {
    boxes = chars.map((c) => {
      let x = c.offsetWidth / 2
      for (let e: HTMLElement | null = c; e; e = e.offsetParent as HTMLElement | null) x += e.offsetLeft
      return { x, w: c.offsetWidth }
    })
  }
  const step = (t: number) => {
    raf = 0
    const dt = Math.min(0.032, (t - before) / 1000 || 0.016)
    before = t
    if (!boxes.length) measure()
    let moving = false
    chars.forEach((c, i) => {
      const rise = Math.min(1, Math.max(0, risen * 1.9 - (i / chars.length) * 0.9))
      up[i] += (rise - up[i]) * (1 - Math.exp(-dt * 11))
      const d = (boxes[i].x - mx) / (boxes[i].w * 1.35)
      const want = 1 + near * 0.95 * Math.exp(-d * d)
      // A soft spring, so letters pass their mark and settle.
      speed[i] += ((want - tall[i]) * 210 - speed[i] * 15) * dt
      tall[i] += speed[i] * dt
      if (Math.abs(rise - up[i]) > 0.001 || Math.abs(want - tall[i]) > 0.001 || Math.abs(speed[i]) > 0.01) moving = true
      c.style.transform = `translateY(${((1 - up[i]) * 118).toFixed(2)}%) scaleY(${tall[i].toFixed(4)})`
    })
    if (moving) raf = requestAnimationFrame(step)
  }
  const wake = () => {
    if (raf) return
    before = performance.now()
    raf = requestAnimationFrame(step)
  }
  chars.forEach((c) => (c.style.transform = 'translateY(118%)'))
  document.addEventListener('pointermove', (e) => {
    if (!risen) return
    const r = sign.getBoundingClientRect()
    mx = e.clientX
    near = Math.max(0, Math.min(1, 1 - (r.top - e.clientY) / (r.height * 1.6)))
    if (e.clientY > r.bottom + 30) near = 0
    if (!near && lastKey < 0 && !raf && tall.every((t) => Math.abs(t - 1) < 0.002)) return
    const key = near > 0.5 ? chars.findIndex((_, i) => boxes[i] && Math.abs(boxes[i].x - mx) < boxes[i].w / 2) : -1
    if (key !== lastKey && key >= 0) note(key % 10, 0.45)
    lastKey = key
    wake()
  }, { passive: true })
  const leave = () => {
    near = 0
    lastKey = -1
    wake()
  }
  document.documentElement.addEventListener('pointerleave', leave)
  document.addEventListener('pointercancel', leave)
  addEventListener('resize', () => {
    boxes = []
    wake()
  })
  void document.fonts.ready.then(() => (boxes = []))
  /** Called with every scroll. */
  return () => {
    const r = foot.getBoundingClientRect()
    if (r.top > innerHeight && risen === 0) return
    const next = Math.min(1, Math.max(0, (innerHeight - r.top - r.height * 0.42) / (r.height * 0.56)))
    if (next === risen) return
    risen = next
    wake()
  }
}
