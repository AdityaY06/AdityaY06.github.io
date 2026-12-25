# Aditya Yadav, portfolio

**Live: https://adityay06.vercel.app**, and a copy at https://adityay06.github.io

![First screen: Aditya Yadav on a stone throne with a glowing timeline in each hand](public/assets/cut-now.webp)

Built with Vite, TypeScript, Three.js, GSAP, Lenis and hand-written shaders, together with Claude Code.

One idea: every project is a timeline. Public work merges back into the main line, like a Git branch; the rest stays open. The hands on the first screen follow the same rule, and so does the timeline section.

Move the cursor over the figure and liquid shows a second portrait in a horned helm. A click or a tap floods all of him.

“Take the throne” turns on the visitor's camera, cuts them out of their room and seats them on the throne in the helm and armour. Fists together, then apart, sends the timelines out. They can save a picture or an 8-second clip. It all runs in their browser, and a photo works too.

“In short” burns the page down to one screen of facts, for people with half a minute. Send `/#short` to go straight there. “Your visit branched too” draws what the visitor did as their own timeline.

`/pruned/` shows the versions of this site that were cut, burning one into the next, and why. Unknown addresses land there too (`404.html`; most hosts serve it by themselves). Each project story has an address of its own, such as `/#story-hiretrack`.

Below that, each of the four main projects is a full screen you can use, the timeline is a flight through the threads, and each skill is tied to the projects that used it.

    npm install
    npm run dev        # then add ?debug=true to the address for the tuning panel
    npm run build      # type-checks, then writes dist/
    npm run preview

## Settings

Copy `.env.example` to `.env.local`. All three settings are optional except the site address, which link previews need. All three end up in the public page, so never put a secret in them.

## Where things are

| Path | What it holds |
|---|---|
| `src/data/portfolio.ts` | Every fact: projects with dates and state, marks, skills, email, profile links. Edit this to change content |
| `src/render.ts` | The page markup and the legal text, written into the HTML at build time |
| `src/styles.css` | All styles and both themes |
| `src/main.ts` | Scroll, the thread timeline, hero plucking, fallbacks |
| `src/worlds/doors.ts` | The four full screens and the slit that opens between them |
| `src/worlds/ask.ts`, `bm25.ts`, `src/data/notes.ts` | OpticCue's screen: a BM25 search over passages about you. Edit the passages in `notes.ts` |
| `src/worlds/futures.ts`, `fates.ts` | Mirror's screen: the small simulator, and its 5,000 drawn lives |
| `src/worlds/lift.ts`, `game.ts` | PRIME's screen: the barbell, and the app's own XP and rank rules |
| `src/worlds/year.ts` | The flight through the timeline |
| `src/worlds/threads.ts` | Threads from skills to projects |
| `src/webgl/curves.ts` | The shapes the threads take: held, river, tunnel, tree |
| `src/webgl/shaders.ts` | GLSL for threads, figure, glow, dust and bloom |
| `src/webgl/scene.ts` | Renderer, sizing, quality steps, clean-up |
| `src/webgl/fluid.ts` | The liquid: a small WebGL2 fluid solver. The method follows the Interactive Fluid example on vgpu.sh, which itself needs WebGPU |
| `src/throne/index.ts` | Take the throne: camera, photo, countdown, picture, clip, error messages |
| `src/throne/room.ts`, `shaders.ts` | The hall, the cut-out, the helm and armour, the threads from the fists, the gesture |
| `public/tracker/` | MediaPipe Pose 0.5, copied from npm. Loads only after the visitor presses a button |
| `src/ui/brief.ts`, `burn.ts` | In short, and the fire (its own small shader). The wording beside the numbers is `SHORT` in `render.ts` |
| `src/ui/visit.ts`, `src/worlds/yours.ts` | What the visitor did, kept in memory only, and the drawing of it |
| `src/data/pruned.ts`, `src/pruned.ts`, `src/ui/embers.ts` | The cut versions and their reasons, the page, and its fire. When you retire a version, add its picture as `public/assets/cut-N.webp` and a line here |
| `how` in `src/data/portfolio.ts` | The steps in How it works, in every project story |
| `src/ui/score.ts`, `sound.ts` | The soundtrack, made in the browser from oscillators and noise. Each part of the page has a chord in `TONES`. Off until the visitor asks |
| `src/ui/last.ts` | The name on the last screen |
| `src/ui/evidence.ts` | HireTrack's skill reader, ported from its Python source |
| `src/ui/` | HireTrack demo, timeline, case study sheet, optional form, theme, sound, name |
| `resume/`, `public/resume.pdf` | The résumé page, and the same page saved as a PDF |
| `public/assets/` | Pictures |

After changing the résumé, open `/resume/`, print it to PDF on A4 and save it over `public/resume.pdf`.

There are ten bright threads (`MAINS` in `scene.ts`, `uPluck` in `shaders.ts`). The first six projects in the data file get a label in the hero (`LABELS`). The four large ones are listed in `MAIN` in `render.ts`, and their colours in `WORLDS` in `main.ts`. The timeline sorts itself by date.

`BRANCHES` in `curves.ts` works out the hands from each project's `state` and `from` date: `merged` goes to the right hand and returns to the line, `open` goes to the left and stays open, `idea` is dotted. Keep at most five projects to a hand, or add a height to `LANES`.

`hero-throne` and `hero-helm` must stay the same size and pose, because one is shown through the other.

The contact form appears only when `VITE_CONTACT_ENDPOINT` is set. Until then the page offers a copy button and a mail link.

`bend()` in `curves.ts` and `BEND` in `shaders.ts` must stay the same formula, or the doors drift away from the tunnel.

If you replace `helm.webp`, `armour.webp` or `seat.webp`, measure them again in `PROPS` at the top of `room.ts`: where the eyes and shoulders sit inside each picture.

The camera works only on `https` or on `localhost`. If your host sends a `Permissions-Policy` header, it must allow `camera=(self)`.

`photo()` in `scene.ts` and `.poster` in `styles.css` must describe the same size, or the picture jumps when WebGL takes over.

## Deploy

Every push to `main` goes live twice: on Vercel, and on GitHub Pages through `.github/workflows/pages.yml`. `.env.production` holds the main address, which link previews and search engines use.

`vercel.json` sends strict security headers, and `npm run preview` sends the same ones. If you change the small script at the top of the HTML files, its `sha256` in there must change too. With a form service, add its address to `connect-src`.

## Credits

The throne portraits, the empty throne and the armour were generated with Google Gemini, the portraits from Aditya's own photographs. `public/tracker/` is MediaPipe Pose by Google, Apache License 2.0. The Anek typefaces are under the SIL Open Font License. The liquid follows the Interactive Fluid example on vgpu.sh.
