import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import type { LoomScene } from './webgl/scene'
import { initForm, toast } from './ui/form'
import { initFork } from './ui/fork'
import { decode, elastic } from './ui/name'
import { initSheet } from './ui/sheet'
import { initLast } from './ui/last'
import { initBrief } from './ui/brief'
import { initVisit } from './ui/visit'
import { initSound, playThread, setMood, setWind } from './ui/sound'
import type { Mood } from './ui/score'
import { initTheme, isLight, onTheme } from './ui/theme'
import { initTimeline } from './ui/timeline'
import { initDoors } from './worlds/doors'
import { initYear } from './worlds/year'
import type { initWorlds } from './worlds'

gsap.registerPlugin(ScrollTrigger)

const root = document.documentElement
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const narrow = matchMedia('(max-width: 820px), (max-width: 1100px) and (max-aspect-ratio: 1/1)').matches
const debug = new URLSearchParams(location.search).get('debug') === 'true'
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!

let scene: LoomScene | null = null
let worlds: ReturnType<typeof initWorlds> | null = null

initTheme()
initSound()
initVisit()
initForm({
  onProgress(done, stir) {
    if (!scene) return
    scene.lit = done >= 10 ? 10 : done * 2
    scene.stir(stir)
    if (done >= 10) [0, 2, 4, 6, 8].forEach((n, k) => setTimeout(() => playThread(n, 0.6), k * 90))
  },
})

// Smooth scroll on fine pointers only; touch keeps its native feel.
let lenis: Lenis | null = null
if (!calm && matchMedia('(hover: hover)').matches) {
  lenis = new Lenis({ lerp: 0.12, anchors: false })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((t) => lenis!.raf(t * 1000))
  gsap.ticker.lagSmoothing(0)
}
const goTo = (el: HTMLElement, quick = false) => {
  const y = doors.place(el) ?? year.place(el) ?? el.getBoundingClientRect().top + scrollY - (el.classList.contains('branch') ? innerHeight * 0.38 : el.classList.contains('feat') ? Math.max(72, (innerHeight - el.offsetHeight) / 2) : 0)
  if (quick) return lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo({ top: y, behavior: 'instant' })
  if (lenis) lenis.scrollTo(y, { duration: 1.5, easing: (t) => 1 - Math.pow(1 - t, 4) })
  else scrollTo({ top: y, behavior: calm ? 'auto' : 'smooth' })
}

const sheet = initSheet({
  calm,
  onToggle: (open) => curtain(open),
})
/** Behind any full-screen dialog the page rests. */
function curtain(open: boolean) {
  if (open) lenis?.stop()
  else lenis?.start()
  root.style.overflow = open ? 'hidden' : ''
  setMood(open ? 'hall' : hear(scrollY))
  worlds?.pause(open)
  if (open) scene?.stop()
  else if (!document.hidden) scene?.start()
}
let throne: Promise<{ open: () => void }> | null = null
document.addEventListener('click', (e) => {
  if (!(e.target as HTMLElement).closest('[data-throne]')) return
  throne ??= import('./throne').then(({ initThrone }) => initThrone({ calm, small: narrow, debug, onToggle: curtain, note: toast }))
  throne.then((t) => t.open()).catch(() => {
    throne = null
    toast('The throne room did not load. Please check your connection and try again.')
  })
})
initTimeline(calm)
initLast(calm, playThread)
const doors = initDoors(calm)
const year = initYear({ calm, narrow })
// A key press can land on something that is not in view yet: bring its place to the eye first.
document.addEventListener('focusin', (e) => {
  const t = e.target as HTMLElement
  if (!t.matches?.(':focus-visible')) return
  const feat = t.closest<HTMLElement>('.feat')
  if (feat && doors.on && doors.feats[doors.now] !== feat) goTo(feat, true)
  const row = t.closest<HTMLElement>('.branch')
  if (row && year.on && !row.classList.contains('now')) goTo(row, true)
})
const fork = initFork(calm, () => {
  scene?.stir(0.35)
  playThread(0, 0.6)
})
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-open]')
  if (b) sheet.open(b.dataset.open!)
})

