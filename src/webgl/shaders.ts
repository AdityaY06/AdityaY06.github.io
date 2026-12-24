/** The tunnel swings from side to side; `bend` in curves.ts is the same line, for the doors. */
const BEND = /* glsl */ `vec2 bend(float w){ return vec2(1.5*sin(w*.052), .55*sin(w*.037+1.)); }`
const NOISE = /* glsl */ `
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
`

/**
 * Threads: instanced ribbons that read their centre line from a texture. The fourth number of the
 * held row says how far along its timeline a point is, so light and growth travel out of the hand,
 * along the main line, into a branch and on into its twigs without a break.
 */
export const threadVert = /* glsl */ `
precision highp float; precision highp int;
in float aI; in float aSide;
in vec4 iA; // row, seed, width, gold
in vec4 iB; // project or -1, kind (0 project, 1 fibre, 2 main line, 3 twig), idea, delay
in vec2 iC; // where it leaves the main line and where it returns
uniform highp sampler2D uCurves;
uniform sampler2D uVel;
uniform mat4 viewMatrix, projectionMatrix;
uniform float uPhase, uTime, uPush, uEnergy, uActive, uWidth, uFlow, uTun, uTravel;
uniform vec2 uMouse, uView;
uniform vec4 uWave; // a ring that runs outwards: centre, radius, strength
uniform vec4 uPluck[10];
uniform int uM;
out float vV; out float vU; out float vQ; out float vSeed; out float vTone; out float vHot; out float vP1; out float vKnot;
flat out vec4 vB;
out vec3 vT; // flight: distance ahead, place along the year, how gold
const float PI = 3.14159265;

${BEND}
vec4 at(int i){
  i = clamp(i, 0, uM-1);
  int row = int(iA.x + .5) * 4;
  float s = iA.y, u = float(i) / float(uM-1);
  float p1 = smoothstep(0., 1., clamp(uPhase*1.5 - s*.5, 0., 1.));
  float p2 = smoothstep(0., 1., clamp((uPhase-1.)*1.5 - s*.5, 0., 1.));
  vec4 h = texelFetch(uCurves, ivec2(i,row), 0);
  float q = h.w;
  vec3 a = h.xyz;

  // Held: sway depends on place, not on the strand, so whatever touches keeps touching.
  float free = smoothstep(.0, .5, q);
  float amp = .045 * (1. + uEnergy*1.4);
  a.y += free * amp * (sin(a.x*1.5 - uTime*1.1) + .55*sin(a.x*3.4 + a.y*1.3 + uTime*1.5));
  a.x += free * amp * .5 * sin(a.y*2.1 + uTime*.8);
  a.z += free * amp * 2. * sin(a.x*.9 + a.y*.7 - uTime*.6);
  // Loose strands crackle a little, more when somebody stirs them.
  float loose = iB.y > .5 && iB.y < 1.5 ? free : iB.y > 2.5 ? u : 0.;
  a.y += loose * (.006 + .012*uEnergy) * sin(q*83. + uTime*6. + s*40.) * sin(q*31. - uTime*4.3 + s*17.);
  // The liquid drags them along.
  vec2 fl = texture(uVel, clamp(a.xy/uView*.5+.5, 0., 1.)).xy;
  a.xy += clamp(fl*uFlow, -.4, .4) * free;

  vec3 p = mix(a, texelFetch(uCurves, ivec2(i,row+1), 0).xyz, p1);
  p = mix(p, texelFetch(uCurves, ivec2(i,row+2), 0).xyz, p2);
  float roam = p1 * mix(1., .35, p2);
  p += roam * .13 * (1. + uEnergy) * vec3(
    sin(u*6. + uTime*.7 + s*40.) * .4,
    sin(u*7.3 - uTime*.9 + s*70.) + .5*sin(u*17. + uTime*1.3 + s*23.),
    sin(u*4.1 + uTime*.5 + s*20.));

  if (uTun > 0.) { // the year seen from inside: every thread runs along the wall of a tunnel
    vec3 k = texelFetch(uCurves, ivec2(i,row+3), 0).xyz;
    float w = k.z - uTravel, a = k.x + .55*sin(w*.07 + k.x*2.) + .05*sin(w*.26 + s*30. + uTime*.6), calm_ = exp(-(10.-k.z)*.06);
    float r = k.y * (1. + .12*sin(w*.17 + s*20.) + .05*calm_*sin(w*.7 - uTime*1.7 + s*50.));
    vec3 f = vec3(cos(a)*r*1.3, sin(a)*r*.86, k.z);
    f.xy += bend(w) - bend(10. - uTravel);
    p = mix(p, f, smoothstep(0., 1., clamp(uTun*1.5 - s*.5, 0., 1.)));
  }

  if (iB.x >= 0.) { // plucked like a string: standing wave that dies out
    vec4 k = uPluck[int(iB.x + .5)];
    float w = clamp(mix(q, u, p1), 0., 1.);
    p.y += k.x * sin(PI*w) * sin(PI*w*3. + k.z) * cos(k.y*34.) * exp(-k.y*2.6);
  }
  float far = max(.2, (10. - p.z) * .1); // the cursor is a line of sight, so it reaches further the deeper it goes
  vec2 d = p.xy/far - uMouse;
  p.xy += far * (d / (length(d) + .25)) * exp(-dot(d,d)*1.5) * uPush * mix(free*.55, mix(1., .35, p2), p1);
  if (uWave.w > .001) {
    vec2 e = p.xy/far - uWave.xy; float l = length(e), g = (l - uWave.z) / .42;
    p.xy += far * e/(l+.2) * exp(-g*g) * uWave.w * mix(free*.6, 1., p1);
  }
  // Past the first screen the liquid still pulls on whatever it touches.
  vec2 fz = texture(uVel, clamp(p.xy/far/uView*.5+.5, 0., 1.)).xy;
  p.xy += far * clamp(fz*uFlow*1.6, -.5, .5) * p1;
  return vec4(p, q);
}

void main(){
  int i = int(aI + .5);
  vec4 c4 = at(i);
  vec3 c = c4.xyz, a = at(i-1).xyz, b = at(i+1).xyz;
  vec4 vc = viewMatrix * vec4(c,1.);
  vec3 t = normalize((viewMatrix * vec4(b-a,0.)).xyz + 1e-5);
  vec3 side = normalize(cross(t, normalize(-vc.xyz)) + 1e-5);
  float p0 = 1. - smoothstep(0., .5, uPhase);
  vU = aI / float(uM-1); vQ = c4.w; vV = aSide; vSeed = iA.y; vTone = iA.w; vB = iB;
  vP1 = clamp(uPhase, 0., 2.);
  vT = vec3(10.-c.z, c.z-uTravel, smoothstep(.5, -.7, (c.x - bend(c.z-uTravel).x + bend(10.-uTravel).x)/max(1., iA.w+2.4)));
  float hot = 0.;
  if (iB.x >= 0.) {
    hot = uPluck[int(iB.x+.5)].w * mix(iB.y < .5 ? 1. : 0., iB.y < .5 ? 1. : .8, p0);
    if (iB.y < .5 && uActive == iB.x) hot = max(hot, smoothstep(.4,1.,uPhase)*(1.-smoothstep(1.2,1.6,uPhase)));
  }
  vHot = hot;
  // A bright knot where a branch leaves the line and where it comes back.
  vec2 kn = (vec2(vQ) - iC) / .013;
  vKnot = iB.y < .5 ? p0 * (exp(-kn.x*kn.x) + (iC.y > 0. ? exp(-kn.y*kn.y) : 0.)) : 0.;
  float heldW = iB.y > 2.5 ? pow(1.-vU, .7) + .12 : .42 + .58*smoothstep(0., .22, vQ);
  float grow = mix(heldW, mix(1., 1.25 - vU, clamp(uPhase-1.,0.,1.)), clamp(uPhase,0.,1.));
  float w = iA.z * uWidth * mix(grow, 1.5, uTun) * (1. + hot*.9 + vKnot*1.1);
  vc.xyz += side * aSide * w;
  gl_Position = projectionMatrix * vc;
}
`

