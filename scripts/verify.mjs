import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { prod } from '../tests/lib.mjs'

// All saves belong to temporary browser contexts. The game opens from file://
// with HTTP blocked. The test build and the distributable share the same code.
const root = path.resolve('tmp/qa')
await fs.mkdir(root, { recursive: true })
const compatibility = process.argv.includes('--compat')
const short = process.argv.includes('--short')
const out = path.join(root, compatibility ? 'compatibility.json' : short ? 'smoke.json' : 'final.json')
const start = Date.now(),
  result = { time: new Date(start).toISOString(), tests: [], ok: false }
async function run(file, opts = [], engine = 'msedge') {
  const args = [file, ...opts],
    started = Date.now()
  console.log('▶', engine, ...args)
  const env = { ...process.env, GAME_ENGINE: engine }
  if (compatibility)
    env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(root, 'browsers')
  const code = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { env, stdio: 'inherit' })
    child.on('error', reject)
    child.on('close', resolve)
  })
  result.tests.push({
    script: file,
    options: opts,
    engine,
    seconds: (Date.now() - started) / 1000,
    exit: code,
  })
  await fs.writeFile(out, JSON.stringify(result, null, 2))
  if (code !== 0) throw new Error('Failed ' + file + ' ' + engine + ' (' + code + ')')
}
const hash = async (file) =>
  createHash('sha256')
    .update(await fs.readFile(file))
    .digest('hex')
if (!compatibility) {
  await run('node_modules/typescript/bin/tsc')
  await run('scripts/build.mjs')
  await run('scripts/build.mjs', ['--qa'])
}
result.release = await hash(prod)
if (compatibility) {
  for (const engine of ['webkit', 'firefox', 'chromium']) {
    await run('tests/acceptance.mjs', ['--fast'], engine)
    await run('tests/sound.mjs', [], engine)
    await run('tests/portrait.mjs', [], engine)
    await run('tests/pixels.mjs', [], engine)
  }
} else {
  const check = short
    ? [
        'paths',
        'board',
        'steering',
        'view-height',
        'sightlines',
        'stair-pose',
        'book-gaps',
        'tracking',
        'status',
      ]
    : [
        'speed',
        'quality',
        'paths',
        'terrain',
        'contacts',
        'snow',
        'shadow',
        'walking',
        'steering',
        'bends',
        'party',
        'camera',
        'view-height',
        'sightlines',
        'stair-pose',
        'book-gaps',
        'framing',
        'companionsPhoto',
        'cues',
        'tracking',
        'mouse',
        'status',
        'layout',
        'panels',
        'mobile',
        'board',
        'rotation',
        'precision',
        'extras',
        'autosave',
        'continuity',
        'edgecases',
        'moon',
        'event',
        'firework',
        'flight',
        'sound',
        'loudness',
        'portrait',
        'pixels',
        'models',
        'album',
        'tap',
      ]
  for (const test of check) await run('tests/' + test + '.mjs')
  if (!short) await run('tests/acceptance.mjs', ['--returns'])
  await run('tests/acceptance.mjs', short ? ['--fast'] : [])
}
assert.equal(result.release, await hash(prod), 'Release changed during acceptance')
result.ok = true
result.elapsed = (Date.now() - start) / 1000
await fs.writeFile(out, JSON.stringify(result, null, 2))
console.log('✓', result.tests.length, 'checks passed in', result.elapsed, 's')
