import { initEmbers, type Box } from './ui/embers'
import { initTheme, isLight } from './ui/theme'

initTheme()
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const stage = document.querySelector<HTMLElement>('.cuts')!
const canvas = stage.querySelector('canvas')!
const spot = stage.querySelector<HTMLElement>('.spot')!
const rows = [...stage.querySelectorAll<HTMLElement>('.cut')]
const names = [...stage.querySelectorAll<HTMLImageElement>('.cut img')].map((i) => i.src)
// Without WebGL, or with motion turned down, the page stays what it is in the HTML: pictures and reasons.
const fire = calm ? null : initEmbers(canvas, names)

if (fire) {
  document.documentElement.classList.add('burns')
  const hand: [number, number, number] = [0, 0, 0]
  let touch = false
  let want = 0
  let now = -1
  let raf = 0
  const box = (): Box => {
    const c = canvas.getBoundingClientRect()
    const r = spot.getBoundingClientRect()
    return [r.left - c.left, r.top - c.top, r.width, r.height]
  }
  const goal = () => {
    const H = innerHeight
    let at = 0
    // A sheet burns while its own words leave the screen.
    rows.slice(0, -1).forEach((r) => (at += Math.min(1, Math.max(0, (H * 0.98 - r.getBoundingClientRect().bottom) / (H * 0.72)))))
    return at
  }
  let last = performance.now()
  const frame = (t: number) => {
    const dt = Math.min(0.05, (t - last) / 1000)
    last = t
    const g = goal()
    now = now < 0 ? g : now + (g - now) * (1 - Math.exp(-dt * 9))
    if (Math.abs(g - now) < 0.0005) now = g
    hand[2] += (want - hand[2]) * (1 - Math.exp(-dt * (want ? 3.2 : 1.6)))
    const i = Math.min(rows.length - 1, Math.floor(now))
    fire.draw(i, now - i, box(), hand, isLight())
    stage.dataset.at = now.toFixed(3)
    raf = requestAnimationFrame(frame)
  }
  const go = (on: boolean) => {
    cancelAnimationFrame(raf)
    if (on) raf = requestAnimationFrame(frame)
  }
  const aim = (e: PointerEvent) => {
    const c = canvas.getBoundingClientRect()
    const b = box()
    const x = e.clientX - c.left
    const y = e.clientY - c.top
    touch = e.pointerType === 'touch'
    const over = x > b[0] && x < b[0] + b[2] && y > b[1] && y < b[1] + b[3]
    want = over ? 1 : 0
    if (!over) return
    // The flame follows a little late, like something being carried.
    const f = hand[2] < 0.05 ? 1 : 0.35
    hand[0] += (x - hand[0]) * f
    hand[1] += (y - hand[1]) * f
  }
  addEventListener('pointermove', aim, { passive: true })
  addEventListener('pointerdown', aim, { passive: true })
  addEventListener('pointerup', () => touch && (want = 0))
  addEventListener('pointercancel', () => (want = 0))
  document.documentElement.addEventListener('pointerleave', () => (want = 0))
  addEventListener('resize', () => fire.size())
  fire.size()
  let seen = true
  new IntersectionObserver(([e]) => go((seen = e.isIntersecting) && !document.hidden)).observe(stage)
  document.addEventListener('visibilitychange', () => go(seen && !document.hidden))
  canvas.addEventListener('webglcontextlost', () => {
    go(false)
    document.documentElement.classList.remove('burns')
  })
}