export const threadFrag = /* glsl */ `
precision highp float;
in float vV; in float vU; in float vQ; in float vSeed; in float vTone; in float vHot; in float vP1; in float vKnot;
flat in vec4 vB; in vec3 vT;
uniform float uTime, uGain, uGrow, uLight, uEnergy, uTun;
uniform vec4 uTint; // the colour of the world on screen, and how much of it
out vec4 o;
${NOISE}
void main(){
  float av = abs(vV);
  float heldK = 1. - smoothstep(0., .45, vP1);
  float shape = 1. - smoothstep(.62, 1., av);
  float twig = step(2.5, vB.y), line = step(1.5, vB.y) * (1.-twig), main_ = 1. - step(.5, vB.y);
  // No thread may end in a cut: loose ends fade, and in flight both ends are loose.
  float loose = smoothstep(.02, .3, vP1) * (1. - smoothstep(1.3, 1.9, vP1));
  float ends = smoothstep(0., mix(.012, .16, loose), vU) * (1. - smoothstep(mix(.86, .84, loose), 1., vU));
  // Time runs out of the fists: the main line first, then every branch when its turn comes.
  float front = uGrow*1.9 - vB.w;
  float grown = 1. - smoothstep(front-.05, front, vQ);
  float tip = smoothstep(front-.09, front-.015, vQ) * grown * (1.-smoothstep(.96,1.,uGrow)) * heldK;
  // Twigs are variants: they sprout, reach out, and are pruned from the tip back.
  float life = fract(uTime*(.11 + .08*vSeed) + vSeed*7.);
  float reach = smoothstep(0., .38, life) * (1. - smoothstep(.66, .98, life));
  float cut = smoothstep(.62, .7, life);
  float alive = mix(1., 1. - smoothstep(reach-.14, reach+.001, vU), twig*heldK);
  float ember = twig*heldK*cut * smoothstep(reach-.3, reach-.05, vU) * alive;
  tip += twig*heldK*(1.-cut) * smoothstep(reach-.2, reach-.06, vU) * alive * .35;
  // Not built yet: dotted.
  float dots = mix(1., smoothstep(.30,.52, abs(fract(vQ*34. - uTime*.35)-.5)*2.), vB.z*heldK);

  // Silk: long fibres sliding along the ribbon.
  float run = mix(vU*16. - uTime*1.1, vQ*20. - uTime*3.2, heldK);
  float fib = noise(vec2(vV*4. + vSeed*50., run)) * .55
            + noise(vec2(vV*11. + vSeed*9., run*.44 + 7.)) * .45;
  fib = smoothstep(.22, .86, fib);
  float core = exp(-vV*vV*5.);
  // Light leaves the hand and follows its branch; everything on one branch flashes together.
  float beat = vB.x < 0. ? vSeed*.15 : fract(vB.x*.37);
  float pulse = mix(pow(.5 + .5*sin(6.2831*(vU*1.4 + uTime*.13 + vSeed*7.)), 26.),
                    pow(.5 + .5*sin(6.2831*(vQ*.9 - uTime*.42 - beat)), 18.) * (1. + line*.4), heldK);

  // In flight, light rushes past along the walls.
  float rush = pow(.5+.5*sin(vT.y*.55 + vSeed*44. + uTime*2.2), 22.);
  pulse = mix(pulse, rush*(1.4+uEnergy), uTun);
  fib = mix(fib, smoothstep(.2,.86, noise(vec2(vV*4.+vSeed*50., vT.y*1.4))), uTun);
  float fog = mix(1., smoothstep(1.4, 5., vT.x) * exp(-max(vT.x-9.,0.)*.036), uTun);

  vec3 deep = vec3(.002,.050,.022), em = vec3(.022,.62,.25), pale = vec3(.55,1.25,.74);
  deep = mix(deep, uTint.rgb*.05, uTint.a); em = mix(em, uTint.rgb*.62, uTint.a); pale = mix(pale, uTint.rgb*.75 + .45, uTint.a);
  vec3 gdeep = vec3(.10,.050,.004), gold = vec3(.95,.52,.09), gpale = vec3(1.7,1.2,.52);
  // A branch only takes its own colour once it has left the main line.
  float own = mix(1., vB.x < 0. || twig > .5 ? 1. : smoothstep(.10, .34, vQ), heldK);
  float g = clamp(max(max(mix(vTone*own, vT.z*.95, uTun), vHot), ember), 0., 1.);
  vec3 lo = mix(deep, gdeep, g), md = mix(em, gold, g), hi = mix(pale, gpale, g);
  vec3 c = mix(lo, md, fib*.85 + core*.15);
  c += hi * (core*pulse*(.9+uEnergy) + tip*2.2 + vHot*core*.75 + core*core*(.16 + heldK*(.42*main_ + .20*line)) + vKnot*2.4 + ember*.9);

  float a = shape * ends * grown * alive * dots;
  float gain = uGain * fog * mix(1., mix(1., .62, twig), heldK);
  vec3 dark = c * a * gain;
  float da = a * gain * .42;

  vec3 wet = mix(mix(vec3(.012,.115,.060), vec3(.028,.21,.105), fib), uTint.rgb*(.10+.14*fib), uTint.a);
  vec3 ink = mix(wet, vec3(.42,.20,.012), g);
  float la = a * min(1., gain) * mix(.80, .55, twig*heldK) * (.62 + .38*fib);
  o = mix(vec4(dark, da), vec4(ink*la, la), uLight);
}
`

