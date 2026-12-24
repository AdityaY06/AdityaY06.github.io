import { initAsk } from './ask'
import { initFates } from './fates'
import { initLift } from './lift'
import { initThreads } from './threads'
import { initYours } from './yours'

interface Opt {
  calm: boolean
  small: boolean
  light: () => boolean
  stir: (v: number) => void
  note: (i: number, force?: number) => void
}
type Stage = { draw: (t: number, dt: number) => void } | null

/** Starts the live parts and draws only the ones that are on screen. */
export function initWorlds(o: Opt) {
  const ask = initAsk({ ...o, onFind: () => (o.stir(0.5), o.note(2, 0.6)) })
  const fates = initFates({ ...o, onChange: () => (o.stir(0.6), o.note(6, 0.7)) })
  const lift = initLift({ ...o, onRep: (f) => (o.stir(0.15 + f * 0.4), o.note(f > 0.5 ? 0 : 1, 0.8)) })
  const loom = initThreads({ ...o, onPick: (n) => (o.stir(0.1), o.note(n % 10, 0.35)) })
  const yours = initYours(o)
  const stages = new Map<Element, Stage>()
  const add = (id: string, s: Stage) => {
    const el = document.getElementById(id)
    if (el && s) stages.set(el, s)
  }
  add('ask', ask)
  add('fates', fates)
  add('lift', lift)
  add('skills', loom)
  add('mine', yours)
  const seen = new Set<Element>()
  let raf = 0
  let last = 0
  let paused = false
  const covered = (el: Element) => (el.closest('.world') as HTMLElement | null)?.style.clipPath === 'inset(50%)'
  const tick = (now: number) => {
    raf = 0
    const dt = Math.min((now - last) / 1000, 0.1)
    last = now
    if (paused || document.hidden) return
    seen.forEach((el) => !covered(el) && stages.get(el)!.draw(now / 1000, dt))
    if (seen.size) raf = requestAnimationFrame(tick)
  }
  const wake = () => {
    if (raf || !seen.size || paused) return
    last = performance.now()
    raf = requestAnimationFrame(tick)
  }
  const io = new IntersectionObserver((list) => {
    list.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)))
    wake()
  })
  stages.forEach((_, el) => io.observe(el))
  document.addEventListener('visibilitychange', wake)
  return {
    pause(v: boolean) {
      paused = v
      wake()
    },
    get state() {
      return { ask: ask?.state, fates: fates?.state, lift: lift?.state, loom: loom?.state, yours: yours?.state, drawing: [...seen].filter((e) => !covered(e)).map((e) => e.id) }
    },
  }
}
