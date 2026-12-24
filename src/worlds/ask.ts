import { NOTES } from '../data/notes'
import { index, words, type Hit } from './bm25'

/**
 * OpticCue's first half, on this page: a wall of everything the site says, a glass that reads
 * whatever it is held over, and a search that finds the passage that answers.
 */
export function initAsk(o: { calm: boolean; small: boolean; light: () => boolean; onFind: () => void }) {
  const box = document.getElementById('ask')
  const canvas = box?.querySelector('canvas')
  const form = box?.querySelector('form')
  const input = document.getElementById('ask-in') as HTMLInputElement | null
  const out = document.getElementById('ask-out')
  if (!box || !canvas || !form || !input || !out) return null
  const g = canvas.getContext('2d')!
  const search = index(NOTES)
  let hits: Hit[] = []
  let scan = 9
  const heat = new Float32Array(NOTES.length)

  const answer = () => {
    out.replaceChildren()
    const top = hits[0]
    const p = document.createElement('p')
    if (!top) {
      p.textContent = 'Nothing on this site says anything about that.'
      out.append(p)
      return
    }
    const n = NOTES[top.i]
    // Only text nodes and <mark>: whatever was typed is never written into the page.
    n.text.split(/(\s+)/).forEach((w) => {
      const hit = words(w).some((x) => top.terms.includes(x))
      p.append(hit ? Object.assign(document.createElement('mark'), { textContent: w }) : w)
    })
    const from = document.createElement('p')
    from.className = 'from'
    const a = Object.assign(document.createElement('a'), { href: `#${n.id}`, textContent: n.from })
    from.append('From ', a, `. Best of ${hits.length} ${hits.length === 1 ? 'match' : 'matches'} in ${NOTES.length} passages.`)
    out.append(p, from)
  }
  const ask = (q: string) => {
    if (!q.trim()) return
    hits = search(q)
    scan = o.calm ? 1 : 0
    // The answer waits for the beam to pass.
    setTimeout(answer, o.calm ? 0 : 620)
    o.onFind()
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    ask(input.value)
  })
  box.querySelectorAll<HTMLButtonElement>('[data-ask]').forEach((b) =>
    b.addEventListener('click', () => {
      input.value = b.dataset.ask!
      ask(input.value)
    }),
  )

  // The wall is painted once dim and once bright; the glass shows a piece of the bright one.
  let dim: HTMLCanvasElement | null = null
  let lit: HTMLCanvasElement | null = null
  let spots: { i: number; x: number; y: number; w: number }[] = []
  let [W, H, rowH, lite] = [0, 0, 0, false]
  const paint = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2)
    W = canvas.clientWidth
    H = canvas.clientHeight
    lite = o.light()
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    const size = o.small ? 17 : 22
    rowH = size * 1.72
    const make = () => {
      const c = document.createElement('canvas')
      c.width = canvas.width
      c.height = canvas.height
      const x = c.getContext('2d')!
      x.scale(dpr, dpr)
      x.font = `500 ${size}px Anek, sans-serif`
      x.textBaseline = 'middle'
      return [c, x] as const
    }
    const [a, x] = make()
    const [b, z] = make()
    x.fillStyle = lite ? 'rgba(13,42,27,.3)' : 'rgba(120,235,175,.34)'
    z.fillStyle = lite ? '#08653c' : '#dcffe9'
    spots = []
    // Passages run on like threads, row after row, until the wall is full.
    let n = 0
    for (let r = 0; r * rowH < H + rowH; r++) {
      const y = rowH * (r + 0.5)
      let px = -((r * 137) % 420)
      while (px < W) {
        const i = n % NOTES.length
        const t = NOTES[i].text
        const w = x.measureText(t).width
        if (px + w > 0) {
          x.fillText(t, px, y)
          z.fillText(t, px, y)
          spots.push({ i, x: px, y, w })
        }
        n++
        px += w + 46
      }
    }
    dim = a
    lit = b
  }
  // Nobody has asked yet: it asks itself one question, once.
  let idle = 0
  let mine = true
  const hands = () => {
    mine = false
    out.setAttribute('role', 'status')
  }
  box.addEventListener('pointerdown', hands)
  box.addEventListener('focusin', hands)
  const cur = { x: 0, y: 0, on: 0, to: 0, sx: 0, sy: 0, seen: false }
  box.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect()
    cur.x = e.clientX - r.left
    cur.y = e.clientY - r.top
    cur.seen = true
    cur.to = (e.target as HTMLElement).closest('.panel, .tell a, .tell button') ? 0 : 1
  }, { passive: true })
  box.addEventListener('pointerleave', () => (cur.to = 0))
  void document.fonts.ready.then(() => (dim = null))

  function draw(t: number, dt: number) {
    if (!dim || canvas!.clientWidth !== W || canvas!.clientHeight !== H || lite !== o.light()) paint()
    const dpr = canvas!.width / W
    if (mine && (idle += dt) > 1.3) {
      mine = false
      out!.removeAttribute('role')
      input!.value = box!.querySelector<HTMLElement>('[data-ask]')!.dataset.ask!
      ask(input!.value)
      setTimeout(() => out!.setAttribute('role', 'status'), 1200)
    }
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, canvas!.width, canvas!.height)
    g.drawImage(dim!, 0, 0)
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    const hue = lite ? '8,101,60' : '52,224,142'

    // A beam reads the wall from top to bottom; what matches keeps glowing.
    scan += dt / 0.95
    const beam = scan * H * 1.08
    const best = hits[0]?.score ?? 1
    for (const h of hits) if (scan > 0) heat[h.i] = Math.max(heat[h.i], 0)
    for (let i = 0; i < heat.length; i++) {
      const h = hits.find((x) => x.i === i)
      heat[i] += ((h ? 0.25 + 0.75 * (h.score / best) ** 2 : 0) - heat[i]) * Math.min(1, dt * (h ? 14 : 5))
    }
    g.font = `500 ${rowH / 1.72}px Anek, sans-serif`
    g.textBaseline = 'middle'
    for (const s of spots) {
      if (heat[s.i] < 0.02 || s.y > beam) continue
      const a = heat[s.i] * (0.8 + 0.2 * Math.sin(t * 2 + s.y))
      g.fillStyle = `rgba(${hue},${a * 0.16})`
      g.fillRect(s.x - 8, s.y - rowH * 0.44, s.w + 16, rowH * 0.86)
      g.fillStyle = lite ? `rgba(8,60,36,${a})` : `rgba(214,255,232,${a})`
      g.fillText(NOTES[s.i].text, s.x, s.y)
    }
    if (scan < 1.1) {
      const l = g.createLinearGradient(0, beam - 130, 0, beam)
      l.addColorStop(0, `rgba(${hue},0)`)
      l.addColorStop(1, `rgba(${hue},.3)`)
      g.fillStyle = l
      g.fillRect(0, beam - 130, W, 130)
      g.fillStyle = `rgba(${hue},1)`
      g.fillRect(0, beam - 1.5, W, 3)
    }

    // The glass. Until somebody holds it, it wanders over the wall by itself.
    if (!cur.seen && !o.calm) {
      cur.x = W * (0.42 + 0.26 * Math.sin(t * 0.31))
      cur.y = H * (o.small ? 0.2 + 0.07 * Math.sin(t * 0.5) : 0.3 + 0.17 * Math.sin(t * 0.47 + 1))
      cur.to = 1
    }
    const f = 1 - Math.exp(-dt * 11)
    if (!cur.sx) [cur.sx, cur.sy] = [cur.x, cur.y]
    cur.sx += (cur.x - cur.sx) * f
    cur.sy += (cur.y - cur.sy) * f
    cur.on += (cur.to - cur.on) * Math.min(1, dt * 8)
    const R = (o.small ? 62 : 112) * cur.on
    if (R < 2 || !lit) return
    const zoom = 1.5
    g.save()
    g.beginPath()
    g.arc(cur.sx, cur.sy, R, 0, 7)
    g.clip()
    g.fillStyle = lite ? '#f8f9f1' : '#07120c'
    g.fillRect(cur.sx - R, cur.sy - R, R * 2, R * 2)
    g.translate(cur.sx, cur.sy)
    g.scale(zoom, zoom)
    g.translate(-cur.sx, -cur.sy)
    g.drawImage(lit, 0, 0, W, H)
    g.restore()
    const rim = g.createRadialGradient(cur.sx, cur.sy, R * 0.72, cur.sx, cur.sy, R)
    rim.addColorStop(0, `rgba(${hue},0)`)
    rim.addColorStop(1, `rgba(${hue},.34)`)
    g.fillStyle = rim
    g.beginPath()
    g.arc(cur.sx, cur.sy, R, 0, 7)
    g.fill()
    g.strokeStyle = `rgb(${hue})`
    g.lineWidth = 3
    g.stroke()
  }
  return { draw, ask, get state() { return { hits: hits.length, scan } } }
}
