type Listener = (light: boolean) => void
const listeners: Listener[] = []
const root = document.documentElement

export const isLight = () => root.dataset.theme === 'light'
export const onTheme = (fn: Listener) => void listeners.push(fn)

function apply(light: boolean) {
  if (light) root.dataset.theme = 'light'
  else delete root.dataset.theme
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', light ? '#dce5e0' : '#050907')
  document.getElementById('theme')?.setAttribute('aria-pressed', String(light))
  listeners.forEach((fn) => fn(light))
}

export function initTheme() {
  apply(isLight())
  const btn = document.getElementById('theme')
  // Remembered here, because the page itself changes a moment after the click.
  let light = isLight()
  btn?.addEventListener('click', () => {
    light = !light
    try {
      localStorage.setItem('theme', light ? 'light' : 'dark')
    } catch {
      /* storage can be off; the theme still changes */
    }
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!document.startViewTransition || calm) return apply(light)
    const b = btn.getBoundingClientRect()
    const x = b.left + b.width / 2
    const y = b.top + b.height / 2
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    const vt = document.startViewTransition(() => apply(light))
    vt.ready
      .then(() => {
        // An ink drop: the edge wobbles on its way out.
        const blob = (k: number, w: number) =>
          `polygon(${Array.from({ length: 120 }, (_, i) => {
            const a = (i / 120) * Math.PI * 2
            const q = r * 1.12 * k * (1 + w * (Math.sin(a * 5 + 1) * 0.6 + Math.sin(a * 9 + 2.4) * 0.4))
            return `${(x + Math.cos(a) * q).toFixed(1)}px ${(y + Math.sin(a) * q).toFixed(1)}px`
          }).join(',')})`
        root.animate({ clipPath: [blob(0, 0), blob(0.4, 0.13), blob(1, 0.06)] }, { duration: 850, easing: 'cubic-bezier(.45,0,.2,1)', pseudoElement: '::view-transition-new(root)' })
      })
      .catch(() => {})
  })
}
