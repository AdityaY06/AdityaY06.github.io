import * as THREE from 'three'
import { PAST, airF, armour, hall, helmF, helmV, quad, sitter, threadF, threadV, throne } from './shaders'

export interface Point { x: number; y: number; visibility?: number }
type V = [number, number]
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x)

/** Where things are inside the prop pictures, as a share of the picture. */
export const PROPS = {
  throne: { ratio: 2121 / 1530, shoulder: [0.496, 0.332] as V, wide: 0.153 },
  helm: { ratio: 955 / 1100, eyes: [0.502, 0.735] as V, scale: 2.86 },
  armour: { ratio: 1100 / 1200, shoulder: [0.495, 0.185] as V, wide: 0.64 },
}

/** Steady when you hold still, quick when you move: the usual cure for a trembling tracker. */
class Steady {
  private x = NaN
  private v = 0
  constructor(private slow = 1.6, private quick = 0.05) {}
  next(x: number, dt: number) {
    if (Number.isNaN(this.x)) return (this.x = x)
    const a = (hz: number) => 1 / (1 + 1 / (2 * Math.PI * hz * Math.max(dt, 0.004)))
    this.v = mix(this.v, (x - this.x) / Math.max(dt, 0.004), a(1))
    return (this.x = mix(this.x, x, a(this.slow + this.quick * Math.abs(this.v))))
  }
}

/** The throne room: takes tracked frames, draws the visitor as its king. */
export class Room {
  readonly renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private cam = new THREE.Camera()
  private t0 = performance.now()
  private last = 0
  private raf = 0
  private W = 1
  private H = 1
  private frame = new THREE.CanvasTexture(document.createElement('canvas'))
  private mask = new THREE.CanvasTexture(document.createElement('canvas'))
  private pts: Point[] | null = null
  private seen = 0
  private steady = Array.from({ length: 66 }, () => new Steady())
  private head = [new Steady(1.2, 0.02), new Steady(1.4, 1.4), new Steady(1.4, 1.4), new Steady(1.8, 1.6)]
  private fit = { s: 0, ox: 0, oy: 0 }
  private past = Array.from({ length: PAST * 2 }, () => new THREE.Vector2())
  private on: V = [0, 0]
  private far = { charge: 0, armed: 0, apart: 0 }
  power = 0
  charge = 0
  bursts = 0
  private flash = 0
  private wave = 0
  private u = {
    uRes: { value: new THREE.Vector2(1, 1) }, uMid: { value: new THREE.Vector2() }, uTime: { value: 0 }, uPower: { value: 0 }, uWave: { value: 0 },
    uHands: { value: new THREE.Vector2() }, uHead: { value: new THREE.Vector4(0, 0, 1, 0) }, uLook: { value: new THREE.Vector2() }, uFlip: { value: 1 }, uUnit: { value: 100 },
    uFrame: { value: this.frame as THREE.Texture }, uMask: { value: this.mask as THREE.Texture }, uTexel: { value: new THREE.Vector2() },
  }
  private parts: Record<'hall' | 'throne' | 'sitter' | 'armour' | 'helm' | 'halo' | 'line' | 'air', THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>>
  mirrored = true
  dressed = true
  onBurst = () => {}
  onFrame: (() => void) | null = null

