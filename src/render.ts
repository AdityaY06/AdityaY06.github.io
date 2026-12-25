import { READING } from './webgl/curves'
import { marks, person, projects, skills, type Project } from './data/portfolio'
import { cuts } from './data/pruned'
import { RANKS } from './worlds/game'
import { SWITCHES } from './worlds/futures'
import { FIRST_LINE, forkResult } from './ui/reading'

const EMAIL = process.env.VITE_CONTACT_EMAIL || person.email
/** With a form service the page sends the message itself; without one it hands it to the visitor's mail app. */
const DIRECT = !!process.env.VITE_CONTACT_ENDPOINT
const UPDATED = '25 December 2026'
const PROFILES = [{ label: 'GitHub', href: person.github }, ...person.profiles.filter((p) => p.href)]

const LINKEDIN = person.profiles.find((p) => p.label === 'LinkedIn')!.href

const letters = (word: string) => [...word].map((c) => `<span class="ch">${c}</span>`).join('')

const icon = {
  theme:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></svg>',
  sound:
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 10v4"/><path d="M8 6.5v11"/><path d="M12 9v6"/><path d="M16 4.5v15"/><path d="M20 10v4"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
}

const nav = (home: boolean) => `
  <a class="skip" href="#main">Skip to content</a>
  <header class="bar">
    <a class="mark" href="/" ${home ? 'aria-current="page"' : ''}>Aditya Yadav</a>
    <nav aria-label="Main">
      <a href="/#work">Work</a>
      <a href="/#timeline">Timeline</a>
      <a href="/#about">About</a>
      <a href="/#short" data-short>In short</a>
      <a href="/resume/">Résumé</a>
      <a href="/#contact">Contact</a>
    </nav>
    <div class="tools">
      ${home ? `<button type="button" id="sound" class="icon" data-sound aria-pressed="false">${icon.sound}<span>Sound off</span></button>` : ''}
      <button type="button" id="theme" class="icon" aria-pressed="false" aria-label="Light theme" title="Light theme">${icon.theme}</button>
    </div>
  </header>`

const footer = `
  <footer class="foot">
    <nav aria-label="Footer">
      ${PROFILES.map((p) => `<a href="${p.href}" rel="me noopener">${p.label}</a>`).join('')}
      <a href="mailto:${EMAIL}">Email</a>
      <a href="/resume.pdf">Résumé (PDF)</a>
      <a href="/pruned/">Pruned versions</a>
      <a href="/privacy/">Privacy</a>
      <a href="/terms/">Terms</a>
    </nav>
    <p class="fine">Both throne portraits, the empty throne and the armour were generated with Google Gemini, the portraits from my own photographs. Every project picture is a screenshot.</p>
  </footer>`

const STATE = { merged: 'Public', open: 'Runs on my Mac', idea: 'Not built yet' } as const
const state = (p: Project) => `<span class="state ${p.state}">${STATE[p.state]}</span>`
const links = (p: Project, main = '') => p.links.map((l, i) => `<a class="btn${main && !i ? ` ${main}` : ''}" href="${l.href}" target="_blank" rel="noopener">${l.label}<span class="vh"> ${p.name} (new tab)</span></a>`).join('')
const shot = (p: Project) => `<div class="shot"><img src="/assets/${p.image}.webp" width="1200" height="750" alt="${p.imageAlt}" loading="lazy" decoding="async" /></div>`

/** The long version. The sheet copies it; without scripts it simply shows. */
const story = (p: Project) => `
      <div class="more">
        <p class="kind">${p.kind}, ${p.days}${p.state === 'idea' ? '' : ' 2026'}</p>
        ${p.body.map((t) => `<p>${t}</p>`).join('')}
        ${p.how ? `<h4>How it works</h4><ol class="how">${p.how.map(([a, b]) => `<li><b>${a}</b> <span>${b}</span></li>`).join('')}</ol>` : ''}
        ${p.built.length ? `<h4>What is in it</h4><ul>${p.built.map((b) => `<li>${b}</li>`).join('')}</ul>` : ''}
        ${p.stack.length ? `<h4>Made with</h4><p class="made">${p.stack.join(', ')}</p>` : ''}
        <h4>Where it stands</h4>
        <p>${p.status}</p>
        ${p.links.length ? `<p class="links">${links(p)}</p>` : ''}
      </div>`

