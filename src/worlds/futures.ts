/**
 * A small version of Mirror's simulator: one student, one goal, one plan, 48 months, 5,000 lives.
 * The monthly rules and every constant in EST come from Mirror's own engine (public/engine/loom.js).
 * What is simpler here: one skill instead of twelve and one door instead of fourteen, and the
 * student is invented. Luck is a fixed table, so two plans meet exactly the same luck and the
 * difference between them is the plan.
 */
export const LIVES = 5000
export const MONTHS = 48

const EST = { useful: 34, limit: 32, exam: 0.5, tire: 0.35, heal: 0.14, slump: 0.05, spread: 0.32, will: 0.17, longer: 1.6, day: 0.35, you: 0.6, wave: 0.35, people: 0.45, focus: 0.5, committed: 0.82, take: 0.06 }
/** The invented student: hours a week they plan, how many of those they keep, and what the goal takes. */
const STUDENT = { hours: 14, keep: 0.6, need: 540 }

export const SWITCHES = {
  keep: 'Keep the hours you planned',
  hour: 'One more hour a day',
  commit: 'One goal for your hours',
  talk: 'One real conversation a week',
} as const
export type Switch = keyof typeof SWITCHES
export type Plan = Partial<Record<Switch, boolean>>

const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
/** One number from 0 to 1 for (life, month, purpose), always the same one. */
const dice = (i: number, m: number, s: number) => {
  let x = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(m + 7, 0x85ebca77) ^ Math.imul(s + 3, 0xc2b2ae3d) ^ 20261
  x = Math.imul(x ^ (x >>> 16), 0x21f0aaad)
  x = Math.imul(x ^ (x >>> 15), 0x735a2d97)
  return ((x ^ (x >>> 15)) >>> 0) / 4294967296
}
/** Bell-shaped luck, never further out than 2.6. */
const bell = (i: number, m: number, s: number) => clamp(Math.sqrt(-2 * Math.log(1 - dice(i, m, s) * 0.999999)) * Math.cos(6.283185 * dice(i, m, s + 500)), -2.6, 2.6)

export interface Futures {
  /** How far each life is, month by month: 0 to 0.92 on the way, 1 once through the door. */
  way: Float32Array
  /** Month in which each life got there, or 255. */
  won: Uint8Array
  /** How many are through the door by each month. */
  by: Uint32Array
  in100: number
}

export function futures(plan: Plan): Futures {
  const W = MONTHS + 1
  const way = new Float32Array(LIVES * W)
  const won = new Uint8Array(LIVES).fill(255)
  const by = new Uint32Array(W)
  const planned = STUDENT.hours + (plan.hour ? 7 : 0)
  const keep = plan.keep ? 0.8 : STUDENT.keep
  const focus = plan.commit ? EST.committed : EST.focus
  const limit = EST.limit
  const heal = EST.heal
  const need = STUDENT.need * EST.longer
  for (let i = 0; i < LIVES; i++) {
    const talent = Math.exp(EST.spread * bell(i, 0, 1))
    const will = bell(i, 0, 2)
    const you = bell(i, 0, 7)
    let market = bell(i, 0, 3) * 0.6
    let [mom, tired, net, slump, sum] = [0.6, 0, 0, 0, 0]
    for (let m = 0; m < W; m++) {
      const cal = ((6 + m) % 12) + 1
      const exam = cal === 12 || cal === 1 || cal === 5 || cal === 6
      if (m && cal === 1) market = market * 0.55 + bell(i, m, 3) * 0.6
      if (slump) slump--
      else if (dice(i, m, 4) < EST.slump) slump = 2
      let h = planned * clamp(keep + EST.will * will, 0.05, 1) * (0.6 + 0.4 * mom) * (exam ? EST.exam : 1)
      if (slump) h = Math.min(h, limit) * 0.35
      if (plan.talk) {
        net += 0.022
        h = Math.max(0, h - 1)
      }
      const over = h / limit
      tired = clamp(tired + (over > 1 ? EST.tire * (over - 1) + 0.03 : -heal), 0, 1.4)
      if (tired > 1) {
        slump = 3
        tired = 0.45
        mom *= 0.4
      }
      mom += ((h > 6 ? 0.98 : 0.4) - mom) * 0.25
      const full = h <= limit ? h : Math.max(limit * 0.3, limit + (h - limit) * Math.max(-0.5, 1 - 0.5 * over))
      sum += EST.useful * (1 - Math.exp(-full / EST.useful)) * (1 - 0.55 * Math.min(1, tired)) * 4.33 * talent * focus * (m ? 1 : 0.25)
      const cov = Math.min(1, sum / need)
      if (won[i] === 255 && cov >= 0.72) {
        const s = (cov - 0.5) * 2
        const power = Math.exp(EST.day * bell(i, m, 80) + EST.you * you + EST.wave * market + EST.people * Math.min(1, net)) * s * s
        if (dice(i, m, 120) < 1 - (1 - EST.take) ** power) won[i] = m
      }
      const p = won[i] <= m ? 1 : 0.92 * cov
      way[i * W + m] = p
      if (p === 1) by[m]++
    }
  }
  return { way, won, by, in100: Math.round((by[MONTHS] / LIVES) * 100) }
}
