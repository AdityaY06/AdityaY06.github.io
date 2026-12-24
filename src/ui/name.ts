const glyphs = ['आ', 'दि', 'त्य', 'या', 'द', 'व', 'य', 'त', 'दे', 'वि']

/** The name arrives in Devanagari and settles into Latin. */
export function decode(calm: boolean) {
  const chars = [...document.querySelectorAll<HTMLElement>('h1 .ch')]
  if (calm) return
  const real = chars.map((c) => c.textContent ?? '')
  const widths = chars.map((c) => c.offsetWidth)
  chars.forEach((c, i) => {
    c.style.width = `${widths[i]}px`
    c.style.textAlign = 'center'
  })
  const t0 = performance.now()
  let beat = -1
  const tick = (t: number) => {
    const b = Math.floor((t - t0) / 70)
    if (b !== beat) {
      beat = b
      let open = 0
      chars.forEach((c, i) => {
        const done = t - t0 > 620 + i * 85
        if (!done) open++
        c.classList.toggle('raw', !done)
        c.textContent = done ? real[i] : glyphs[(i * 3 + b) % glyphs.length]
      })
      if (!open) {
        chars.forEach((c) => c.removeAttribute('style'))
        return
      }
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}

/** Letters thin out near the cursor, as if the thread were being drawn from them. */
export function elastic() {
  const chars = [...document.querySelectorAll<HTMLElement>('h1 .ch')]
  const now = chars.map(() => 800)
  let boxes: { x: number; y: number }[] = []
  let mx = -9999
  let my = -9999
  let raf = 0
  const measure = () => {
    boxes = chars.map((c) => {
      const r = c.getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 + scrollY }
    })
  }
  const step = () => {
    raf = 0
    // A resize can forget the boxes while a frame is still waiting.
    if (!boxes.length) measure()
    let moving = false
    chars.forEach((c, i) => {
      const d = Math.hypot(boxes[i].x - mx, boxes[i].y - scrollY - my)
      const want = 800 - 560 * Math.exp(-((d / (innerWidth * 0.1)) ** 2))
      now[i] += (want - now[i]) * 0.14
      if (Math.abs(want - now[i]) > 1) moving = true
      c.style.fontWeight = now[i].toFixed(0)
    })
    if (moving) raf = requestAnimationFrame(step)
  }
  addEventListener(
    'pointermove',
    (e) => {
      if (scrollY > innerHeight * 0.8 || e.pointerType === 'touch') return
      if (!boxes.length) measure()
      mx = e.clientX
      my = e.clientY
      raf ||= requestAnimationFrame(step)
    },
    { passive: true },
  )
  addEventListener('resize', () => (boxes = []))
}
