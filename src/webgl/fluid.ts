import * as THREE from 'three'
import { quadVert } from './shaders'

/**
 * A small liquid that fills the first screen. The cursor pours into it, the liquid carries the pour
 * along, and wherever it is thick enough the second portrait shows through.
 *
 * The recipe is the usual grid solver (advect, curl, divergence, pressure, project, advect dye), the
 * same one as the "Interactive Fluid" example on vgpu.sh, written again for WebGL2 so that it can
 * share this canvas and run in browsers without WebGPU.
 */
const HEAD = /* glsl */ `
precision highp float;
in vec2 vUv; out vec4 o;
uniform vec2 uPx; // one cell of the velocity grid
uniform float uDt;
`
/** Moves velocity along itself, lets it tire, and adds the push of the pointer. */
const velFrag = /* glsl */ `${HEAD}
uniform sampler2D uV; uniform float uAspect, uR; uniform vec4 uSeg; uniform vec2 uForce;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.); return length(pa-ba*h); }
void main(){
  vec2 v = texture(uV, vUv - uDt*texture(uV, vUv).xy*uPx).xy / (1. + 1.5*uDt);
  vec2 q = vec2(uAspect,1.);
  float d = seg(vUv*q, uSeg.xy*q, uSeg.zw*q);
  o = vec4(v + uForce*exp(-d*d/(uR*uR)), 0., 1.);
}`
const curlFrag = /* glsl */ `${HEAD}
uniform sampler2D uV;
void main(){ o = vec4(.5*(texture(uV,vUv+vec2(uPx.x,0.)).y - texture(uV,vUv-vec2(uPx.x,0.)).y - texture(uV,vUv+vec2(0.,uPx.y)).x + texture(uV,vUv-vec2(0.,uPx.y)).x),0.,0.,1.); }`
/** Feeds small whirls back in, so the liquid curls instead of smearing. */
const vortFrag = /* glsl */ `${HEAD}
uniform sampler2D uV, uC; uniform float uSwirl;
void main(){
  float l=texture(uC,vUv-vec2(uPx.x,0.)).x, r=texture(uC,vUv+vec2(uPx.x,0.)).x, t=texture(uC,vUv+vec2(0.,uPx.y)).x, b=texture(uC,vUv-vec2(0.,uPx.y)).x, c=texture(uC,vUv).x;
  vec2 f = .5*vec2(abs(t)-abs(b), abs(r)-abs(l)); f /= length(f)+1e-4; f *= uSwirl*c; f.y *= -1.;
  o = vec4(clamp(texture(uV,vUv).xy + f*uDt, -900., 900.), 0., 1.);
}`
const divFrag = /* glsl */ `${HEAD}
uniform sampler2D uV;
void main(){
  vec2 c = texture(uV,vUv).xy;
  float l=texture(uV,vUv-vec2(uPx.x,0.)).x, r=texture(uV,vUv+vec2(uPx.x,0.)).x, t=texture(uV,vUv+vec2(0.,uPx.y)).y, b=texture(uV,vUv-vec2(0.,uPx.y)).y;
  if (vUv.x-uPx.x<0.) l=-c.x; if (vUv.x+uPx.x>1.) r=-c.x; if (vUv.y+uPx.y>1.) t=-c.y; if (vUv.y-uPx.y<0.) b=-c.y;
  o = vec4(.5*(r-l+t-b),0.,0.,1.);
}`
const presFrag = /* glsl */ `${HEAD}
uniform sampler2D uP, uD; uniform float uKeep;
void main(){
  float l=texture(uP,vUv-vec2(uPx.x,0.)).x, r=texture(uP,vUv+vec2(uPx.x,0.)).x, t=texture(uP,vUv+vec2(0.,uPx.y)).x, b=texture(uP,vUv-vec2(0.,uPx.y)).x;
  o = vec4(((l+r+t+b)*uKeep - texture(uD,vUv).x)*.25,0.,0.,1.);
}`
const projFrag = /* glsl */ `${HEAD}
uniform sampler2D uV, uP;
void main(){
  o = vec4(texture(uV,vUv).xy - .5*vec2(texture(uP,vUv+vec2(uPx.x,0.)).x-texture(uP,vUv-vec2(uPx.x,0.)).x, texture(uP,vUv+vec2(0.,uPx.y)).x-texture(uP,vUv-vec2(0.,uPx.y)).x),0.,1.);
}`
/** The pour itself: carried by the velocity, thinning with time, topped up at the pointer. */
const dyeFrag = /* glsl */ `${HEAD}
uniform sampler2D uV, uK; uniform float uAspect, uR, uAdd, uFade, uTime; uniform vec4 uSeg;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.); return length(pa-ba*h); }
void main(){
  float k = texture(uK, vUv - uDt*texture(uV,vUv).xy*uPx).x / (1. + uFade*uDt);
  // Thin liquid dries first, so a pool keeps a clear edge while it shrinks.
  k = max(0., k - uDt*(.05 + .9*(1.-smoothstep(.22, .5, k)))*min(1., uFade*1.6));
  vec2 q = vec2(uAspect,1.), p = vUv*q, c = uSeg.zw*q;
  // A drop is never a perfect circle: its rim wobbles.
  float a = atan(p.y-c.y, p.x-c.x);
  float r = uR * (1. + .10*sin(a*3.+uTime*1.9) + .07*sin(a*5.-uTime*2.6) + .04*sin(a*8.+uTime*3.7));
  float d = seg(p, uSeg.xy*q, c);
  float pour = uAdd * (1. - smoothstep(r*.55, r*1.25, d));
  o = vec4(max(k, pour), 0., 0., 1.);
}`

