import type { Note } from '../data/notes'

const STOP = new Set('a an the i me my he his him you your we it its is are was were be been do does did done has have had of to in on at for with and or but not so what which who whom whose where when why how can could would should will this that these those there from by as about into any some tell show give please aditya yadav'.split(' '))
/** Words people type for things the notes call something else. */
const ALSO: Record<string, string[]> = { hire: ['internship'], hiring: ['internship'], job: ['internship'], available: ['internship'], email: ['write'], contact: ['write'], reach: ['write'], college: ['school'], university: ['school'], study: ['school', 'year'], studie: ['school', 'year'], live: ['lucknow'], ml: ['machine', 'learning'], js: ['javascript'], ts: ['typescript'], macos: ['mac'], shipped: ['release', 'live'], ship: ['release', 'live'] }
const stem = (w: string) => (w.length > 4 ? w.replace(/(ies)$/, 'y').replace(/(sses)$/, 'ss').replace(/([^s])s$/, '$1') : w)
export const words = (s: string) => (s.toLowerCase().normalize('NFKD').match(/[a-z0-9][a-z0-9+#.]*/g) ?? []).map((w) => stem(w.replace(/\.+$/, '')))

export interface Hit {
  i: number
  score: number
  terms: string[]
}
/** Okapi BM25 with the usual constants: rare words count more, long passages count less. */
export function index(notes: Note[]) {
  const [k1, b] = [1.2, 0.75]
  const docs = notes.map((n) => words(n.text))
  const avg = docs.reduce((s, d) => s + d.length, 0) / docs.length
  const df = new Map<string, number>()
  docs.forEach((d) => new Set(d).forEach((w) => df.set(w, (df.get(w) ?? 0) + 1)))
  return (question: string): Hit[] => {
    const q = [...new Set(words(question).filter((w) => !STOP.has(w)).flatMap((w) => [w, ...(ALSO[w] ?? [])]))].filter((w) => df.has(w))
    return docs
      .map((d, i) => {
        let score = 0
        const terms: string[] = []
        for (const w of q) {
          const f = d.filter((x) => x === w).length
          if (!f) continue
          terms.push(w)
          const idf = Math.log(1 + (docs.length - df.get(w)! + 0.5) / (df.get(w)! + 0.5))
          score += (idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.length) / avg))
        }
        return { i, score, terms }
      })
      .filter((h) => h.score > 0)
      .sort((x, y) => y.score - x.score)
  }
}
