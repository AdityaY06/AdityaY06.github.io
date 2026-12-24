/** Branches draw themselves as they come into view, and a small door shows the one you point at. */
export function initTimeline(calm: boolean) {
  const rows = [...document.querySelectorAll<HTMLElement>('.branch')]
  if (!calm && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((list) => list.forEach((e) => {
      if (!e.isIntersecting) return
      e.target.classList.remove('wait')
      io.unobserve(e.target)
    }), { rootMargin: '0px 0px -14% 0px' })
    rows.forEach((r) => {
      if (r.getBoundingClientRect().top < innerHeight) return
      r.classList.add('wait')
      io.observe(r)
    })
  }
  const peek = document.querySelector<HTMLElement>('.peek')
  const img = peek?.querySelector('img')
  if (!peek || !img || !matchMedia('(min-width: 1180px)').matches) return
  const show = (row: HTMLElement) => {
    const src = row.dataset.img && `/assets/${row.dataset.img}.webp`
    if (!src || img.getAttribute('src') === src) return
    img.src = src
    if (!calm) peek.animate([{ clipPath: 'inset(0 50% 0 50%)' }, { clipPath: 'inset(0)' }], { duration: 480, easing: 'cubic-bezier(.16,1,.3,1)' })
  }
  rows.forEach((r) => {
    r.addEventListener('pointerenter', () => show(r))
    r.addEventListener('focusin', () => show(r))
  })
}
