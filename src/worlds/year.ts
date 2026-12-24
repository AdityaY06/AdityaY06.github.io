import { bend } from '../webgl/curves'

/** World units between two doors, and how far ahead of the eye a door stands when it is read. */
const GAP = 11
/**
 * The timeline as a flight. The list of projects stays the list it is; each row is only moved to
 * its own place in the tunnel that the threads draw behind it, with the same perspective.
 */
export function initYear(o: { calm: boolean; narrow: boolean }) {
  const section = document.getElementById('timeline')!
  const view = section.querySelector<HTMLElement>('.flight')!
  const head = section.querySelector<HTMLElement>('.head')!
  const list = section.querySelector<HTMLElement>('ol')!
  const rows = [...section.querySelectorAll<HTMLElement>('.branch')]
  const dots = [...section.querySelectorAll<HTMLElement>('.map i')]
  const near = o.narrow ? 10.6 : 8.4
  let on = false
  let f = 0
  const start = () => {
    if (o.calm) return
    on = true
    section.classList.add('fly')
    section.style.setProperty('--n', String(rows.length))
  }
  const stop = () => {
    on = false
    section.classList.remove('fly')
    ;[head, ...rows].forEach((r) => r.removeAttribute('style'))
  }
  const run = () => section.offsetHeight - innerHeight
  const travelOf = (x: number) => {
    // Slows down in front of every door and hurries between them.
    const [i, t] = [Math.floor(x), x - Math.floor(x)]
    return (i + t - (Math.sin(t * Math.PI * 2) / (Math.PI * 2)) * 0.82) * GAP
  }
  const update = () => {
    if (!on) return { tunnel: 0, travel: 0 }
    const top = section.getBoundingClientRect().top
    const h = innerHeight
    const away = top > h || top < -section.offsetHeight
    if (away) return { tunnel: 0, travel: f * GAP }
    f = Math.max(0, Math.min(rows.length, (-top / run()) * (rows.length + 0.35)))
    const travel = travelOf(f)
    const s = view.clientHeight * 0.15858
    const eye = bend(10 - travel)
    list.style.perspective = `${s * 10}px`
    head.style.transform = `scale(${(near / Math.max(0.6, near - travel)).toFixed(3)})`
    const gone = travel > near * 0.6
    head.style.opacity = String(Math.max(0, 1 - travel / (near * 0.45)))
    head.style.pointerEvents = gone ? 'none' : ''
    rows.forEach((r, j) => {
      const d = near + (j + 1) * GAP - travel
      const w = 10 - near - (j + 1) * GAP
      const you = r.classList.contains('you')
      const side = you ? 0 : r.classList.contains('merged') ? 1 : -1
      const b = bend(w)
      // Far doors follow the tunnel; the one being read stands still in front of the eye.
      const k = Math.max(0, Math.min(1, (d - near) / GAP))
      const x = side * (o.narrow ? 0 : 1.95) + (b[0] - eye[0]) * k
      const y = (you ? 0 : 0.05) + (b[1] - eye[1]) * k
      // The closing line has no card behind it, so it waits until the last card has moved aside.
      // Visible from far off, whole when it is close, gone as it passes the eye.
      const a = Math.min(1, Math.max(0, (d - 3.6) / 2.2)) * Math.min(1, Math.max(0, you ? (near + GAP * 0.85 - d) / (GAP * 0.5) : (near + GAP * 2.4 - d) / 9)) * Math.min(1, Math.max(0, (travel - near * 0.3) / 3))
      const st = r.style
      if (a <= 0) {
        st.opacity = '0'
        st.pointerEvents = 'none'
        st.transform = 'translate3d(-300vw,0,0)'
        r.classList.remove('now')
        return
      }
      st.opacity = a.toFixed(3)
      st.zIndex = String(200 - Math.round(d * 4))
      st.transform = `translate(-50%,-50%) translate3d(${(x * s).toFixed(1)}px,${(-y * s).toFixed(1)}px,${(s * (10 - d)).toFixed(1)}px) rotateY(${(-side * Math.min(26, Math.abs(d - near) * 3 + (o.narrow ? 0 : 5))).toFixed(1)}deg)`
      const here = Math.abs(d - near) < GAP * 0.5
      st.pointerEvents = here ? '' : 'none'
      r.classList.toggle('now', here)
    })
    const at = Math.round(f)
    dots.forEach((i, j) => i.classList.toggle('now', j + 1 === at))
    section.style.setProperty('--at', (f / rows.length).toFixed(4))
    const into = Math.max(0, Math.min(1, 1 - top / (h * 0.7)))
    const out = Math.max(0, Math.min(1, (top + section.offsetHeight - h * 0.25) / (h * 0.6)))
    return { tunnel: into * out, travel }
  }
  const place = (r: HTMLElement) => {
    const j = rows.indexOf(r)
    return on && j >= 0 ? section.getBoundingClientRect().top + scrollY + (run() * (j + 1)) / (rows.length + 0.35) : null
  }
  return { start, stop, update, place, get on() { return on }, get at() { return f } }
}
