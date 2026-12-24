/** Everything here works in screen pixels, y down, so a tracked point needs no conversion. */
const PX = /* glsl */ `
  uniform vec2 uRes;
  vec4 place(vec2 p) { return vec4(p.x / uRes.x * 2. - 1., 1. - p.y / uRes.y * 2., 0., 1.); }
`
export const quad = /* glsl */ `${PX}
  uniform vec2 uAt, uSize; uniform float uTurn;
  out vec2 vUv, vPx;
  void main() {
    vUv = uv; vUv.y = 1. - vUv.y;
    vec2 q = (vUv - .5) * uSize;
    float c = cos(uTurn), s = sin(uTurn);
    vPx = uAt + vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    gl_Position = place(vPx);
  }`

export const hall = /* glsl */ `
  precision highp float;
  in vec2 vUv, vPx; out vec4 o;
  uniform vec2 uRes, uMid; uniform float uTime, uPower, uWave;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453); }
  float dust(vec2 p, float cell, float seed) {
    p.y += uTime * (9. + seed * 6.); p.x += sin(uTime * .3 + p.y * .01) * 12.;
    vec2 i = floor(p / cell), f = fract(p / cell) - .5;
    float r = hash(i + seed);
    vec2 at = vec2(hash(i + 3.1 + seed), hash(i + 7.7 + seed)) - .5;
    return smoothstep(.07 * r + .01, 0., length(f - at * .8)) * step(.55, r) * (.5 + .5 * sin(uTime * (1. + r) + r * 40.));
  }
  void main() {
    vec2 u = (vPx - uMid) / uRes.y;
    vec3 c = vec3(.0004, .0014, .001) + vec3(.001, .017, .0095) * exp(-dot(u, u) * 2.6) * (1. + uPower * 1.6);
    float beam = 0.;
    for (int i = 0; i < 7; i++) { float k = float(i); beam += exp(-pow((u.x - (hash(vec2(k, 2.)) - .5) * .5) * (16. + 14. * hash(vec2(k, 5.))), 2.)) * (.5 + .5 * sin(uTime * (.4 + .1 * k) + k * 2.)); }
    c += vec3(.05, .2, .13) * beam * .16 * smoothstep(.42, -.55, u.y) * (1. + uPower * 1.4);
    float d = dust(vPx, 90., 1.) + dust(vPx + 40., 150., 2.) * 1.3 + dust(vPx - 70., 54., 3.) * .5;
    c += mix(vec3(.2, 1., .6), vec3(1., .72, .28), step(.5, hash(floor(vPx / 150.)))) * d * .6;
    float R = uWave * 1.7, r = length(u);
    c += vec3(.2, 1., .58) * (exp(-pow((r - R) * 42., 2.)) * .8 + exp(-pow((r - R) * 11., 2.)) * .1) * exp(-uWave * 1.6) * step(.001, uWave);
    o = vec4(sqrt(c), 1.);
  }`

export const throne = /* glsl */ `
  precision highp float;
  in vec2 vUv, vPx; out vec4 o;
  uniform sampler2D uMap; uniform float uTime, uPower;
  void main() {
    vec4 t = texture(uMap, vUv);
    float seam = smoothstep(.1, .34, t.r - t.b) * smoothstep(.3, .6, t.r);
    vec3 c = t.rgb * (.78 + .3 * uPower);
    c += vec3(1., .62, .2) * seam * (.25 + uPower * 1.5) * (.8 + .2 * sin(uTime * 3. + vUv.y * 20.));
    o = vec4(c * t.a, t.a);
  }`

/** The visitor, cut out of the room and lit by the two bundles in their hands. */
export const sitter = /* glsl */ `
  precision highp float;
  in vec2 vUv, vPx; out vec4 o;
  uniform sampler2D uFrame, uMask; uniform float uFlip, uPower, uHelm; uniform vec2 uHands, uTexel; uniform vec4 uHead;
  float m(vec2 p) { return smoothstep(.42, .8, texture(uMask, p).a); }
  void main() {
    vec2 p = vec2(uFlip > 0. ? 1. - vUv.x : vUv.x, vUv.y);
    float f = uFlip > 0. ? -1. : 1.;
    float a = m(p) * smoothstep(0., .03, p.x) * smoothstep(1., .97, p.x);
    // Hair that would stick out of the helm is left behind it.
    vec2 q = (vPx - uHead.xy) / uHead.z; float c0 = cos(-uHead.w), s0 = sin(-uHead.w); q = vec2(c0 * q.x - s0 * q.y, s0 * q.x + c0 * q.y);
    float near = step(abs(q.x), 1.7);
    float hide = max(smoothstep(-.24, -.3, q.y), smoothstep(.54, .6, abs(q.x)) * smoothstep(.72, .6, q.y)) * near;
    a *= 1. - hide * uHelm;
    if (a < .004) discard;
    vec3 c = texture(uFrame, p).rgb;
    float l = dot(c, vec3(.3, .59, .11));
    c = mix(vec3(l), c, .8);
    c = mix(c, c * c * (3. - 2. * c), .55) * vec3(.86, .93, .88);
    vec2 r = uTexel * 3.6;
    float right = m(p) - m(p + vec2(f * r.x, -r.y * .3)), left = m(p) - m(p - vec2(f * r.x, r.y * .3));
    c += vec3(.16, .95, .55) * max(right, 0.) * (.3 + .5 * uHands.y + uPower * .6) + vec3(1., .66, .22) * max(left, 0.) * (.24 + .45 * uHands.x + uPower * .5);
    c += (vec3(.03, .12, .07) * smoothstep(.3, .9, vUv.x) + vec3(.12, .07, .02) * smoothstep(.7, .1, vUv.x)) * l * (1. + uPower * 2.);
    o = vec4(c * a, a);
  }`

