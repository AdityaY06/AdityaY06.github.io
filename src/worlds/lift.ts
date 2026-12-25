import { applyXp, liftXp, rankFor, RANKS, STAT_POINTS, xpToNext } from './game'

const PLATES = [25, 20, 15, 10, 5, 2.5]
const BAR = 20
/** Biggest plates first, as in any gym. */
export const load = (kg: number) => {
  let side = (kg - BAR) / 2
  return PLATES.flatMap((p) => {
    const n = Math.floor(side / p + 1e-6)
    side -= n * p
    return Array<number>(n).fill(p)
  })
}

/** A bar you can really load and lift. Heavy bars bend, and every rep is paid by PRIME's own rule. */
export function initLift(o: { calm: boolean; small: boolean; light: () => boolean; onRep: (force: number) => void }) {
  const box = document.getElementById('lift')
  const canvas = box?.querySelector('canvas')
  const go = document.getElementById('lift-go') as HTMLButtonElement | null
  const range = document.getElementById('lift-kg') as HTMLInputElement | null
  if (!box || !canvas || !go || !range) return null
  const [out, sum, say, ladder] = ['lift-out', 'lift-sum', 'lift-say', 'lift-rank'].map((id) => document.getElementById(id)!)
  const g = canvas.getContext('2d')!
  let kg = +range.value
  let [level, xp, str, reps, total] = [1, 0, 12, 0, 0]
  let [y, vy, want, rest, held, sag, flash, ring] = [0, 0, 0, 0, false, 0, 0, 0]
  let up = false
  let plates = load(kg).map((p, i) => ({ p, x: i * 0.02 }))
  const dust: { x: number; y: number; vx: number; vy: number; a: number; r: number }[] = []

  const tell = () => {
    out.textContent = `${kg} kg`
    range.setAttribute('aria-valuetext', `${kg} kilograms`)
    sum.textContent = reps ? `${reps} × ${kg} kg × 0.03 = ${liftXp(reps, kg, str)} XP` : total ? `Level ${level}, ${xp} of ${xpToNext(level)} XP` : 'One rep pays its weight × 0.03'
    ladder.querySelectorAll('li').forEach((l) => l.classList.toggle('on', l.textContent === rankFor(level)))
  }
  const rep = () => {
    reps++
    rest = 0
    flash = 1
    o.onRep(kg / 200)
    if (!o.calm) for (let i = 0; i < 12 + kg / 8; i++) dust.push({ x: (Math.random() - 0.5) * 2, y: 0, vx: (Math.random() - 0.5) * 0.5, vy: Math.random() * 0.5, a: 0.8, r: 1 + Math.random() * 3 })
    tell()
  }
  const log = () => {
    if (!reps) return
    const got = liftXp(reps, kg, str)
    const n = applyXp(level, xp, got)
    total += got
    const was = rankFor(level)
    level = n.level
    xp = n.xp
    str += n.ups * STAT_POINTS
    say.textContent = n.ups ? (rankFor(level) !== was ? `Rank ${rankFor(level)}. Level ${level}, and stronger for it.` : `Level ${level}. ${n.ups * STAT_POINTS} points into strength.`) : `Logged: ${reps} ${reps === 1 ? 'rep' : 'reps'}, ${got} XP. ${xpToNext(level) - xp} to level ${level + 1}.`
    if (n.ups) ring = 1
    document.getElementById('lift')!.dataset.level = String(level)
    reps = 0
    tell()
  }
  range.addEventListener('input', () => {
    if (reps) log()
    kg = +range.value
    const was = plates.map((p) => p.p)
    plates = load(kg).map((p, i) => ({ p, x: was[i] === p ? 0 : 0.5 }))
    tell()
  })
  // One press is one rep; holding keeps the set going.
  const press = () => {
    held = true
    if (o.calm) return rep()
    want = 1
  }
  const release = () => (held = false)
  go.addEventListener('pointerdown', (e) => {
    if (e.button) return
    go.setPointerCapture(e.pointerId)
    press()
  })
  ;['pointerup', 'pointercancel', 'blur'].forEach((n) => go.addEventListener(n, release))
  go.addEventListener('contextmenu', (e) => e.preventDefault())
  go.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault()
      press()
    }
  })
  go.addEventListener('keyup', release)
  // Assistive tools send a click with no pointer and no key before it.
  go.addEventListener('click', (e) => {
    if (e.detail === 0 && !held && want === 0) {
      press()
      release()
    }
  })
  tell()

  function draw(_t: number, dt: number) {
    const d = Math.min(dt, 1 / 30)
    // Heavier bars rise more slowly.
    const pull = 46 - kg * 0.13
    vy += ((want ? 1 : 0) - y) * pull * d * 3 - vy * 9 * d
    y += vy * d
    if (want && y > 0.96 && !up) {
      up = true
      want = 0
      rep()
    }
    if (!want && y < 0.06 && up) {
      up = false
      if (held) want = 1
    }
    if (reps && !held && y < 0.1 && (rest += dt) > 1.1) log()
    if (o.calm && reps && !held && (rest += dt || 0.02) > 1.1) log()
    // The ends lag behind the middle: that is the bend.
    const bend = ((kg - 20) / 180) * (0.055 + Math.max(-0.05, vy * 0.02))
    sag += (bend - sag) * Math.min(1, d * 16)
    flash = Math.max(0, flash - d * 2.4)
    ring = Math.max(0, ring - d * 0.7)

    const dpr = Math.min(devicePixelRatio || 1, 2)
    const [w, h] = [canvas!.clientWidth, canvas!.clientHeight]
    if (canvas!.width !== Math.round(w * dpr) || canvas!.height !== Math.round(h * dpr)) {
      canvas!.width = Math.round(w * dpr)
      canvas!.height = Math.round(h * dpr)
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, w, h)
    const lite = o.light()
    const hue = lite ? '69,96,10' : '183,230,79'
    const S = o.small ? w * 0.47 : Math.min(w * (h < 740 ? 0.18 : 0.25), h * 0.5)
    // In a short window the words reach down to the bar, so it moves over and shrinks.
    const cx = o.small ? w * 0.5 : w * (h < 740 ? 0.515 : 0.452)
    const floor = h * (o.small ? 0.52 : 0.88)
    const R = S * 0.29
    const cy = floor - R - y * h * (o.small ? 0.1 : 0.125)
    const bar = (u: number) => cy + sag * S * (u * u * 1.6 - 0.35)

    // The level is a ring behind the bar.
    const lr = S * 0.62
    const k = xp / xpToNext(level)
    g.lineCap = 'round'
    g.lineWidth = S * 0.018
    g.strokeStyle = `rgba(${hue},.16)`
    g.beginPath()
    g.arc(cx, floor - lr * 0.95, lr, Math.PI * 0.78, Math.PI * 2.22)
    g.stroke()
    const pend = Math.min(1, k + (reps ? liftXp(reps, kg, str) / xpToNext(level) : 0))
    for (const [to, a] of [[pend, 0.45], [k, 1]] as const) {
      if (to <= 0) continue
      g.strokeStyle = `rgba(${hue},${a})`
      g.shadowColor = `rgba(${hue},.9)`
      g.shadowBlur = lite ? 0 : 18
      g.beginPath()
      g.arc(cx, floor - lr * 0.95, lr, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * to))
      g.stroke()
    }
    g.shadowBlur = 0
    if (ring) {
      g.strokeStyle = `rgba(${hue},${ring * 0.8})`
      g.lineWidth = 3 * ring
      g.beginPath()
      g.arc(cx, floor - lr * 0.95, lr * (1 + (1 - ring) * 0.9), 0, 7)
      g.stroke()
    }
    g.textAlign = 'center'
    g.textBaseline = 'alphabetic'
    g.fillStyle = lite ? 'rgba(13,31,22,.92)' : 'rgba(238,245,239,.94)'
    g.font = `800 ${S * 0.42}px Anek, sans-serif`
    g.fillText(String(level), cx, floor - lr * 1.0)
    g.font = `600 ${Math.max(16, S * 0.055)}px Anek, sans-serif`
    g.fillStyle = `rgb(${hue})`
    g.fillText('Level', cx, floor - lr * 1.0 - S * 0.33)

    // Platform and shadow.
    const sh = g.createRadialGradient(cx, floor + 6, 0, cx, floor + 6, S * 1.3)
    sh.addColorStop(0, `rgba(${hue},${0.16 + flash * 0.28})`)
    sh.addColorStop(1, `rgba(${hue},0)`)
    g.save()
    g.translate(0, (floor + 6) * 0.88)
    g.scale(1, 0.12)
    g.fillStyle = sh
    g.fillRect(cx - S * 1.4, floor + 6 - S * 1.4, S * 2.8, S * 2.8)
    g.restore()

    // The bar: one long curve, thick outside the collars.
    const steel = g.createLinearGradient(0, cy - 8, 0, cy + 8)
    steel.addColorStop(0, '#f2f6f1')
    steel.addColorStop(0.45, '#9aa69e')
    steel.addColorStop(1, '#3c4741')
    const span = (a: number, b: number, lw: number) => {
      g.strokeStyle = steel
      g.lineWidth = lw
      g.lineCap = 'butt'
      g.beginPath()
      for (let i = 0; i <= 24; i++) {
        const u = a + ((b - a) * i) / 24
        g.lineTo(cx + u * S, bar(u))
      }
      g.stroke()
    }
    span(-0.66, 0.66, S * 0.018)
    span(-1.02, -0.64, S * 0.034)
    span(0.64, 1.02, S * 0.034)
    // Knurling moves with the light.
    g.fillStyle = `rgba(${hue},.55)`
    for (let i = -11; i <= 11; i++) if (Math.abs(i) > 4) g.fillRect(cx + i * S * 0.03, bar(i * 0.03) - S * 0.007, 1.5, S * 0.014)

    for (const s of [-1, 1]) {
      let u = 0.665
      plates.forEach((p) => {
        p.x += (0 - p.x) * Math.min(1, d * 9)
        const th = { 25: 0.052, 20: 0.045, 15: 0.038, 10: 0.03, 5: 0.022, 2.5: 0.017 }[p.p]!
        const pr = { 25: 1, 20: 1, 15: 0.9, 10: 0.74, 5: 0.54, 2.5: 0.42 }[p.p]! * R
        const px = cx + s * (u + p.x + th / 2) * S
        const py = bar(u + th / 2)
        const pw = th * S
        g.save()
        g.translate(px, py)
        g.rotate(s * sag * 1.5)
        const pg = g.createLinearGradient(0, -pr, 0, pr)
        const hot = p.p >= 20
        pg.addColorStop(0, hot ? `rgb(${hue})` : '#e9efe6')
        pg.addColorStop(0.1, hot ? (lite ? '#54720f' : '#7fa32c') : '#9fb09a')
        pg.addColorStop(0.5, hot ? '#2b3a12' : '#4b5a4c')
        pg.addColorStop(1, '#0b110d')
        g.fillStyle = pg
        g.globalAlpha = 1 - Math.min(1, p.x * 2)
        g.beginPath()
        g.roundRect(-pw / 2, -pr, pw - 1.5, pr * 2, Math.min(5, pw * 0.3))
        g.fill()
        g.fillStyle = 'rgba(255,255,255,.2)'
        g.fillRect(-pw / 2 + 1, -pr * 0.94, 1.4, pr * 1.88)
        g.restore()
        u += th
      })
      g.fillStyle = '#c9d4c8'
      g.fillRect(cx + s * (u + 0.012) * S - S * 0.011, bar(u) - S * 0.032, S * 0.022, S * 0.064)
    }

    // Chalk.
    g.fillStyle = lite ? 'rgba(60,80,40,1)' : 'rgba(225,240,215,1)'
    for (let i = dust.length - 1; i >= 0; i--) {
      const p = dust[i]
      p.x += p.vx * d
      p.y += p.vy * d
      p.vy -= 0.35 * d
      p.a -= d * 0.8
      if (p.a <= 0) {
        dust.splice(i, 1)
        continue
      }
      g.globalAlpha = p.a * 0.5
      g.beginPath()
      g.arc(cx + p.x * S * 0.9, cy - p.y * S * 0.5, p.r, 0, 7)
      g.fill()
    }
    g.globalAlpha = 1
  }
  return { draw, get state() { return { level, xp, reps, total, str, rank: rankFor(level), ranks: RANKS.length } } }
}
