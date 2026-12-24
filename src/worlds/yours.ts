import { visit, type Act } from '../ui/visit'

const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`
const clamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const ease = (x: number) => x * x * (3 - 2 * x)

/** The visitor's own timeline, drawn the way the rest of the page draws everyone else's. */
export function initYours(o: { calm: boolean; small: boolean; light: () => boolean }) {
  const box = document.getElementById('yours')
  const area = document.getElementById('mine')
  const canvas = area?.querySelector('canvas')
  const list = area?.querySelector('ol')
  const mail = document.getElementById('mine-mail') as HTMLAnchorElement | null
  const lead = document.getElementById('mine-say')
  if (!box || !area || !canvas || !list || !mail || !lead) return null
  const g = canvas.getContext('2d')!
  const to = mail.getAttribute('href')!
  const tall = o.small
  let shown: Act[] = []
  let items: HTMLElement[] = []
  let grown = 0
  let W = 0
  let H = 0
  let spots: [x: number, y: number][] = []

  const layout = () => {
    const r = area.getBoundingClientRect()
    W = r.width
    H = r.height
    if (tall) {
      spots = items.map((li) => [34, li.offsetTop + 15])
      return
    }
    const step = W / (shown.length + 1.5)
    spots = shown.map((_, i) => [step * (i + 1), H * 0.5 + (i % 2 ? 1 : -1) * (H * (i % 4 < 2 ? 0.17 : 0.25))])
    items.forEach((li, i) => {
      li.style.left = `${spots[i][0]}px`
      li.style.top = `${spots[i][1]}px`
      li.className = `${i % 2 ? 'down' : 'up'}${li.classList.contains('on') ? ' on' : ''}`
    })
  }
  const build = () => {
    const most = tall ? 9 : Math.max(3, Math.min(8, Math.floor(area.clientWidth / 158)))
    shown = visit.acts.slice(-most)
    list.replaceChildren(
      ...shown.map((a) => {
        const li = document.createElement('li')
        const time = document.createElement('time')
        time.textContent = clock(a.at)
        const what = document.createElement('span')
        what.textContent = a.say()
        li.append(time, what)
        return li
      }),
    )
    items = [...list.children] as HTMLElement[]
    box.classList.toggle('bare', !shown.length)
    const n = visit.acts.length
    lead.textContent = n ? 'What you did here, in order. It lives in this tab only, and closing the tab forgets it.' : 'So far you have only looked. That is a timeline too, just a straight one. Pull on something and it branches here.'
    layout()
  }
  visit.onChange(build)
  build()
  addEventListener('resize', build)
  // The letter is written at the last moment, so it holds everything. The visitor reads it before it goes anywhere.
  mail.addEventListener('click', () => {
    const lines = visit.acts.map((a) => `${clock(a.at)}  ${a.say()}`)
    const body = `Hi Aditya,\n\nMy branch of your site${lines.length ? `, ${clock(performance.now())} long:\n\n${lines.join('\n')}` : ''}\n\n`
    mail.href = `${to}?subject=${encodeURIComponent('My branch of your timeline')}&body=${encodeURIComponent(body)}`
  })

  const line = (pts: [number, number][]) => {
    g.beginPath()
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.stroke()
  }
  let told = 0
  function draw(t: number, dt: number) {
    // Numbers on the page may still be counting when an act is logged, so read them again now and then.
    if (t - told > 0.5) {
      told = t
      shown.forEach((a, i) => {
        const el = items[i].lastElementChild!
        const now = a.say()
        if (el.textContent !== now) el.textContent = now
      })
    }
    const dpr = Math.min(devicePixelRatio || 1, 2)
    const c = area!.getBoundingClientRect()
    if (Math.abs(c.width - W) > 1 || Math.abs(c.height - H) > 1) layout()
    if (canvas!.width !== Math.round(W * dpr) || canvas!.height !== Math.round(H * dpr)) {
      canvas!.width = Math.round(W * dpr)
      canvas!.height = Math.round(H * dpr)
    }
    const want = o.calm ? 1 : clamp((innerHeight * 0.9 - c.top) / (tall ? H * 0.8 : innerHeight * 0.4))
    grown = o.calm ? 1 : grown + (Math.max(want, grown) - grown) * Math.min(1, dt * 3.4)
    const lite = o.light()
    const now = o.calm ? 0 : t
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, W, H)
    g.globalCompositeOperation = lite ? 'source-over' : 'lighter'
    g.lineCap = g.lineJoin = 'round'
    const L = tall ? H : W
    const at = (s: number, off: number): [number, number] => (tall ? [12 + off * 0.45, s] : [s, H * 0.5 + off])
    const last = spots.length ? (tall ? spots[spots.length - 1][1] : spots[spots.length - 1][0]) : L * 0.36
    const tip = grown * (last + (tall ? 10 : 90))
    const wave = (s: number, k: number) => Math.sin(s * 0.011 + k * 2.4 + now * 0.5) * 5 + Math.sin(s * 0.023 - k * 1.7 - now * 0.34) * 3
    const N = 15
    for (let k = 0; k < N; k++) {
      const lane = (k - (N - 1) / 2) * 1.5
      const pts: [number, number][] = []
      // One line at first, a rope once there is something in it.
      for (let s = -4; s <= tip; s += 9) pts.push(at(s, (lane + wave(s, k)) * ease(clamp(s / (L * 0.24))) * (0.12 + 0.88 * ease(clamp((tip - s) / 90))) * (shown.length ? 1 : 0.4)))
      const gold = k % 5 === 0
      const rgb = lite ? (gold ? '140,88,0' : '8,101,60') : gold ? '239,189,84' : '52,224,142'
      if (!lite) {
        g.strokeStyle = `rgba(${rgb},.05)`
        g.lineWidth = 11
        line(pts)
      }
      g.strokeStyle = `rgba(${rgb},${lite ? 0.6 : 0.5})`
      g.lineWidth = k === 7 ? 2.4 : 1.1
      line(pts)
    }
    spots.forEach(([x, y], i) => {
      const s1 = tall ? y : x
      const s0 = s1 - (tall ? 46 : 120)
      const p = clamp((tip - s0) / (tall ? 60 : 170))
      items[i]?.classList.toggle('on', p > 0.72)
      if (p <= 0) return
      const warm = i % 2 === 1
      const rgb = lite ? (warm ? '140,88,0' : '8,101,60') : warm ? '239,189,84' : '52,224,142'
      for (let k = 0; k < 8; k++) {
        const pts: [number, number][] = []
        for (let u = 0; u <= p + 0.001; u += 0.04) {
          const e = ease(u)
          const loose = Math.sin(u * 3.14) * ((k - 3.5) * (tall ? 0.8 : 2.6) + Math.sin(now * 0.7 + k * 1.9 + i) * 2.4)
          const [ax, ay] = at(s0 + (s1 - s0) * u, ((k - 3.5) * 1.3 + wave(s0, k) * 0.5) * (1 - e))
          pts.push(tall ? [ax + (x - 12) * e, ay + loose * 0.4] : [ax, ay + (y - H * 0.5) * e + loose])
        }
        if (!lite) {
          g.strokeStyle = `rgba(${rgb},.07)`
          g.lineWidth = 9
          line(pts)
        }
        g.strokeStyle = `rgba(${rgb},${lite ? 0.7 : 0.62})`
        g.lineWidth = 1.2
        line(pts)
      }
      if (p < 0.98) return
      g.fillStyle = `rgba(${rgb},1)`
      g.beginPath()
      g.arc(x, y, 4.5, 0, 7)
      g.fill()
    })
    // From here on nothing is decided.
    if (grown > 0.6) {
      const a = clamp((grown - 0.6) / 0.4)
      const s0 = last + (tall ? 14 : 96)
      g.fillStyle = lite ? '#0b1f15' : '#eef6f0'
      const [hx, hy] = at(s0, 0)
      g.globalAlpha = a
      g.beginPath()
      g.arc(hx, hy, 6 + (o.calm ? 0 : Math.sin(t * 2.2) * 1.4), 0, 7)
      g.fill()
      for (let s = s0 + 20; s < L; s += 17) {
        const [x, y] = at(s, 0)
        g.globalAlpha = a * 0.7 * (1 - (s - s0) / Math.max(1, L - s0))
        g.beginPath()
        g.arc(x, y, 2, 0, 7)
        g.fill()
      }
      g.globalAlpha = 1
    }
  }
  return { draw, get state() { return { acts: visit.acts.map((a) => a.say()), shown: shown.length, grown } } }
}
