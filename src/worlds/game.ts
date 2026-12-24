/** PRIME's own rules, copied from its public repository (src/lib/game.ts). */
export const RANKS = [['F', 1], ['E', 5], ['D', 10], ['C', 18], ['B', 28], ['A', 40], ['S', 60]] as const
export const rankFor = (level: number) => RANKS.filter(([, min]) => level >= min).at(-1)![0]
export const xpToNext = (level: number) => 80 + (level - 1) * 45
export function applyXp(level: number, xp: number, amount: number) {
  let lvl = level
  let cur = xp + amount
  let ups = 0
  while (cur >= xpToNext(lvl)) {
    cur -= xpToNext(lvl)
    lvl++
    ups++
  }
  return { level: lvl, xp: cur, ups }
}
/** A weighted lift: sets x reps x kilos x 0.03, a little more for a stronger lifter. */
export const liftXp = (reps: number, kg: number, str = 12, endur = 12) => Math.max(1, Math.round(reps * kg * 0.03 * (1 + (str - 12) * 0.006) * (1 + (endur - 12) * 0.004)))
export const STAT_POINTS = 3
