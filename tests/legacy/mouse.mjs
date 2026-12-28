import { run, setup, note, play, key, shot } from './harness.mjs'
import assert from 'node:assert/strict'

await run(async (make) => {
  for (const [i, at, button, verb] of [
    [2, [-22, 0, 44.6], 'right', '接露'],
    [3, [1, 0.31, 48], 'middle', '倾叶'],
  ]) {
    const ctx = await make()
    const pg = await setup(ctx, i, at)
    await play(pg)
    const info = () =>
      pg.evaluate(
        (k) => ({
          i: JSON.parse(localStorage.getItem(k)).i,
          act: document.querySelector('#act').innerText,
          surface: document.elementFromPoint(520, 300)?.tagName,
        }),
        key,
      )
    const before = await info()
    await note(button + ' before', before)
    assert.equal(before.i, i)
    assert.ok(before.act.includes(verb))
    assert.equal(before.surface, 'CANVAS')
    await pg.mouse.click(520, 300, { button })
    const after = await info()
    await note(button + ' after', after)
    assert.equal(after.i, i)
    assert.ok(after.act.includes(verb))
    await shot(pg, button)
    await pg.mouse.click(520, 300, { button: 'left' })
    const left = await info()
    await note(button + ' left', left)
    assert.equal(left.i, i + 1)
    await ctx.close()
  }
})
