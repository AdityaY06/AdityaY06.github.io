/**
 * The next world never scrolls in: a slit of light opens in the middle of the one before it and
 * widens as you scroll. On small or short windows the worlds simply follow each other.
 */
export function initDoors(calm: boolean) {
  const section = document.getElementById('work')!
  const feats = [...section.querySelectorAll<HTMLElement>('.feat')]
  const gate = section.querySelector<HTMLElement>('.gate')!
  const all = [gate, ...feats]
  const inner = all.map((a) => a.firstElementChild as HTMLElement)
  const fits = matchMedia('(min-width: 1101px) and (min-height: 600px), (min-width: 821px) and (min-height: 600px) and (min-aspect-ratio: 1001/1000)')
  let on = false
  const setup = () => {
    on = !calm && fits.matches
    section.classList.toggle('doors', on)
    if (!on) inner.forEach((w) => w.removeAttribute('style'))
  }
  fits.addEventListener('change', setup)
  setup()
  let now = -1
  const update = () => {
    if (!on) return
    const h = innerHeight
    const top = all.map((a) => a.getBoundingClientRect().top)
    // How far each door is open: 0 shut, 1 the whole screen.
    const open = top.map((t, i) => (i ? Math.max(0, Math.min(1, 1 - t / h)) : 1))
    now = -1
    inner.forEach((w, i) => {
      const o = open[i]
      if (o > 0.5 && i && top[i] < h) now = i - 1
      const next = open[i + 1] ?? 0
      const e = (x: number) => 50 * (1 - x * x * (3 - 2 * x))
      if (o <= 0) w.style.clipPath = 'inset(50%)'
      else if (o < 1) {
        const c = e(o)
        w.style.clipPath = `inset(0 ${c.toFixed(2)}%)`
        w.style.setProperty('--slit', `${c.toFixed(2)}%`)
      } else if (next >= 1) w.style.clipPath = 'inset(50%)'
      else if (next > 0) {
        // The one behind keeps the two outer pieces, so nothing shows through twice.
        const l = e(next)
        w.style.clipPath = `polygon(0 0, ${l}% 0, ${l}% 100%, ${100 - l}% 100%, ${100 - l}% 0, 100% 0, 100% 100%, 0 100%)`
      } else w.style.clipPath = ''
      w.style.transform = o > 0 && o < 1 ? `translateY(${(-top[i]).toFixed(1)}px)` : ''
      w.style.setProperty('--edge', o > 0 && o < 1 ? String(Math.min(1, (1 - o) * 6)) : '0')
    })
  }
  /** Where to scroll so that a world stands fully open. */
  const place = (el: HTMLElement) => (on && feats.includes(el) ? el.getBoundingClientRect().top + scrollY + innerHeight * 0.18 : null)
  return { update, place, feats, get on() { return on }, get now() { return now } }
}
