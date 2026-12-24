import { futures, LIVES, MONTHS, type Futures, type Plan, type Switch } from './futures'

/**
 * Draws every life as one line of light. A decision never redraws them from nothing: each life has
 * the same luck in both plans, so its line slides from the old fate to the new one.
 */
const W = MONTHS + 1
/** Lives per row of the texture, so that phones with small textures cope too. */
const PER = 16
const vert = /* glsl */ `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uA, uB; uniform float uK, uTime, uIn, uAsp; uniform vec2 uCur; uniform float uOn; uniform vec4 uBox;
out float vWon; out float vHi; out float vX; out float vSeed;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
vec2 way(int life, int m){ ivec2 c = ivec2((life % ${PER})*${W} + m, life/${PER}); return mix(texelFetch(uA,c,0).xy, texelFetch(uB,c,0).xy, uK); }
float lift(vec2 p, float s, float x){
  // On the way everybody shares the lower part. Behind the door the lives spread out.
  float a = p.x*.62 + (s-.5)*.035*smoothstep(0.,.25,x);
  return mix(a, .60 + s*.46, p.y);
}
void main(){
  int seg = gl_VertexID / 2, life = seg / ${MONTHS}, m = seg % ${MONTHS} + gl_VertexID % 2;
  float s = h1(float(life)+.7), x = float(m)/${MONTHS}.;
  vec2 p = way(life, m);
  float y = lift(p, s, x);
  y += (.006*sin(x*9.-uTime*1.1+s*30.) + .004*sin(x*23.+uTime*1.7+s*70.)) * smoothstep(0.,.2,x);
  float mx = clamp((uCur.x-uBox.x)/uBox.z, 0., 1.);
  float cy = lift(way(life, int(mx*${MONTHS}.+.5)), s, mx);
  float d = (cy - (uCur.y-uBox.y)/uBox.w) * 60.;
  vHi = uOn * exp(-d*d);
  vWon = p.y; vX = x; vSeed = s;
  vec2 q = vec2(uBox.x + x*uBox.z, uBox.y + y*uBox.w);
  gl_Position = vec4(q*2.-1., 0., 1.);
}`
const frag = /* glsl */ `#version 300 es
precision highp float; in float vWon; in float vHi; in float vX; in float vSeed; out vec4 o;
uniform float uTime, uIn, uLight, uGain;
void main(){
  float front = uIn*1.15;
  float on = 1. - smoothstep(front-.02, front, vX), tip = smoothstep(front-.05, front-.01, vX)*on;
  float run = pow(.5+.5*sin(6.2831*(vX*1.6 - uTime*.16 - vSeed)), 40.);
  vec3 way = mix(vec3(.10,.34,.95), vec3(.25,.75,1.), vX), won = vec3(1.,.70,.22);
  vec3 c = mix(way, won, vWon);
  float a = uGain*(.055 + .05*vWon + run*.5 + tip*.6*step(uIn,.99) + vHi*.55) * on * smoothstep(0.,.04,vX);
  c = mix(c, vec3(1.), vHi*.35 + run*.2);
  if (uLight > .5) { c = mix(vec3(.03,.22,.5), vec3(.55,.33,0.), vWon); o = vec4(c*a*.62, a*.62); }
  else o = vec4(c*a, a*.4);
}`

