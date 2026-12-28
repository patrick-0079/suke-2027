import { run, next, key, note, play, read } from './harness.mjs'
import { seed, completed } from './fixture.mjs'
import assert from 'node:assert/strict'

const broken = { ...completed, signed: '损坏主档标记' }
const recent = { ...completed, wish: '较新的主档', draftLetter: undefined }
const cases = {
  truncated: '{"i":21,',
  missing: null,
  invalidText: { ...broken, wish: null },
  invalidMask: { ...broken, mask: '00' },
  invalidFlags: { ...broken, print: 1 },
  invalidDraft: { ...broken, draftLetter: [1, 2, 3] },
  invalidRoute: { ...broken, route: [0, 0, 0, 0] },
  omittedOptional: recent,
}
await run(async (make) => {
  for (const [name, primary] of Object.entries(cases)) {
    const ctx = await make()
    const page = await ctx.newPage()
    await page.goto(next)
    await seed(page, primary)
    await page.reload()
    const expected = name === 'omittedOptional' ? { ...recent, draftLetter: null } : completed
    await play(page)
    assert.deepEqual(await read(page), expected, name + ' 主档')
    assert.deepEqual(await read(page, key + '_checkpoint'), expected, name + ' 检查点')
    await note(name, { restored: name !== 'omittedOptional', fields: Object.keys(expected).length })
    await ctx.close()
  }
  const ctx = await make()
  const pg = await ctx.newPage()
  await pg.goto(next)
  await seed(pg, '{', 'not JSON')
  await pg.reload()
  await play(pg)
  const fresh = await read(pg)
  assert.equal(fresh.i, 0)
  assert.equal(fresh.stars, 0)
  assert.equal(fresh.draftLetter, null)
  assert.deepEqual(await read(pg, key + '_checkpoint'), fresh)
  await note('both damaged', { i: fresh.i, stars: fresh.stars })
  await ctx.close()
})
