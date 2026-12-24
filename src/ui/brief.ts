import { initBurn } from './burn'
import { did } from './visit'

/** The whole site on one screen, for people with half a minute. Every branch burns away; one button lets it grow back. */
export function initBrief(o: { calm: boolean; light: () => boolean; onToggle: (open: boolean) => void; note: (i: number, force?: number) => void }) {
  const dlg = document.getElementById('short') as HTMLDialogElement
  const canvas = dlg.querySelector('canvas')!
  const page = dlg.querySelector<HTMLElement>('.sum')!
  let fire: ReturnType<typeof initBurn> | undefined
  let back: HTMLElement | null = null
  let url = ''
  let from = [innerWidth / 2, innerHeight / 2]
  let closing = false
  const paper = () => {
    const m = getComputedStyle(document.documentElement).getPropertyValue('--shade').trim().split(/\s+/).map(Number)
    return [m[0] / 255, m[1] / 255, m[2] / 255] as [number, number, number]
  }
  const open = async (x = innerWidth / 2, y = innerHeight / 2, quick = false) => {
    if (dlg.open) return
    back = document.activeElement as HTMLElement | null
    url = location.hash === '#short' ? location.pathname + location.search : location.href
    from = [x, y]
    dlg.classList.remove('lit', 'done')
    dlg.showModal()
    page.scrollTop = 0
    page.focus({ preventScroll: true })
    o.onToggle(true)
    history.replaceState(history.state, '', '#short')
    if (!quick) did('short', 'Burned the page down to its short version')
    if (fire === undefined) fire = o.calm ? null : initBurn(canvas)
    if (quick || !fire) return dlg.classList.add('lit', 'done')
    ;[8, 6, 4, 2, 0].forEach((n, k) => setTimeout(() => o.note(n, 0.5), 120 + k * 130))
    setTimeout(() => dlg.classList.add('lit'), 1150)
    await fire.run(0, 1, 1900, x, y, paper(), o.light())
    if (dlg.open && !closing) dlg.classList.add('done')
  }
  const close = async () => {
    if (!dlg.open || closing) return
    closing = true
    dlg.classList.remove('lit')
    if (fire) {
      const run = fire.run(1, 0, 1000, from[0], from[1], paper(), o.light())
      dlg.classList.remove('done')
      ;[0, 2, 4, 6, 8].forEach((n, k) => setTimeout(() => o.note(n, 0.5), k * 90))
      await run
    }
    closing = false
    dlg.close()
  }
  dlg.addEventListener('close', () => {
    dlg.classList.remove('lit', 'done')
    history.replaceState(history.state, '', url)
    o.onToggle(false)
    back?.focus({ preventScroll: true })
  })
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault()
    void close()
  })
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    if (t.closest('[data-grow]')) return void close()
    const a = t.closest('[data-short]')
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    // A key press has no place, so the fire starts at the link itself.
    const r = a.getBoundingClientRect()
    void open(e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2)
  })
  const arrive = () => location.hash === '#short' && void open(undefined, undefined, true)
  addEventListener('hashchange', arrive)
  arrive()
  return { open, close }
}
