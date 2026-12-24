import gsap from 'gsap'
import { projects as all } from '../data/portfolio'

const projects = all.filter((p) => p.state !== 'idea')

/** The case study turns in like a page from the right edge. */
export function initSheet(opt: { calm: boolean; onToggle: (open: boolean) => void }) {
  const dlg = document.getElementById('sheet') as HTMLDialogElement
  const leaf = dlg.querySelector<HTMLElement>('.leaf')!
  const box = dlg.querySelector<HTMLElement>('.in')!
  let back: HTMLElement | null = null
  let url = ''

  const fill = (id: string) => {
    const card = document.getElementById(id)!
    const shot = card.querySelector('.shot')?.cloneNode(true) as HTMLElement | undefined
    if (shot) shot.querySelector('img')!.loading = 'eager'
    const txt = document.createElement('div')
    txt.className = 'txt'
    const h = document.createElement('h2')
    h.id = 'sheet-h'
    h.textContent = card.querySelector('h3')!.textContent
    txt.append(h, Object.assign(document.createElement('p'), { className: 'line', textContent: projects.find((p) => p.id === id)!.line }), ...[...card.querySelector('.more')!.children].map((n) => n.cloneNode(true)))
    const at = projects.findIndex((p) => p.id === id)
    const turn = document.createElement('nav')
    turn.className = 'turn'
    turn.setAttribute('aria-label', 'Other projects')
    ;[-1, 1].forEach((d) => {
      const i = (at + d + projects.length) % projects.length
      const b = document.createElement('button')
      b.type = 'button'
      b.innerHTML = `<span>${d < 0 ? 'Previous' : 'Next'}</span>`
      b.append(projects[i].name)
      b.addEventListener('click', () => flip(i, d))
      turn.append(b)
    })
    txt.append(turn)
    box.replaceChildren(...(shot ? [shot] : []), txt)
    leaf.classList.toggle('bare', !shot)
    leaf.scrollTop = 0
    // Every story has its own address, so it can be sent to someone.
    history.replaceState(history.state, '', `#story-${id}`)
  }
  const flip = (i: number, d: number) => {
    const swap = () => {
      fill(projects[i].id)
      leaf.focus({ preventScroll: true })
    }
    if (opt.calm) return swap()
    gsap.to(box, {
      x: -44 * d,
      opacity: 0,
      duration: 0.18,
      ease: 'power2.in',
      onComplete() {
        swap()
        gsap.fromTo(box, { x: 60 * d, opacity: 0 }, { x: 0, opacity: 1, duration: 0.55, ease: 'expo.out', clearProps: 'transform,opacity' })
      },
    })
  }

  const open = (id: string) => {
    if (!projects.some((p) => p.id === id) || !document.getElementById(id) || document.querySelector('dialog[open]')) return
    url = location.hash.startsWith('#story-') ? location.pathname + location.search : location.href
    back = document.activeElement as HTMLElement | null
    fill(id)
    dlg.showModal()
    leaf.scrollTop = 0
    opt.onToggle(true)
    if (!opt.calm) gsap.fromTo(leaf, { rotateY: -82, opacity: 0.2 }, { rotateY: 0, opacity: 1, duration: 0.85, ease: 'expo.out', clearProps: 'transform,opacity' })
  }
  const close = () => {
    if (!dlg.open) return
    const done = () => {
      dlg.close()
      gsap.set(leaf, { clearProps: 'all' })
    }
    if (opt.calm) done()
    else gsap.to(leaf, { rotateY: -82, opacity: 0, duration: 0.32, ease: 'power2.in', onComplete: done })
  }
  dlg.addEventListener('close', () => {
    history.replaceState(history.state, '', url)
    opt.onToggle(false)
    back?.focus({ preventScroll: true })
  })
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault()
    close()
  })
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close()
  })
  dlg.querySelector('.shut')!.addEventListener('click', close)
  const arrive = () => location.hash.startsWith('#story-') && open(location.hash.slice(7))
  addEventListener('hashchange', arrive)
  // The first look waits for the page around it to be ready.
  queueMicrotask(arrive)
  return { open, close }
}