/* Each world is something the project really does, running in the page. --------------------- */
const fork = () => {
  const r = forkResult(FIRST_LINE)
  return `<div class="fork" id="fork">
          <label for="fork-in">Write a line from a résumé</label>
          <div class="line-in"><div id="fork-echo" aria-hidden="true"></div><textarea id="fork-in" rows="2" maxlength="220" spellcheck="false">${FIRST_LINE}</textarea></div>
          <p class="tries">${[['Never', FIRST_LINE], ['Someday', 'Experienced in SQL. Hoping to learn Spark and Airflow next year.'], ['Fool it', 'I wish I had used Docker.']].map(([a, b]) => `<button type="button" data-line="${b}">${a}</button>`).join('')}</p>
          <svg class="split" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path class="a" pathLength="1" d="M50 0V8C50 28 25 14 25 40"/><path class="b" pathLength="1" d="M50 0V8C50 28 75 14 75 40"/></svg>
          <div class="two">
            <div><h4>Keyword search</h4><ul id="fork-l">${r.left}</ul></div>
            <div><h4>HireTrack</h4><ul id="fork-r">${r.right}</ul></div>
          </div>
          <p class="say" id="fork-say" role="status">${r.say}</p>
        </div>`
}

const RELEASES = ['2.0.0', '2.0.1', '2.1.0', '2.2.0', '2.3.0', '2.4.0', '2.4.1', '2.4.2']
const BREW = 'brew install --cask AdityaY06/tap/opticcue'
const ASKS = ['Is he open to internships?', 'What did he build in Swift?', 'Which project still makes a mistake?']
const ask = () => `<div class="ask" id="ask">
          <canvas aria-hidden="true"></canvas>
          <div class="panel live">
            <form>
              <label for="ask-in">Ask this page about me</label>
              <div class="row"><input id="ask-in" type="text" maxlength="120" autocomplete="off" placeholder="Python, marks, hackathons…" /><button type="submit" class="btn main">Ask</button></div>
            </form>
            <p class="tries">${ASKS.map((q) => `<button type="button" data-ask="${q}">${q}</button>`).join('')}</p>
            <div id="ask-out" role="status"></div>
          </div>
        </div>`

const fates = () => `<div class="fates" id="fates">
          <canvas aria-hidden="true"></canvas>
          <div class="live odds">
            <p class="hundred" role="status"><b id="fates-n">0</b> <span>in 100 futures get there</span></p>
            <p id="fates-say"></p>
            <div class="switches" role="group" aria-label="Habits">${Object.entries(SWITCHES).map(([id, t]) => `<button type="button" data-switch="${id}" aria-pressed="false"><i></i>${t}</button>`).join('')}</div>
          </div>
        </div>`

const lift = () => `<div class="lift" id="lift">
          <canvas aria-hidden="true"></canvas>
          <div class="live gym">
            <ol id="lift-rank" aria-label="Ranks">${RANKS.map(([r]) => `<li>${r}</li>`).join('')}</ol>
            <label for="lift-kg">Load the bar <output id="lift-out" for="lift-kg">100 kg</output></label>
            <input id="lift-kg" type="range" min="20" max="220" step="5" value="100" />
            <button type="button" class="btn main" id="lift-go">Lift</button>
            <p id="lift-sum"></p>
            <p id="lift-say" role="status"></p>
          </div>
        </div>`

const MAIN = ['hiretrack', 'opticcue', 'mirror', 'prime']
const stage: Record<string, () => string> = { hiretrack: fork, opticcue: ask, mirror: fates, prime: lift }
/** What each live part keeps from its project, and what it leaves out. */
const FINE: Record<string, string> = {
  hiretrack: 'These are the project’s own rules, rewritten to run in your browser. Nothing you type leaves this page.',
  opticcue: 'The app searches your notes this way (BM25, plus embeddings) and then a model writes the answer. This page has no model, so it shows you the passage itself.',
  mirror: 'A small version of Mirror’s own monthly rules, for an invented student: 5,000 lives over 48 months. It compares choices. It is not a forecast.',
  prime: 'Levels, ranks and experience follow the app’s own rules. One press is one rep. Hold for a set.',
}