/** The figure: a cut-out photograph with depth, relit by the threads. */
export const figureVert = /* glsl */ `
in vec3 position; in vec2 uv;
uniform mat4 modelViewMatrix, projectionMatrix;
out vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }
`
export const figureFrag = /* glsl */ `
precision highp float;
in vec2 vUv;
uniform sampler2D uMap, uAux;
uniform sampler2D uMap2, uAux2, uDye; // the other self, and the liquid that shows him
uniform vec2 uRes, uCell;
uniform float uOther; // 1 once the second portrait has loaded
uniform vec2 uTilt, uCursor, uFistL, uFistR, uTexel, uFace;
uniform float uReveal, uTime, uEnergy, uAspect, uLight, uCells;
uniform vec2 uHot; // energy in the left and right hand
uniform float uSlip; // time slipping
uniform float uBreath;
out vec4 o;
${NOISE}
void main(){
  // Depth parallax: near things slide against far things.
  float d0 = texture(uAux, vUv).r;
  vec2 uv = vUv - uTilt * (d0 - .45) * .021;
  // Time slip: rows of the picture jump sideways.
  float row = hash(vec2(floor(vUv.y*54.), floor(uTime*5.)));
  uv.x += (row - .5) * step(.45, row) * uSlip * .075;
  // He breathes: the chest widens and lifts by a few pixels, the throne stays still.
  vec2 ch = (vUv - vec2(.5,.655)) * vec2(uAspect,1.);
  uv -= vec2(ch.x*.016, .0021) * exp(-dot(ch*vec2(4.6,5.6), ch*vec2(4.6,5.6))) * uBreath;
  vec4 t = texture(uMap, uv);
  vec3 x = texture(uAux, uv).rgb;

  // Where the liquid is thick, another timeline shows: the same man, in the helm.
  float m = 0., brim = 0., rimw = 0.;
  vec2 bend = vec2(0.), slope = vec2(0.), lens = vec2(0.);
  if (uOther > 0.) {
    vec2 sc = gl_FragCoord.xy / uRes;
    float k0 = texture(uDye, sc).x;
    slope = vec2(texture(uDye, sc+vec2(uCell.x*1.5,0.)).x - texture(uDye, sc-vec2(uCell.x*1.5,0.)).x,
                 texture(uDye, sc+vec2(0.,uCell.y*1.5)).x - texture(uDye, sc-vec2(0.,uCell.y*1.5)).x);
    k0 *= uOther;
    // Distance to the shoreline in cells of the liquid, so the rim is one crisp line however thin the pour.
    float gl = length(slope), far = (k0 - .43) * 3. / max(gl, .004);
    vec2 dir = slope / max(gl, 1e-4);
    m = smoothstep(-.6, .6, far);
    rimw = exp(-far*far/2.6) * smoothstep(.01, .04, gl);
    brim = smoothstep(-1.5, .5, far) * exp(-max(far, 0.)*.24) * smoothstep(.01, .04, gl);
    // The rim of the drop is a lens.
    bend = -dir * brim * .012;
    lens = dir * brim;
    vec4 t2 = texture(uMap2, uv + bend); vec3 x2 = texture(uAux2, uv + bend).rgb;
    t = mix(texture(uMap, uv + bend*.6), t2, m);
    x = mix(x, x2, m);
  }
  float depth = x.r, rim = x.g, person = x.b;
  vec3 alb = t.rgb;

  vec2 q = vec2(uAspect, 1.);
  float dx = texture(uAux, uv+vec2(uTexel.x*2.,0.)).r - texture(uAux, uv-vec2(uTexel.x*2.,0.)).r;
  float dy = texture(uAux, uv+vec2(0.,uTexel.y*2.)).r - texture(uAux, uv-vec2(0.,uTexel.y*2.)).r;
  vec3 n = normalize(vec3(-dx*5., -dy*5., 1.));

  vec3 green = vec3(.10,1.,.42), gold = vec3(1.,.62,.16);
  float lum = dot(alb, vec3(.3,.6,.1));
  // The light the threads throw back on the hands and sleeves.
  float fl = exp(-dot((uv-uFistL)*q,(uv-uFistL)*q)*26.), fr = exp(-dot((uv-uFistR)*q,(uv-uFistR)*q)*26.);
  float breath = .8 + .2*sin(uTime*.9);
  vec3 c = alb * 1.12;
  c += alb * green * (fl*(1.5+uHot.x*3.) + fr*(1.5+uHot.y*3.)) * breath * (1.-uLight);
  // Rim light from the glow behind the throne.
  float side = smoothstep(.05,.5,abs(uv.x-.5));
  c += green * rim*rim * (.16 + .30*side + lum*1.6) * (.85+.3*uEnergy) * (1.-uLight) * smoothstep(.02,.3,uv.y);
  // The cursor carries a small lamp.
  vec3 L = vec3((uCursor-uv)*q, .22);
  float fall = 1. / (1. + dot(L.xy,L.xy)*26.);
  c += (alb+.004) * green * max(dot(n, normalize(L)),0.) * fall * 2.3 * (1.-uLight*.7) * (1.-.72*m);
  // Gold seams wake up when a thread is plucked.
  float seam = smoothstep(.05,.22, t.r - t.b*1.6) * (1.-smoothstep(.2,.5,person));
  float run = pow(.5+.5*sin(uv.y*9. - uTime*1.4 + noise(uv*7.)*5.), 6.);
  c += gold * seam * (.25 + run*.9 + (uHot.x+uHot.y)*1.6);

  if (uOther > 0.) {
    // The seams in his armour and horns are lit from inside.
    float vein = smoothstep(.10,.34, t.g - max(t.r, t.b)*1.25) * m;
    c += green * vein * (.35 + .5*pow(.5+.5*sin(uv.y*16. - uTime*2.4), 4.));
    // Hammered metal: the cursor's lamp slides over every dent.
    vec2 e = uTexel*1.4; vec3 lw = vec3(.3,.6,.1);
    float gx = dot(texture(uMap2, uv+vec2(e.x,0.)).rgb - texture(uMap2, uv-vec2(e.x,0.)).rgb, lw), gy = dot(texture(uMap2, uv+vec2(0.,e.y)).rgb - texture(uMap2, uv-vec2(0.,e.y)).rgb, lw);
    vec3 nm = normalize(vec3(-gx*7. - dx*3., -gy*7. - dy*3., 1.)), hv = normalize(normalize(L) + vec3(0.,0.,1.));
    float skin = smoothstep(.10, .24, alb.r - alb.b) * smoothstep(.12, .3, alb.r) * (1.-smoothstep(.018,.030,length((uv-uFace)*q*vec2(1.,.62))));
    float shine = pow(max(dot(nm, hv), 0.), 26.) * fall * m * (1.-skin) * smoothstep(.004,.06,lum);
    c += (alb*3.4 + vec3(.05,.075,.055)) * shine * (1.-uLight*.5);
    // Meniscus: a bright green line with a hard highlight on its upper left.
    float glint = pow(max(dot(normalize(vec3(-lens*1.5, .6)), normalize(vec3(-.5,.75,.42))), 0.), 14.) * brim;
    c = c*(1. - .30*brim) + (green*(.10*brim + .85*rimw) + vec3(.75,1.,.85)*glint*.75) * mix(1., .6, uLight);
  }

  // Dot matrix: the picture resolves out of light points, and leaves the same way.
  vec2 cells = vec2(uCells*uAspect, uCells);
  vec2 id = floor(uv*cells), f = fract(uv*cells) - .5;
  vec2 cc = (id+.5)/cells;
  float r = distance((cc-vec2(.5,.58))*q, vec2(0.)) * .62 + hash(id)*.22;
  float k = clamp(uReveal*1.95 - r, 0., 1.);
  float solid = smoothstep(.62, 1., k);
  vec4 ct = texture(uMap, cc);
  float cl = pow(dot(ct.rgb, vec3(.3,.6,.1)), .42) + texture(uAux,cc).g*.45;
  float dot_ = 1. - smoothstep(.0, .12, length(f) - cl*.62*smoothstep(0.,.45,k));
  vec3 dc = mix(green*.55, vec3(.85,1.,.9), smoothstep(.35,.8,cl)) * (.35+cl) * (1.-uLight) + vec3(.01,.09,.05)*uLight;
  float da = dot_ * step(.35, ct.a) * smoothstep(0., .1, k);

  float alpha = mix(da, t.a, solid);
  vec3 col = mix(dc*da, c*t.a, solid);
  // Echoes of the same moment, a little early and a little late.
  if (uSlip > .004) {
    float w = uSlip * (.035 + .05*uSlip);
    vec4 e1 = texture(uMap, uv + vec2(w, 0.)), e2 = texture(uMap, uv - vec2(w, 0.)), e3 = texture(uMap, uv + vec2(w*2.1, 0.)), e4 = texture(uMap, uv - vec2(w*2.1, 0.));
    vec3 lw = vec3(.3,.6,.1);
    vec3 ghost = green * (e1.a*(.05+dot(e1.rgb,lw)*2.2) + .55*e3.a*(.04+dot(e3.rgb,lw)*2.)) + gold * (e2.a*(.03+dot(e2.rgb,lw)*1.6) + .55*e4.a*(.03+dot(e4.rgb,lw)*1.4));
    float ga = clamp(max(max(e1.a,e2.a), .55*max(e3.a,e4.a)), 0., 1.) * min(1., uSlip*1.6) * solid;
    col += ghost * ga * (1.-alpha) * (1.-uLight*.6) + ghost * .25 * uSlip * alpha * (1.-uLight);
    alpha = max(alpha, ga * mix(.35, .5, uLight));
  }
  // Outside his outline only the skin of the liquid is visible.
  if (uOther > 0.) {
    vec2 rim_ = smoothstep(vec2(0.), vec2(.04), vUv) * (1. - smoothstep(vec2(.96), vec2(1.), vUv));
    float edge = (1.-alpha) * rim_.x * rim_.y * uReveal, film = edge * (rimw + brim*.22);
    float gl2 = pow(max(dot(normalize(vec3(-lens*1.5, .6)), normalize(vec3(-.5,.75,.42))), 0.), 14.) * brim * edge;
    col += (green*.30*film + vec3(.6,1.,.75)*gl2*.35) * (1.-uLight);
    alpha = max(alpha, film * mix(.12, .45, uLight));
    col += vec3(.02,.17,.09) * film * .45 * uLight;
  }
  o = vec4(col, alpha);
}
`

