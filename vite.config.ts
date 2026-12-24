import { defineConfig, loadEnv, type Plugin } from 'vite'
import { resolve } from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { renderHome, renderLegal, renderPruned, renderResume } from './src/render'

/** Writes the real copy into the HTML at build time, so the page reads fully with no JavaScript. */
function prerender(): Plugin {
  return {
    name: 'prerender',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const cut = ctx.path.startsWith('/pruned/')
        const lost = ctx.path.startsWith('/404')
        const cv = ctx.path.startsWith('/resume/')
        const page = ctx.path.match(/^\/(privacy|terms|cookies)\//)?.[1] as 'privacy' | 'terms' | 'cookies' | undefined
        // Link previews need a full address, which is only known once the site has a domain.
        const site = process.env.VITE_SITE_URL?.replace(/\/$/, '')
        if (site && !lost) html = html.replace('content="/assets/og.jpg"', `content="${site}/assets/og.jpg"`).replace('</title>', `</title>\n    <link rel="canonical" href="${site}${cut ? '/pruned/' : cv ? '/resume/' : page ? `/${page}/` : '/'}" />`)
        return html.replace('<!--app-->', cut || lost ? renderPruned(lost) : cv ? renderResume() : page ? renderLegal(page) : renderHome())
      },
    },
  }
}

/** Hosts serve 404.html for unknown addresses by themselves; the two local servers need telling. */
function lost(): Plugin {
  const missing = (root: string, q: { url?: string; headers: { accept?: string } }) => {
    if (!q.headers.accept?.includes('text/html')) return false
    const path = decodeURIComponent((q.url ?? '/').split(/[?#]/)[0])
    return ![path, `${path}/index.html`, `${path}.html`].some((f) => /\.html$/.test(f) && existsSync(at(root + f)))
  }
  /** /privacy means /privacy/, the way hosts treat it. */
  const slash = (root: string, q: { url?: string }) => {
    const path = decodeURIComponent((q.url ?? '/').split(/[?#]/)[0])
    return /^\/[\w-]+$/.test(path) && existsSync(at(`${root}${path}/index.html`)) ? `${path}/` : ''
  }
  const go = (r: { writeHead: (n: number, h: Record<string, string>) => { end: () => unknown } }, to: string) => r.writeHead(301, { location: to }).end()
  const send = (r: { statusCode: number; setHeader: (k: string, v: string) => unknown; end: (b: string) => unknown }, html: string) => {
    r.statusCode = 404
    r.setHeader('content-type', 'text/html')
    r.end(html)
  }
  return {
    name: 'lost',
    configureServer: (s) => () =>
      void s.middlewares.use(async (q, r, next) => (slash('.', q) ? go(r, slash('.', q)) : missing('.', q) ? send(r, await s.transformIndexHtml('/404.html', await readFile(at('404.html'), 'utf8'))) : next())),
    configurePreviewServer: (s) => () =>
      void s.middlewares.use(async (q, r, next) => (slash('dist', q) ? go(r, slash('dist', q)) : missing('dist', q) ? send(r, await readFile(at('dist/404.html'), 'utf8')) : next())),
  }
}

const at = (p: string) => resolve(import.meta.dirname, p)

export default defineConfig(({ mode }) => {
  // The prerender step runs in Node, so .env has to be read by hand.
  Object.assign(process.env, loadEnv(mode, import.meta.dirname, 'VITE_'))
  return {
  appType: 'mpa' as const,
  // The preview answers with the live site's own security headers, so tests run under them.
  preview: { headers: Object.fromEntries((JSON.parse(readFileSync(at('vercel.json'), 'utf8')).headers[0].headers as { key: string; value: string }[]).map((h) => [h.key, h.value])) },
  plugins: [prerender(), lost()],
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    rollupOptions: {
      input: { home: at('index.html'), privacy: at('privacy/index.html'), terms: at('terms/index.html'), cookies: at('cookies/index.html'), resume: at('resume/index.html'), pruned: at('pruned/index.html'), lost: at('404.html') },
    },
  },
  }
})