/** What the big number counts, worded to stand beside it on the short version. */
const SHORT: Record<string, string> = {
  hiretrack: 'F1 score, out of 100, on 14 examples it had never seen. Plain keyword search gets 85.7.',
  opticcue: 'Public releases in six days, signed, and installed with one line.',
  mirror: 'Unit tests behind the simulator, which scores 300 career paths.',
  prime: 'API routes, live on the web. No account needed to start.',
}
const row = (p: Project) => `<li data-world="${p.id}"><p class="n" aria-hidden="true">${p.proof![0]}</p><div><h3>${p.name} ${state(p)}</h3><p class="line">${p.line}</p><p class="counts"><span class="vh">${p.proof![0]} </span>${SHORT[p.id]}</p>${p.links.length ? `<p class="go">${p.links.map((l) => `<a href="${l.href}" target="_blank" rel="noopener">${l.label}<span class="vh"> ${p.name} (new tab)</span></a>`).join('')}</p>` : ''}</div></li>`

const feature = (id: string) => {
  const p = projects.find((q) => q.id === id)!
  return `
      <article class="feat" id="${p.id}" data-world="${p.id}" aria-labelledby="${p.id}-h">
        <div class="world">
          <div class="stage">${stage[id]()}</div>
          <div class="tell">
            <h3 id="${p.id}-h">${p.name}</h3>
            <p class="line">${p.line}</p>
            <p class="proof"><b>${p.proof![0]}</b> ${p.proof![1]}</p>
            <p class="links">${links(p, 'main')}<button type="button" class="btn" data-open="${p.id}">Full story<span class="vh"> of ${p.name}</span></button></p>
            ${id === 'opticcue' ? `<p class="brew"><code>${BREW}</code><button type="button" class="btn" data-copy="${BREW}">Copy</button></p>` : ''}
            <p class="fine">${FINE[id]}</p>
          </div>
        </div>
        ${p.image ? `<div class="extra">${shot(p)}</div>` : ''}
        ${story(p)}
      </article>`
}

/* The timeline. Shipped work bends back into the main line; the rest keeps running beside it. */
const X0 = 16
const OUT = 156
const STEP = 25
const timeline = () => {
  const rows = [...projects].sort((a, b) => (a.from < b.from ? -1 : 1))
  const lane = new Map<string, { x: number; idea: boolean }>()
  let html = ''
  const svg = (inner: string) => `<svg viewBox="0 0 170 100" preserveAspectRatio="none" aria-hidden="true">${inner}</svg>`
  const passing = () => [...lane.values()].map((l) => `<path class="${l.idea ? 'idea' : 'open'}" d="M${l.x} 0V100"/>`).join('')
  for (const p of rows) {
    const old = passing()
    const main = `<path class="main" d="M${X0} 0V100"/>`
    let own: string
    let nx: number
    let ny: number
    if (p.state === 'merged') {
      nx = X0 + 30
      ny = 50
      own = `<path class="own merged" pathLength="1" d="M${X0} 0C${X0} 26 ${nx} 18 ${nx} 50S${X0} 74 ${X0} 100"/>`
    } else {
      // The oldest open branch runs furthest out, so no branch ever crosses another.
      nx = OUT - lane.size * STEP
      ny = 62
      own = `<path class="own ${p.state}"${p.state === 'idea' ? '' : ' pathLength="1"'} d="M${X0} 0C${X0} 40 ${nx} 18 ${nx} 62V100"/>`
      lane.set(p.id, { x: nx, idea: p.state === 'idea' })
    }
    const here = MAIN.includes(p.id)
    html += `
        <li class="branch ${p.state}" ${here ? '' : `id="${p.id}" `}data-of="${p.id}"${p.image ? ` data-img="${p.image}"` : ''}>
          <div class="graph">${svg(old + main + own)}<i style="--nx:${((nx / 170) * 100).toFixed(1)}%;--ny:${ny}%"></i></div>
          <div class="frame" aria-hidden="true">${p.image ? `<img src="/assets/${p.image}.webp" width="1200" height="750" alt="" loading="lazy" decoding="async" />` : p.id === 'opticcue' ? `<p>${RELEASES.join('<br>')}</p>` : ''}</div>
          <p class="day">${p.days}</p>
          <div class="what"><h3>${p.name}</h3><p>${p.line}</p></div>
          ${state(p)}
          ${p.state === 'idea' ? '' : `<button type="button" class="open" data-open="${p.id}"><span class="vh">Read about ${p.name}</span></button>`}
          ${here ? '' : (p.image ? `<div class="extra">${shot(p)}</div>` : '') + (p.state === 'idea' ? '' : story(p))}
        </li>`
  }
  const loose = [...lane.values()].map((l) => `<path class="${l.idea ? 'idea' : 'open'} end" d="M${l.x} 0V70"/>`).join('')
  html += `
        <li class="branch you">
          <div class="graph">${svg(`${loose}<path class="main" d="M${X0} 0V50"/>`)}<i style="--nx:${((X0 / 170) * 100).toFixed(1)}%;--ny:50%"></i></div>
          <p class="day">Next</p>
          <div class="what"><h3>The next one should be an internship</h3><p>${person.open}.</p></div>
          <a class="btn main" href="#contact">Get in touch</a>
        </li>`
  return html
}

