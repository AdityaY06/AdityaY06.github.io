/** Ten threads tuned to raga Hamsadhwani (Sa Re Ga Pa Ni). Off until asked for. */
const steps = [0, 2, 4, 7, 11, 12, 14, 16, 19, 23]
let ctx: AudioContext | null = null
let on = false
const cache = new Map<number, AudioBuffer>()

/** Karplus-Strong: a burst of noise in a short loop that loses its brightness. */
function string(ac: AudioContext, hz: number) {
  const rate = ac.sampleRate
  const len = Math.floor(rate * 2.4)
  const buf = ac.createBuffer(1, len, rate)
  const d = buf.getChannelData(0)
  const n = Math.round(rate / hz)
  const loop = Float32Array.from({ length: n }, () => Math.random() * 2 - 1)
  for (let i = 1; i < n; i++) loop[i] = loop[i] * 0.5 + loop[i - 1] * 0.5
  for (let i = 0; i < len; i++) {
    const k = i % n
    d[i] = loop[k] * Math.min(1, (len - i) / (rate * 0.4))
    loop[k] = (loop[k] * 0.5 + loop[(k + 1) % n] * 0.5) * 0.9965
  }
  return buf
}

export function playThread(i: number, force = 1) {
  if (!on || !ctx) return
  let b = cache.get(i)
  if (!b) cache.set(i, (b = string(ctx, 146.83 * 2 ** (steps[i % steps.length] / 12))))
  const src = ctx.createBufferSource()
  const vol = ctx.createGain()
  src.buffer = b
  vol.gain.value = 0.32 * force
  src.connect(vol).connect(ctx.destination)
  src.start()
}

export function initSound() {
  const btn = document.getElementById('sound')
  btn?.addEventListener('click', () => {
    on = !on
    ctx ??= new AudioContext()
    if (on) {
      void ctx.resume()
      ;[0, 2, 4].forEach((n, k) => setTimeout(() => playThread(n, 0.8), k * 110))
    }
    btn.setAttribute('aria-pressed', String(on))
    btn.querySelector('span')!.textContent = on ? 'Sound on' : 'Sound off'
  })
}
