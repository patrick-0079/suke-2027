import fs from 'node:fs/promises'
import path from 'node:path'
import http from 'node:http'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { build } from 'esbuild'
import sharp from 'sharp'
import { sourceArchive } from './source.mjs'
const { version, homepage } = JSON.parse(await fs.readFile('package.json', 'utf8'))
const dev = process.argv.includes('--serve'),
  qa = process.argv.includes('--qa'),
  worker = process.argv.includes('--worker')
if (worker && (qa || dev)) throw Error('Refusing to publish a test build')
const destination = worker ? 'dist/index.html' : qa ? 'tmp/qa/debug.html' : 'release/今晚换我们画月亮.html'
const source = 'assets/窗边来信.png'
const travel = (await fs.readFile('assets/travel.mp3')).toString('base64')
const finale = (await fs.readFile('assets/finale.mp3')).toString('base64')
const cover =
  'data:image/jpeg;base64,' +
  (await sharp(source).jpeg({ quality: 93, chromaSubsampling: '4:4:4' }).toBuffer()).toString('base64')
const license = [
  await fs.readFile('LICENSE', 'utf8'),
  'Third-party software: Three.js',
  await fs.readFile('node_modules/three/LICENSE', 'utf8'),
].join('\n')
if (license.includes('-->')) throw Error('Invalid HTML notice')
async function bake() {
  const js = await build({
    entryPoints: ['src/main.ts'],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    minify: !dev && !qa,
    define: { __QA__: String(qa || dev), __HOMEPAGE__: JSON.stringify(homepage) },
    legalComments: 'inline',
  })
  const style = await fs.readFile('src/game.css', 'utf8')
  const doc = await fs.readFile('src/game.html', 'utf8')
  const text = doc
    .replace('/*CSS*/', () => style)
    .replace('COVER_IMAGE', () => cover)
    .replace('TRAVEL_MP3', () => travel)
    .replace('FINALE_MP3', () => finale)
    .replace('/*JS*/', () => js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
    .replace('LICENSES', () => license)
  return text
}
if (dev)
  http
    .createServer(async (req, res) => {
      try {
        res.setHeader('content-type', 'text/html;charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        res.end(await bake())
      } catch (e) {
        res.statusCode = 500
        res.end(String(e))
      }
    })
    .listen(4327, '127.0.0.1', () => console.log('http://127.0.0.1:4327'))
else if (worker) {
  const html = await bake()
  if (
    !html.includes(`<meta name="version" content="${version}">`) ||
    !html.includes(`id="releaseVersion">　${version}</span>`) ||
    /window\.adventure\s*=|__QA__|COVER_IMAGE|TRAVEL_MP3|FINALE_MP3/.test(html)
  )
    throw Error('Check the release version, assets and build mode')
  const commit =
    process.env.WORKERS_CI_COMMIT_SHA ||
    execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  if (!/^[0-9a-f]{40}$/.test(commit)) throw Error('Unexpected Git commit id')
  const archive = sourceArchive(commit)
  const release = {
    version,
    commit,
    sha256: createHash('sha256').update(html).digest('hex'),
    source: { file: 'source.zip', sha256: createHash('sha256').update(archive).digest('hex') },
  }
  // Never upload the workspace, an offline QA report or leftover preview files.
  const files = new Map([
    ['index.html', html],
    [release.source.file, archive],
    ['release.json', JSON.stringify(release, null, 2) + '\n'],
    ['license.txt', license],
    ['_headers', await fs.readFile('scripts/worker-headers.txt', 'utf8')],
  ])
  await fs.mkdir('dist', { recursive: true })
  if ((await fs.lstat('dist')).isSymbolicLink()) throw Error('Unexpected link at dist')
  for (const entry of await fs.readdir('dist', { withFileTypes: true })) {
    if (!entry.isFile() || !files.has(entry.name)) throw Error('Unexpected dist entry: ' + entry.name)
  }
  for (const [name, text] of files) await fs.writeFile(path.join('dist', name), text)
  console.log(destination, Buffer.byteLength(html), release)
} else {
  await fs.mkdir(path.dirname(destination), { recursive: true })
  await fs.writeFile(destination, await bake())
  console.log(destination, (await fs.stat(destination)).size)
}
