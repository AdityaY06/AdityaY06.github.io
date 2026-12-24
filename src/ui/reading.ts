import { accepted, evidence, keywords } from './evidence'

const WHY = { negated: 'the sentence says no', mention_only: 'only a plan', ambiguous: 'too vague to count', practical_experience: '' } as const

export const FIRST_LINE = 'I have never used Docker, but I built two APIs with FastAPI and Python.'

/** Both readings of one sentence, as list items. Only known skill names are ever written out. */
export function forkResult(text: string) {
  const found = evidence(text)
  const plain = keywords(text)
  const good = accepted(found)
  const chip = (n: string, why = '') => `<li data-s="${n}"${why ? ' class="cut"' : ''}>${why ? `<s>${n}</s> <small>${why}</small>` : n}</li>`
  const out = plain.filter((n) => !good.includes(n))
  const why = (n: string) => WHY[found.find((f) => f.skill === n)!.label]
  const none = '<li class="none">Nothing</li>'
  let say = 'No skill it knows in there. Try naming a language or a tool.'
  if (/\bwish(?:ed)?\b/i.test(text) && good.length) say = 'Fooled. A wish is not experience, and this is the one kind of mistake it still made on the 14 unseen examples.'
  else if (out.length) say = `Keyword search counts\u00a0${plain.length}. HireTrack keeps\u00a0${good.length}.`
  else if (plain.length) say = 'Both agree on this one.'
  return { left: plain.map((n) => chip(n)).join('') || none, right: [...good.map((n) => chip(n)), ...out.map((n) => chip(n, why(n)))].join('') || none, say }
}
