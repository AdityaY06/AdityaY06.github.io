import { compose, type Mood } from './score'

/** Off until asked for: a page that plays by itself gets closed, most of all in an office. The choice is remembered. */
const KEY = 'sound'
let ctx: AudioContext | null = null
let score: ReturnType<typeof compose> | null = null
let on = false
let mood: Mood = 'throne'
let clock = 0
let gust = 0

export const playThread = (i: number, force = 1) => void (on && score?.pluck(i, force))

/** The chord follows the visitor. */
export function setMood(m: Mood) {
  if (m === mood) return
  mood = m
  if (on && score) {
    score.mood(m)
    score.door()
  }
}
export function setWind(v: number) {
  if (!on || !score || (v < 0.02 && gust < 0.02)) return
  gust = v
  score.wind(v)
}

const remember = (v: boolean) => {
  try {
    if (v) localStorage.setItem(KEY, 'on')
    else localStorage.removeItem(KEY)
  } catch {
    /* Private windows may refuse. Then it is only forgotten. */
  }
}
const recall = () => {
  try {
    return localStorage.getItem(KEY) === 'on'
  } catch {
    return false
  }
}

export function initSound() {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-sound]')]
  const show = () =>
    buttons.forEach((b) => {
      b.setAttribute('aria-pressed', String(on))
      b.querySelector('span')!.textContent = b.id ? (on ? 'Sound on' : 'Sound off') : on ? 'Playing' : 'Play the sound'
    })
  const start = () => {
    on = true
    if (!ctx) {
      ctx = new AudioContext()
      score = compose(ctx)
    }
    void ctx.resume()
    score!.mood(mood, ctx.currentTime, 0.02)
    score!.level(1.5, 1.1)
    // Three strings answer the click at once; the choir comes up behind them.
    ;[0, 3, 4].forEach((n, k) => setTimeout(() => playThread(n, 0.7), k * 150))
    clearInterval(clock)
    clock = window.setInterval(() => {
      if (document.hidden || !on) return
      score!.tick()
      if (gust > 0.02) setWind(gust * 0.4)
      else if (gust) {
        gust = 0
        score!.wind(0)
      }
    }, 250)
    show()
  }
  const stop = () => {
    on = false
    clearInterval(clock)
    score?.level(0, 0.18)
    setTimeout(() => !on && void ctx?.suspend(), 1200)
    show()
  }
  buttons.forEach((b) =>
    b.addEventListener('click', () => {
      if (on) stop()
      else start()
      remember(on)
    }),
  )
  document.addEventListener('visibilitychange', () => {
    if (!ctx || !on) return
    if (document.hidden) void ctx.suspend()
    else void ctx.resume()
  })
  // Chosen on an earlier visit. Browsers wait for a first click or key, so it starts there.
  if (recall()) {
    const wake = (e: Event) => {
      removeEventListener('pointerup', wake)
      removeEventListener('keydown', wake)
      if (!on && !(e.target as HTMLElement).closest?.('[data-sound]')) start()
    }
    addEventListener('pointerup', wake)
    addEventListener('keydown', wake)
  }
  // Glass under the buttons.
  document.addEventListener('pointerover', (e) => {
    if (!on || !score || e.pointerType === 'touch') return
    const b = (e.target as HTMLElement).closest?.('.btn, .bar a, .foot a')
    if (b && !b.contains(e.relatedTarget as Node)) score.glass(ctx!.currentTime, 0.35)
  }, { passive: true })
}
