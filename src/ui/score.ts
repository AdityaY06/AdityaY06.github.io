/**
 * The score: made in the browser, no recordings. Five voices, like a far-off choir, hold a chord and slide to the next one
 * as the visitor moves through the page. Wind follows the scroll. Now and then something calls from far away.
 * All notes come from one raga, Hamsadhwani (Sa Re Ga Pa Ni on D), so nothing can clash with the strings.
 */
export type Mood = 'throne' | 'hiretrack' | 'opticcue' | 'mirror' | 'prime' | 'flight' | 'about' | 'hall' | 'end'
interface Tone {
  /** Semitones above D2 for the five voices, low to high. */
  chord: [number, number, number, number, number]
  /** How open the choir's mouth is, in Hz. */
  open: number
  level: number
  /** Wind that blows even when nobody scrolls. */
  wind: number
  /** Beats a minute of the pulse under the floor, 0 for none. */
  pulse: number
}
const TONES: Record<Mood, Tone> = {
  throne: { chord: [0, 7, 14, 19, 23], open: 620, level: 0.9, wind: 0.3, pulse: 0 },
  hiretrack: { chord: [0, 7, 12, 16, 19], open: 900, level: 0.8, wind: 0.12, pulse: 0 },
  opticcue: { chord: [-5, 7, 11, 14, 19], open: 1100, level: 0.75, wind: 0.1, pulse: 0 },
  mirror: { chord: [4, 11, 14, 19, 26], open: 780, level: 0.95, wind: 0.35, pulse: 0 },
  prime: { chord: [0, 7, 12, 14, 19], open: 520, level: 0.8, wind: 0.08, pulse: 58 },
  flight: { chord: [2, 7, 14, 23, 26], open: 1300, level: 1, wind: 0.6, pulse: 0 },
  about: { chord: [-5, 4, 11, 14, 16], open: 760, level: 0.75, wind: 0.1, pulse: 0 },
  hall: { chord: [0, 0, 7, 11, 12], open: 420, level: 1, wind: 0.4, pulse: 40 },
  end: { chord: [0, 7, 16, 23, 26], open: 1600, level: 1.05, wind: 0.2, pulse: 0 },
}
const hz = (n: number) => 73.416 * 2 ** (n / 12)
/** The ten threads as strings, two octaves up from the choir's floor. */
const STRINGS = [0, 2, 4, 7, 11, 12, 14, 16, 19, 23]

