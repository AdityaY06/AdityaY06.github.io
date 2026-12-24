import { projects } from '../data/portfolio'

/**
 * One set of threads, three shapes.
 *   0  held    one main line runs through both fists; every project is a branch of it
 *   1  river   the same threads lie across the view behind the work
 *   2  tree    they gather into a trunk and branch
 * Shapes are sampled on the CPU once per resize and blended on the GPU.
 *
 * The held shape follows the same rule as the timeline further down the page:
 *   right hand  public work: the branch leaves the line and comes back to it
 *   left hand   work that only runs on my Mac: the branch leaves and stays open, fraying at the end
 *   dotted      not built: it stops halfway
 * On each side the branches leave the line in the order the projects were started.
 */
export interface Layout {
  viewW: number
  viewH: number
  /** Fists in world units, left then right. */
  fists: [number, number][]
  treeX: number
  narrow: boolean
  /** Room under the hands before the text begins, as a share of the screen height. */
  below: number
}

type V3 = [number, number, number]
/** A point, and how far along its timeline it is: 0 at the fist, 1 at the edge of the screen. */
export type P4 = [number, number, number, number]

export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}
const step = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export interface Branch {
  side: -1 | 1
  /** Height above the fists, as a share of the screen height. */
  lane: number
  /** Where it leaves the main line, and where it returns (0 when it never does). */
  from: number
  back: number
  idea: boolean
  /** Place in the order of starting, on its own hand. */
  rank: number
}
/** Oldest first: over the top, then the inner lanes. The first six in the data file get a label. */
const LANES = [0.385, 0.125, -0.222, -0.1, -0.045]
export const BRANCHES: Branch[] = projects.map((p) => {
  const side = p.state === 'merged' ? 1 : -1
  const rank = projects.filter((q) => (q.state === 'merged') === (p.state === 'merged') && (q.from < p.from || (q.from === p.from && projects.indexOf(q) < projects.indexOf(p)))).length
  const from = 0.05 + rank * 0.055
  return { side, lane: LANES[rank % LANES.length], from, back: side > 0 ? 0.99 - rank * 0.035 : 0, idea: p.state === 'idea', rank }
})
/** Labelled projects in reading order: down the left hand, then down the right. */
export const READING = [-1, 1].flatMap((side) => [0, 1, 2, 3, 4, 5].filter((i) => BRANCHES[i].side === side).sort((a, b) => BRANCHES[b].lane - BRANCHES[a].lane))

/** An idea has one dotted thread and nothing around it yet. */
const REAL = BRANCHES.map((b, i) => (b.idea ? -1 : i)).filter((i) => i >= 0)

export type Kind = 'main' | 'fibre' | 'trunk' | 'twig'
export interface Strand {
  kind: Kind
  /** Project it belongs to, or -1 for the main line. */
  branch: number
  side: -1 | 1
}
/** Which strand belongs to what. The first ten are the projects themselves. */
export function strand(i: number, count: number): Strand {
  const n = BRANCHES.length
  if (i < n) return { kind: 'main', branch: i, side: BRANCHES[i].side }
  const k = (i - n) / (count - n)
  if (k < 0.2) return { kind: 'trunk', branch: -1, side: i % 2 ? 1 : -1 }
  const branch = REAL[i % REAL.length]
  return { kind: k < 0.66 ? 'fibre' : 'twig', branch, side: BRANCHES[branch].side }
}

/** Sideways distance from the main line, as a share of the full lane. */
const lift = (b: Branch, q: number) => {
  // Public work arcs out and home again; the rest swings away and keeps going.
  if (b.back) return Math.pow(Math.sin(Math.PI * Math.max(0, Math.min(1, (q - b.from) / (b.back - b.from)))), 1.25)
  return step(b.from, b.from + 0.46, q) * (1 + 0.12 * step(0.5, 1.15, q))
}

const LOWEST = -Math.min(...LANES)
/** Turns "how far along, how far aside, how deep" into a point. On a phone the lines run upwards. */
function place(q: number, aside: number, z: number, side: number, L: Layout): P4 {
  const f = L.fists[side < 0 ? 0 : 1]
  if (L.narrow) {
    const span = L.viewH * 0.5 - f[1] + 0.3
    // Lanes fold inwards, because outside the fists there is no screen left.
    return [f[0] - side * (0.05 * L.viewW * Math.sin(Math.min(1, q * 1.4) * Math.PI) + Math.abs(aside) * L.viewW * 0.72), f[1] + span * q, z, q]
  }
  const span = L.viewW * 0.5 - Math.abs(f[0])
  if (aside < 0) aside *= Math.min(1, L.below / LOWEST)
  // The main line sags a little between the hand and the edge, like a cord held taut.
  return [f[0] + side * span * q, f[1] + (aside - 0.012 * Math.sin(Math.min(1, q) * Math.PI)) * L.viewH, z, q]
}

