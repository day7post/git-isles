import { build, transform } from 'esbuild'
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { snapshot } from './snapshot.mjs'
import { safePath } from '../atlas/voyage.ts'

const dev = process.argv.includes('--serve')
const read = file => readFileSync(file, 'utf8')
const face = 'node_modules/@fontsource-variable/plus-jakarta-sans'
const font = readFileSync(face + '/files/plus-jakarta-sans-latin-wght-normal.woff2').toString('base64')

function demo() {
  const name = 'day7post/git-isles'
  const voyage = existsSync('.git') ? snapshot('.',32,name) : { v: 1, name, frames: [] }
  if (dev || !voyage.frames.length) {
    const files = []
    function walk(dir) {
      for (const item of readdirSync(dir || '.', { withFileTypes: true })) {
        const path = dir + item.name
        if (!safePath(path)) continue
        if (item.isDirectory()) walk(path + '/')
        if (item.isFile()) files.push([path,statSync(path).size])
      }
    }
    walk('')
    voyage.frames.push({ files })
  }
  return voyage
}

async function page() {
  const config = {
    entryPoints: ['app/main.ts'], bundle: true, write: false, minify: !dev,
    target: 'es2022', legalComments: 'none', charset: 'utf8', format: 'iife',
    define: { __DEMO__: JSON.stringify(demo()) },
  }
  const result = await build(config)
  if (process.argv.includes('--audit')) {
    const raw = await build({ ...config, minify:false, treeShaking:false })
    const length = r => r.outputFiles[0].contents.length
    const saved = 100*(1-length(result)/length(raw))
    console.log('Bundled JS:',length(raw),'→',length(result),'bytes,',saved.toFixed(1)+'% smaller')
  }
  const css = (await transform(read('app/style.css'), { loader: 'css', minify: !dev })).code
  const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
  const notice = ['LICENSE', 'node_modules/three/LICENSE', face+'/LICENSE'].map(read).join('\n\n')
  return read('index.html')
    .replace('/* css */', () => css.replace('FONT_DATA',font))
    .replace('/* js */', () => js)
    .replace('<!-- licenses -->', () => '<!--\n' + notice.replaceAll('-->', '-- >') + '\n-->')
}

if (dev) {
  createServer(async (req,res) => {
    if (req.url.split('?')[0] !== '/') return res.writeHead(404).end()
    try {
      const html = await page()
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(html)
    } catch (e) {
      console.error(e)
      res.writeHead(500, { 'Content-Type': 'text/plain' }).end(String(e))
    }
  }).listen(5188,'127.0.0.1', () => console.log('GitIsles → http://127.0.0.1:5188'))
} else {
  mkdirSync('dist', { recursive: true })
  const html = await page()
  writeFileSync('dist/index.html',html)
  console.log('dist/index.html',Buffer.byteLength(html),'bytes')
}