const name = (id: string) => projects.find((p) => p.id === id)!.thread

export function renderHome() {
  // Read down the left hand, then down the right, for eyes and for the Tab key alike.
  const order = READING.map((i) => ({ p: projects[i], i }))
  return `
  ${nav(true)}
  <canvas id="webgl" role="img" aria-label="Aditya Yadav seated on a cracked stone throne with a glowing timeline in each hand. Branches in the right hand rejoin the line, branches in the left stay open. Under the cursor he turns into a king in a horned helm and armour."></canvas>
  <main id="main">
    <section class="hero" id="top" aria-label="Introduction">
      <h1 aria-label="${person.name}"><span class="w w1" aria-hidden="true">${letters('Aditya')}</span><span class="w w2" aria-hidden="true">${letters('Yadav')}</span></h1>
      <picture class="poster">
        <source media="(max-width: 820px), (max-width: 1100px) and (max-aspect-ratio: 1/1)" srcset="/assets/hero-throne-m.webp" />
        <img src="/assets/hero-throne.webp" width="2048" height="1477" alt="" fetchpriority="high" />
      </picture>
      <nav class="threads" aria-label="Six projects">
        ${order.map(({ p, i }) => `<a href="#${p.id}" data-i="${i}"><i></i><span><b>${p.thread}</b><small>${p.tag}</small></span></a>`).join('')}
      </nav>
      <div class="pitch">
        <p class="big">${person.pitch}</p>
        <div class="act">
          <p class="free">${person.openShort}<button type="button" class="hear" data-sound aria-pressed="false">${icon.sound}<span>Play the sound</span></button></p>
          <p class="links"><a class="btn main" href="#work">See the work</a><button type="button" class="btn" data-throne>Take the throne</button><a class="btn" href="/resume.pdf">Résumé (PDF)</a></p>
        </div>
      </div>
    </section>

    <section class="work" id="work" aria-labelledby="work-h">
      <div class="gate"><div class="head">
        <h2 id="work-h">Four projects, switched&nbsp;on</h2>
        <p>Type in them, lift them, change their minds. Each one runs a piece of the project it came from.</p>
      </div></div>
      ${MAIN.map(feature).join('')}
    </section>

    <section class="time" id="timeline" aria-labelledby="time-h">
      <div class="flight">
        <div class="head">
          <h2 id="time-h">Every branch of&nbsp;2026</h2>
          <p>Work anyone can open is on the right and merges back into the main line. Work that only runs on my Mac stays open, on the left. Dotted means not built.</p>
        </div>
        <div class="lines">
          <ol>${timeline()}</ol>
          <div class="peek" aria-hidden="true"><img src="/assets/mirror-loom.webp" width="1200" height="750" alt="" loading="lazy" decoding="async" /></div>
        </div>
        <p class="map" aria-hidden="true">${[...projects].sort((x, y) => (x.from < y.from ? -1 : 1)).map((p) => `<i class="${p.state}"></i>`).join('')}<i class="you-dot"></i></p>
      </div>
    </section>

    <section class="about" id="about" aria-labelledby="about-h">
      <div class="bio">
        <h2 id="about-h">Nine projects since&nbsp;May</h2>
        ${person.intro.map((t, i) => `<p${i ? '' : ' class="creed"'}>${t}</p>`).join('')}
        <dl class="marks">${marks.map((m) => `<div><dt>${m.value}<small>${m.of}</small></dt><dd>${m.what}</dd></div>`).join('')}</dl>
        <p class="past">I cut more than I keep, this page included. <a href="/pruned/">See its pruned versions</a>.</p>
      </div>
      <figure class="real"><img src="/assets/event-bts-2026.webp" width="633" height="1400" alt="Aditya standing in purple light beside the Bengaluru Tech Summit 2026 wall, where a robotic hand breaks through concrete." loading="lazy" decoding="async" /><figcaption>No throne here. Bengaluru Tech Summit, 2026.</figcaption></figure>
      <div class="skills" id="skills">
        <h3>What I use, and where I used it</h3>
        <canvas aria-hidden="true"></canvas>
        <div class="loom">
          <div class="sets">${skills.map((g) => `<div><h4>${g.group}</h4><ul>${g.items.map((s) => `<li><button type="button" data-in="${s.in.join(' ')}">${s.name}<span class="where">, used in ${s.in.map(name).join(', ')}</span></button></li>`).join('')}</ul></div>`).join('')}</div>
          <ul class="made-with">${projects.filter((p) => skills.some((g) => g.items.some((s) => s.in.includes(p.id)))).map((p) => `<li><button type="button" data-to="${p.id}">${p.thread}<span class="vh">, made with ${skills.flatMap((g) => g.items).filter((s) => s.in.includes(p.id)).map((s) => s.name).join(', ')}</span></button></li>`).join('')}</ul>
        </div>
      </div>
    </section>

    <section class="seat" id="seat" aria-labelledby="seat-h">
      <img src="/assets/seat.webp" width="1600" height="1154" alt="The same cracked stone throne, empty" loading="lazy" decoding="async" />
      <div class="say-it">
        <h2 id="seat-h">The throne is&nbsp;empty</h2>
        <p>Turn on your camera and you are in it, helm, armour and all. Raise your fists and the timelines are yours. It all happens on your device.</p>
        <p class="links"><button type="button" class="btn main" data-throne>Take the throne</button></p>
      </div>
    </section>

    <section class="yours" id="yours" aria-labelledby="yours-h">
      <h2 id="yours-h">Your visit branched&nbsp;too</h2>
      <p id="mine-say"></p>
      <div class="mine" id="mine"><canvas aria-hidden="true"></canvas><ol></ol></div>
      <p class="links tries-out"><a class="btn" href="#prime">Lift a barbell</a><a class="btn" href="#opticcue">Ask about me</a><a class="btn" href="#mirror">Change a future</a></p>
      <p class="links"><a class="btn main" id="mine-mail" href="mailto:${EMAIL}">Send me your branch</a></p>
    </section>

    <section class="contact" id="contact" aria-labelledby="contact-h">
      <div class="col">
        <h2 id="contact-h">Bring me a hard&nbsp;bug</h2>
        <p>${person.open}. Or just something that will not work and should.</p>
        <p class="mail"><a href="mailto:${EMAIL}">${EMAIL}</a></p>
        <p class="links"><button type="button" class="btn main" data-copy="${EMAIL}">Copy address</button><a class="btn" href="${LINKEDIN}" rel="me noopener" target="_blank">LinkedIn<span class="vh"> (new tab)</span></a><a class="btn" href="/resume.pdf">Résumé (PDF)</a></p>
        ${DIRECT ? form() : ''}
      </div>
    </section>
  </main>
  ${footer.replace('<footer class="foot">', `<footer class="foot last">
    <p class="sign" aria-hidden="true"><span>${letters('Aditya')}</span> <span>${letters('Yadav')}</span></p>`)}
  <dialog id="sheet" aria-labelledby="sheet-h"><div class="leaf" tabindex="-1"><button type="button" class="icon shut" aria-label="Close">${icon.close}</button><div class="in"></div></div></dialog>
  <dialog id="short" aria-labelledby="short-h">
    <canvas aria-hidden="true"></canvas>
    <div class="sum" tabindex="-1">
      <div class="who">
        <h2 id="short-h">Aditya Yadav, in&nbsp;short</h2>
        <p class="line">${person.role}. ${person.open}.</p>
        <p class="links"><button type="button" class="btn main" data-copy="${EMAIL}">Copy my email</button><a class="btn" href="/resume.pdf">Résumé (PDF)</a><a class="btn" href="${person.github}" rel="me noopener" target="_blank">GitHub<span class="vh"> (new tab)</span></a><a class="btn" href="${LINKEDIN}" rel="me noopener" target="_blank">LinkedIn<span class="vh"> (new tab)</span></a></p>
      </div>
      <ul class="four">${MAIN.map((id) => projects.find((q) => q.id === id)!).map(row).join('')}</ul>
      <div class="rest">
        <dl class="marks">${marks.map((m) => `<div><dt>${m.value}<small>${m.of}</small></dt><dd>${m.what}</dd></div>`).join('')}</dl>
        <p class="links"><button type="button" class="btn" data-grow>Let it branch again</button></p>
      </div>
    </div>
  </dialog>
  <dialog id="throne" aria-labelledby="throne-h" data-phase="ask">
    <div class="room"></div>
    <button type="button" class="icon shut" data-do="close" aria-label="Leave the throne">${icon.close}</button>
    <div class="ask">
      <h2 id="throne-h">Take the throne</h2>
      <p>Your camera cuts you out of your room and seats you here. Sit back, with your head, shoulders and fists in view.</p>
      <p>The picture stays in this browser. Nothing is uploaded, and nothing is kept unless you save it.</p>
      <p class="links"><button type="button" class="btn main" data-do="camera">Turn on camera</button><button type="button" class="btn" data-do="photo">Use a photo</button></p>
      <p class="fine">Loads 12 MB the first time.</p>
      <p class="err" role="alert"></p>
      <input type="file" accept="image/*" hidden tabindex="-1" aria-hidden="true" />
    </div>
    <p class="wait" role="status">Lighting the hall</p>
    <p class="cue" role="status" aria-live="polite"></p>
    <div class="tools">
      <button type="button" class="btn main" data-do="shoot">Take the picture</button>
      <button type="button" class="btn" data-do="film">Record 8 seconds</button>
      <button type="button" class="btn" data-do="dress" aria-pressed="true">Helm and armour</button>
    </div>
  </dialog>
  <div class="toasts" id="toasts" role="status" aria-live="polite"></div>`
}

