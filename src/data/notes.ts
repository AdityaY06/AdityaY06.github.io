import { marks, person, projects, skills } from './portfolio'

/** Everything this site says, cut into passages. It is the "own notes" that the OpticCue demo searches. */
export interface Note {
  from: string
  /** Section of the page the passage belongs to. */
  id: string
  text: string
}
const nameOf = (id: string) => projects.find((p) => p.id === id)!.thread
const list = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`)

export const NOTES: Note[] = [
  { from: 'Contact', id: 'contact', text: `${person.open}. Write to me at ${person.email}.` },
  { from: 'Contact', id: 'contact', text: `My profiles are ${list(['GitHub', ...person.profiles.filter((p) => p.href).map((p) => p.label)])}: ${[person.github, ...person.profiles.filter((p) => p.href).map((p) => p.href)].map((h) => h.replace(/^https:\/\/(www\.)?/, '')).join(' and ')}.` },
  { from: 'About', id: 'about', text: 'I am from Lucknow and in my first year of computer science, AI and machine learning, at upGrad School of Technology in Tumakuru, near Bengaluru.' },
  { from: 'About', id: 'about', text: 'I have competed in the ICPC preliminary round with Team DoomsDay, and pitched Interview Guard at The Next Bet with The Glitch co.' },
  { from: 'About', id: 'about', text: person.intro[0] },
  ...marks.map((m) => ({ from: 'Marks', id: 'about', text: `${m.what}: ${m.value}${m.of}.` })),
  ...projects.flatMap((p) => [
    { from: p.name, id: p.id, text: `${p.name}: ${p.line}` },
    ...p.body.flatMap((b) => b.split(/(?<=[.!?”]) (?=[A-Z])/)).map((text) => ({ from: p.name, id: p.id, text })),
    { from: p.name, id: p.id, text: `${p.name} status: ${p.status}` },
  ]),
  ...skills.flatMap((g) => g.items).map((s) => ({ from: 'Skills', id: 'skills', text: `I used ${s.name} in ${list(s.in.map(nameOf))}.` })),
]
