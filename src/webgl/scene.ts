import * as THREE from 'three'
import { BRANCHES, hash, held, labelPoint, river, strand, tree, tunnel, type Layout } from './curves'
import { Fluid, type Pour } from './fluid'
import * as S from './shaders'

const MAINS = 10
/** Only the first six threads carry a label in the hero. */
const LABELS = 6
const FOV = 35
const CAM_Z = 10
/** Size and landmarks of the cut-out photograph, in its own 0..1 space (origin bottom left). */
/** Middle of the face and helm, where the liquid introduces itself. */
const FACE = [0.5, 0.81] as const
const PHOTO = { aspect: 2048 / 1477, fistL: [0.2534, 0.555], fistR: [0.7471, 0.555] } as const

export interface Frame {
  /** 0 held, 1 river, 2 tree */
  phase: number
  gain: number
  camZ: number
  /** 1 figure whole, 0 gone */
  figure: number
  /** 1 inside the year, and how far along it we are */
  tunnel: number
  travel: number
}

export interface SceneOptions {
  narrow: boolean
  calm: boolean
  /** Where the text over the lower edge begins, in pixels from the top of the first screen. */
  textTop: () => number
  onReady: () => void
  onLost: () => void
}

const damp = THREE.MathUtils.damp

export class LoomScene {
  readonly tune = { width: 1, bloom: 0.62, knee: 0.7, push: 0.42, tilt: 1, drift: 0.5, pour: 0.155, fade: 0.62, flow: 0.0035 }
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100)
  private post = new THREE.Scene()
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private rt: THREE.WebGLRenderTarget
  private blooms: THREE.WebGLRenderTarget[]
  private tri: THREE.Mesh
  private pass: Record<'bright' | 'blur' | 'final', THREE.RawShaderMaterial>
  private threads: THREE.RawShaderMaterial
  private figure: THREE.Mesh<THREE.PlaneGeometry, THREE.RawShaderMaterial>
  private fluid: Fluid | null = null
  private pour: Pour = { x: 0.5, y: 0.5, px: 0.5, py: 0.5, radius: 0.1, amount: 0 }
  /** Where a splash started and how long ago; it floods the whole figure. */
  private splash = { x: 0.5, y: 0.5, age: 99 }
  /** The liquid shows itself until somebody has found it. */
  private hint = { t: -1, wait: 2.6, found: false }
  private glow: THREE.Mesh<THREE.PlaneGeometry, THREE.RawShaderMaterial>
  private dust: THREE.Points<THREE.BufferGeometry, THREE.RawShaderMaterial>
  private curves: THREE.DataTexture
  private trash: { dispose(): void }[] = []
  private layout!: Layout
  private count: number
  private samples: number
  private mouse = new THREE.Vector2(0, 0)
  private soft = new THREE.Vector2(0, 0)
  private inside = 0
  private push = 0
  private energy = 0
  private time = 0
  private last = 0
  private light = 0
  private lightTo = 0
  private born = 0
  private ready = false
  private other = false
  private running = false
  private active = 0
  private hot = new Float32Array(MAINS)
  private hovered = -1
  /** How many project threads glow gold in the tree. */
  lit = 0
  /** A ring sent out by a click. */
  private wave = { x: 0, y: 0, age: 9 }
  private want: Frame = { phase: 0, gain: 1, camZ: CAM_Z, figure: 1, tunnel: 0, travel: 0 }
  private now: Frame = { ...this.want }
  private slip = 0
  private tint = new THREE.Color(0, 0, 0)
  private tintTo = new THREE.Color(0, 0, 0)
  private tintK = 0
  private tintKTo = 0
  private slow = 0
  private tier = 0
  private opt: SceneOptions
  private lost = (e: Event) => {
    e.preventDefault()
    this.stop()
    this.opt.onLost()
  }

  constructor(
    private canvas: HTMLCanvasElement,
    opt: SceneOptions,
  ) {
    this.opt = opt
    this.count = opt.narrow ? 112 : 250
    this.samples = opt.narrow ? 48 : 72
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' })
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.autoClear = false
    this.renderer.info.autoReset = false
    // Shaders write linear light and the last pass encodes it, so three must not touch the output.
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    canvas.addEventListener('webglcontextlost', this.lost)

    const rtOpt = { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false, generateMipmaps: false } as const
    this.rt = new THREE.WebGLRenderTarget(4, 4, { ...rtOpt, samples: opt.narrow ? 2 : 4 })
    this.blooms = Array.from({ length: 4 }, () => new THREE.WebGLRenderTarget(4, 4, rtOpt))

    const premult = {
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      glslVersion: THREE.GLSL3,
    } as const

    // Threads -----------------------------------------------------------
    this.curves = new THREE.DataTexture(new Float32Array(this.samples * this.count * 4 * 4), this.samples, this.count * 4, THREE.RGBAFormat, THREE.FloatType)
    this.threads = new THREE.RawShaderMaterial({
      ...premult,
      side: THREE.DoubleSide,
      vertexShader: S.threadVert,
      fragmentShader: S.threadFrag,
      uniforms: {
        uCurves: { value: this.curves },
        uM: { value: this.samples },
        uPhase: { value: 0 },
        uTime: { value: 0 },
        uPush: { value: 0 },
        uEnergy: { value: 0 },
        uActive: { value: 0 },
        uWidth: { value: 1 },
        uVel: { value: null },
        uFlow: { value: 0 },
        uTun: { value: 0 },
        uTravel: { value: 0 },
        uWave: { value: new THREE.Vector4() },
        uView: { value: new THREE.Vector2(1, 1) },
        uMouse: { value: new THREE.Vector2(99, 99) },
        uPluck: { value: Array.from({ length: MAINS }, () => new THREE.Vector4(0, 9, 0, 0)) },
        uGain: { value: 1 },
        uGrow: { value: opt.calm ? 1 : 0 },
        uLight: { value: 0 },
        uTint: { value: new THREE.Vector4() },
      },
    })
    const back: number[] = []
    const front: number[] = []
    for (let i = 0; i < this.count; i++) {
      // Twigs grow behind him, branches and the main line pass in front.
      ;(strand(i, this.count).kind === 'twig' ? back : front).push(i)
    }
    // Project threads are drawn last, on top of their neighbours.
    front.sort((a, b) => b - a)
    this.scene.add(this.ribbons(back, 2), this.ribbons(front, 4))

    // Glow, figure, dust --------------------------------------------------
    this.glow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.RawShaderMaterial({
        ...premult,
        vertexShader: S.figureVert,
        fragmentShader: S.glowFrag,
        uniforms: {
          uTime: { value: 0 },
          uGain: { value: 0 },
          uLight: { value: 0 },
          uEnergy: { value: 0 },
          uCursor: { value: new THREE.Vector2() },
          // On a phone the name stands inside the beam, so the beam has to be dimmer.
          uBeam: { value: opt.narrow ? 0.34 : 1 },
        },
      }),
    )
    this.glow.scale.set(12, 8, 1)
    this.glow.renderOrder = 1

    this.figure = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.RawShaderMaterial({
        ...premult,
        vertexShader: S.figureVert,
        fragmentShader: S.figureFrag,
        uniforms: {
          uMap: { value: null },
          uAux: { value: null },
          uTilt: { value: new THREE.Vector2() },
          uCursor: { value: new THREE.Vector2(0.5, 0.5) },
          uFistL: { value: new THREE.Vector2(...PHOTO.fistL) },
          uFistR: { value: new THREE.Vector2(...PHOTO.fistR) },
          uTexel: { value: new THREE.Vector2(1 / 1024, 1 / 739) },
          uReveal: { value: opt.calm ? 1 : 0 },
          uTime: { value: 0 },
          uEnergy: { value: 0 },
          uAspect: { value: PHOTO.aspect },
          uLight: { value: 0 },
          uCells: { value: opt.narrow ? 62 : 104 },
          uHot: { value: new THREE.Vector2() },
          uSlip: { value: 0 },
          uBreath: { value: 0 },
          uFace: { value: new THREE.Vector2(0.5, 0.8) },
          uMap2: { value: null },
          uAux2: { value: null },
          uDye: { value: null },
          uRes: { value: new THREE.Vector2(1, 1) },
          uCell: { value: new THREE.Vector2() },
          uOther: { value: 0 },
        },
      }),
    )
    this.figure.renderOrder = 3
    this.figure.visible = false

    const n = opt.narrow ? 2400 : 10000
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    geo.setAttribute('aTree', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    geo.setAttribute('aS', new THREE.BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => hash(i * 1.37 + 4.1)), 2))
    this.dust = new THREE.Points(
      geo,
      new THREE.RawShaderMaterial({
        ...premult,
        vertexShader: S.dustVert,
        fragmentShader: S.dustFrag,
        uniforms: {
          uMouse: { value: new THREE.Vector2(99, 99) },
          uPush: { value: 0 },
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uDpr: { value: 1 },
          uEnergy: { value: 0 },
          uGain: { value: 0 },
          uLight: { value: 0 },
          uTint: { value: new THREE.Vector4() },
          uTun: this.threads.uniforms.uTun,
          uTravel: this.threads.uniforms.uTravel,
          uWave: this.threads.uniforms.uWave,
          uFlow: this.threads.uniforms.uFlow,
          uVel: this.threads.uniforms.uVel,
          uView: this.threads.uniforms.uView,
        },
      }),
    )
    this.dust.frustumCulled = false
    this.dust.renderOrder = 5
    this.scene.add(this.glow, this.figure, this.dust)

    // Post ------------------------------------------------------------------
    const quad = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
      new THREE.RawShaderMaterial({ vertexShader: S.quadVert, fragmentShader, uniforms, glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending })
    this.pass = {
      bright: quad(S.brightFrag, { uT: { value: null }, uPx: { value: new THREE.Vector2() }, uKnee: { value: 0.7 } }),
      blur: quad(S.blurFrag, { uT: { value: null }, uDir: { value: new THREE.Vector2() } }),
      final: quad(S.finalFrag, { uT: { value: this.rt.texture }, uB1: { value: null }, uB2: { value: null }, uDye: { value: null }, uCell: { value: new THREE.Vector2() }, uInk: { value: new THREE.Vector4() }, uBloom: { value: 0 }, uLight: { value: 0 } }),
    }
    const tri = new THREE.BufferGeometry()
    tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    this.tri = new THREE.Mesh(tri, this.pass.final)
    this.tri.frustumCulled = false
    this.post.add(this.tri)

    this.trash.push(this.curves, this.threads, this.glow.geometry, this.glow.material, this.figure.geometry, this.figure.material, geo, this.dust.material, tri, this.rt, ...this.blooms, ...Object.values(this.pass))
    this.fluid = new Fluid(this.renderer, opt.narrow)
    this.trash.push(this.fluid)
    this.resize()
    void this.load()
  }

  private ribbons(ids: number[], order: number) {
    const M = this.samples
    const g = new THREE.InstancedBufferGeometry()
    const aI = new Float32Array(M * 2)
    const aSide = new Float32Array(M * 2)
    const idx: number[] = []
    for (let i = 0; i < M; i++) {
      aI[i * 2] = aI[i * 2 + 1] = i
      aSide[i * 2] = -1
      aSide[i * 2 + 1] = 1
      if (i < M - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    }
    const A = new Float32Array(ids.length * 4)
    const B = new Float32Array(ids.length * 4)
    const C = new Float32Array(ids.length * 2)
    ids.forEach((id, k) => {
      const { kind, branch } = strand(id, this.count)
      const b = BRANCHES[branch]
      const h = hash(id + 5.5)
      const width = kind === 'main' ? (b.idea ? 0.042 : 0.03) : kind === 'trunk' ? 0.01 + h * 0.018 : kind === 'twig' ? 0.007 + h * 0.012 : 0.006 + h * h * 0.026
      // Same colours as the timeline below: public is green, open is gold.
      const gold = !b || b.back ? 0 : kind === 'main' ? 0.9 : kind === 'twig' ? 0.35 : h > 0.45 ? 0.6 : 0.12
      A.set([id, hash(id + 2.2), width, gold], k * 4)
      B.set([branch, { main: 0, fibre: 1, trunk: 2, twig: 3 }[kind], b?.idea ? 1 : 0, b ? 0.12 + b.rank * 0.12 + h * 0.05 : h * 0.05], k * 4)
      C.set([b?.from ?? -1, b?.back ?? 0], k * 2)
    })
    g.setIndex(idx)
    g.setAttribute('aI', new THREE.BufferAttribute(aI, 1))
    g.setAttribute('aSide', new THREE.BufferAttribute(aSide, 1))
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4))
    g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4))
    g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 2))
    g.instanceCount = ids.length
    const mesh = new THREE.Mesh(g, this.threads)
    mesh.frustumCulled = false
    mesh.renderOrder = order
    this.trash.push(g)
    return mesh
  }

  private async load() {
    const loader = new THREE.TextureLoader()
    try {
      const [map, aux] = await Promise.all([loader.loadAsync(this.opt.narrow ? '/assets/hero-throne-m.webp' : '/assets/hero-throne.webp'), loader.loadAsync('/assets/hero-aux.webp')])
      map.colorSpace = THREE.SRGBColorSpace
      map.anisotropy = 4
      aux.colorSpace = THREE.NoColorSpace
      const u = this.figure.material.uniforms
      u.uMap.value = map
      u.uAux.value = aux
      this.figure.visible = true
      this.trash.push(map, aux)
      this.renderer.compile(this.scene, this.camera)
      this.ready = true
      this.opt.onReady()
    } catch {
      return this.opt.onLost()
    }
    // The other self is an extra: it loads after the page works, and the page works without it.
    try {
      const [map2, aux2] = await Promise.all([loader.loadAsync(this.opt.narrow ? '/assets/hero-helm-m.webp' : '/assets/hero-helm.webp'), loader.loadAsync('/assets/hero-helm-aux.webp')])
      map2.colorSpace = THREE.SRGBColorSpace
      map2.anisotropy = 4
      aux2.colorSpace = THREE.NoColorSpace
      const u = this.figure.material.uniforms
      u.uMap2.value = map2
      u.uAux2.value = aux2
      this.renderer.initTexture(map2)
      this.renderer.initTexture(aux2)
      this.trash.push(map2, aux2)
      this.other = true
    } catch {
      this.other = false
    }
  }

  resize() {
    const w = window.innerWidth
    const h = this.canvas.clientHeight || window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, this.opt.narrow ? 1.5 : 2) * [1, 0.8, 0.62][this.tier]
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(w, h, false)
    const pw = Math.floor(w * dpr)
    const ph = Math.floor(h * dpr)
    this.rt.setSize(pw, ph)
    this.blooms.forEach((b, i) => b.setSize(Math.max(1, pw >> (i < 2 ? 2 : 4)), Math.max(1, ph >> (i < 2 ? 2 : 4))))
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.dust.material.uniforms.uDpr.value = dpr
    this.fluid?.resize(w / h)
    this.figure.material.uniforms.uRes.value.set(pw, ph)
    if (this.fluid) {
      this.figure.material.uniforms.uCell.value.set(...this.fluid.cell)
      this.pass.final.uniforms.uCell.value.set(...this.fluid.cell)
    }

    const viewH = 2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    const viewW = viewH * this.camera.aspect
    const { height, y } = this.photo(viewW, viewH)
    const width = height * PHOTO.aspect
    this.figure.scale.set(width, height, 1)
    this.figure.position.set(0, y, 0)
    this.glow.position.set(0, y + height * 0.1, -2.6)
    const at = (uv: readonly [number, number]) => [(uv[0] - 0.5) * width, y + (uv[1] - 0.5) * height] as [number, number]
    this.layout = {
      viewW,
      viewH,
      fists: [at(PHOTO.fistL), at(PHOTO.fistR)],
      treeX: this.opt.narrow ? 0 : Math.min(viewW * 0.23, 2.7),
      narrow: this.opt.narrow,
      // Half a label and a little air stay between the lowest branch and the words.
      below: Math.max(0.12, (this.opt.textTop() - 58) / h - (0.5 - at(PHOTO.fistL)[1] / viewH)),
    }
    this.threads.uniforms.uView.value.set(viewW / 2, viewH / 2)
    this.sample()
  }

  /** Same numbers the CSS poster uses, so the photograph never jumps. */
  private photo(viewW: number, viewH: number) {
    if (this.opt.narrow) {
      // Tablets held upright are wide enough to need a height limit too.
      const width = Math.min(viewW / 0.56, viewH * 0.86)
      const height = width / PHOTO.aspect
      return { height, y: viewH * -0.06 }
    }
    const height = Math.min(viewH * 0.93, (viewW * 0.8) / PHOTO.aspect)
    return { height, y: -viewH / 2 + height / 2 }
  }

  private sample() {
    const L = this.layout
    const d = this.curves.image.data as Float32Array
    const M = this.samples
    for (let i = 0; i < this.count; i++)
      for (let k = 0; k < M; k++) {
        const u = k / (M - 1)
        d.set(held(i, this.count, u, L), (i * 4 * M + k) * 4)
        d.set(river(i, i < MAINS, u, L), ((i * 4 + 1) * M + k) * 4)
        d.set(tree(i, u, L), ((i * 4 + 2) * M + k) * 4)
        d.set(tunnel(i, u), ((i * 4 + 3) * M + k) * 4)
      }
    this.curves.needsUpdate = true

    const pos = this.dust.geometry.getAttribute('position') as THREE.BufferAttribute
    const crown = this.dust.geometry.getAttribute('aTree') as THREE.BufferAttribute
    const w = Math.max(L.viewW, 5)
    for (let i = 0; i < pos.count; i++) {
      const [a, b, c, e] = [hash(i + 0.17), hash(i + 311.3), hash(i + 713.7), hash(i + 1291.1)]
      pos.setXYZ(i, (a - 0.5) * w * 1.7, (b - 0.5) * L.viewH * 1.5, -5 + c * 11)
      const p = tree(Math.floor(a * this.count), 0.5 + 0.5 * Math.pow(b, 0.45), L)
      crown.setXYZ(i, p[0] + (c - 0.5) * 0.36, p[1] + (e - 0.5) * 0.36, p[2] + (a - 0.5) * 0.3)
    }
    pos.needsUpdate = crown.needsUpdate = true
  }

  /** Label anchors in CSS pixels, relative to the viewport at rest. */
  labels() {
    const { viewW, viewH } = this.layout
    const w = window.innerWidth
    const h = this.canvas.clientHeight || window.innerHeight
    return Array.from({ length: LABELS }, (_, i) => {
      const p = labelPoint(i, this.layout)
      const k = CAM_Z / (CAM_Z - p[2])
      return { x: ((p[0] * k) / viewW + 0.5) * w, y: (0.5 - (p[1] * k) / viewH) * h, side: BRANCHES[i].side }
    })
  }

  /** Nearest project thread to a point on screen, or -1. */
  nearest(x: number, y: number, reach = 26) {
    if (this.now.phase > 0.25) return -1
    const { viewW, viewH } = this.layout
    const w = window.innerWidth
    const h = this.canvas.clientHeight || window.innerHeight
    let best = -1
    let bd = reach
    for (let i = 0; i < LABELS; i++)
      for (let u = 0.1; u < 1; u += 0.02) {
        const p = held(i, this.count, u, this.layout)
        const d = Math.hypot((p[0] / viewW + 0.5) * w - x, (0.5 - p[1] / viewH) * h - y)
        if (d < bd) {
          bd = d
          best = i
        }
      }
    return best
  }

  pluck(i: number, force = 1) {
    const v = this.threads.uniforms.uPluck.value[i] as THREE.Vector4
    v.x = 0.16 * force * (this.opt.calm ? 0 : 1)
    v.y = 0
    v.z = hash(i + performance.now()) * 6.28
    this.energy = Math.min(1.4, this.energy + 0.35 * force)
  }

  /** Time slips: the figure tears sideways and leaves echoes of itself for a moment. */
  slipTime(v: number) {
    if (!this.opt.calm) this.slip = Math.max(this.slip, v)
  }
  /** Every main project is its own world: its colour runs through the threads while it is on screen. */
  set world(c: [number, number, number] | null) {
    this.tintKTo = c ? 1 : 0
    if (!c) return
    this.tintTo.setRGB(...c)
    if (this.tintK < 0.02) this.tint.copy(this.tintTo)
  }

  set hover(i: number) {
    this.hovered = i
  }
  set project(i: number) {
    this.active = i
  }
  set theme(light: boolean) {
    this.lightTo = light ? 1 : 0
    // The ink spread is a snapshot transition, so the canvas must already show the new theme.
    this.light = this.lightTo
    if (this.running) this.frame(this.last)
  }
  set frameTarget(f: Frame) {
    this.want = f
  }

  point(x: number, y: number) {
    const nx = (x / window.innerWidth) * 2 - 1
    const ny = 1 - (y / window.innerHeight) * 2
    this.energy = Math.min(1.4, this.energy + Math.hypot(nx - this.mouse.x, ny - this.mouse.y) * 0.5)
    this.mouse.set(nx, ny)
    this.inside = 1
  }
  leave() {
    this.inside = 0
  }
  /** A ring runs outwards from a click and pushes threads and dust aside. */
  ripple(x: number, y: number) {
    if (this.opt.calm) return
    this.wave = { x: ((x / window.innerWidth) * 2 - 1) * this.layout.viewW * 0.5, y: (1 - (y / window.innerHeight) * 2) * this.layout.viewH * 0.5, age: 0 }
    this.stir(0.5)
  }
  /** A splash floods the whole figure from one point. */
  flood(x: number, y: number) {
    this.hint.found = true
    this.splash = { x: x / window.innerWidth, y: 1 - y / (this.canvas.clientHeight || window.innerHeight), age: 0 }
  }
  /** Screen position of a point on the photograph, 0..1 from the bottom left. */
  private onScreen(u: number, v: number): [number, number] {
    const { viewW, viewH } = this.layout
    const { scale, position } = this.figure
    return [((u - 0.5) * scale.x) / viewW + 0.5, ((v - 0.5) * scale.y + position.y) / viewH + 0.5]
  }

  /** Decides where liquid is poured this frame and moves it on. */
  private wet(dt: number) {
    const f = this.fluid
    const u = this.figure.material.uniforms
    const on = this.now.figure > 0.25 && this.now.phase < 0.5
    const ink = this.pass.final.uniforms.uInk.value as THREE.Vector4
    // Below the first screen the liquid is clear and only follows a moving cursor. Weak machines go without.
    ink.w = damp(ink.w, on || !this.ready || this.tier === 2 ? 0 : 1, 6, dt)
    if (!f || !this.ready || (!on && (this.opt.calm || this.tier === 2))) {
      if (f && this.now.figure < 0.02 && f.awake) f.clear()
      this.threads.uniforms.uFlow.value = 0
      if (!on) u.uOther.value = 0
      return
    }
    if (!on) return this.follow(dt, f)
    const p = this.pour
    const calm = this.opt.calm
    p.px = p.x
    p.py = p.y
    let to = this.inside ? 1 : 0
    let x = this.mouse.x * 0.5 + 0.5
    let y = this.mouse.y * 0.5 + 0.5
    let size = this.tune.pour
    let fade = this.tune.fade

    // Only his outline is worth soaking; elsewhere the cursor just stirs.
    const fx = (x - 0.5) * this.layout.viewW / this.figure.scale.x
    const near = 1 - THREE.MathUtils.smoothstep(Math.abs(fx), 0.2, 0.33)
    if (to && near > 0.6 && this.other) this.hint.found = true
    size *= 0.35 + 0.65 * near
    to *= 0.55 + 0.45 * near

    // Nobody has touched it yet: pour a little over the face, once in a while.
    const h = this.hint
    if (!calm && this.other && !h.found && this.born > 3) {
      if (h.t < 0 && (h.wait -= dt) < 0) h.t = 0
      if (h.t >= 0) {
        h.t += dt / 2.6
        const k = Math.min(1, h.t)
        const [cx, cy] = this.onScreen(FACE[0], FACE[1])
        const w = (0.085 * this.figure.scale.x) / this.layout.viewW
        x = cx + Math.sin(k * 6.283) * w
        y = cy + (0.5 - k) * 0.2 + Math.sin(k * 12.566) * 0.02
        size = this.tune.pour * 0.92 * Math.sin(Math.PI * Math.min(1, k * 1.02 + 0.02))
        to = 1
        if (p.amount < 0.05) {
          p.px = x
          p.py = y
        }
        if (h.t >= 1) {
          h.t = -1
          h.wait = 7
        }
      }
    }
    const s = this.splash
    if (s.age < 3.4) {
      s.age += dt
      const k = calm ? 1 : 1 - Math.pow(1 - Math.min(1, s.age / 1.15), 3)
      x = s.x
      y = s.y
      p.px = x
      p.py = y
      size = 0.06 + k * 1.05
      to = 1
      fade = 0.25
    } else if (s.age < 99) {
      // The flood drains away quickly once its time is up.
      s.age += dt
      fade = 1.5
      if (s.age > 6) s.age = 99
    }
    if (p.amount < 0.02 && to > 0) {
      p.px = x
      p.py = y
    }
    p.x = x
    p.y = y
    p.amount = to
    p.radius = size
    f.step(dt, p, calm ? 6 : fade, calm, this.tier ? 5 : 10)
    u.uDye.value = f.dye
    u.uOther.value = this.other ? 1 : 0
    this.threads.uniforms.uVel.value = f.velocity
    this.threads.uniforms.uFlow.value = calm ? 0 : this.tune.flow * (f.awake ? 1 : 0)
  }
  /** Everywhere else on the page: a thin trail behind the cursor, in the colour of the world on screen. */
  private follow(dt: number, f: Fluid) {
    const p = this.pour
    const [x, y] = [this.mouse.x * 0.5 + 0.5, this.mouse.y * 0.5 + 0.5]
    const speed = Math.hypot((x - p.x) * this.camera.aspect, y - p.y) / Math.max(dt, 0.004)
    p.px = p.amount < 0.02 ? x : p.x
    p.py = p.amount < 0.02 ? y : p.y
    p.x = x
    p.y = y
    p.amount = this.inside * Math.min(1, speed * 2.2)
    if (p.amount < 0.08) p.amount = 0
    p.radius = 0.03 + 0.05 * Math.min(1, speed * 0.6)
    f.step(dt, p, 1.15, false, this.tier ? 5 : 8)
    this.figure.material.uniforms.uDye.value = f.dye
    this.figure.material.uniforms.uOther.value = 0
    this.threads.uniforms.uVel.value = f.velocity
    this.threads.uniforms.uFlow.value = this.tune.flow * (f.awake ? 1 : 0)
    const u = this.pass.final.uniforms
    u.uDye.value = f.dye
    const k = this.tintK
    u.uInk.value.x = THREE.MathUtils.lerp(0.1, this.tint.r, k)
    u.uInk.value.y = THREE.MathUtils.lerp(1, this.tint.g, k)
    u.uInk.value.z = THREE.MathUtils.lerp(0.42, this.tint.b, k)
  }
  stir(v: number) {
    this.energy = Math.min(1.4, this.energy + v)
  }

  start() {
    if (this.running) return
    this.running = true
    this.last = performance.now()
    this.renderer.setAnimationLoop((t) => this.frame(t))
  }
  stop() {
    this.running = false
    this.renderer.setAnimationLoop(null)
  }

  private frame(t: number) {
    const raw = t - this.last
    const dt = Math.min(Math.max(raw, 0) / 1000, 0.1)
    this.last = t
    const { want, now } = this
    const calm = this.opt.calm

    now.phase = calm ? want.phase : damp(now.phase, want.phase, 7, dt)
    now.gain = damp(now.gain, want.gain, 6, dt)
    now.camZ = calm ? CAM_Z : damp(now.camZ, want.camZ, 7, dt)
    now.figure = damp(now.figure, want.figure, 9, dt)
    now.tunnel = calm ? 0 : damp(now.tunnel, want.tunnel, 5, dt)
    now.travel = want.travel

    // Nothing to see: spend nothing.
    if (now.gain < 0.003 && want.gain < 0.003) {
      if (this.canvas.style.visibility !== 'hidden') this.canvas.style.visibility = 'hidden'
      return
    }
    if (this.canvas.style.visibility === 'hidden') this.canvas.style.visibility = ''

    this.energy = damp(this.energy, 0, 1.6, dt)
    // Time runs slowly by itself and quickly when somebody moves something.
    this.time += dt * (calm ? 0 : this.tune.drift + this.energy * 1.5)
    this.soft.x = damp(this.soft.x, this.mouse.x * this.inside, 5, dt)
    this.soft.y = damp(this.soft.y, this.mouse.y * this.inside, 5, dt)
    this.push = damp(this.push, calm ? 0 : this.inside * (0.35 + Math.min(1, this.energy * 1.4)), 5, dt)
    if (this.ready) this.born += dt
    this.watch(raw)
    this.renderer.info.reset()

    this.slip = damp(this.slip, 0, 3.4, dt)
    this.tintK = calm ? this.tintKTo : damp(this.tintK, this.tintKTo, 3.2, dt)
    this.tint.lerp(this.tintTo, calm ? 1 : 1 - Math.exp(-3.6 * dt))
    for (const m of [this.threads, this.dust.material]) m.uniforms.uTint.value.set(this.tint.r, this.tint.g, this.tint.b, this.tintK)

    const tilt = calm ? 0 : this.tune.tilt
    const cam = this.camera
    cam.position.set(this.soft.x * 0.42 * tilt, this.soft.y * 0.2 * tilt, now.camZ)
    cam.lookAt(0, 0, now.camZ - CAM_Z)

    const halfH = CAM_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    const k = now.camZ / CAM_Z
    const mx = this.soft.x * halfH * cam.aspect * k + cam.position.x * 0
    const my = this.soft.y * halfH * k

    // Threads
    const u = this.threads.uniforms
    const pl = u.uPluck.value as THREE.Vector4[]
    let hl = 0
    let hr = 0
    for (let i = 0; i < MAINS; i++) {
      pl[i].y += dt
      this.hot[i] = damp(this.hot[i], i === this.hovered || (i < this.lit && now.phase > 1.4) ? 1 : 0, i === this.hovered ? 9 : 4, dt)
      const e = Math.max(this.hot[i], Math.exp(-pl[i].y * 2) * (pl[i].x > 0 ? 0.8 : 0))
      pl[i].w = e
      if (BRANCHES[i].side < 0) hl = Math.max(hl, e)
      else hr = Math.max(hr, e)
    }
    const rise = (from: number, len: number) => (calm ? 1 : THREE.MathUtils.smoothstep((this.born - from) / len, 0, 1))
    u.uPhase.value = now.phase
    u.uTun.value = now.tunnel < 0.002 ? 0 : now.tunnel
    u.uTravel.value = now.travel
    this.wave.age += dt
    u.uWave.value.set(this.wave.x, this.wave.y, this.wave.age * 7.5, this.wave.age < 1.6 ? 0.5 * Math.pow(1 - this.wave.age / 1.6, 2) : 0)
    u.uTime.value = this.time
    u.uPush.value = this.push * this.tune.push
    u.uEnergy.value = this.energy
    u.uActive.value = this.active
    u.uWidth.value = this.tune.width
    u.uMouse.value.set(mx, my)
    u.uGain.value = now.gain
    u.uGrow.value = calm ? 1 : THREE.MathUtils.clamp((this.born - 0.7) / 3, 0, 1)
    u.uLight.value = this.light

    // Figure
    const f = this.figure.material.uniforms
    const reveal = Math.min(rise(0.05, 1.7), now.figure)
    this.figure.visible = this.ready && reveal > 0.004
    this.figure.rotation.set(-this.soft.y * 0.035 * tilt, this.soft.x * 0.07 * tilt, 0)
    f.uReveal.value = reveal
    f.uTilt.value.set(this.soft.x * tilt, this.soft.y * 0.6 * tilt)
    f.uCursor.value.set((mx - this.figure.position.x) / this.figure.scale.x + 0.5, (my - this.figure.position.y) / this.figure.scale.y + 0.5)
    f.uTime.value = this.time
    f.uEnergy.value = this.energy
    f.uLight.value = this.light
    f.uHot.value.set(hl, hr)
    f.uSlip.value = this.slip
    f.uBreath.value = calm ? 0 : Math.sin(this.born * 1.35) * 0.5 + 0.5

    this.wet(dt)

    const g = this.glow.material.uniforms
    g.uTime.value = this.time
    g.uGain.value = rise(0.2, 1.6) * Math.pow(Math.max(0, now.figure), 0.7) * now.gain
    g.uEnergy.value = this.energy
    g.uLight.value = this.light
    g.uCursor.value.set(mx * 1.26, (my - this.glow.position.y) * 1.26)
    this.glow.visible = g.uGain.value > 0.004

    const d = this.dust.material.uniforms
    d.uMouse.value.set(mx, my)
    d.uPush.value = this.push * this.tune.push
    d.uTime.value = this.time
    d.uPhase.value = now.phase
    d.uGain.value = now.gain * rise(0.6, 2)
    d.uLight.value = this.light
    d.uEnergy.value = this.energy

    this.draw()
  }

  private draw() {
    const r = this.renderer
    r.setRenderTarget(this.rt)
    r.clear()
    r.render(this.scene, this.camera)

    const bloom = this.tier < 2 && this.light < 0.5 ? this.tune.bloom : 0
    if (bloom) {
      const [a, b, c, e] = this.blooms
      this.blit('bright', this.rt, a)
      this.blur(a, b)
      this.blur(b, a, true)
      this.blit('bright', a, c, 0)
      this.blur(c, e)
      this.blur(e, c, true)
      this.pass.final.uniforms.uB1.value = a.texture
      this.pass.final.uniforms.uB2.value = c.texture
    }
    this.pass.final.uniforms.uBloom.value = bloom
    this.pass.final.uniforms.uLight.value = this.light
    this.tri.material = this.pass.final
    r.setRenderTarget(null)
    r.clear()
    r.render(this.post, this.flat)
  }

  private blit(kind: 'bright', from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget, knee = this.tune.knee) {
    const m = this.pass[kind]
    m.uniforms.uT.value = from.texture
    m.uniforms.uPx.value.set(1 / from.width, 1 / from.height)
    m.uniforms.uKnee.value = knee
    this.tri.material = m
    this.renderer.setRenderTarget(to)
    this.renderer.render(this.post, this.flat)
  }
  private blur(from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget, vertical = false) {
    const m = this.pass.blur
    m.uniforms.uT.value = from.texture
    m.uniforms.uDir.value.set(vertical ? 0 : 1 / from.width, vertical ? 1 / from.height : 0)
    this.tri.material = m
    this.renderer.setRenderTarget(to)
    this.renderer.render(this.post, this.flat)
  }

  /** Steps quality down when frames run long: first resolution, then bloom and half the dust. */
  private watch(ms: number) {
    if (this.born < 3 || ms > 250 || this.tier === 2) return
    this.slow = damp(this.slow, ms > 21 ? 1 : 0, 0.6, Math.min(ms / 1000, 0.1))
    if (this.slow > 0.72) {
      this.tier++
      this.slow = 0
      if (this.tier === 2) this.dust.geometry.setDrawRange(0, Math.floor(this.dust.geometry.getAttribute('position').count / 2))
      this.resize()
    }
  }

  get stats() {
    const i = this.renderer.info
    return { other: this.other, liquid: !!this.fluid?.awake, poured: +this.pour.amount.toFixed(2), found: this.hint.found, calls: i.render.calls, triangles: i.render.triangles, points: i.render.points, textures: i.memory.textures, geometries: i.memory.geometries, programs: i.programs?.length ?? 0, tier: this.tier, phase: +this.now.phase.toFixed(3), figure: +this.now.figure.toFixed(3), gain: +this.now.gain.toFixed(3), tunnel: +this.now.tunnel.toFixed(3), travel: +this.now.travel.toFixed(2), ink: +this.pass.final.uniforms.uInk.value.w.toFixed(2), running: this.running, hidden: this.canvas.style.visibility === 'hidden' }
  }

  dispose() {
    this.stop()
    this.canvas.removeEventListener('webglcontextlost', this.lost)
    this.trash.forEach((t) => t.dispose())
    this.renderer.dispose()
  }
}