/** Armour lies over the chest but under the forearms. */
export const armour = /* glsl */ `
  precision highp float;
  in vec2 vUv, vPx; out vec4 o;
  uniform sampler2D uMap, uMask; uniform vec4 uVid; uniform float uFlip, uPower, uR; uniform vec2 uArm[6]; uniform vec2 uOn, uHands;
  float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / max(dot(d, d), 1.), 0., 1.)); }
  void main() {
    vec4 t = texture(uMap, vUv);
    vec2 p = (vPx - uVid.xy) / uVid.zw + .5; if (uFlip > 0.) p.x = 1. - p.x;
    float d0 = min(seg(vPx, uArm[0], uArm[1]), seg(vPx, uArm[1], uArm[2]) - uR * .25), d1 = min(seg(vPx, uArm[3], uArm[4]), seg(vPx, uArm[4], uArm[5]) - uR * .25);
    float arm = max(smoothstep(uR, uR * .82, d0) * uOn.x, smoothstep(uR, uR * .82, d1) * uOn.y) * smoothstep(.42, .8, texture(uMask, p).a);
    float a = t.a * (1. - arm);
    vec3 c = t.rgb * (.9 + .25 * uPower);
    float l = dot(c, vec3(.33));
    c += l * (vec3(.1, .9, .5) * smoothstep(.55, 1., vUv.x) * (uHands.y * .7 + uPower) + vec3(1., .6, .15) * smoothstep(.45, 0., vUv.x) * (uHands.x * .6 + uPower * .8));
    o = vec4(c * a, a);
  }`

/** The helm is one photograph bent round a head, so turning shows its sides. */
export const helmV = /* glsl */ `${PX}
  uniform vec4 uHead; uniform vec2 uLook, uAnchor; uniform float uScale, uAspect;
  out vec2 vUv; out float vSide;
  void main() {
    vUv = vec2(uv.x, 1. - uv.y);
    vec2 q = (vUv - uAnchor) * vec2(uAspect, 1.) * uScale;
    float bend = clamp(abs(q.x) / .68, 0., 1.);
    float z = sqrt(1. - bend * bend * .96) * .72 - .5 * smoothstep(-.7, -2., q.y);
    vec3 v = vec3(q, z - .3);
    float a = uLook.x, b = uLook.y;
    v = vec3(cos(a) * v.x + sin(a) * v.z, v.y, -sin(a) * v.x + cos(a) * v.z);
    v = vec3(v.x, cos(b) * v.y + sin(b) * v.z, v.z);
    v.x -= sin(a) * .42; v.y -= sin(b) * .42;
    float c = cos(uHead.w), s = sin(uHead.w);
    vSide = clamp(q.x / .68, -1.3, 1.3) + a * 1.2;
    gl_Position = place(uHead.xy + vec2(c * v.x - s * v.y, s * v.x + c * v.y) * uHead.z);
  }`
export const helmF = /* glsl */ `
  precision highp float;
  in vec2 vUv; in float vSide; out vec4 o;
  uniform sampler2D uMap; uniform float uPower, uShow; uniform vec2 uHands;
  void main() {
    vec4 t = texture(uMap, vUv);
    float l = dot(t.rgb, vec3(.33));
    vec3 c = t.rgb * (.92 + .25 * uPower);
    c += l * (vec3(.12, .95, .55) * smoothstep(.1, 1., vSide) * (.15 + uHands.y * .8 + uPower) + vec3(1., .62, .18) * smoothstep(-.1, -1., vSide) * (.12 + uHands.x * .7 + uPower * .8));
    c += l * l * vec3(1., .93, .75) * exp(-pow((vSide - .15) * 4., 2.)) * .5;
    o = vec4(c, 1.) * t.a * uShow;
  }`