type Pair = [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget]

export interface Pour {
  /** Pointer now and one step ago, 0..1 with the origin at the bottom left. */
  x: number
  y: number
  px: number
  py: number
  /** Radius as a share of the screen height. */
  radius: number
  /** 0 nothing, 1 full. */
  amount: number
}

export class Fluid {
  private vel: Pair
  private prs: Pair
  private dyes: Pair
  private curl: THREE.WebGLRenderTarget
  private div: THREE.WebGLRenderTarget
  private mats: Record<'vel' | 'curl' | 'vort' | 'div' | 'pres' | 'proj' | 'dye', THREE.RawShaderMaterial>
  private scene = new THREE.Scene()
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private tri: THREE.Mesh
  private aspect = 1
  private rows: number
  private dyeRows: number
  private time = 0
  /** Seconds since anything was poured; the solver sleeps when the liquid has dried. */
  private dry = 99

  constructor(
    private renderer: THREE.WebGLRenderer,
    small: boolean,
  ) {
    this.rows = small ? 72 : 112
    this.dyeRows = small ? 320 : 400
    const o = { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const
    const rt = () => new THREE.WebGLRenderTarget(4, 4, o)
    this.vel = [rt(), rt()]
    this.prs = [rt(), rt()]
    this.dyes = [rt(), rt()]
    this.curl = rt()
    this.div = rt()
    const px = { value: new THREE.Vector2() }
    const dt = { value: 1 / 60 }
    const seg = { value: new THREE.Vector4() }
    const asp = { value: 1 }
    const mk = (fragmentShader: string, u: Record<string, THREE.IUniform> = {}) =>
      new THREE.RawShaderMaterial({ vertexShader: quadVert, fragmentShader, uniforms: { uPx: px, uDt: dt, ...u }, glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending })
    const t = () => ({ value: null as THREE.Texture | null })
    this.mats = {
      vel: mk(velFrag, { uV: t(), uAspect: asp, uR: { value: 0.1 }, uSeg: seg, uForce: { value: new THREE.Vector2() } }),
      curl: mk(curlFrag, { uV: t() }),
      vort: mk(vortFrag, { uV: t(), uC: t(), uSwirl: { value: 9 } }),
      div: mk(divFrag, { uV: t() }),
      pres: mk(presFrag, { uP: t(), uD: t(), uKeep: { value: 1 } }),
      proj: mk(projFrag, { uV: t(), uP: t() }),
      dye: mk(dyeFrag, { uV: t(), uK: t(), uAspect: asp, uR: { value: 0.1 }, uAdd: { value: 0 }, uFade: { value: 0.5 }, uTime: { value: 0 }, uSeg: seg }),
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    this.tri = new THREE.Mesh(g, this.mats.vel)
    this.tri.frustumCulled = false
    this.scene.add(this.tri)
  }

  get dye() {
    return this.dyes[0].texture
  }
  get velocity() {
    return this.vel[0].texture
  }
  /** One cell of the dye grid, for reading its slope. */
  get cell() {
    return [1 / this.dyes[0].width, 1 / this.dyes[0].height] as const
  }
  get awake() {
    return this.dry < 7
  }

  resize(aspect: number) {
    if (Math.abs(aspect - this.aspect) < 0.001 && this.vel[0].width > 4) return
    this.aspect = aspect
    const w = Math.max(16, Math.round(this.rows * aspect))
    ;[...this.vel, ...this.prs, this.curl, this.div].forEach((t) => t.setSize(w, this.rows))
    this.dyes.forEach((t) => t.setSize(Math.max(16, Math.round(this.dyeRows * aspect)), this.dyeRows))
    this.mats.vel.uniforms.uPx.value.set(1 / w, 1 / this.rows)
    this.mats.vel.uniforms.uAspect.value = aspect
    this.clear()
  }

  clear() {
    const r = this.renderer
    ;[...this.vel, ...this.prs, ...this.dyes, this.curl, this.div].forEach((t) => {
      r.setRenderTarget(t)
      r.clear()
    })
    r.setRenderTarget(null)
    this.dry = 99
  }

  private run(m: THREE.RawShaderMaterial, to: THREE.WebGLRenderTarget) {
    this.tri.material = m
    this.renderer.setRenderTarget(to)
    this.renderer.render(this.scene, this.cam)
  }

  /** `still` pours without any movement, for people who asked for less of it. */
  step(dt: number, p: Pour, fade: number, still = false, rounds = 10) {
    this.dry = p.amount > 0.01 ? 0 : this.dry + dt
    if (!this.awake) return
    const h = Math.min(dt, 1 / 30)
    if (!still) this.time += h
    const m = this.mats
    const flip = (a: Pair) => a.reverse()
    if (still) {
      p.px = p.x
      p.py = p.y
    }

    m.vel.uniforms.uDt.value = h
    m.vel.uniforms.uSeg.value.set(p.px, p.py, p.x, p.y)
    m.vel.uniforms.uR.value = p.radius * 0.8
    // Cells per second, with a ceiling so a flick cannot tear the grid.
    const f = m.vel.uniforms.uForce.value as THREE.Vector2
    f.set((p.x - p.px) * this.aspect, p.y - p.py).multiplyScalar(this.rows * 11 * Math.min(1, p.amount))
    f.clampLength(0, 170)
    m.vel.uniforms.uV.value = this.vel[0].texture
    this.run(m.vel, this.vel[1])
    flip(this.vel)

    m.curl.uniforms.uV.value = this.vel[0].texture
    this.run(m.curl, this.curl)
    m.vort.uniforms.uV.value = this.vel[0].texture
    m.vort.uniforms.uC.value = this.curl.texture
    this.run(m.vort, this.vel[1])
    flip(this.vel)

    m.div.uniforms.uV.value = this.vel[0].texture
    this.run(m.div, this.div)
    m.pres.uniforms.uD.value = this.div.texture
    for (let i = 0; i < rounds; i++) {
      m.pres.uniforms.uKeep.value = i ? 1 : 0.8
      m.pres.uniforms.uP.value = this.prs[0].texture
      this.run(m.pres, this.prs[1])
      flip(this.prs)
    }
    m.proj.uniforms.uV.value = this.vel[0].texture
    m.proj.uniforms.uP.value = this.prs[0].texture
    this.run(m.proj, this.vel[1])
    flip(this.vel)

    const d = m.dye.uniforms
    d.uV.value = this.vel[0].texture
    d.uK.value = this.dyes[0].texture
    d.uR.value = p.radius
    d.uAdd.value = p.amount
    d.uFade.value = fade
    d.uTime.value = this.time
    this.run(m.dye, this.dyes[1])
    flip(this.dyes)
    this.renderer.setRenderTarget(null)
  }

  dispose() {
    ;[...this.vel, ...this.prs, ...this.dyes, this.curl, this.div].forEach((t) => t.dispose())
    Object.values(this.mats).forEach((m) => m.dispose())
    this.tri.geometry.dispose()
  }
}
