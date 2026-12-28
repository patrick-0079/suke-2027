import fs from 'node:fs/promises'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { parseArgs } from 'node:util'
import { old, next, root } from './harness.mjs'
import { verify } from './checks.mjs'

const { values: args } = parseArgs({
  options: {
    artifact: { type: 'string' },
    legacy: { type: 'string' },
    only: { type: 'string' },
  },
})
const folder = fileURLToPath(new URL('.', import.meta.url))
const repo = path.resolve(folder, '../..')
const legacy = args.legacy ? path.resolve(args.legacy) : old
const baseline = legacy || path.join(folder, 'fixture.mjs')
const input = args.artifact ? path.resolve(args.artifact) : fileURLToPath(next)
const all = ['migrate', 'damage', 'windows', 'quota', 'quota-recovery', 'opaque', 'mouse', 'clock', 'first']
const select = new Set(args.only ? args.only.split(',') : all)
for (const name of select) if (!all.includes(name)) throw Error('未知测试 ' + name)
process.chdir(repo)
await fs.access(baseline)
const target = input
const fingerprint = async (file) =>
  createHash('sha256')
    .update(await fs.readFile(file))
    .digest('hex')
const report = {
  started: new Date().toISOString(),
  mode: 'artifact',
  target,
  sha256: await fingerprint(target),
  legacy,
  legacyMode: legacy ? 'html' : 'local-v1',
  legacySha256: await fingerprint(baseline),
  cases: [],
  ok: false,
}
const save = () => fs.writeFile(path.join(root, 'report.json'), JSON.stringify(report, null, 2) + '\n')
await save()
console.log('Testing', target)
for (const name of all.filter((n) => select.has(n))) {
  const started = Date.now()
  const file = path.join(root, name + '.json')
  const entry = { name, ok: false }
  report.cases.push(entry)
  await save()
  try {
    await fs.writeFile(file, '[]')
    console.log('Running', name)
    const result = spawnSync(process.execPath, [path.join(folder, name + '.mjs')], {
      cwd: repo,
      windowsHide: true,
      encoding: 'utf8',
      timeout: 240000,
      env: { ...process.env, SUKE_AUDIT_TARGET: target, SUKE_AUDIT_LEGACY: legacy || '' },
    })
    await fs.writeFile(
      path.join(root, name + '.log'),
      [result.stdout, result.stderr].filter(Boolean).join('\n'),
    )
    if (result.error) throw result.error
    if (result.status !== 0)
      throw Error(
        '进程退出码 ' + result.status + '，详情见 ' + name + '.log\n' + (result.stderr || '').slice(-1100),
      )
    const data = JSON.parse(await fs.readFile(file, 'utf8'))
    entry.result = verify(name, data, !input)
    entry.ok = true
    console.log('PASS', entry.result)
  } catch (error) {
    entry.failure = String(error.stack || error)
    console.error('FAIL', name, entry.failure)
  } finally {
    entry.elapsedMs = Date.now() - started
    await save()
  }
}
report.finished = new Date().toISOString()
report.ok = report.cases.every((c) => c.ok)
if ((await fingerprint(target)) !== report.sha256 || (await fingerprint(baseline)) !== report.legacySha256) {
  report.ok = false
  report.failure = '测试期间输入文件发生变化，请重新测试。'
  console.error(report.failure)
}
await save()
console.log(
  'Passed',
  report.cases.filter((c) => c.ok).length,
  '/',
  report.cases.length,
  '-',
  path.join(root, 'report.json'),
)
if (!report.ok) process.exitCode = 1
