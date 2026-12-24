/** A page that burns away from one point. Plain WebGL2 on its own small canvas: one triangle, one shader. */
const VS = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0,1);}`
const FS = `#version 300 es
precision highp float;out vec4 o;uniform vec2 uRes,uFrom;uniform float uT,uTime,uLite,uPx;uniform vec3 uBg;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
void main(){
  vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);float S=length(uRes);
  vec2 d=px-uFrom;float r=length(d)/S;float a=atan(d.y,d.x);
  // Fire runs along threads: long fibres in the direction it travels, fine paper grain across it.
  float fibre=n(vec2(a*26.,r*5.-uT*.6));float grain=fbm(px/(S*.028));
  float far=smoothstep(.02,.22,r);
  float f=r*.84+grain*(.10+.18*far)+fibre*.10*far;
  float e=uT*1.36-.03-f; // over zero: burnt
  float burnt=smoothstep(0.,.006,e);
  float hot=exp(-abs(e)*95.),glow=exp(-max(-e,0.)*17.)*step(e,0.),inside=exp(-max(e,0.)*26.)*burnt;
  float char_=smoothstep(-.10,-.004,e)*(1.-burnt);
  vec3 gold=vec3(1.,.72,.26),green=vec3(.16,.92,.55);
  vec3 lick=mix(green,gold,smoothstep(.35,.75,mix(grain,fibre,far)));
  vec3 c=uBg*burnt;float al=max(burnt,char_*.86);
  c+=lick*(hot*1.5+inside*.55+glow*.16)+vec3(1.,.97,.88)*pow(hot,5.)*1.3;
  // Ash and sparks lift off the edge.
  for(int i=0;i<3;i++){float z=float(i);vec2 g=(px+vec2(sin(uTime*1.3+z*2.+px.y*.006)*16.,uTime*(120.+z*70.)*uPx))/(uPx*(30.+z*17.));vec2 id=floor(g);vec2 q=fract(g)-.5-(vec2(h(id+z),h(id+z+7.))-.5)*.7;
    float on=step(.86,h(id+z*3.1))*smoothstep(-.03,.02,e)*smoothstep(.34,.04,e);c+=lick*smoothstep(.085,.0,length(q))*on*1.6;}
  c=mix(c,c*vec3(.62),uLite*(1.-burnt)*char_);
  o=vec4(c,clamp(max(al,max(max(c.r,c.g),c.b)*(1.-uLite*.35)),0.,1.));
}`

export function initBurn(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false })
  if (!gl) return null
  const prog = gl.createProgram()!
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    gl.attachShader(prog, s)
  }
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null
  const at = Object.fromEntries(['uRes', 'uFrom', 'uT', 'uTime', 'uLite', 'uPx', 'uBg'].map((n) => [n, gl.getUniformLocation(prog, n)]))
  let raf = 0
  let stop = () => {}
  /** Runs the fire from one state to another; resolves when it is over or replaced. */
  const run = (from: number, to: number, ms: number, x: number, y: number, bg: [number, number, number], lite: boolean) =>
    new Promise<void>((done) => {
      stop()
      stop = () => (cancelAnimationFrame(raf), done())
      const k = Math.min(devicePixelRatio || 1, 1.5)
      canvas.width = Math.round(canvas.clientWidth * k)
      canvas.height = Math.round(canvas.clientHeight * k)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.useProgram(prog)
      gl.uniform2f(at.uRes, canvas.width, canvas.height)
      gl.uniform2f(at.uFrom, x * k, y * k)
      gl.uniform3f(at.uBg, ...bg)
      gl.uniform1f(at.uLite, lite ? 1 : 0)
      gl.uniform1f(at.uPx, k)
      const t0 = performance.now()
      const frame = () => {
        const u = Math.min(1, (performance.now() - t0) / ms)
        // Catches slowly, then runs.
        const e = u * (0.35 + 0.65 * u)
        gl.uniform1f(at.uT, from + (to - from) * e)
        gl.uniform1f(at.uTime, performance.now() / 1000)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        if (u < 1) raf = requestAnimationFrame(frame)
        else done()
      }
      frame()
    })
  return { run }
}
