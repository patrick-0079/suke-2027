import { run, root, old, next, key, note, play, click, read, wait, shot } from './harness.mjs'
import { completed, seed } from './fixture.mjs'
import path from 'node:path'
import fs from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

// Only replace the disposable copy. Keep both the browser profile and the file URL unchanged.
await run(async (make) => {
  const ctx = await make()
  const dir = await fs.mkdtemp(path.join(root, 'upgrade-'))
  const copy = path.join(dir, '游戏.html'),
    url = pathToFileURL(copy).href
  try {
    if (old) await fs.copyFile(old, copy)
    else await fs.writeFile(copy, '<!doctype html><meta charset="utf-8"><title>v1</title>')
    const pg = await ctx.newPage()
    await pg.goto(url)
    if (old) {
      const initial = {
        ...completed,
        wish: '',
        signed: '',
        print: false,
        draftLetter: null,
        draft: completed.mask,
      }
      await seed(pg, initial, initial)
      await pg.reload()
      await play(pg)
      await pg.keyboard.press('e')
      await wait(pg, '#wish')
      await click(pg, 'template-1')
      await pg.locator('#wish').fill(completed.wish)
      await pg.locator('#signed').fill(completed.signed)
      await pg.locator('#print').check()
      await click(pg, 'seal')
      await click(pg, 'close')
      await pg.keyboard.press('e')
      await click(pg, 'template-2')
      await pg.locator('#wish').fill(completed.draftLetter.wish)
      await pg.locator('#signed').fill(completed.draftLetter.signed)
      await pg.locator('#print').uncheck()
      await click(pg, 'close')
    } else await seed(pg)
    const before = await read(pg)
    assert.deepEqual(before, completed)
    assert.deepEqual(await read(pg, key + '_checkpoint'), before)
    await note('old-format', {
      origin: old ? 'html' : 'local-v1',
      keys: Object.keys(before),
      draft: before.draftLetter,
      wish: before.wish,
    })
    await pg.close()
    await fs.copyFile(new URL(next), copy)
    const current = await ctx.newPage()
    await current.goto(url)
    assert.equal(current.url(), url)
    assert.deepEqual(await read(current), before)
    await note('same path', { url: current.url(), title: await current.locator('#startgame').innerText() })
    // This also catches a stale copy if the browser shows the 1.0.0 settings after replacement.
    await click(current, 'settings')
    assert.equal(await current.locator('input[type=file]').count(), 0)
    assert.equal(await current.getByRole('button', { name: '存档', exact: true }).count(), 0)
    await click(current, 'close')
    await play(current)
    for (const step of ['resumed', 'reloaded']) {
      if (step === 'reloaded') {
        await current.reload()
        await play(current)
      }
      assert.deepEqual(await read(current), before)
      assert.deepEqual(await read(current, key + '_checkpoint'), before)
      await note(step, { fields: Object.keys(before).length, checkpoint: true })
    }
    await current.keyboard.press('e')
    await wait(current, '#wish')
    await note('reopen desk', {
      wish: await current.locator('#wish').inputValue(),
      signed: await current.locator('#signed').inputValue(),
      print: await current.locator('#print').isChecked(),
      lit: await current.locator('#sugar .lit').count(),
    })
    await shot(current, 'migrate-desk')
    await click(current, 'close')
    await current.keyboard.press('Escape')
    await click(current, 'letter')
    const letter = await current.locator('.personal').innerText()
    assert.ok(letter.includes(before.signed))
    await note('sealed letter', letter)
    await click(current, 'card')
    await wait(current, '#cardPage')
    await note('card', {
      print: await current.locator('#localPrint').isChecked(),
      stamp: await current.locator('.marks .sel').getAttribute('data-act'),
    })
    await shot(current, 'migrate-card')
    await click(current, 'close')
    await current.keyboard.press('e')
    await wait(current, '#wish')
    const wish = '升级后继续写的祝福✨'
    await current.locator('#wish').fill(wish)
    await current.reload()
    await play(current)
    const expected = { ...before, draftLetter: { ...before.draftLetter, wish } }
    assert.deepEqual(await read(current), expected)
    assert.deepEqual(await read(current, key + '_checkpoint'), expected)
    await note('updated draft', { retained: true })
  } finally {
    await ctx.close()
    await fs.rm(copy, { force: true })
    await fs.rmdir(dir)
  }
})