/** Copy buttons. The clipboard can be refused, so the text itself is always on the page too. */
document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((b) => {
  const label = b.textContent
  b.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy!)
      b.textContent = 'Copied'
      setTimeout(() => (b.textContent = label), 1800)
      toast(`Copied: ${b.dataset.copy}`)
    } catch {
      return toast('Copying is blocked here. Please select the text instead.')
    }
    if (!scene || !b.closest('#contact')) return
    scene.lit = 10
    scene.stir(1)
    ;[0, 2, 4, 6, 8].forEach((n, k) => setTimeout(() => playThread(n, 0.6), k * 90))
  })
})

const show = (el: HTMLElement) => {
  goTo(el)
  if (!el.classList.contains('branch')) return
  el.classList.remove('here')
  void el.offsetWidth
  el.classList.add('here')
}
document.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href*="#"]')
  if (!a || a.pathname !== location.pathname || a.matches('.skip, [data-short]')) return
  const el = document.getElementById(a.hash.slice(1))
  if (!el) return
  e.preventDefault()
  history.pushState(null, '', a.hash)
  show(el)
})

/** The colour each world gives the threads while it is on screen (linear light). */
const WORLDS: Record<string, [number, number, number]> = {
  hiretrack: [1, 0.46, 0.08],
  opticcue: [0.1, 1, 0.42],
  mirror: [0.08, 0.5, 1],
  prime: [0.5, 1, 0.06],
}
const feats = doors.feats
let world = ''
const enter = () => {
  const mid = innerHeight * 0.55
  // Pinned worlds overlap while a door opens, so the last one to have arrived counts.
  const f = feats.findLast((el, i) => {
    const r = el.getBoundingClientRect()
    return doors.on ? doors.now >= i && r.bottom > mid : r.top < mid && r.bottom > mid
  })
  const id = f?.dataset.world ?? ''
  if (id === world) return
  world = id
  if (id === 'hiretrack') fork?.play()
  if (!scene) return
  scene.world = id ? WORLDS[id] : null
  if (f) {
    scene.project = feats.indexOf(f)
    scene.stir(0.6)
  }
}
// The one real photograph opens the way the worlds do.
if (!calm && 'IntersectionObserver' in window) {
  const photo = $('.real')
  if (photo.getBoundingClientRect().top > innerHeight) {
    photo.classList.add('shut')
    new IntersectionObserver((list, io) => {
      if (!list[0].isIntersecting) return
      photo.classList.remove('shut')
      io.disconnect()
    }, { rootMargin: '0px 0px -30% 0px' }).observe(photo)
  }
}

/** What the threads do at each point of the page. */
type Key = [y: number, value: number]
const track = (keys: Key[], y: number) => {
  if (y <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i++)
    if (y < keys[i][0]) {
      const [y0, a] = keys[i - 1]
      const t = (y - y0) / Math.max(1, keys[i][0] - y0)
      return a + (keys[i][1] - a) * (t * t * (3 - 2 * t))
    }
  return keys[keys.length - 1][1]
}
let parts: number[] = []
let keys: Record<'phase' | 'gain' | 'camZ' | 'figure', Key[]>
// The page is this long only after the flight has been switched on, so it is measured again then.
const plan = () => {
  const H = innerHeight
  const top = (s: string) => $(s).getBoundingClientRect().top + scrollY
  const [w, f, b, c] = ['#work', '#timeline', '#about', '#contact'].map(top)
  parts = [f, b, c]
  const end = Math.max(c, document.documentElement.scrollHeight - H)
  // On a phone the tree waits until the form has scrolled past, so it never grows behind the fields.
  const bloom = narrow ? end : Math.min(c, end)
  keys = {
    phase: [[0.12 * H, 0], [w - 0.05 * H, 1], [bloom - 1.05 * H, 1], [bloom - 0.12 * H, 2]],
    gain: [[0.2 * H, 1], [w + 0.05 * H, 0.62], [w + H, 0.09], [f - 0.7 * H, 0.09], ...(year.on ? ([[f, 1], [b - 1.1 * H, 1], [b - 0.5 * H, 0.005]] as Key[]) : ([[f - 0.35 * H, 0]] as Key[])), [narrow ? Math.max(bloom - 0.5 * H, b + 0.5 * H) : bloom - 0.8 * H, year.on ? 0.005 : 0], [bloom - (narrow ? 0 : 0.2) * H, 1]],
    camZ: [[0, 10], [0.7 * H, 6.4], [w + 0.5 * H, 10]],
    figure: [[0.1 * H, 1], [0.66 * H, 0]],
  }
}
/** Which chord belongs to this part of the page. */
const hear = (y: number): Mood => {
  if (world in WORLDS) return world as Mood
  const [f, b, c] = parts
  const at = y + innerHeight * 0.5
  return at < f ? 'throne' : at < b ? 'flight' : at < c ? 'about' : 'end'
}
const threads = $('.threads')
let lastY = scrollY
const follow = () => {
  const y = scrollY
  doors.update()
  const fly = year.update()
  if (scene) {
    scene.stir(Math.min(0.12, Math.abs(y - lastY) / 2600))
    scene.frameTarget = { phase: track(keys.phase, y), gain: track(keys.gain, y), camZ: track(keys.camZ, y), figure: track(keys.figure, y), ...fly }
  }
  setWind(Math.min(1, Math.abs(y - lastY) / 150))
  lastY = y
  enter()
  setMood(document.querySelector('dialog[open]') ? 'hall' : hear(y))
  const k = y / innerHeight
  threads.style.opacity = k < 0.02 ? '' : String(Math.max(0, 1 - k * 5))
  threads.classList.toggle('off', k > 0.22)
  root.style.setProperty('--leave', Math.min(1, k * 1.8).toFixed(3))
  root.style.setProperty('--sun', Math.max(0, 1 - k * 1.7).toFixed(3))
}
plan()
ScrollTrigger.create({ start: 0, end: 'max', onUpdate: follow, onRefresh: () => { plan(); follow() } })
// Text that wraps differently or a late font can make the page longer after it was measured. Measure again, or the end comes too early.
if ('ResizeObserver' in window) {
  let tall = document.documentElement.scrollHeight
  let wait = 0
  new ResizeObserver(() => {
    clearTimeout(wait)
    wait = window.setTimeout(() => {
      if (Math.abs(document.documentElement.scrollHeight - tall) < 2 || document.querySelector('dialog[open]')) return
      ScrollTrigger.refresh()
      tall = document.documentElement.scrollHeight
    }, 250)
  }).observe(document.body)
}