export function initFates(o: { calm: boolean; small: boolean; light: () => boolean; onChange: () => void }) {
  const box = document.getElementById('fates')
  const canvas = box?.querySelector('canvas')
  if (!box || !canvas) return null
  const big = document.getElementById('fates-n')!
  const say = document.getElementById('fates-say')!
  const plan: Plan = {}
  let now = futures(plan)
  let shown = now.in100
  let k = 1
  let grow = o.calm ? 1 : 0

  const tell = (before: number | null) => {
    const d = before === null ? 0 : now.in100 - before
    say.textContent = before === null ? 'Flip a switch. The same 5,000 people meet the same luck, with one habit changed.' : d ? `${Math.abs(d)} ${d > 0 ? 'more' : 'fewer'} in every 100, with exactly the same luck.` : 'It makes no difference that shows here.'
  }

  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true })
  const lives = o.small ? 1600 : LIVES
  let u: Record<string, WebGLUniformLocation | null> = {}
  let tex: WebGLTexture[] = []
  let prev = now
  const rows = Math.ceil(LIVES / PER)
  const fill = (i: number, f: Futures) => {
    if (!gl) return
    const d = new Uint8Array(PER * W * rows * 2)
    for (let a = 0; a < LIVES; a++)
      for (let m = 0; m < W; m++) {
        const at = (Math.floor(a / PER) * PER * W + (a % PER) * W + m) * 2
        d[at] = Math.min(0.92, f.way[a * W + m]) * 255
        // Getting there bends a life upwards over most of a year; a jump would read as a grid.
        const g = Math.max(0, Math.min(1, (m - f.won[a] + 1) / 11))
        d[at + 1] = g * g * (3 - 2 * g) * 255
      }
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, tex[i])
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, PER * W, rows, 0, gl.RG, gl.UNSIGNED_BYTE, d)
  }
  if (gl) {
    const prog = gl.createProgram()!
    for (const [t, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(t)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      gl.attachShader(prog, s)
    }
    gl.linkProgram(prog)
    if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.useProgram(prog)
      u = Object.fromEntries(['uA', 'uB', 'uK', 'uTime', 'uIn', 'uCur', 'uOn', 'uBox', 'uLight', 'uGain'].map((n) => [n, gl.getUniformLocation(prog, n)]))
      tex = [0, 1].map((i) => {
        const t = gl.createTexture()!
        gl.activeTexture(gl.TEXTURE0 + i)
        gl.bindTexture(gl.TEXTURE_2D, t)
        for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.NEAREST)
        for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE)
        return t
      })
      fill(0, now)
      fill(1, now)
      gl.uniform1i(u.uA, 0)
      gl.uniform1i(u.uB, 1)
      gl.bindVertexArray(gl.createVertexArray())
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    } else console.warn('fates', gl.getProgramInfoLog(prog))
  }

  const cur = { x: 0, y: 0, on: 0, to: 0 }
  box.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect()
    cur.x = (e.clientX - r.left) / r.width
    cur.y = 1 - (e.clientY - r.top) / r.height
    cur.to = (e.target as HTMLElement).closest('button, a') ? 0 : 1
  }, { passive: true })
  box.addEventListener('pointerleave', () => (cur.to = 0))

  box.querySelectorAll<HTMLButtonElement>('[data-switch]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.dataset.switch as Switch
      plan[id] = !plan[id]
      b.setAttribute('aria-pressed', String(!!plan[id]))
      const before = now
      prev = now
      now = futures(plan)
      fill(0, prev)
      fill(1, now)
      k = o.calm ? 1 : 0
      tell(before.in100)
      if (o.calm) big.textContent = String(now.in100)
      o.onChange()
      if (o.calm) draw(0, 0)
    }),
  )
  tell(null)
  big.textContent = String(now.in100)

  function draw(t: number, dt: number) {
    k = Math.min(1, k + dt / 1.5)
    grow = Math.min(1, grow + dt / 2.4)
    cur.on += (cur.to - cur.on) * Math.min(1, dt * 9)
    const e = k * k * k * (k * (k * 6 - 15) + 10)
    const n = Math.round(prev.in100 + (now.in100 - prev.in100) * e)
    if (n !== shown) big.textContent = String((shown = n))
    if (!gl || !tex.length) return
    const dpr = Math.min(devicePixelRatio || 1, o.small ? 1.5 : 2)
    const [w, h] = [Math.round(canvas!.clientWidth * dpr), Math.round(canvas!.clientHeight * dpr)]
    if (canvas!.width !== w || canvas!.height !== h) {
      canvas!.width = w
      canvas!.height = h
    }
    gl.viewport(0, 0, w, h)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform1f(u.uK, e)
    gl.uniform1f(u.uTime, t)
    gl.uniform1f(u.uIn, grow)
    gl.uniform2f(u.uCur, cur.x, cur.y)
    gl.uniform1f(u.uOn, cur.on)
    gl.uniform1f(u.uLight, o.light() ? 1 : 0)
    gl.uniform1f(u.uGain, (o.small ? 1.5 : 1) * (dpr > 1.4 ? 1.35 : 0.9))
    if (o.small) gl.uniform4f(u.uBox, -0.02, 0.3, 1.04, 0.42)
    else gl.uniform4f(u.uBox, -0.01, 0.13, 1.02, 0.78)
    gl.drawArrays(gl.LINES, 0, lives * MONTHS * 2)
  }
  return { draw, get state() { return { in100: now.in100, k, grow } } }
}