/** A bundle leaves each fist. Older hand positions sit further out, so a quick move runs down it as a wave. */
export const PAST = 24
export const threadV = /* glsl */ `${PX}
  uniform vec2 uPast[${PAST * 2}]; uniform vec2 uHands; uniform float uTime, uPower, uLink, uWide, uUnit;
  in vec2 aT; in vec4 aSeed;
  out float vA, vS; out vec3 vC;
  vec2 past(float h, float t) { float x = clamp(t, 0., 1.) * ${(PAST - 1).toFixed(1)}; int i = int(floor(x)), k = int(h) * ${PAST}; return mix(uPast[k + i], uPast[k + min(i + 1, ${PAST - 1})], fract(x)); }
  vec2 path(float t) {
    if (aSeed.x > 1.5) {
      vec2 a = past(0., 0.), b = past(1., 0.), d = b - a, n = vec2(-d.y, d.x) / max(length(d), 1.);
      float r = sin(3.1416 * t);
      return a + d * t + n * r * uUnit * (.1 + .5 * uLink) * sin(aSeed.z * 6.283 + uTime * 3. + t * (5. + 6. * aSeed.w));
    }
    float side = aSeed.x * 2. - 1.;
    vec2 h = past(aSeed.x, t * .9);
    float D = (side < 0. ? h.x : uRes.x - h.x) + 60.;
    float e = smoothstep(0., .55, t), lane = (aSeed.y - 2.) * .5;
    // The right hand holds finished work, which comes home; the left stays open.
    float bow = side > 0. ? sin(3.1416 * min(t * 1.05, 1.)) : e;
    float y = lane * uRes.y * (.26 + .16 * uPower) * bow;
    y += (aSeed.z - .5) * uUnit * (.16 + .5 * uPower) * (side > 0. ? bow : e);
    y += sin(t * (7. + 5. * aSeed.w) - uTime * (1.6 + aSeed.w) + aSeed.z * 20.) * uUnit * (.045 + .1 * uPower) * e;
    return vec2(h.x + side * D * t, h.y + y);
  }
  void main() {
    float t = aT.x;
    vec2 p = path(t), d = path(t + .012) - path(t - .012), n = vec2(-d.y, d.x) / max(length(d), .001);
    gl_Position = place(p + n * aT.y * uWide * (.6 + aSeed.w * .8));
    vS = aT.y;
    bool tie = aSeed.x > 1.5;
    float on = tie ? uLink * min(uHands.x, uHands.y) : aSeed.x < .5 ? uHands.x : uHands.y;
    float run = pow(fract(t * 1.6 - uTime * .55 + aSeed.z), 14.);
    vA = on * smoothstep(0., .015, t) * (.34 + .5 * aSeed.w + 1.6 * run + uPower * .5) * mix(1., .55, t);
    vec3 gold = vec3(1., .7, .26), jade = vec3(.2, .95, .56);
    vC = tie ? mix(gold, jade, smoothstep(.3, .7, t)) : aSeed.x < .5 ? mix(vec3(.75, 1., .6), gold, smoothstep(.0, .3, t)) : mix(vec3(.75, 1., .8), jade, smoothstep(0., .2, t));
    vC += run * .5;
  }`
export const threadF = /* glsl */ `
  precision highp float;
  in float vA, vS; in vec3 vC; out vec4 o; uniform float uSoft;
  void main() { float k = mix(smoothstep(1., .3, abs(vS)), exp(-vS * vS * 4.5) - .011, uSoft); o = vec4(vC * max(k, 0.) * vA * mix(1., .1, uSoft), 0.); }`

/** Light in the air: the two fists, the knot between them, the flash and the edges of the picture. */
export const airF = /* glsl */ `
  precision highp float;
  in vec2 vUv, vPx; out vec4 o;
  uniform vec2 uRes, uA, uB, uHands; uniform float uUnit, uCharge, uPower, uFlash, uTime;
  float glow(vec2 p, float r) { float d = length(vPx - p) / r; return exp(-d * d * 3.) + .35 * exp(-d * 2.2); }
  void main() {
    vec3 c = vec3(.65, 1., .72) * (glow(uA, uUnit * (.34 + .3 * uPower)) * uHands.x + glow(uB, uUnit * (.34 + .3 * uPower)) * uHands.y) * (.26 + .24 * uPower);
    vec2 k = (uA + uB) * .5;
    c += vec3(.55, 1., .7) * glow(k, uUnit * (.12 + .3 * uCharge)) * uCharge * uCharge * (.7 + .06 * sin(uTime * 5.));
    c += vec3(.55, 1., .75) * uFlash;
    vec2 u = vUv - .5;
    float v = smoothstep(.36, .82, length(u * vec2(.95, 1.05)));
    o = vec4(c, v * .62);
  }`