function placeLabels() {
  if (!scene || narrow) return
  const spots = scene.labels()
  const [bigTop, actTop] = ['.pitch .big', '.pitch .act'].map((q) => $(q).getBoundingClientRect().top + scrollY)
  threads.querySelectorAll<HTMLElement>('a').forEach((a, d) => {
    const p = spots[Number(a.dataset.i)]
    // The dot sits on the thread; the name hangs off it, toward the edge of the screen.
    const left = p.side < 0
    a.classList.toggle('left', left)
    const dot = 22
    const x = left ? Math.max(4, p.x - a.offsetWidth + dot) : Math.min(innerWidth - a.offsetWidth - 4, p.x - dot)
    // On a squarer screen the lowest names would land on the introduction.
    a.style.visibility = p.y + 24 > (left ? bigTop : actTop) ? 'hidden' : ''
    a.style.setProperty('--x', `${x.toFixed(1)}px`)
    a.style.setProperty('--y', `${(p.y - a.offsetHeight / 2).toFixed(1)}px`)
    a.style.setProperty('--d', String(d))
  })
}

function wireHero(s: LoomScene) {
  const links: HTMLElement[] = []
  threads.querySelectorAll<HTMLElement>('a').forEach((a) => (links[Number(a.dataset.i)] = a))
  const hero = $('.hero')
  let over = -1
  const set = (i: number) => {
    if (i === over) return
    if (over >= 0) links[over].classList.remove('hot')
    over = i
    s.hover = i
    hero.style.cursor = i >= 0 ? 'pointer' : ''
    if (i >= 0) {
      links[i].classList.add('hot')
      s.pluck(i)
      s.slipTime(0.42)
      playThread(i)
    }
  }
  addEventListener('pointermove', (e) => {
    s.point(e.clientX, e.clientY)
    if (e.pointerType === 'touch' || narrow || scrollY > innerHeight * 0.2) return set(-1)
    const a = (e.target as HTMLElement).closest?.<HTMLElement>('.threads a')
    set(a ? Number(a.dataset.i) : (e.target as HTMLElement).closest?.('.hero') ? s.nearest(e.clientX, e.clientY) : -1)
  }, { passive: true })
  addEventListener('pointerup', (e) => e.pointerType === 'touch' && s.leave())
  addEventListener('pointercancel', () => s.leave())
  root.addEventListener('pointerleave', () => {
    s.leave()
    set(-1)
  })
  hero.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a, .pitch')) return
    if (over >= 0) return links[over].click()
    // Touch the throne and time slips: the other Aditya floods in.
    s.flood(e.clientX, e.clientY)
    s.slipTime(1)
    s.stir(0.5)
    playThread(4, 0.5)
  })
  links.forEach((a, i) => {
    a.addEventListener('focus', () => set(i))
    a.addEventListener('blur', () => set(-1))
  })
}