export function held(i: number, count: number, u: number, L: Layout): P4 {
  const s = strand(i, count)
  const [h, h2, h3] = [hash(i), hash(i + 51.3), hash(i + 97.9)]
  const b = BRANCHES[s.branch]
  const cord = (q: number) => 0.0035 + 0.0085 * step(0, 0.16, q)

  if (s.kind === 'trunk') {
    // The main line: strands laid round each other like rope.
    const q = u * 1.14
    const a = h * 6.283 + q * 13
    const r = cord(q) * (0.35 + 0.65 * h2)
    return place(q, Math.cos(a) * r, Math.sin(a) * r * L.viewH, s.side, L)
  }
  if (s.kind === 'main') {
    const q = u * (b.idea ? 0.66 : 1.14)
    return place(q, b.lane * lift(b, q), 0.05 + 0.25 * lift(b, q), s.side, L)
  }
  if (s.kind === 'fibre') {
    const q = u * 1.14
    const k = lift(b, q)
    const a = h * 6.283 + q * (7 + h2 * 5)
    // Tight in the hand, loose out on the branch. Open branches fray; merged ones close up again.
    const fray = b.back ? 0 : Math.pow(Math.max(0, q - 0.5), 1.5) * (h3 - 0.5) * 0.42
    const r = cord(q) * 0.7 + (0.016 + 0.016 * h2) * Math.min(1, Math.abs(k))
    return place(q, b.lane * k + Math.cos(a) * r + fray, 0.05 + 0.25 * k + Math.sin(a) * r * L.viewH, s.side, L)
  }
  // A twig: a variant that leaves its branch, reaches outwards and is pruned (see the shader).
  const q0 = 0.3 + h * (b.back ? 0.42 : 0.6)
  const len = (0.12 + 0.3 * h2) * (L.narrow ? 0.8 : 1)
  const out = (hash(i + 7.1) < 0.74 ? 1 : -1) * Math.sign(b.lane)
  const q = q0 + len * u * (0.95 - 0.3 * u * h3)
  const bend = Math.pow(u, 1.5) * len * (0.12 + 0.34 * h3) + Math.sin(u * 5 + h * 6.283) * 0.006 * u
  return place(q, b.lane * lift(b, q0) + out * bend, 0.05 + 0.25 * lift(b, q0) + (h2 - 0.5) * 1.5 * u, s.side, L)
}

export function river(i: number, main: boolean, u: number, L: Layout): V3 {
  const h = hash(i + 7.7)
  const h2 = hash(i + 33.1)
  const h3 = hash(i + 71.9)
  const wide = Math.max(L.viewW, 7) * 1.25
  const x = (u - 0.5) * 2 * wide
  // Two bell curves added together: dense in the middle, loose at the rim.
  const lane = main ? (i - 4.5) * 0.155 : ((h + h2) / 2 - 0.5) * 4.6
  const pinch = 0.3 + 0.7 * Math.pow(Math.abs(Math.sin(u * 3.1 + 0.5)), 1.4)
  return [x, lane * pinch + Math.sin(u * 5.2 + h * 1.4) * 0.34 - 0.15, main ? -0.6 : -4.5 + h3 * 4.6]
}

export function tree(i: number, u: number, L: Layout): V3 {
  const h = hash(i + 15.2)
  const h2 = hash(i + 60.4)
  const h3 = hash(i + 88.8)
  const a = (h - 0.5) * 2
  const split = 0.34 + h2 * 0.12
  const foot = -L.viewH * 0.62
  const top = L.narrow ? 0.1 : -0.35
  if (u < split) {
    const k = u / split
    const r = 0.34 * Math.pow(1 - k, 2.2) + 0.13
    const turn = k * 5 + h3 * 6.283
    return [L.treeX + Math.cos(turn) * r + a * 0.5 * Math.pow(1 - k, 6), foot + (top - foot) * k, Math.sin(turn) * r]
  }
  const k = (u - split) / (1 - split)
  const len = (L.narrow ? 1.7 : 2.35) * (0.62 + h2 * 0.6)
  const ang = a * 1.45
  const curl = Math.sin(k * 3.1 + h3 * 6.283) * 0.1 * k
  return [
    L.treeX + Math.sin(ang) * len * Math.pow(k, 0.85) + Math.cos(h3 * 6.283) * 0.13 * (1 - k) + curl,
    top + Math.cos(ang * 0.82) * len * Math.pow(k, 0.9) * 1.12 - Math.abs(a) * k * k * 0.95 + curl,
    (h3 - 0.5) * 2.4 * k,
  ]
}

/** Centre of the tunnel at a place along the year. The shader has the same line. */
export const bend = (w: number) => [1.5 * Math.sin(w * 0.052), 0.55 * Math.sin(w * 0.037 + 1)] as const

/** Flight: angle on the wall, distance from the middle, and depth. The shader does the winding. */
export function tunnel(i: number, u: number): V3 {
  const [h, h2] = [hash(i + 21.3), hash(i + 44.9)]
  return [h * 6.283, 2.3 + 3.4 * Math.pow(h2, 1.3), 8.5 - 78 * Math.pow(u, 1.55)]
}

/** Point on a project's branch where its label sits. */
export function labelPoint(i: number, L: Layout): P4 {
  const want = L.viewW * 0.378
  for (let u = 0.2; u < 1; u += 0.01) {
    const p = held(i, BRANCHES.length + 1, u, L)
    if (Math.abs(p[0]) >= want) return p
  }
  return held(i, BRANCHES.length + 1, 0.8, L)
}
