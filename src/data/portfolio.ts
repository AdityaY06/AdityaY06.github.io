/**
 * Every fact on the site lives here. Each one was checked against the public
 * repository, the live site, a local project folder, or Aditya's own brief.
 * Rule: if it cannot be pointed at, it does not go in.
 */

export interface Link {
  label: string
  href: string
}

export interface Project {
  id: string
  name: string
  /** Shown on the thread in the hero. Keep it short. */
  thread: string
  kind: string
  /** First day of work and where the branch ends today. */
  from: string
  days: string
  /** merged: anyone can open it. open: it runs, but only on my machine. idea: not built. */
  state: 'merged' | 'open' | 'idea'
  /** One plain phrase for the hero label. */
  tag: string
  /** The one measured thing worth knowing, beside the four main projects. */
  proof?: [value: string, what: string]
  line: string
  body: string[]
  /** How it works, in order: what happens, and one detail. Only what the body already claims. */
  how?: [string, string][]
  built: string[]
  stack: string[]
  /** Honest state of the thing today. */
  status: string
  image?: string
  imageAlt?: string
  links: Link[]
}

export const person = {
  name: 'Aditya Yadav',
  role: 'First-year B.Tech CSE (AI & ML) student and full-stack builder',
  /** The first thing anyone reads. */
  pitch: 'I build AI tools that show their score, Mac apps and 3D websites.',
  place: 'Tumakuru, Karnataka, India',
  open: 'Open to software and AI internships, in Bengaluru or remote',
  openShort: 'Open to internships, Bengaluru or remote',
  school: 'upGrad School of Technology',
  github: 'https://github.com/AdityaY06',
  /** Shown in the footer and on the résumé once an address is filled in. Empty ones stay hidden. */
  profiles: [
    { label: 'Codeforces', href: '' },
    { label: 'LeetCode', href: '' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/aditya-yadav-baa5aa275' },
  ] as Link[],
  /** Public contact address, chosen by Aditya on 24 December 2026. */
  email: 'aditya05.login@gmail.com',
  intro: [
    'My résumé reader still gets one sentence wrong. It is on this page, with a button that shows you.',
    'I am from Lucknow and in my first year of computer science, AI and machine learning, at upGrad School of Technology in Tumakuru, near Bengaluru. I have competed in the ICPC preliminary round with Team DoomsDay, and pitched Interview Guard at The Next Bet with The Glitch co.',
  ],
}

export const projects: Project[] = [
  {
    id: 'hiretrack',
    name: 'HireTrack AI',
    thread: 'HireTrack',
    kind: 'Evaluated AI, workshop build',
    from: '2026-12-05',
    days: '5 Dec',
    state: 'open',
    tag: 'AI, graded',
    proof: ['98.6', 'is its F1 score on 14 examples it had never seen. Plain keyword search gets 85.7.'],
    line: 'It knows that “I have never used Docker” is not Docker.',
    body: [
      'Search a résumé for the word Docker and you also find “I have never used Docker”. HireTrack reads the sentence around each skill, then grades itself against labelled answers.',
      'On the 14 held-out examples, F1 rose from 85.7 with plain keyword search to 98.6. The set is small and synthetic, and the one mistake it still makes is on show.',
      'Five AI roles can then look through jobs for you, inside hard limits: six model calls, ten tool calls, 45 seconds. Nothing is saved until a person approves it.',
    ],
    how: [['A résumé line', 'as it was written'], ['The sentence is read', 'not just the word'], ['It grades itself', 'against labelled answers'], ['Five roles search jobs', 'inside hard limits'], ['You approve', 'before anything is saved']],
    built: [
      'An evaluation bench with a held-out set, precision, recall and F1',
      'Five bounded agent roles with a human approval step',
      'A full offline mode when the AI model is switched off',
      '39 back-end tests, all passing on 25 December 2026',
    ],
    stack: ['Python', 'FastAPI', 'SQLite', 'React', 'TypeScript', 'Gemini API'],
    status: 'Built at a workshop in December 2026. Runs locally on made-up résumés and jobs. Not a public product.',
    image: 'hiretrack',
    imageAlt: 'HireTrack evaluation page comparing plain keyword search with context-aware rules, with precision, recall and F1 for each.',
    links: [],
  },
  {
    id: 'opticcue',
    name: 'OpticCue',
    thread: 'OpticCue',
    kind: 'macOS app',
    from: '2026-12-09',
    days: '9 to 15 Dec',
    state: 'merged',
    tag: 'Mac app',
    proof: ['8', 'public releases in six days, signed, and installed with one line.'],
    line: 'An AI that lives in the Mac menu bar and can see your screen.',
    body: [
      'OpticCue is a native macOS menu-bar app written in Swift 6 with SwiftUI and AppKit. It captures the screen with ScreenCaptureKit, reads it with on-device Vision OCR, and sends the question to a local Gemma model through Ollama or to the Gemini API.',
      'Answers can be grounded in your own notes: PDFs and Markdown are indexed locally and searched with BM25 and embeddings together.',
    ],
    how: [['Your screen', 'through ScreenCaptureKit'], ['The text is read', 'by Vision, on the Mac'], ['Your notes are searched', 'by keyword and by meaning'], ['A model answers', 'Gemma on the Mac, or Gemini']],
    built: [
      'Universal signed DMG, published through GitHub Releases',
      'Its own Homebrew tap',
      'Checkout through Dodo Payments',
      'Hybrid BM25 + embedding search over local files',
    ],
    stack: ['Swift 6', 'SwiftUI', 'AppKit', 'ScreenCaptureKit', 'Vision', 'Ollama', 'Gemini API'],
    status: 'Shipped. Runs on macOS 14 and later.',
    links: [
      { label: 'Download', href: 'https://github.com/AdityaY06/OpticCue-Releases/releases' },
      { label: 'Source', href: 'https://github.com/AdityaY06/OpticCue' },
      { label: 'Homebrew tap', href: 'https://github.com/AdityaY06/homebrew-tap' },
    ],
  },
  {
    id: 'mirror',
    name: 'Mirror',
    thread: 'Mirror',
    kind: 'Local-first 3D web app',
    from: '2026-12-21',
    days: '21 to 24 Dec',
    state: 'open',
    tag: '3D simulator',
    proof: ['446', 'unit tests stand behind the simulator, and it scores 300 career paths.'],
    line: 'A career you can walk through, drawn as a forest.',
    body: [
      'Mirror maps skills, coursework and goals into a 3D forest. Pick a goal and it simulates 5,000 ways the next years could go, then shows where they fork and which choice moves the odds.',
      'It is also playable: a life simulator with about a hundred event cards, where you can return to any year and choose again. Everything stays on the machine it runs on.',
    ],
    how: [['Your record', 'skills, coursework, goals'], ['300 paths are scored', 'with the working shown'], ['5,000 futures run', 'from the same start'], ['The forks appear', 'with the choice that moves the odds']],
    built: [
      '300 career paths, each scored with its working shown',
      'Timelines that fork when you change a decision',
      'A walkable forest in Three.js with physics by Rapier',
      'Public GitHub, Codeforces and LeetCode numbers pulled in every night',
      '446 unit tests, no build step, no install',
    ],
    stack: ['JavaScript', 'Three.js', 'Rapier', 'Node.js', 'SQLite'],
    status: 'Private. The pictures show an invented student.',
    image: 'mirror-loom',
    imageAlt: 'Mirror showing two glowing timelines that split apart over a night forest, with labelled forks along them.',
    links: [],
  },
  {
    id: 'prime',
    name: 'PRIME',
    thread: 'PRIME',
    kind: 'Training companion',
    from: '2026-10-27',
    days: '27 to 29 Oct',
    state: 'merged',
    tag: 'Live web app',
    proof: ['46', 'API routes, live on the web, and no account needed to start.'],
    line: 'Your workouts, scored like a role-playing game.',
    body: [
      'Log a workout and it earns experience. Strength, vitality, endurance, agility and flexibility grow with what you actually did, and rank climbs from F to S.',
      'It also logs food, and it checks how ready you are to train before it hands out the day’s quests. There is no account: a profile belongs to the device that made it.',
    ],
    how: [['You log a workout', 'set by set'], ['It earns experience', 'for what you really did'], ['Five stats grow', 'strength to flexibility'], ['Your rank climbs', 'from F to S']],
    built: ['Three-step onboarding with starting profiles', 'Experience tied to logged sets', 'Food log', 'Rank ladder from F to S', '46 API routes over a Prisma schema'],
    stack: ['TypeScript', 'React', 'Next.js', 'Prisma', 'SQLite', 'Tailwind CSS', 'Vercel'],
    status: 'Live.',
    image: 'prime',
    imageAlt: 'The first step of PRIME, asking for an athlete name and a starting profile.',
    links: [
      { label: 'Open it', href: 'https://prime-blue-theta.vercel.app' },
      { label: 'Source', href: 'https://github.com/AdityaY06/Prime' },
    ],
  },
  {
    id: 'anatomy',
    name: 'ANATOMY',
    thread: 'ANATOMY',
    kind: 'Learning platform',
    from: '2026-12-09',
    days: '9 Dec',
    state: 'open',
    tag: 'Learning tool',
    line: 'Learn HTML and CSS by taking whole pages apart.',
    body: [
      'Five complete mini-sites, from plain unstyled HTML to a full CSS grid layout. Click any element and it opens up: its box, its padding, its axis, and the idea behind it.',
      'Each exhibit runs isolated from the studio around it, so its CSS behaves exactly as it would on the open web.',
    ],
    how: [['Pick a page', 'out of five mini-sites'], ['Click any element', 'and it opens up'], ['See its box', 'padding, axis, measurements'], ['Change it', 'in a small CSS lab']],
    built: [
      'Click-to-inspect overlays with live box measurements',
      'X-ray mode that draws flex and grid axes in place',
      'A small CSS lab inside every explanation',
      'Difficulty that climbs one concept at a time',
    ],
    stack: ['Next.js', 'React', 'TypeScript', 'Zustand', 'Floating UI'],
    status: 'Working locally. Not public yet.',
    image: 'anatomy',
    imageAlt: 'ANATOMY with one tile of a Swiss-style page selected, its padding shaded and a panel explaining its grid placement.',
    links: [],
  },
  {
    id: 'lasttray',
    name: 'LastTray',
    thread: 'LastTray',
    kind: 'Marketplace',
    from: '2026-11-20',
    days: '20 Nov',
    state: 'merged',
    tag: 'Marketplace',
    line: 'Tonight’s unsold bread, before it becomes waste.',
    body: [
      'A same-day surplus marketplace for neighbourhood bakeries and grocery shops. Shops list what is left, people nearby reserve it and collect before the cutoff.',
      'The public version runs on sample listings. The database schema for shared listings is written and ready to connect.',
    ],
    how: [['A shop lists', 'what is left today'], ['Someone nearby reserves', 'from the open listings'], ['They collect it', 'before the cutoff']],
    built: ['Browse, filter and reserve flow', 'Seller listing form', 'Pickup deadlines on every item', 'Supabase schema, ready for shops to join'],
    stack: ['JavaScript', 'HTML', 'CSS', 'Supabase', 'Vercel'],
    status: 'Live as a demo with sample listings.',
    image: 'lasttray',
    imageAlt: 'LastTray home page with the headline Good food. Better timing. and a card of discounted bakery items.',
    links: [
      { label: 'Open it', href: 'https://kaylast.vercel.app' },
      { label: 'Source', href: 'https://github.com/AdityaY06/LastTray' },
    ],
  },
  {
    id: 'aditya-os',
    name: 'ADITYA.OS',
    thread: 'ADITYA.OS',
    kind: 'Personal dashboard',
    from: '2026-11-29',
    days: '29 Nov to 3 Dec',
    state: 'open',
    tag: 'Dashboard',
    line: 'My own semester, run like a system.',
    body: [
      'Marks, coding practice, routine and deadlines each lived in a different app, so the weak spots stayed hidden. ADITYA.OS puts them in five modules that feed each other: log a solved problem in one and the readiness score moves in another.',
      'It is blunt on purpose. A switch called Recruiter View hides the private side and leaves only what I would show a stranger.',
    ],
    how: [['You log one thing', 'a solved problem, a mark'], ['Five modules share it', 'routine to career'], ['The readiness score moves', 'in another module'], ['Recruiter View', 'hides the private side']],
    built: [
      'Five linked modules, from daily routine to career pipeline',
      'Public GitHub and Codeforces numbers on request, with a cached fallback offline',
      'Recruiter View, with a plain-text résumé to copy',
      'Command menu, and 16 tests on the scoring engine',
    ],
    stack: ['React', 'TypeScript', 'Tailwind CSS', 'Vite', 'Bun'],
    status: 'Runs on my Mac. Not public, because the rest of it is private.',
    image: 'adityaos',
    imageAlt: 'ADITYA.OS in Recruiter View, showing a dark profile card with name, college and batch.',
    links: [],
  },
  {
    id: 'bitsat',
    name: 'BITSAT Mastery',
    thread: 'BITSAT Mastery',
    kind: 'Exam prep',
    from: '2026-05-18',
    days: '18 May',
    state: 'merged',
    tag: 'Exam prep',
    line: 'A whole entrance-exam syllabus, turned into software.',
    body: [
      'A preparation dashboard for the BITSAT entrance exam: 55 topics across five subjects, a question bank, a study plan and progress that remembers where you stopped.',
      'Built in May 2026.',
    ],
    how: [['Pick a topic', 'out of 55'], ['Answer ten questions', 'in quick practice'], ['Progress is remembered', 'where you stopped']],
    built: ['55 topics with progress tracking', 'Quick ten-question practice', 'Study plan and exam pattern', 'Bookmarks'],
    stack: ['TypeScript', 'React', 'Tailwind CSS', 'Vercel'],
    status: 'Live.',
    image: 'bitsat',
    imageAlt: 'BITSAT Mastery dashboard with progress, accuracy, question count and five subject cards.',
    links: [
      { label: 'Open it', href: 'https://bitswebsite1.vercel.app' },
      { label: 'Source', href: 'https://github.com/AdityaY06/bitswebsite1' },
    ],
  },
  {
    id: 'interview-guard',
    name: 'Interview Guard',
    thread: 'Interview Guard',
    kind: 'Team pitch',
    from: '2026-12-12',
    days: '12 to 13 Dec',
    state: 'merged',
    tag: 'Team pitch',
    line: 'Two candidates on a call. One voice is a clone. Pick.',
    body: [
      'A three-minute product pitch and working demo about proxy candidates and AI voice cloning in remote hiring. It opens with a 20-second ear test, then follows one phone screen from the suspicious call to the decision a recruiter has to make.',
      'Built with The Glitch co. (Team 7) for the Neural Defend track at The Next Bet, Tumkur. The detection signal in the demo is simulated, and the page says so.',
    ],
    how: [['An ear test', '20 seconds, two voices'], ['One phone screen', 'from the suspicious call on'], ['Three decisions', 'the recruiter has to make']],
    built: ['Playable ear test with captions', 'A signal desk with three recruiter decisions', 'A loss calculator', 'A one-page brief for the security lead'],
    stack: ['JavaScript', 'HTML', 'CSS', 'Web Speech'],
    status: 'Concept demo. All candidates are fictional.',
    image: 'guard',
    imageAlt: 'Interview Guard cover reading: The candidate on the call isn’t the one who shows up.',
    links: [{ label: 'Source', href: 'https://github.com/AdityaY06/NeuralDefend' }],
  },
  {
    id: 'wifi-pulse',
    name: 'Hostel Wi-Fi Pulse',
    thread: 'Wi-Fi Pulse',
    kind: 'Proposal',
    from: '2026-12-25',
    days: 'No date',
    state: 'idea',
    tag: 'Not built yet',
    line: 'A QR sticker in every room, so Wi-Fi faults sort themselves by floor.',
    body: ['Designed and proposed for my hostel. Nothing is deployed, so it stays a dotted line until it is.'],
    built: [],
    stack: [],
    status: 'Not built yet.',
    links: [],
  },
]

/** Grouped by job. `in` lists the projects whose own code uses it. */
export const skills: { group: string; items: { name: string; in: string[] }[] }[] = [
  {
    group: 'Languages',
    items: [
      { name: 'TypeScript', in: ['prime', 'hiretrack', 'anatomy', 'aditya-os', 'bitsat'] },
      { name: 'JavaScript', in: ['mirror', 'lasttray', 'interview-guard'] },
      { name: 'Python', in: ['hiretrack'] },
      { name: 'Swift 6', in: ['opticcue'] },
      { name: 'HTML and CSS', in: ['lasttray', 'interview-guard'] },
    ],
  },
  {
    group: 'Interfaces',
    items: [
      { name: 'React', in: ['prime', 'hiretrack', 'anatomy', 'aditya-os', 'bitsat'] },
      { name: 'Next.js', in: ['prime', 'anatomy'] },
      { name: 'SwiftUI and AppKit', in: ['opticcue'] },
      { name: 'Three.js', in: ['mirror'] },
      { name: 'Tailwind CSS', in: ['prime', 'aditya-os', 'bitsat'] },
    ],
  },
  {
    group: 'AI and data',
    items: [
      { name: 'Gemini API', in: ['opticcue', 'hiretrack'] },
      { name: 'Gemma through Ollama', in: ['opticcue'] },
      { name: 'BM25 and embedding search', in: ['opticcue'] },
      { name: 'Apple Vision OCR', in: ['opticcue'] },
      { name: 'SQLite', in: ['prime', 'hiretrack', 'mirror'] },
      { name: 'Prisma', in: ['prime'] },
      { name: 'Supabase', in: ['lasttray'] },
    ],
  },
  {
    group: 'Servers and shipping',
    items: [
      { name: 'FastAPI', in: ['hiretrack'] },
      { name: 'Node.js', in: ['mirror'] },
      { name: 'Vercel', in: ['prime', 'lasttray', 'bitsat'] },
      { name: 'Homebrew and signed DMGs', in: ['opticcue'] },
    ],
  },
]

/**
 * Marks come from Aditya's own deck. The college results were also checked against his college
 * portal export on 25 December 2026; school and SAT marks were not.
 */
export const marks: { value: string; of: string; what: string }[] = [
  { value: '780', of: '/800', what: 'Digital SAT Maths, 1430 in total' },
  { value: '100', of: '/100', what: 'Python, second college contest' },
  { value: '92.5', of: '%', what: 'ISC class 12, City Montessori School' },
]