  constructor(private canvas: HTMLCanvasElement, tex: { throne: THREE.Texture; helm: THREE.Texture; armour: THREE.Texture | null }, private opt: { calm: boolean; small: boolean }) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, opt.small ? 2 : 1.75))
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    this.renderer.sortObjects = true
    const flat = new THREE.PlaneGeometry(1, 1)
    const over = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const
    const add = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const
    this.frame.flipY = this.mask.flipY = false
    let order = 0
    const part = (geo: THREE.BufferGeometry, vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>, blend: object) => {
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms: { ...this.u, ...uniforms }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, ...blend }))
      m.frustumCulled = false
      m.renderOrder = order++
      this.scene.add(m)
      return m
    }
    const box = () => ({ uAt: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2() }, uTurn: { value: 0 } })
    const P = PROPS
    const strands = (soft: number, wide: number) => part(ribbons(opt.small ? 11 : 18), threadV, threadF, { uPast: { value: this.past }, uLink: { value: 0 }, uWide: { value: wide }, uSoft: { value: soft } }, add)
    this.parts = {
      hall: part(flat, quad, hall, box(), over),
      throne: part(flat, quad, throne, { ...box(), uMap: { value: tex.throne } }, over),
      sitter: part(flat, quad, sitter, { ...box(), uHelm: { value: 1 } }, over),
      armour: part(flat, quad, armour, { ...box(), uMap: { value: tex.armour }, uVid: { value: new THREE.Vector4() }, uR: { value: 20 }, uArm: { value: Array.from({ length: 6 }, () => new THREE.Vector2()) }, uOn: { value: new THREE.Vector2() } }, over),
      helm: part(new THREE.PlaneGeometry(1, 1, 60, 60), helmV, helmF, { uMap: { value: tex.helm }, uAnchor: { value: new THREE.Vector2(...P.helm.eyes) }, uScale: { value: P.helm.scale }, uAspect: { value: P.helm.ratio }, uShow: { value: 0 } }, over),
      halo: strands(1, 11),
      line: strands(0, 1.35),
      air: part(flat, quad, airF, { ...box(), uA: { value: this.past[0] }, uB: { value: this.past[PAST] }, uCharge: { value: 0 }, uFlash: { value: 0 } }, over),
    }
    if (!tex.armour) this.parts.armour.visible = false
    this.resize()
  }

  resize = () => {
    this.W = this.canvas.clientWidth || innerWidth
    this.H = this.canvas.clientHeight || innerHeight
    this.renderer.setSize(this.W, this.H, false)
    this.u.uRes.value.set(this.W, this.H)
    this.fit.s = 0
  }

  /** One tracked frame. The picture and its cut-out are stored together, so they never drift apart. */
  see(image: CanvasImageSource & { width: number; height: number }, cut: CanvasImageSource & { width: number; height: number }, pts: Point[] | null) {
    const put = (t: THREE.CanvasTexture, src: CanvasImageSource, w: number, h: number) => {
      const c = t.image as HTMLCanvasElement
      if (c.width !== w || c.height !== h) {
        c.width = w
        c.height = h
        t.dispose()
      }
      const g = c.getContext('2d')!
      g.clearRect(0, 0, w, h)
      g.drawImage(src, 0, 0, w, h)
      t.needsUpdate = true
    }
    put(this.frame, image, image.width, image.height)
    put(this.mask, cut, Math.round(image.width / 2), Math.round(image.height / 2))
    const now = performance.now()
    if (pts) {
      const dt = this.seen ? Math.min(0.2, (now - this.seen) / 1000) : 0.033
      this.pts = pts.map((p, i) => ({ x: this.steady[i * 2].next(p.x, dt), y: this.steady[i * 2 + 1].next(p.y, dt), visibility: p.visibility }))
      this.seen = now
    }
    this.fresh = true
  }
  private fresh = false
  /** Anyone in the chair? */
  get here() { return !!this.pts && (this.hold || performance.now() - this.seen < 700) }
  /** A photo stays put: nothing new will arrive to refresh it. */
  hold = false
  get hands(): V { return this.on }

  start() {
    this.last = performance.now()
    const loop = (t: number) => {
      this.raf = requestAnimationFrame(loop)
      this.draw(t)
    }
    this.raf = requestAnimationFrame(loop)
  }

  draw(t: number) {
    const dt = clamp((t - this.last) / 1000, 0, 0.05)
    this.last = t
    const { W, H, u, parts: P } = this
    u.uTime.value = ((t - this.t0) / 1000) * (this.opt.calm ? 0.25 : 1)
    u.uFlip.value = this.mirrored ? 1 : -1
    const img = this.frame.image as HTMLCanvasElement
    const [vw, vh] = [img.width || 1, img.height || 1]
    u.uTexel.value.set(1 / vw, 1 / vh)
    P.hall.material.uniforms.uAt.value.set(W / 2, H / 2)
    P.hall.material.uniforms.uSize.value.set(W, H)
    P.air.material.uniforms.uAt.value.set(W / 2, H / 2)
    P.air.material.uniforms.uSize.value.set(W, H)

    const p = this.pts
    const f = this.mirrored ? -1 : 1
    let unit = Math.min(H * 0.345, W * (W < H ? 0.52 : 0.42))
    let mid: V = [W / 2, H * 0.62]
    if (p) {
      // The room is built round the shoulders: they always get the same width on screen.
      const [l, r] = [p[11], p[12]]
      const sw = Math.max(Math.hypot((l.x - r.x) * vw, (l.y - r.y) * vh), Math.hypot((p[7].x - p[8].x) * vw, (p[7].y - p[8].y) * vh) * 1.9, vw * 0.05)
      const s = clamp(unit / sw, (H * 0.5) / vh, (H * 3) / vh)
      const mx = (l.x + r.x) / 2 - 0.5
      const my = 1 - (l.y + r.y) / 2
      const ox = W / 2 - f * mx * vw * s
      // Sit low enough for the horns, and never show where the camera picture ends.
      const oy = Math.max(0, H * (W < H ? 0.5 : 0.56) - (H - my * vh * s))
      const k = this.fit.s ? 1 - Math.exp(-dt * 1.7) : 1
      this.fit = { s: mix(this.fit.s || s, s, k), ox: mix(this.fit.s ? this.fit.ox : ox, ox, k), oy: mix(this.fit.s ? this.fit.oy : oy, oy, k) }
    }
    const { s, ox, oy } = this.fit
    const at = (q: Point): V => [ox + f * (q.x - 0.5) * vw * s, H - (1 - q.y) * vh * s + oy]
    const vid: [number, number, number, number] = [ox, H - (vh * s) / 2 + oy, vw * s, vh * s]
    P.sitter.material.uniforms.uAt.value.set(vid[0], vid[1])
    P.sitter.material.uniforms.uSize.value.set(vid[2], vid[3])
    const show = this.here
    P.sitter.visible = !!p
    const fade = (P.helm.material.uniforms.uShow.value = clamp(P.helm.material.uniforms.uShow.value + (show && this.dressed ? dt : -dt) * 3, 0, 1))
    P.helm.visible = fade > 0.01
    P.sitter.material.uniforms.uHelm.value = fade
    P.armour.visible = !!P.armour.material.uniforms.uMap.value && this.dressed && !!p

    if (p) {
      // Screen left and screen right, whichever way the picture is turned.
      const [A, B] = [at(p[11]), at(p[12])].sort((a, b) => a[0] - b[0])
      mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]
      unit = Math.max(Math.hypot(A[0] - B[0], A[1] - B[1]), Math.min(H * 0.18, W * 0.26))
      const tilt = Math.atan2(B[1] - A[1], B[0] - A[0])
      const [el, er] = [at(p[7]), at(p[8])].sort((a, b) => a[0] - b[0])
      const [yl, yr] = [at(p[2]), at(p[5])].sort((a, b) => a[0] - b[0])
      const [ml, mr] = [at(p[9]), at(p[10])]
      const eye: V = [(yl[0] + yr[0]) / 2, (yl[1] + yr[1]) / 2]
      const nose = at(p[0])
      const ears: V = [(el[0] + er[0]) / 2, (el[1] + er[1]) / 2]
      const ear = Math.max(Math.hypot(er[0] - el[0], er[1] - el[1]), 1)
      const face = Math.hypot(eye[0] - (ml[0] + mr[0]) / 2, eye[1] - (ml[1] + mr[1]) / 2)
      const step = this.fresh ? 0.033 : 0.0005
      const size = this.head[0].next(Math.max(ear, face * 2.05), step)
      const yaw = this.head[1].next(clamp(Math.atan((1.35 * (nose[0] - ears[0])) / ear), -0.75, 0.75), step)
      const pitch = this.head[2].next(clamp((nose[1] - ears[1]) / size - 0.14, -0.4, 0.4) * 0.9, step)
      const roll = this.head[3].next(Math.atan2(yr[1] - yl[1], yr[0] - yl[0]), step)
      u.uHead.value.set(mix(eye[0], ears[0], 0.75), eye[1], size, roll)
      u.uLook.value.set(yaw, pitch)

      const T = PROPS.throne
      const w = (unit * 0.94) / T.wide
      const tu = P.throne.material.uniforms
      const k = tu.uSize.value.x ? 1 - Math.exp(-dt * 1.4) : 1
      const h = w / T.ratio
      tu.uSize.value.set(mix(tu.uSize.value.x || w, w, k), mix(tu.uSize.value.y || h, h, k))
      const want: V = [mid[0] - (T.shoulder[0] - 0.5) * w, mid[1] - (T.shoulder[1] - 0.5) * h]
      tu.uAt.value.set(mix(tu.uAt.value.x || want[0], want[0], k), mix(tu.uAt.value.y || want[1], want[1], k))

      const G = PROPS.armour
      const aw = unit / G.wide
      const ah = aw / G.ratio
      const [dx, dy] = [(0.5 - G.shoulder[0]) * aw, (0.5 - G.shoulder[1]) * ah]
      const au = P.armour.material.uniforms
      au.uTurn.value = tilt
      au.uAt.value.set(mid[0] + dx * Math.cos(tilt) - dy * Math.sin(tilt), mid[1] + dx * Math.sin(tilt) + dy * Math.cos(tilt))
      au.uSize.value.set(aw, ah)
      au.uVid.value.set(...vid)
      au.uR.value = unit * 0.2

      // Arms: elbow, wrist, fist. The fist is the middle of the knuckles.
      const arms = [[13, 15, 17, 19, 21], [14, 16, 18, 20, 22]].map((a) => {
        const knuckle = (n: number): V => at(p[a[n]])
        const [i, j, q, w2] = [knuckle(2), knuckle(3), knuckle(4), knuckle(1)]
        const fist: V = [(i[0] + j[0] + q[0]) / 3 * 0.85 + w2[0] * 0.15, (i[1] + j[1] + q[1]) / 3 * 0.85 + w2[1] * 0.15]
        const seen = Math.min(p[a[1]].visibility ?? 1, 1)
        const raw = p[a[3]]
        const inside = raw.x > 0.01 && raw.x < 0.99 && raw.y > 0 && raw.y < 0.985
        return { elbow: knuckle(0), wrist: w2, fist, on: show && seen > 0.5 && inside }
      })
      const [L, R] = this.mirrored ? arms : [arms[1], arms[0]]
      ;[L, R].forEach((a, i) => {
        au.uArm.value[i * 3].set(...a.elbow)
        au.uArm.value[i * 3 + 1].set(...a.wrist)
        au.uArm.value[i * 3 + 2].set(...a.fist)
        const was = this.on[i]
        this.on[i] = clamp(was + (a.on ? dt * 3 : -dt * 2.4), 0, 1)
        if (a.on || was > 0) {
          const line = this.past.slice(i * PAST, (i + 1) * PAST)
          if (was === 0) line.forEach((v) => v.set(...a.fist))
          line[0].set(...a.fist)
          // Each point runs after the one before it.
          const run = 1 - Math.exp(-dt * 52)
          for (let n = PAST - 1; n > 0; n--) line[n].lerp(line[n - 1], run)
        }
      })
      au.uOn.value.set(this.on[0] > 0 ? 1 : 0, this.on[1] > 0 ? 1 : 0)
      this.fresh = false
    } else this.on = [0, 0]

    // Fists together gather light; pulling them apart lets it go.
    const both = Math.min(...this.on) > 0.6
    const gap = this.past[0].distanceTo(this.past[PAST]) / unit
    const speed = (gap - this.far.apart) / Math.max(dt, 0.004)
    this.far.apart = gap
    this.charge = clamp(this.charge + (both && gap < 1.05 ? dt / 1.1 : -dt / 0.8), 0, 1)
    if (this.charge > 0.6) this.far.armed = 1.1
    this.far.armed = Math.max(0, this.far.armed - dt)
    if (both && this.far.armed > 0 && gap > 1.7 && speed > 0.4) this.burst()
    this.power *= Math.exp(-dt / 2.6)
    this.flash *= Math.exp(-dt * 5)
    if (this.wave > 0) this.wave = this.wave > 3 ? 0 : this.wave + dt
    u.uPower.value = this.power
    u.uWave.value = this.wave
    u.uMid.value.set(mid[0], mid[1])
    u.uUnit.value = unit
    u.uHands.value.set(this.on[0], this.on[1])
    const link = clamp(this.charge * 1.1 + (both ? clamp(1.9 - gap, 0, 1) * 0.35 : 0), 0, 1)
    P.halo.material.uniforms.uLink.value = P.line.material.uniforms.uLink.value = link
    P.air.material.uniforms.uCharge.value = this.charge
    P.air.material.uniforms.uFlash.value = this.opt.calm ? 0 : this.flash
    this.renderer.render(this.scene, this.cam)
    this.onFrame?.()
  }

  burst() {
    this.far.armed = 0
    this.charge = 0
    this.power = 1
    this.flash = 0.5
    this.wave = 0.001
    this.bursts++
    this.onBurst()
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    for (const m of Object.values(this.parts)) {
      m.geometry.dispose()
      m.material.dispose()
      ;(m.material.uniforms.uMap?.value as THREE.Texture | undefined)?.dispose()
    }
    this.frame.dispose()
    this.mask.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}

/** Two bundles of five branches, and the cradle that joins the fists. */
function ribbons(each: number) {
  const N = 64
  const g = new THREE.InstancedBufferGeometry()
  const t: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= N; i++) t.push(i / N, -1, i / N, 1)
  for (let i = 0; i < N; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  const seed: number[] = []
  for (const h of [0, 1]) for (let b = 0; b < 5; b++) for (let k = 0; k < each; k++) seed.push(h, b, Math.random(), Math.random())
  for (let k = 0; k < each * 2; k++) seed.push(2, 0, Math.random(), Math.random())
  g.setIndex(idx)
  g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 2))
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((N + 1) * 6), 3))
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 4))
  g.instanceCount = seed.length / 4
  return g
}