/** Glow behind the throne. In the light theme only its grid remains. */
export const glowFrag = /* glsl */ `
precision highp float;
in vec2 vUv;
uniform float uTime, uGain, uLight, uEnergy, uBeam;
uniform vec2 uCursor;
out vec4 o;
${NOISE}
void main(){
  vec2 p = (vUv - .5) * vec2(12., 8.);
  float w = .72 + .10*noise(vec2(p.y*.6 - uTime*.25, 3.));
  float beam = exp(-pow(abs(p.x)/w, 2.3)) * smoothstep(-4.,-1.,p.y);
  float rays = noise(vec2(p.x*7., p.y*.35 - uTime*.35)) * .55 + noise(vec2(p.x*19., p.y*.2 - uTime*.2))*.45;
  float wide = exp(-abs(p.x)*.72) * exp(-pow(p.y*.30,2.));
  vec3 c = vec3(.70,1.05,.80)*beam*uBeam*(.46+.60*rays) + vec3(.008,.135,.060)*wide*(.62+.5*rays);
  float hem = smoothstep(0., .3, vUv.y); // no visible lower edge on tall screens
  beam *= hem * uBeam;
  c *= hem * uGain * (1. + uEnergy*.25);

  // Warp grid, far behind, dimpled by the cursor.
  vec2 g = p; vec2 dc = g - uCursor;
  g -= dc * exp(-dot(dc,dc)*.35) * .42;
  vec2 fw = max(fwidth(g*1.25), vec2(1e-4)), gd = abs(fract(g*1.25-.5)-.5)/fw;
  float line = 1. - min(min(gd.x,gd.y),1.);
  float gm = line * (.018 + .16*exp(-dot(dc,dc)*.42)) * exp(-dot(p*.17,p*.17)*1.6);
  c += vec3(.05,.55,.26) * gm * uGain;

  // By day the canvas adds only the grid: the sun is CSS, so it can sit behind the name.
  float ga = gm*1.6;
  o = mix(vec4(c, clamp(beam*.8,0.,1.)*uGain), vec4(vec3(.02,.17,.09)*ga, ga)*min(uGain,1.), uLight);
}
`

