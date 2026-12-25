/**
 * The name on the last screen. When it comes into view the letters rise one after another, by the clock and not by the scroll,
 * so there is no place to stop where one of them is left low. Then they grow toward the cursor like plants to light.
 */
export function initLast(calm: boolean, note: (i: number, force?: number) => void) {
  const sign = document.querySelector<HTMLElement>('.sign')!
  if (calm || !('IntersectionObserver' in window)) return
  const chars = [...sign.querySelectorAll<HTMLElement>('.ch')]
  const up = chars.map(() => 0)
  const tall = chars.map(() => 1)
  const speed = chars.map(() => 0)
  let boxes: { x: number; w: number }[] = []
  let mx = -1e4
  let near = 0
  let since = 0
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
    const dt = Math.max(0.001, Math.min(0.032, (t - before) / 1000))
    before = t
    if (!boxes.length) measure()
    let moving = false
    chars.forEach((c, i) => {
      const rise = since && t - since > i * 55 ? 1 : 0
      up[i] += (rise - up[i]) * (1 - Math.exp(-dt * 7.5))
      const d = (boxes[i].x - mx) / (boxes[i].w * 1.35)
      const want = 1 + near * 0.95 * Math.exp(-d * d)
      // A soft spring, so letters pass their mark and settle.
      speed[i] += ((want - tall[i]) * 210 - speed[i] * 15) * dt
      tall[i] += speed[i] * dt
      const still = Math.abs(want - tall[i]) < 0.001 && Math.abs(speed[i]) < 0.01
      if (since && (up[i] < 0.999 || !still)) moving = true
      else up[i] = rise
      c.style.transform = up[i] === 1 && still && want < 1.001 ? 'none' : `translateY(${((1 - up[i]) * 122).toFixed(2)}%) scaleY(${tall[i].toFixed(4)})`
    })
    if (moving) raf = requestAnimationFrame(step)
  }
  const wake = () => {
    if (raf || !since) return
    before = performance.now()
    raf = requestAnimationFrame(step)
  }
  const lower = () => {
    since = near = 0
    up.fill(0)
    chars.forEach((c) => (c.style.transform = 'translateY(122%)'))
  }
  lower()
  new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return lower()
      if (since || e.intersectionRatio < 0.25) return
      since = performance.now()
      wake()
    },
    { threshold: [0, 0.25, 0.6, 1] },
  ).observe(sign)
  document.addEventListener('pointermove', (e) => {
    if (!since) return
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
}
