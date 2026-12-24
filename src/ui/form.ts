const endpoint = import.meta.env.VITE_CONTACT_ENDPOINT as string | undefined

export function toast(text: string) {
  const box = document.getElementById('toasts')!
  const el = document.createElement('div')
  el.className = 'toast new'
  el.textContent = text
  box.append(el)
  const stack = () => {
    const all = [...box.children].reverse() as HTMLElement[]
    all.forEach((t, i) => {
      t.style.setProperty('--n', String(i))
      t.style.zIndex = String(20 - i)
    })
    all.slice(4).forEach((t) => t.remove())
  }
  stack()
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('new')))
  const leave = () => {
    if (box.matches(':hover')) return void setTimeout(leave, 1500)
    el.classList.add('new')
    setTimeout(() => {
      el.remove()
      stack()
    }, 450)
  }
  setTimeout(leave, 6500)
}

export function initForm(opt: { onProgress: (done: number, stir: number) => void }) {
  const form = document.getElementById('form') as HTMLFormElement | null
  if (!form || !endpoint) return
  const err = document.getElementById('f-err')!
  const sent = document.getElementById('sent')!
  const btn = form.querySelector<HTMLButtonElement>('[type=submit]')!
  const say: Record<string, string> = {
    name: 'Please add your name.',
    email: 'Please add an email address I can reply to, like name@example.com.',
    message: 'Please write a message.',
    consent: 'Please tick the consent box so I may reply to you.',
  }
  const label = btn.textContent
  const fields = ([...form.elements] as HTMLInputElement[]).filter((f) => f.name)
  form.addEventListener('input', (e) => {
    ;(e.target as HTMLElement).removeAttribute('aria-invalid')
    // Each finished field lights threads in the tree beside the form.
    opt.onProgress(fields.filter((f) => f.checkValidity() && (f.type === 'checkbox' || f.value.trim())).length, 0.16)
  })
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    err.textContent = ''
    const bad = fields.filter((f) => !f.checkValidity() || (f.type !== 'checkbox' && !f.value.trim()))
    if (bad.length) {
      bad.forEach((f) => f.setAttribute('aria-invalid', 'true'))
      bad[0].setAttribute('aria-describedby', 'f-err')
      err.textContent = say[bad[0].name]
      return bad[0].focus()
    }
    btn.disabled = true
    btn.textContent = 'Sending'
    try {
      const d = new FormData(form)
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ name: d.get('name'), email: d.get('email'), message: d.get('message'), consent: true }),
      })
      if (!r.ok) throw new Error(String(r.status))
      form.reset()
      form.hidden = true
      form.style.display = 'none'
      sent.hidden = false
      sent.focus({ preventScroll: true })
      opt.onProgress(10, 1)
      toast('Message sent.')
    } catch {
      err.textContent = 'The message did not go through. Your text is still here, so please try again in a minute.'
      toast('Not sent.')
    } finally {
      btn.disabled = false
      btn.textContent = label
    }
  })
}