function webgl2() {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}
const noScene = () => {
  scene?.dispose()
  scene = null
  year.stop()
  ScrollTrigger.refresh()
  root.classList.remove('webgl')
  root.classList.add('no-webgl')
}

async function weave() {
  if (!webgl2()) return noScene()
  const { LoomScene } = await import('./webgl/scene')
  const canvas = $<HTMLCanvasElement>('#webgl')
  try {
    scene = new LoomScene(canvas, {
      narrow,
      calm,
      textTop: () => $('.pitch .big').getBoundingClientRect().top + scrollY,
      onReady() {
        root.classList.add('webgl')
        setTimeout(() => threads.classList.add('on'), calm ? 0 : 1500)
        setTimeout(() => scene?.slipTime(0.8), 1350)
      },
      onLost: noScene,
    })
  } catch {
    return noScene()
  }
  const s = scene
  s.theme = isLight()
  world = ''
  onTheme((l) => (s.theme = l))
  year.start()
  ScrollTrigger.refresh()
  // The page just became longer; the smooth scroller must know before anything jumps.
  lenis?.resize()
  plan()
  follow()
  if (location.hash.length > 1) {
    const el = document.getElementById(location.hash.slice(1))
    if (el && !(el instanceof HTMLDialogElement)) goTo(el, true)
  }
  if (!document.querySelector('dialog[open]')) s.start()
  placeLabels()
  void document.fonts.ready.then(() => {
    s.resize()
    placeLabels()
  })
  wireHero(s)
  document.addEventListener('visibilitychange', () => (document.hidden || document.querySelector('dialog[open]') ? s.stop() : s.start()))
  let w = innerWidth
  let t = 0
  addEventListener('resize', () => {
    // Phone address bars change the height all the time; only a real resize counts.
    if (narrow && innerWidth === w) return
    w = innerWidth
    clearTimeout(t)
    t = window.setTimeout(() => {
      s.resize()
      placeLabels()
    }, 120)
  })
  if (debug) {
    const { default: GUI } = await import('lil-gui')
    const gui = new GUI({ title: 'Timelines' })
    gui.add(s.tune, 'width', 0.3, 3)
    gui.add(s.tune, 'bloom', 0, 2)
    gui.add(s.tune, 'knee', 0, 1.5)
    gui.add(s.tune, 'push', 0, 1.5)
    gui.add(s.tune, 'tilt', 0, 2)
    gui.add(s.tune, 'drift', 0, 2)
    gui.add(s.tune, 'pour', 0.03, 0.4)
    gui.add(s.tune, 'fade', 0.1, 3)
    gui.add(s.tune, 'flow', 0, 0.02)
    Object.assign(window, { loom: s })
  }
}

void document.fonts.load('800 40px Anek').then(() => {
  decode(calm)
  if (!calm && matchMedia('(hover: hover)').matches) setTimeout(elastic, 2200)
})
// The live worlds arrive as soon as the first screen has settled.
void import('./worlds').then(({ initWorlds }) => {
  worlds = initWorlds({ calm, small: narrow, light: isLight, stir: (v) => scene?.stir(v), note: playThread })
  if (debug) Object.assign(window, { worlds })
  follow()
})
// A click on open ground sends a ring through the threads, wherever you are on the page.
document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('a, button, input, textarea, label, dialog, .pitch, .panel, .sign')) return
  scene?.ripple(e.clientX, e.clientY)
  if (scrollY > innerHeight * 0.5) playThread(Math.floor((e.clientX / innerWidth) * 10), 0.5)
})
// The browser jumps to where an address points in the flat page. Doors and flight put it elsewhere, so jump again after it.
const land = () => {
  const el = location.hash.length > 1 && document.getElementById(location.hash.slice(1))
  if (el && !(el instanceof HTMLDialogElement) && (doors.on || year.on)) goTo(el, true)
}
addEventListener('hashchange', () => requestAnimationFrame(land))
if (document.readyState !== 'complete') addEventListener('load', () => requestAnimationFrame(land), { once: true })
initBrief({ calm, light: isLight, onToggle: curtain, note: playThread })
void weave()
