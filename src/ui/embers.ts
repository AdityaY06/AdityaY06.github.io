/** Two sheets of paper, one on the other. The top one burns with the scroll, and under the pointer. Plain WebGL2. */
const VS = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0,1);}`
const FS = `#version 300 es
precision highp float;out vec4 o;uniform vec2 uRes;uniform vec4 uBox;uniform vec3 uHand;uniform vec2 uFrom;uniform float uT,uTime,uLite,uPx,uSeed,uWhole;uniform sampler2D uA,uB;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 tex(sampler2D t,vec2 q){float k=uBox.z/uBox.w/1.6;if(k<1.)q.x=(q.x-.5)*k+.5;else q.y=(q.y-.5)/k+.5;return texture(t,q).rgb;}
void main(){
  vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);vec2 q=(px-uBox.xy)/uBox.zw;float S=length(uBox.zw);
  float grain=fbm(px/(S*.03)+uSeed*7.),fine=fbm(px/(S*.008)+uSeed*3.);
  // How deep inside the paper this point is; the rim is already singed.
  vec2 b=min(px-uBox.xy,uBox.xy+uBox.zw-px);float in_=min(b.x,b.y)/S;
  float bite=(grain*.032+fine*.010-.012);float rim=in_-max(bite,0.);float rimB=in_-max(bite,0.)*(1.-uWhole);
  float top=smoothstep(0.,.0016,rim),low=smoothstep(0.,.0016,rimB);
  vec2 d=q-uFrom;d.x*=uBox.z/uBox.w;float r=length(d)*.62;float a=atan(d.y,d.x);
  float fibre=n(vec2(a*22.,r*5.-uT*.6));float f=r*.84+grain*.27+fibre*.09*smoothstep(.05,.3,r);
  float hd=length(px-uHand.xy)/S;float hand=uHand.z*exp(-hd*hd*42.)*.60-.30-.18*grain;
  float e=max(uT*1.6-.06-f,hand);
  float gone=smoothstep(0.,.005,e),hot=exp(-abs(e)*90.),glow=exp(-max(-e,0.)*15.)*step(e,0.),after=exp(-max(e,0.)*22.)*gone,scorch=smoothstep(-.11,-.003,e);
  vec3 green=vec3(.16,.92,.55),gold=vec3(1.,.70,.24);vec3 lick=mix(green,gold,smoothstep(.33,.62,mix(grain,fibre,.3)));
  float live=step(.0005,uT)*step(uT,.9995)+step(.01,uHand.z);live=min(live,1.);
  vec3 A=tex(uA,q),B=tex(uB,q);
  A*=1.18;B*=1.18;
  float singe=exp(-max(rim,0.)*70.);A*=1.-.75*singe;B*=1.-.75*exp(-max(rimB,0.)*70.)*(1.-uWhole);
  B*=1.-.5*exp(-max(e,0.)*9.)*(1.-smoothstep(.9,1.,uT)); // the sheet above throws a shadow on the one below
  A*=1.-.93*scorch*live;
  vec3 c=B*low;float al=low;
  float cover=top*(1.-gone*live);c=mix(c,A,cover);al=max(al,cover);
  float on=top*live;vec3 fire=lick*(hot*1.5+after*.4+glow*.18)+vec3(1.,.97,.88)*pow(hot,5.)*1.2;fire*=on;
  // The rim keeps breathing.
  fire+=gold*(exp(-abs(rim)*620.)+.22*exp(-max(rim,0.)*110.)*top)*(1.-gone*live)*(.3+.7*n(px/(S*.02)+uTime*.7))*.95;
  float air=0.;
  for(int i=0;i<3;i++){float z=float(i);vec2 g=(px+vec2(sin(uTime*1.3+z*2.+px.y*.006)*16.,uTime*(95.+z*60.)*uPx))/(uPx*(34.+z*18.));vec2 id=floor(g);vec2 w=fract(g)-.5-(vec2(h(id+z),h(id+z+7.))-.5)*.7;
    float near=smoothstep(-.05,.02,e)*smoothstep(.40,.04,e)*live*smoothstep(-.16,.02,in_);float s=step(.84,h(id+z*3.1))*near*smoothstep(.085,0.,length(w));air+=s;fire+=lick*s*1.5;}
  if(uLite>.5)fire*=mix(.62,1.,al);
  c+=fire;o=vec4(c,clamp(max(al,max(max(fire.r,fire.g),fire.b)),0.,1.));
}`

export type Box = [x: number, y: number, w: number, h: number]
export function initEmbers(canvas: HTMLCanvasElement, names: string[]) {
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
  gl.useProgram(prog)
  const at = Object.fromEntries(['uRes', 'uBox', 'uHand', 'uFrom', 'uT', 'uTime', 'uLite', 'uPx', 'uSeed', 'uWhole', 'uA', 'uB'].map((n) => [n, gl.getUniformLocation(prog, n)]))
  gl.uniform1i(at.uA, 0)
  gl.uniform1i(at.uB, 1)
  const sheets: { t: WebGLTexture }[] = []
  /** Pictures arrive as they are needed: this one and the one under it. */
  const sheet = (i: number) => {
    if (sheets[i]) return sheets[i]
    const s = (sheets[i] = { t: gl.createTexture()! })
    gl.bindTexture(gl.TEXTURE_2D, s.t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([12, 20, 16, 255]))
    const im = new Image()
    im.src = names[i]
    void im.decode().then(() => {
      gl.bindTexture(gl.TEXTURE_2D, s.t)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    }).catch(() => {})
    return s
  }
  let k = 1
  return {
    size() {
      k = Math.min(devicePixelRatio || 1, 1.5)
      canvas.width = Math.round(canvas.clientWidth * k)
      canvas.height = Math.round(canvas.clientHeight * k)
      gl.viewport(0, 0, canvas.width, canvas.height)
    },
    draw(i: number, t: number, box: Box, hand: [number, number, number], lite: boolean) {
      const last = names.length - 1
      const a = Math.min(i, last)
      const b = Math.min(i + 1, last)
      if (b + 1 <= last) sheet(b + 1)
      ;[a, b].forEach((n, u) => {
        const s = sheet(n)
        gl.activeTexture(gl.TEXTURE0 + u)
        gl.bindTexture(gl.TEXTURE_2D, s.t)
      })
      gl.uniform2f(at.uRes, canvas.width, canvas.height)
      gl.uniform4f(at.uBox, box[0] * k, box[1] * k, box[2] * k, box[3] * k)
      gl.uniform3f(at.uHand, hand[0] * k, hand[1] * k, a === last ? 0 : hand[2])
      // Each sheet catches fire somewhere else.
      gl.uniform2f(at.uFrom, [0.08, 0.92, 0.5, 0.1, 0.9, 0.5][i % 6], [0.9, 0.8, 1, 0.1, 0.15, 0.5][i % 6])
      gl.uniform1f(at.uT, a === last ? 1 : t)
      gl.uniform1f(at.uTime, performance.now() / 1000)
      gl.uniform1f(at.uLite, lite ? 1 : 0)
      gl.uniform1f(at.uPx, k)
      gl.uniform1f(at.uSeed, 1)
      gl.uniform1f(at.uWhole, b === last ? 1 : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
}