/** A very large empty hall. The high end dies first, as it does in air. */
function hall(ac: BaseAudioContext, seconds: number) {
  const len = Math.floor(ac.sampleRate * seconds)
  const buf = ac.createBuffer(2, len, ac.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c)
    let low = 0
    for (let i = 0; i < len; i++) {
      const t = i / len
      low += (Math.random() * 2 - 1 - low) * (0.5 * (1 - t) ** 2 + 0.03)
      d[i] = low * Math.exp(-5.2 * t) * Math.min(1, i / (ac.sampleRate * 0.03))
    }
  }
  return buf
}
function noise(ac: BaseAudioContext, seconds: number) {
  const len = Math.floor(ac.sampleRate * seconds)
  const buf = ac.createBuffer(1, len, ac.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  return buf
}
/** Karplus-Strong: a burst of noise in a short loop that loses its brightness. */
function string(ac: BaseAudioContext, f: number) {
  const rate = ac.sampleRate
  const len = Math.floor(rate * 2.4)
  const buf = ac.createBuffer(1, len, rate)
  const d = buf.getChannelData(0)
  const n = Math.round(rate / f)
  const loop = Float32Array.from({ length: n }, () => Math.random() * 2 - 1)
  for (let i = 1; i < n; i++) loop[i] = loop[i] * 0.5 + loop[i - 1] * 0.5
  for (let i = 0; i < len; i++) {
    const k = i % n
    d[i] = loop[k] * Math.min(1, (len - i) / (rate * 0.4))
    loop[k] = (loop[k] * 0.5 + loop[(k + 1) % n] * 0.5) * 0.9965
  }
  return buf
}

export function compose(ac: BaseAudioContext) {
  const gain = (v: number, to?: AudioNode) => {
    const g = ac.createGain()
    g.gain.value = v
    if (to) g.connect(to)
    return g
  }
  const osc = (type: OscillatorType, f: number, to: AudioNode | AudioParam, cents = 0) => {
    const o = ac.createOscillator()
    o.type = type
    o.frequency.value = f
    o.detune.value = cents
    o.connect(to as AudioNode)
    o.start()
    return o
  }
  const filter = (type: BiquadFilterType, f: number, q: number, to: AudioNode) => {
    const b = ac.createBiquadFilter()
    b.type = type
    b.frequency.value = f
    b.Q.value = q
    b.connect(to)
    return b
  }
  const pan = (v: number, to: AudioNode) => {
    const p = ac.createStereoPanner()
    p.pan.value = v
    p.connect(to)
    return p
  }

  // Nothing may ever jump out of a recruiter's laptop: everything passes one limiter.
  const guard = ac.createDynamicsCompressor()
  guard.threshold.value = -16
  guard.ratio.value = 12
  guard.attack.value = 0.004
  guard.release.value = 0.3
  guard.connect(ac.destination)
  // Most visitors listen on a laptop, which plays nothing below about 200 Hz, so the weight sits above it.
  const shelf = filter('lowshelf', 190, 0, guard)
  shelf.gain.value = -5
  const master = gain(0, shelf)
  const verb = ac.createConvolver()
  verb.buffer = hall(ac, 6)
  verb.connect(gain(0.95, master))
  const dry = gain(0.55, master)
  const wet = gain(0.9, verb)
  // Echo, for things that are far away.
  const echo = ac.createDelay(1.5)
  echo.delayTime.value = 0.62
  const back = gain(0.42, echo)
  echo.connect(filter('lowpass', 1800, 0.4, back))
  echo.connect(gain(0.6, wet))

  // The choir.
  const mouth = filter('lowpass', 600, 0.8, gain(1, wet))
  mouth.connect(gain(0.5, dry))
  // Two narrow bands in the middle are what makes a buzz sound like a throat singing “ah”.
  const throat = gain(1, wet)
  throat.connect(gain(0.45, dry))
  const ah = [filter('bandpass', 660, 5, gain(1.5, throat)), filter('bandpass', 1120, 8, gain(1.1, throat)), filter('bandpass', 2450, 10, gain(0.7, throat))]
  const breath = gain(170)
  osc('sine', 0.047, breath)
  breath.connect(mouth.frequency)
  const choir = gain(0.9, mouth)
  ah.forEach((f) => choir.connect(f))
  const voices = TONES.throne.chord.map((n, i) => {
    const g = gain([0.03, 0.036, 0.044, 0.044, 0.036][i], pan([0, -0.45, 0.45, -0.75, 0.75][i], choir))
    // Each voice swells on its own clock, so the chord is never twice the same.
    const swell = gain(g.gain.value * 0.42)
    osc('sine', 0.031 + i * 0.0137, swell)
    swell.connect(g.gain)
    const f = hz(n)
    return [osc('sawtooth', f, g, -6 - i), osc('sawtooth', f, g, 9), osc('sawtooth', f * 2, gain(0.55, g), 5 + i)]
  })
  // The floor under it.
  const floor = gain(0.05, dry)
  osc('sine', hz(-12), floor)
  osc('sine', hz(0), gain(0.5, floor), 3)

  // Wind.
  const air = ac.createBufferSource()
  air.buffer = noise(ac, 5)
  air.loop = true
  const gust = gain(0, wet)
  gust.connect(gain(0.35, dry))
  const pipe = filter('bandpass', 380, 1.6, gust)
  const whistle = filter('bandpass', 1180, 14, gain(0.5, gust))
  air.connect(pipe)
  air.connect(whistle)
  air.start()
  const veer = gain(140)
  osc('sine', 0.09, veer)
  veer.connect(pipe.frequency)
  veer.connect(whistle.frequency)

  const strings = new Map<number, AudioBuffer>()
  let tone = TONES.throne
  let last = 0

  const api = {
    master,
    pluck(i: number, force = 1, at = ac.currentTime) {
      const n = STRINGS[i % STRINGS.length]
      let b = strings.get(n)
      if (!b) strings.set(n, (b = string(ac, hz(n + 12))))
      const s = ac.createBufferSource()
      s.buffer = b
      const g = gain(0.3 * force, dry)
      g.connect(gain(0.5, wet))
      s.connect(pan((i / 9) * 1.2 - 0.6, g))
      s.start(at)
    },
    /** A voice from far off: slides up to a note of the chord, trembles, lets go. */
    call(at = ac.currentTime) {
      const n = tone.chord[2 + Math.floor(Math.random() * 3)] + 12
      const g = gain(0, wet)
      g.connect(gain(0.6, echo))
      const o = osc('sine', hz(n - 5), pan(Math.random() * 1.6 - 0.8, g))
      const shake = gain(0)
      const v = osc('sine', 4.6, shake)
      shake.connect(o.detune)
      shake.gain.setTargetAtTime(16, at + 1.6, 0.8)
      o.frequency.setValueAtTime(hz(n - 5), at)
      o.frequency.setTargetAtTime(hz(n), at + 0.5, 0.55)
      o.frequency.setTargetAtTime(hz(n - 1), at + 4, 1.4)
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(0.075, at + 1.8)
      g.gain.setTargetAtTime(0, at + 3.4, 0.9)
      o.stop(at + 9)
      v.stop(at + 9)
    },
    /** Struck glass, high and wide. */
    glass(at = ac.currentTime, force = 1) {
      const n = tone.chord[Math.floor(Math.random() * 5)] + 36
      const g = gain(0, wet)
      g.connect(gain(0.7, echo))
      const p = pan(Math.random() * 1.8 - 0.9, g)
      const o = osc('sine', hz(n), p)
      const bite = gain(hz(n) * 1.1)
      const m = osc('sine', hz(n) * 2.76, bite)
      bite.connect(o.frequency)
      bite.gain.setTargetAtTime(0, at, 0.16)
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(0.045 * force, at + 0.006)
      g.gain.setTargetAtTime(0, at + 0.01, 0.7)
      o.stop(at + 5)
      m.stop(at + 5)
    },
    /** A heart under the floor. */
    beat(at = ac.currentTime, force = 1) {
      for (const [d, v] of [[0, 1], [0.24, 0.6]]) {
        const g = gain(0, dry)
        g.connect(gain(0.25, wet))
        const o = osc('sine', 92, g)
        o.frequency.setValueAtTime(92, at + d)
        o.frequency.setTargetAtTime(44, at + d, 0.045)
        g.gain.setValueAtTime(0, at + d)
        g.gain.linearRampToValueAtTime(0.26 * v * force, at + d + 0.012)
        g.gain.setTargetAtTime(0, at + d + 0.03, 0.1)
        o.stop(at + d + 1.2)
      }
    },
    /** A door between worlds: air rushes in, the floor drops. */
    door(at = ac.currentTime) {
      const s = ac.createBufferSource()
      s.buffer = air.buffer
      const g = gain(0, wet)
      const f = filter('bandpass', 220, 2.2, g)
      f.frequency.setValueAtTime(220, at)
      f.frequency.exponentialRampToValueAtTime(2400, at + 0.75)
      f.frequency.exponentialRampToValueAtTime(300, at + 2)
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(0.16, at + 0.6)
      g.gain.setTargetAtTime(0, at + 0.7, 0.35)
      s.connect(f)
      s.start(at, Math.random() * 2, 3)
      api.beat(at + 0.62, 0.55)
    },
    mood(m: Mood, at = ac.currentTime, glide = 1.5) {
      const t = TONES[m]
      const moved = t !== tone
      tone = t
      t.chord.forEach((n, i) => voices[i].forEach((o, k) => o.frequency.setTargetAtTime(hz(n) * (k === 2 ? 2 : 1), at + i * 0.22, glide * (0.6 + i * 0.16))))
      mouth.frequency.setTargetAtTime(t.open * 1.5, at, 1.6)
      choir.gain.setTargetAtTime(t.level * 0.9, at, 1.4)
      api.wind(0, at)
      return moved
    },
    /** @param v 0 to 1, how fast the page is moving. */
    wind(v: number, at = ac.currentTime) {
      const k = Math.min(1, tone.wind * 0.35 + v)
      gust.gain.setTargetAtTime(k * 0.34, at, v > 0.02 ? 0.12 : 0.9)
      pipe.frequency.setTargetAtTime(300 + k * 900, at, 0.35)
    },
    level(v: number, tau: number, at = ac.currentTime) {
      master.gain.cancelScheduledValues(at)
      master.gain.setTargetAtTime(v, at, tau)
    },
    /** Called a few times a second; decides whether something should sound in the dark. */
    tick(now = ac.currentTime) {
      if (tone.pulse && now - last > 60 / tone.pulse) {
        last = now
        api.beat(now + 0.03, 0.5)
      }
      const r = Math.random()
      if (r < 0.022) api.call(now + 0.05)
      else if (r < 0.075) api.glass(now + 0.05)
    },
  }
  return api
}