/** Shown only when a form service is configured, so nobody meets a form that cannot send. */
const form = () => `<form id="form" novalidate>
          <label for="f-name">Name</label>
          <input id="f-name" name="name" type="text" autocomplete="name" required maxlength="80" />
          <label for="f-email">Email</label>
          <input id="f-email" name="email" type="email" autocomplete="email" required maxlength="120" />
          <label for="f-msg">Message</label>
          <textarea id="f-msg" name="message" rows="4" required maxlength="2000"></textarea>
          <label class="check" for="f-ok"><input id="f-ok" name="consent" type="checkbox" required /><span>I consent to Aditya Yadav using these details solely to respond to my inquiry, per the <a href="/privacy/">Privacy Policy</a>.</span></label>
          <p class="err" id="f-err" role="alert"></p>
          <button type="submit" class="btn main">Send message</button>
        </form>
        <div class="sent" id="sent" hidden tabindex="-1">
          <svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="35" pathLength="1"/><path d="M25 41l11 11 20-23" pathLength="1"/></svg>
          <p>Your message is on its way. I will reply by email.</p>
        </div>`

const reach = `<a href="mailto:${EMAIL}">${EMAIL}</a>`

const legal = {
  privacy: {
    title: 'Privacy',
    html: `
    <p class="lead">This site collects nothing about you unless you send me a message. No analytics, no advertising, no tracking, and <a href="/cookies/">no cookies</a>.</p>
    <h2>What I collect</h2>
    <p>If you write to me: your name, your email address and your message. Nothing else.${DIRECT ? ' The form sends them only after you tick the consent box.' : ' There is no form here: you write from your own mail app. What you type into the demos stays in your browser.'}</p>
    <h2>Your visit</h2>
    <p>Near the end, the home page lists what you did on it. That list exists only in the open tab. It is not stored or sent, and it is gone when you close or reload the page. “Send me your branch” opens your own mail app with the list filled in, for you to change, send or delete.</p>
    <h2>Your camera</h2>
    <p>“Take the throne” asks for your camera only after you press its button. Your browser finds your head and hands by itself, with files served from this site. No picture leaves your device, none is stored, and the camera turns off when you leave. A photo you choose instead is treated the same way.</p>
    <h2>Why, and on what basis</h2>
    <p>Only to read and answer your message. The basis is your consent, under India’s Digital Personal Data Protection Act, 2023 and, if you are in the EU or UK, Article 6(1)(a) of the GDPR. You can withdraw consent at any time, and I will then delete what you sent.</p>
    <h2>Who else sees it</h2>
    <p>I do not sell or share your details. Two kinds of company handle data on my behalf: the host that serves this site, which may keep short-lived server logs including IP addresses for security, ${DIRECT ? 'and the services that deliver the form and hold my inbox (Gmail, by Google)' : 'and Google, whose Gmail holds my inbox'}. Either may process data outside your country.</p>
    <h2>How long I keep it</h2>
    <p>Up to 12 months after our last message, then I delete it. Sooner if you ask.</p>
    <h2>Your rights</h2>
    <p>You can ask to see, correct or delete what I hold, or withdraw consent. Write to ${reach}. I answer within 30 days. If you are not satisfied, you may complain to the Data Protection Board of India or to your local data protection authority.</p>
    <h2>Children</h2>
    <p>This site is not aimed at anyone under 18. If you are under 18, please have a parent or guardian write instead.</p>`,
  },
  terms: {
    title: 'Terms of use',
    html: `
    <p class="lead">This is a personal portfolio. Look around, follow the links, and please do not present my work as yours.</p>
    <h2>Ownership</h2>
    <p>The design, text, code and images here belong to Aditya Yadav unless stated otherwise. Source code published on GitHub is covered by the licence in its own repository; where a repository has no licence, all rights are reserved.</p>
    <h2>Other people’s names and marks</h2>
    <p>Some photographs show third-party names and logos, including Bengaluru Tech Summit. They appear because they were in the room. They belong to their owners, and no affiliation, sponsorship or endorsement is implied. The same applies to the technologies I name.</p>
    <h2>Generated images</h2>
    <p>Both throne portraits, with and without the helm, were generated with Google Gemini from my own photographs and do not show a real event. The empty throne, the helm and the armour you can wear were generated the same way. The helm and armour are an original design. This site is not connected to any film or comic publisher. Every other picture is a photograph or a real screenshot.</p>
    <h2>Software linked from here</h2>
    <p>Apps you download or buy through links on this site have their own terms. Purchases and refunds for OpticCue are governed by the terms shown at its checkout. Nothing is sold on this site.</p>
    <h2>No warranty</h2>
    <p>The site and its demos are provided as they are, without warranty of any kind. To the extent the law allows, I am not liable for loss that comes from using them. Links to other sites are for convenience; I do not control what they publish.</p>
    <h2>Law</h2>
    <p>These terms are governed by the laws of India, with courts in Karnataka having jurisdiction. If you are a consumer elsewhere, your local mandatory rights still apply.</p>`,
  },
  cookies: {
    title: 'Cookies',
    html: `
    <p class="lead">This site sets no cookies. That is why you did not see a banner.</p>
    <h2>What is stored on your device</h2>
    <p>At most two items in your browser’s local storage, and only if you switch the theme or turn the sound on:</p>
    <div class="scroll"><table><thead><tr><th>Name</th><th>What it holds</th><th>How long</th></tr></thead><tbody><tr><td>theme</td><td>“light” or “dark”</td><td>Until you clear your browser data</td></tr><tr><td>sound</td><td>“on”</td><td>Until you turn the sound off again</td></tr></tbody></table></div>
    <p>It is needed to do what you asked for, it never leaves your device, and it cannot identify you.</p>
    <h2>What is not here</h2>
    <p>No analytics, no advertising pixels, no embedded videos or maps, and no fonts loaded from other companies.</p>
    <h2>If that ever changes</h2>
    <p>Anything beyond this will stay off until you say yes, and “no” will be as easy to press as “yes”.</p>
    <!-- CONSENT GATE: if analytics or third-party embeds are added, load them only from
         src/consent.ts after an explicit opt-in. Reject must be as prominent as accept. -->`,
  },
}

