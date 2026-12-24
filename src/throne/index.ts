import * as THREE from 'three'
import { playThread } from '../ui/sound'
import { did } from '../ui/visit'
import { Room, type Point } from './room'

interface Seen { image: HTMLCanvasElement | ImageBitmap; segmentationMask: HTMLCanvasElement | ImageBitmap; poseLandmarks?: Point[] }
interface Tracker { setOptions(o: object): void; onResults(f: (r: Seen) => void): void; send(i: { image: HTMLCanvasElement }): Promise<void>; close(): Promise<void>; initialize(): Promise<void> }
declare global { interface Window { Pose?: new (o: { locateFile: (f: string) => string }) => Tracker } }

const script = (src: string) => new Promise<void>((ok, no) => {
  const s = document.createElement('script')
  s.src = src
  s.crossOrigin = 'anonymous'
  s.onload = () => ok()
  s.onerror = () => (s.remove(), no(new Error('tracker')))
  document.head.append(s)
})
const picture = async (src: string) => {
  const t = await new THREE.TextureLoader().loadAsync(src)
  t.flipY = false
  t.generateMipmaps = true
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.anisotropy = 4
  return t
}

/** Opens the throne room. Everything heavy, and the camera, waits for the visitor's own click. */
export function initThrone(o: { calm: boolean; small: boolean; debug: boolean; onToggle: (open: boolean) => void; note: (s: string) => void }) {
  const dlg = document.getElementById('throne') as HTMLDialogElement
  const $ = <T extends HTMLElement>(s: string) => dlg.querySelector<T>(s)!
  const stage = $('.room')
  const say = $('.cue')
  const err = $('.err')
  const file = $<HTMLInputElement>('input[type=file]')
  let room: Room | null = null
  let tracker: Tracker | null = null
  let stream: MediaStream | null = null
  let video: HTMLVideoElement | null = null
  let session = 0
  let back: HTMLElement | null = null
  let counting = false
  let rec: MediaRecorder | null = null
  let still = false

  const phase = (p: 'ask' | 'wait' | 'live') => (dlg.dataset.phase = p)
  const tell = (s: string) => { if (say.textContent !== s) say.textContent = s }
  const fail = (s: string) => {
    end()
    phase('ask')
    err.textContent = s
  }

  const wake = async (id: number) => {
    if (!window.Pose) await script('/tracker/pose.js')
    const [throne, helm, armour] = await Promise.all([picture('/assets/seat.webp'), picture('/assets/helm.webp'), picture('/assets/armour.webp').catch(() => null)])
    if (id !== session) return false
    // A fresh canvas each time: a lost drawing context cannot be reused.
    room = new Room(stage.appendChild(Object.assign(document.createElement('canvas'), { className: 'view' })), { throne, helm, armour }, o)
    room.onBurst = () => {
      did('throne', 'Took the throne and pulled the timelines apart')
      ;[0, 2, 4, 6, 8].forEach((n, k) => setTimeout(() => playThread(n, 0.9), k * 55))
    }
    tracker = new window.Pose!({ locateFile: (f) => `/tracker/${f}` })
    tracker.setOptions({ modelComplexity: 0, smoothLandmarks: true, enableSegmentation: true, smoothSegmentation: true, minDetectionConfidence: 0.55, minTrackingConfidence: 0.5 })
    tracker.onResults((r) => {
      if (id === session && r.segmentationMask) room?.see(r.image, r.segmentationMask, r.poseLandmarks ?? null)
    })
    await tracker.initialize()
    return id === session
  }

  const feed = document.createElement('canvas')
  const send = async (src: CanvasImageSource, w: number, h: number, max: number) => {
    const k = Math.min(1, max / Math.max(w, h))
    const [cw, ch] = [Math.round((w * k) / 2) * 2, Math.round((h * k) / 2) * 2]
    if (feed.width !== cw || feed.height !== ch) {
      feed.width = cw
      feed.height = ch
    }
    feed.getContext('2d')!.drawImage(src, 0, 0, cw, ch)
    await tracker!.send({ image: feed })
  }

  /** What to do next, in one line. */
  const coach = () => {
    if (!room || dlg.dataset.phase !== 'live' || counting) return
    const [a, b] = room.hands
    if (still) return tell(room.here ? 'Long live you. Take the picture.' : 'I cannot find a person in that photo. Try one with your head and shoulders in it.')
    if (!room.here) return tell('Sit back until your head and shoulders are in view.')
    if (room.power > 0.25) return tell('You hold every timeline.')
    if (room.bursts) return tell(a > 0.5 && b > 0.5 ? 'Again, or take the picture.' : 'Raise your fists again.')
    if (room.charge > 0.55) return tell('Now pull them apart, fast.')
    if (a > 0.5 && b > 0.5) return tell('Bring your fists together and hold.')
    tell('Raise both fists.')
  }

  const begin = async (from: 'camera' | File) => {
    const id = ++session
    err.textContent = ''
    phase('wait')
    still = from !== 'camera'
    try {
      if (from === 'camera') {
        if (!navigator.mediaDevices?.getUserMedia) return fail('This browser gives no camera here. You can use a photo instead.')
        const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } })
        if (id !== session) return s.getTracks().forEach((t) => t.stop())
        stream = s
        s.getVideoTracks()[0].addEventListener('ended', () => id === session && fail('The camera was switched off.'))
        video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, srcObject: s })
        await video.play()
      }
      const img = from === 'camera' ? null : await createImageBitmap(from)
      if (!(await wake(id))) return
      room!.mirrored = !img
      did('throne', 'Took the throne')
      phase('live')
      dlg.querySelector<HTMLElement>('[data-do=shoot]')!.focus({ preventScroll: true })
      room!.start()
      let max = 960
      let slow = 0
      if (img) {
        for (let i = 0; i < 8 && id === session; i++) await send(img, img.width, img.height, 1280)
        img.close()
        if (id !== session) return
        room!.hold = true
      } else {
        const v = video!
        let seen = -1
        const step = async () => {
          if (id !== session) return
          if (!document.hidden && v.readyState >= 2 && v.currentTime !== seen) {
            seen = v.currentTime
            const t = performance.now()
            await send(v, v.videoWidth, v.videoHeight, max).catch(() => {})
            // A slow machine gets a smaller picture to track before it gets a slower one.
            slow = slow * 0.9 + (performance.now() - t) * 0.1
            if (slow > 30 && max > 640) {
              max = 640
              slow = 0
            }
          }
          requestAnimationFrame(() => void step())
        }
        void step()
      }
      const tick = setInterval(() => (id === session ? coach() : clearInterval(tick)), 160)
    } catch (e) {
      if (id !== session) return
      const n = (e as Error).name
      fail(n === 'NotAllowedError' ? 'The camera stayed off, which is fine. You can use a photo instead.' : ['NotFoundError', 'OverconstrainedError', 'NotSupportedError'].includes(n) ? 'No camera found. You can use a photo instead.' : n === 'NotReadableError' ? 'Another app is using the camera. Close it, or use a photo.' : n === 'InvalidStateError' ? 'That file does not open as a picture.' : 'The throne room could not start here. Please try again, or try another browser.')
    }
  }

  const end = () => {
    session++
    counting = false
    if (rec?.state === 'recording') rec.stop()
    rec = null
    stream?.getTracks().forEach((t) => t.stop())
    stream = null
    video?.pause()
    if (video) video.srcObject = null
    video = null
    room?.dispose()
    room = null
    void tracker?.close().catch(() => {})
    tracker = null
    dlg.querySelectorAll('.view').forEach((c) => c.remove())
    dlg.classList.remove('count', 'rec')
  }

  // Pictures and clips -----------------------------------------------------------
  const sheet = document.createElement('canvas')
  /** The view with a small signature, so a shared picture can find its way back. */
  const sign = () => {
    const c = room!.renderer.domElement
    const k = Math.min(1, 1920 / Math.max(c.width, c.height))
    const [w, h] = [Math.round((c.width * k) / 2) * 2, Math.round((c.height * k) / 2) * 2]
    if (sheet.width !== w || sheet.height !== h) {
      sheet.width = w
      sheet.height = h
    }
    const g = sheet.getContext('2d')!
    g.drawImage(c, 0, 0, w, h)
    const u = Math.min(w, h) / 100
    // A soft dark corner keeps the words readable over bright threads.
    const dark = g.createRadialGradient(0, h, 0, 0, h, u * 62)
    dark.addColorStop(0, 'rgba(3,7,5,.92)')
    dark.addColorStop(0.55, 'rgba(3,7,5,.6)')
    dark.addColorStop(1, 'rgba(3,7,5,0)')
    g.fillStyle = dark
    g.fillRect(0, 0, w, h)
    g.shadowColor = 'rgba(0,0,0,.8)'
    g.shadowBlur = u * 2
    g.fillStyle = '#eef6f0'
    g.textBaseline = 'alphabetic'
    g.font = `700 ${u * 5}px "Anek", sans-serif`
    g.fillText('I took the throne', u * 4, h - u * 7.6)
    g.font = `400 ${u * 2.9}px "Anek", sans-serif`
    const local = /^(localhost|127\.|\[|192\.168\.|10\.)/.test(location.hostname)
    g.fillText(local ? 'Aditya Yadav’s portfolio' : location.host, u * 4, h - u * 3.8)
    g.shadowBlur = 0
  }
  const save = async (blob: Blob, name: string) => {
    const f = new File([blob], name, { type: blob.type })
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) {
      try {
        return await navigator.share({ files: [f] })
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name })
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 20000)
    tell('Saved to your downloads.')
  }
  const hold = (ms: number) => new Promise((r) => setTimeout(r, ms))
  const count = async (n: number) => {
    const id = session
    counting = true
    dlg.classList.add('count')
    for (let i = n; i > 0 && id === session; i--) {
      tell(String(i))
      playThread(i, 0.7)
      await hold(850)
    }
    dlg.classList.remove('count')
    return id === session
  }
  const shoot = async () => {
    if (counting || !room) return
    if (!still && !(await count(3))) return
    const r = room!
    if (!still) r.burst()
    await hold(still ? 0 : 420)
    if (r !== room) return
    r.draw(performance.now())
    sign()
    sheet.toBlob((b) => b && void save(b, 'i-took-the-throne.png'), 'image/png')
    counting = false
  }
  const kind = () => ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => window.MediaRecorder?.isTypeSupported(t))
  const film = async () => {
    const type = kind()
    if (counting || !room || !type) return
    const id = session
    if (!(await count(3))) return
    const r = room!
    sign()
    r.onFrame = sign
    const s = sheet.captureStream(30)
    const parts: Blob[] = []
    rec = new MediaRecorder(s, { mimeType: type, videoBitsPerSecond: 9_000_000 })
    rec.ondataavailable = (e) => e.data.size && parts.push(e.data)
    const done = new Promise((ok) => (rec!.onstop = ok))
    rec.start()
    dlg.classList.add('rec')
    counting = false
    await hold(8000)
    if (id !== session) return
    if (rec?.state === 'recording') rec.stop()
    await done
    r.onFrame = null
    rec = null
    s.getTracks().forEach((t) => t.stop())
    dlg.classList.remove('rec')
    counting = true
    await save(new Blob(parts, { type }), `i-took-the-throne.${type.includes('mp4') ? 'mp4' : 'webm'}`)
    setTimeout(() => (counting = false), 2200)
  }
  if (!kind()) $('[data-do=film]').hidden = true

  const close = () => dlg.close()
  dlg.addEventListener('close', () => {
    end()
    o.onToggle(false)
    back?.focus({ preventScroll: true })
  })
  dlg.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')
    if (!b) return
    const act = b.dataset.do
    if (act === 'camera') void begin('camera')
    else if (act === 'photo') file.click()
    else if (act === 'shoot') void shoot()
    else if (act === 'film') void film()
    else if (act === 'dress' && room) {
      room.dressed = !room.dressed
      b.setAttribute('aria-pressed', String(room.dressed))
    } else if (act === 'close') close()
  })
  file.addEventListener('change', () => {
    const f = file.files?.[0]
    file.value = ''
    if (f) void begin(f)
  })
  addEventListener('resize', () => room?.resize())
  // Leaving the tab switches the camera off, not just the picture.
  addEventListener('pagehide', () => dlg.open && close())

  const open = () => {
    if (dlg.open) return
    back = document.activeElement as HTMLElement | null
    err.textContent = ''
    $('[data-do=dress]').setAttribute('aria-pressed', 'true')
    phase('ask')
    dlg.showModal()
    o.onToggle(true)
  }
  if (o.debug) Object.assign(window, { throne: { get room() { return room }, get on() { return !!stream?.active } } })
  return { open, close }
}