/** Dust: scatters from the cursor and settles; gathers in the crown of the tree. */
export const dustVert = /* glsl */ `
precision highp float;
in vec3 position; in vec3 aTree; in vec2 aS;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec2 uMouse, uView; uniform float uPush, uTime, uPhase, uDpr, uEnergy, uTun, uTravel, uFlow; uniform vec4 uWave; uniform sampler2D uVel;
out float vA; out float vTone;
void main(){
  float s = aS.x;
  vec3 p = position;
  float k = smoothstep(0.,1., clamp((uPhase-1.)*1.7 - s*.7, 0., 1.));
  p += vec3(sin(uTime*.35+s*61.), cos(uTime*.28+s*37.), sin(uTime*.22+s*19.)) * mix(.16,.05,k);
  p = mix(p, aTree + vec3(sin(uTime*.6+s*50.),cos(uTime*.5+s*31.),0.)*.045, k);
  if (uTun > 0.) { // specks streak past in flight
    float z = mod(position.z*6. + s*40. + uTravel, 52.) - 43.;
    p = mix(p, vec3(position.xy*(.55+.5*s), z), uTun);
  }
  float far = max(.2, (10.-p.z)*.1);
  vec2 fz = texture(uVel, clamp(p.xy/far/uView*.5+.5, 0., 1.)).xy;
  p.xy += far * clamp(fz*uFlow*2.4, -.8, .8);
  if (uWave.w > .001) { vec2 e = p.xy/far - uWave.xy; float l = length(e), g = (l-uWave.z)/.5; p.xy += far * e/(l+.15) * exp(-g*g) * uWave.w * (1.4 + s); }
  vec2 d = p.xy - uMouse; float l2 = dot(d,d);
  p.xy += d/(sqrt(l2)+.08) * exp(-l2*1.7) * uPush * 3.2;
  vec4 v = viewMatrix * vec4(p,1.);
  gl_Position = projectionMatrix * v;
  float tw = .55 + .45*sin(uTime*(1.+s*2.) + s*90.);
  vA = tw * (.25+aS.y) * smoothstep(.4,2.,-v.z) * mix(1.,1.7,k);
  vTone = step(.82, fract(s*13.7));
  gl_PointSize = (1.1 + aS.y*aS.y*aS.y*7.) * uDpr * 9. / max(1.,-v.z) * mix(1.,1.25,k);
}
`
export const dustFrag = /* glsl */ `
precision highp float;
in float vA; in float vTone; uniform float uGain, uLight; uniform vec4 uTint; out vec4 o;
void main(){
  float r = length(gl_PointCoord-.5)*2.;
  float a = (exp(-r*r*5.) - .007) * vA * uGain; if (a <= 0.) discard;
  vec3 c = mix(mix(vec3(.12,1.,.46), uTint.rgb, uTint.a), vec3(1.2,.78,.26), vTone);
  o = mix(vec4(c*a*1.3, 0.), vec4(mix(vec3(.02,.15,.08),vec3(.5,.26,.02),vTone),1.)*min(a,1.)*.55, uLight);
}
`

