import { evidence } from './evidence'
import { FIRST_LINE, forkResult } from './reading'

/** One sentence, two readings: every skill flies out of the sentence to where each reader puts it. */
export function initFork(calm: boolean, onSplit: () => void) {
  const box = document.getElementById('fork')
  const input = document.getElementById('fork-in') as HTMLTextAreaElement | null
  const echo = document.getElementById('fork-echo')
  if (!box || !input || !echo) return null
  const [l, r, say] = ['fork-l', 'fork-r', 'fork-say'].map((id) => document.getElementById(id)!)
  let last = ''
  let t = 0
  /** The same sentence once more behind the text box, so every skill has a place on the page. */
  const mirror = () => {
    const text = input.value
    echo.replaceChildren()
    let at = 0
    for (const f of evidence(text)) {
      echo.append(text.slice(at, f.start), Object.assign(document.createElement('b'), { textContent: text.slice(f.start, f.end), className: f.label === 'practical_experience' ? 'yes' : 'no' }))
      echo.lastElementChild!.setAttribute('data-s', f.skill)
      at = f.end
    }
    echo.append(`${text.slice(at)}\u200b`)
    input.style.height = `${echo.offsetHeight}px`
  }
  const fly = () => {
    if (calm) return
    const from = new Map([...echo.querySelectorAll<HTMLElement>('[data-s]')].map((b) => [b.dataset.s!, b.getBoundingClientRect()]))
    ;[l, r].forEach((ul, side) =>
      [...ul.querySelectorAll<HTMLElement>('li[data-s]')].forEach((li, i) => {
        const a = from.get(li.dataset.s!)
        if (!a) return
        const b = li.getBoundingClientRect()
        const x = a.left + a.width / 2 - (b.left + b.width / 2)
        const y = a.top + a.height / 2 - (b.top + b.height / 2)
        li.animate(
          [
            { transform: `translate(${x}px,${y}px) scale(1.25)`, opacity: 0 },
            { transform: `translate(${x}px,${y}px) scale(1.25)`, opacity: 1, offset: 0.12 },
            { transform: `translate(${x * 0.5 + (side ? 50 : -50)}px,${y * 0.42}px) scale(1.1)`, opacity: 1, offset: 0.55 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 1050, delay: i * 90 + side * 60, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'backwards' },
        )
      }),
    )
  }
  const run = (force = false) => {
    const res = forkResult(input.value)
    mirror()
    if (say.textContent !== res.say) say.textContent = res.say
    const now = res.left + res.right
    if (now === last && !force) return
    last = now
    l.innerHTML = res.left
    r.innerHTML = res.right
    box.classList.remove('go')
    void box.offsetWidth
    box.classList.add('go')
    fly()
    onSplit()
  }
  input.addEventListener('input', () => {
    mirror()
    clearTimeout(t)
    t = window.setTimeout(run, 180)
  })

  // It types two sentences by itself, once. The first touch hands it over.
  let auto = 0
  const hands = () => {
    clearTimeout(auto)
    auto = -1
    say.setAttribute('role', 'status')
  }
  const type = (line: string, then: () => void) => {
    let n = 0
    const next = () => {
      if (auto < 0) return
      input.value = line.slice(0, ++n)
      mirror()
      if (n < line.length) return void (auto = window.setTimeout(next, 26))
      run()
      then()
    }
    next()
  }
  const wait = (ms: number, fn: () => void) => auto >= 0 && (auto = window.setTimeout(fn, ms))
  box.addEventListener('pointerdown', hands)
  box.addEventListener('focusin', hands)
  box.querySelectorAll<HTMLButtonElement>('[data-line]').forEach((b) =>
    b.addEventListener('click', () => {
      input.value = b.dataset.line!
      run(true)
    }),
  )
  let played = false
  mirror()
  void document.fonts.ready.then(mirror)
  addEventListener('resize', mirror)
  return {
    /** Called when the world opens. */
    play() {
      if (played) return
      played = true
      if (auto < 0) return
      say.removeAttribute('role') // nobody asked for this reading, so it is not announced
      run(true)
      if (calm) return
      wait(4600, () => type('Experienced in SQL. Hoping to learn Spark and Airflow next year.', () => wait(4600, () => type(FIRST_LINE, () => say.setAttribute('role', 'status')))))
    },
  }
}
