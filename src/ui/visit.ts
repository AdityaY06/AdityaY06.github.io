/**
 * What this visitor did, in order. Kept in memory only: nothing is stored or sent,
 * and closing the tab forgets it. The page draws it back to them near the end.
 */
export interface Act { key: string; at: number; say: () => string }

const acts: Act[] = []
let changed = () => {}
export const visit = { acts, onChange: (f: () => void) => (changed = f) }

/** Doing the same thing again updates its line instead of adding one. */
export function did(key: string, say: string | (() => string)) {
  const text = typeof say === 'string' ? () => say : say
  const old = acts.find((a) => a.key === key)
  if (old) old.say = text
  else acts.push({ key, at: performance.now(), say: text })
  changed()
}

const text = (s: string) => document.querySelector(s)?.textContent?.trim() ?? ''
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)

/** Listens from the outside, so the live screens know nothing about it. */
export function initVisit() {
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    const at = (s: string) => t.closest<HTMLElement>(s)
    const ask = at('[data-ask]')
    const open = at('[data-open]')
    if (ask) did('ask', `Asked “${cut(ask.dataset.ask!, 44)}”`)
    else if (at('[data-switch]')) {
      requestAnimationFrame(() => {
        const n = document.querySelectorAll('[data-switch][aria-pressed=true]').length
        did('fates', () => (n ? `Changed ${n === 1 ? 'one habit' : `${n} habits`}: ${text('#fates-n')} in 100 futures get there` : 'Changed a life, then changed it back'))
      })
    } else if (at('#lift-go')) did('lift', () => {
      const level = Number(document.getElementById('lift')?.dataset.level ?? 1)
      return `Lifted ${text('#lift-out')}${level > 1 ? ` and reached level ${level}` : ''}`
    })
    else if (open) did(`read-${open.dataset.open}`, `Read the story of ${text(`#${open.dataset.open} h3`) || 'a project'}`)
    else if (at('#sound')) did('sound', 'Turned the threads into strings')
    else if (at('#theme')) did('theme', () => (document.documentElement.dataset.theme === 'light' ? 'Turned the lights on' : 'Turned the lights off'))
    else if (at('.brew button, #opticcue a[href*="releases"]')) did('take', 'Took OpticCue with you')
    else if (at('#fork button')) did('fork', 'Tried to fool HireTrack')
    else if (at('.hero') && !at('a, button, .pitch')) did('flood', 'Let the other Aditya out')
  })
  document.addEventListener('submit', (e) => {
    const q = (e.target as HTMLElement).querySelector<HTMLInputElement>('#ask-in')?.value.trim()
    if (q) did('ask', `Asked “${cut(q, 44)}”`)
  })
  document.addEventListener('input', (e) => (e.target as HTMLElement).id === 'fork-in' && did('fork', 'Rewrote a résumé line for HireTrack'))
}