export const quadVert = /* glsl */ `
in vec3 position; out vec2 vUv;
void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }
`
export const brightFrag = /* glsl */ `
precision highp float; in vec2 vUv; uniform sampler2D uT; uniform vec2 uPx; uniform float uKnee; out vec4 o;
void main(){ vec3 c = vec3(0.);
  for (int y=0;y<2;y++) for (int x=0;x<2;x++) c += min(texture(uT, vUv + (vec2(x,y)-.5)*uPx*2.).rgb, vec3(4.));
  c *= .25; float m = max(c.r,max(c.g,c.b)); o = vec4(c * max(0., m-uKnee)/max(m,1e-4), 1.); }
`
export const blurFrag = /* glsl */ `
precision highp float; in vec2 vUv; uniform sampler2D uT; uniform vec2 uDir; out vec4 o;
void main(){ vec3 c = texture(uT,vUv).rgb*.2270; 
  c += (texture(uT,vUv+uDir*1.3846).rgb + texture(uT,vUv-uDir*1.3846).rgb)*.3162;
  c += (texture(uT,vUv+uDir*3.2308).rgb + texture(uT,vUv-uDir*3.2308).rgb)*.0703; o = vec4(c,1.); }
`
export const finalFrag = /* glsl */ `
precision highp float; in vec2 vUv; uniform sampler2D uT, uB1, uB2, uDye; uniform vec2 uCell; uniform vec4 uInk; uniform float uBloom, uLight; out vec4 o;
vec3 enc(vec3 c){ return mix(c*12.92, 1.055*pow(max(c,vec3(1e-5)), vec3(1./2.4))-.055, step(.0031308,c)); }
void main(){
  vec2 uv = vUv; float rimw = 0., film = 0., glint = 0.;
  if (uInk.a > .003) { // clear liquid: it bends what lies behind it and catches light along its rim
    float k = texture(uDye, uv).x;
    vec2 sl = vec2(texture(uDye, uv+vec2(uCell.x*1.5,0.)).x - texture(uDye, uv-vec2(uCell.x*1.5,0.)).x, texture(uDye, uv+vec2(0.,uCell.y*1.5)).x - texture(uDye, uv-vec2(0.,uCell.y*1.5)).x);
    float gl = length(sl), far = (k-.43)*3./max(gl,.004), on = smoothstep(.01,.04,gl);
    vec2 dir = sl/max(gl,1e-4);
    rimw = exp(-far*far/2.6)*on*uInk.a; film = smoothstep(-.6,.6,far)*uInk.a;
    float brim = smoothstep(-1.5,.5,far)*exp(-max(far,0.)*.24)*on;
    glint = pow(max(dot(normalize(vec3(-dir*brim*1.5,.6)), normalize(vec3(-.5,.75,.42))),0.),14.)*brim*uInk.a;
    uv -= dir*brim*.03*uInk.a;
  }
  vec4 s = texture(uT, uv);
  vec3 c = s.rgb*(1.+film*.5) + uInk.rgb*(rimw*.5+film*.012)*(1.-uLight) + vec3(.7,1.,.85)*glint*.35*(1.-uLight) + (texture(uB1,vUv).rgb*.75 + texture(uB2,vUv).rgb*.95) * uBloom;
  // Shoulder only: skin and stone pass through untouched, hot threads roll off to white.
  vec3 over = max(c-.62, 0.); c = min(c,vec3(.62)) + .38*(1.-exp(-over/.38));
  float g = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453);
  // Ink is opaque pigment: encode the colour itself, not colour times coverage, or it turns milky.
  if (uLight > .5) { float ia = max(rimw*.5, film*.05); c = c*(1.-ia) + uInk.rgb*.2*ia; s.a = max(s.a, ia); }
  float al = max(clamp(s.a,0.,1.), 1e-4);
  c = mix(enc(c), enc(min(c/al,vec3(1.)))*al, uLight) + (g-.5)/255.;
  // Colour above its own alpha is not a valid premultiplied pixel: Chrome adds it, Safari cuts it off.
  c = clamp(c, 0., 1.);
  o = vec4(c, max(clamp(s.a,0.,1.), max(c.r, max(c.g, c.b))));
}
`