const WORDS: Record<number, string> = { 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten' }
/** The versions of this site that were cut. Wrong addresses land here too. */
export function renderPruned(lost: boolean) {
  return `${nav(false)}
  <main id="main" class="pruned">
    <div class="cuts">
      <div class="burner" aria-hidden="true"><canvas></canvas><i class="spot"></i></div>
      <header class="cut-head">
        <h1>${lost ? 'This branch was&nbsp;pruned' : 'Pruned timelines'}</h1>
        <p>${lost ? 'Nothing lives at this address. This is where cut timelines go, so here are the versions of this site that did not make it.' : `This page had other versions. These ${WORDS[cuts.length]} were cut, and each one says why. The first two were overwritten before I thought of keeping them.`}</p>
        <p class="links"><a class="btn main" href="/">Go to the one that lived</a></p>
        <p class="tip">Scroll to burn them. Hold your pointer or finger on one to look underneath.</p>
      </header>
      <ol>
        ${cuts.map((c) => `<li class="cut"><div class="why">
          <h2><small>Version ${c.v}</small> ${c.name}</h2>
          <p>${c.was}</p>
          <h3>Why it was cut</h3><p>${c.why}</p>
          <h3>What survived</h3><p>${c.kept}</p>
        </div><img src="/assets/cut-${c.v}.webp" width="1200" height="750" alt="${c.alt}" loading="lazy" decoding="async" /></li>`).join('\n        ')}
        <li class="cut kept"><div class="why">
          <h2><small>Version 10</small> The one that lived</h2>
          <p>For now. Something in it will be wrong too, and then it moves up here.</p>
          <p class="links"><a class="btn main" href="/">Go to it</a><a class="btn" href="/#contact">Tell me what to cut</a></p>
        </div><img src="/assets/cut-now.webp" width="1200" height="750" alt="Today’s first screen: Aditya Yadav on a stone throne with a timeline in each hand." loading="lazy" decoding="async" /></li>
      </ol>
    </div>
  </main>${footer}`
}

export function renderLegal(page: keyof typeof legal) {
  const p = legal[page]
  return `${nav(false)}
  <main id="main" class="doc"><h1>${p.title}</h1>${p.html}<p class="when">Last updated ${UPDATED}</p></main>
  ${footer}`
}

const pick = (id: string) => projects.find((p) => p.id === id)!

/** One printed page. `public/resume.pdf` is this page, saved. */
export function renderResume() {
  const note: Record<string, string> = {
    opticcue: 'Native menu-bar app that reads the screen on the device and answers from local notes with BM25 and embedding search. Signed universal build, own Homebrew tap, eight public releases in six days.',
    hiretrack: 'Résumé skill reader graded on 28 labelled synthetic examples: F1 of 98.6 on the 14 held out, against 85.7 for keyword search. Five bounded agent roles with human approval. 39 back-end tests. Workshop build.',
    'aditya-os': 'Personal dashboard of five linked modules in React 19 and strict TypeScript, with a public Recruiter View. 16 tests on the scoring engine.',
    mirror: 'Local-first career simulator: 300 paths, 5,000 simulated futures per goal and a walkable 3D forest. 446 unit tests, no build step.',
    prime: 'Workout and food tracker that levels up with logged training. 46 API routes over a Prisma schema. Live on Vercel.',
    anatomy: 'Learning studio that opens up web pages element by element, with live box measurements and an X-ray mode for flex and grid.',
    lasttray: 'Same-day surplus food marketplace: browse, reserve and list. Live demo with sample listings.',
  }
  return `${nav(false)}
  <main id="main" class="cv">
    <header>
      <h1>${person.name}</h1>
      <p class="role">${person.role}</p>
      <p class="reach">${reach}${PROFILES.map((p) => `<a href="${p.href}">${p.href.replace(/^https:\/\/(www\.)?/, '')}</a>`).join('')}<span>${person.place}</span></p>
      <p class="get"><a class="btn main" href="/resume.pdf" download="Aditya-Yadav-Resume.pdf">Download PDF</a></p>
    </header>
    <p class="aim">${person.open}. I build native Mac software, 3D web apps and tested AI tools, from the database to the interface.</p>
    <h2>Projects</h2>
    ${Object.keys(note).map(pick).map((p) => `<section><h3>${p.name}${p.links[0] ? `<a href="${p.links[0].href}">${p.links[0].href.replace('https://', '')}</a>` : ''}</h3><p>${note[p.id]}</p><p class="with">${p.stack.join(', ')}</p></section>`).join('')}
    <h2>Education</h2>
    <section><h3>upGrad School of Technology, SSAHE, Tumakuru<span>2026 to 2030</span></h3><p>B.Tech Computer Science and Engineering (AI & ML), first semester. Python second contest 100, Web Essentials three-contest average 97, Computer Fundamentals mid-semester 95.</p></section>
    <section><h3>City Montessori School, Lucknow<span>Finished 2025</span></h3><p>ISC class 12: 92.5 per cent, with Computer Science 93 and Maths 88. ICSE class 10: 97.6 per cent. Digital SAT: 1430 of 1600, with Maths 780 of 800.</p></section>
    <h2>Competitions</h2>
    <section><p>ICPC preliminary round with Team DoomsDay. The Next Bet, Tumakuru, December 2026: pitch and working demo on voice-cloned job candidates, with The Glitch co. (Team 7).</p></section>
    <h2>Skills</h2>
    <section><p>Python, TypeScript, JavaScript, Swift, SQL, HTML and CSS. React, Next.js, FastAPI, Three.js, SwiftUI. SQLite, Supabase, Prisma. Git, Linux, Docker, Vercel.</p></section>
  </main>
  ${footer}`
}
