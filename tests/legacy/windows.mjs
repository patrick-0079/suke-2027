import { run, next, key, wait, note, play, click } from './harness.mjs'
import { completed, seed } from './fixture.mjs'
import assert from 'node:assert/strict'

await run(async (make) => {
  for (const mode of ['second-tab', 'popup']) {
    const ctx = await make()
    const a = await ctx.newPage()
    await a.goto(next)
    await seed(a)
    await a.reload()
    async function enter(page) {
      await page.bringToFront()
      await play(page)
      await page.keyboard.press('e')
      await wait(page, '#wish')
    }
    await enter(a)
    let b
    if (mode === 'popup') {
      const opening = a.waitForEvent('popup')
      await a.evaluate(() => {
        window.open(location.href, '_blank')
      })
      b = await opening
    } else {
      b = await ctx.newPage()
      await b.goto(next)
    }
    await enter(b)
    const pages = [a, b]
    for (let i = 0; i < 6; i++) {
      const writer = pages[i % 2],
        stale = pages[(i + 1) % 2]
      const winner = '第' + (i + 1) + '轮有效祝福✨' + (i % 2 ? '乙' : '甲')
      const rejected = '第' + (i + 1) + '轮旧窗口草稿'
      await writer.bringToFront()
      await writer.locator('#wish').fill(winner)
      await stale.bringToFront()
      await stale.waitForFunction(
        ({ key, winner }) => JSON.parse(localStorage.getItem(key)).draftLetter?.wish === winner,
        { key, winner },
      )
      await stale.locator('#wish').fill(rejected)
      const warning = await stale.locator('#notice').textContent()
      assert.match(warning, /另一页/)
      assert.equal(await stale.locator('#wish').inputValue(), rejected)
      if (i === 1) {
        await click(stale, 'close')
        await stale.keyboard.press('Escape')
        assert.match(await stale.locator('#overlay .note').innerText(), /另一页|另一个窗口/)
        await click(stale, 'title')
        assert.match(await stale.locator('#resumeInfo').innerText(), /多窗口/)
      }
      // The stale page's visibilitychange and pagehide must not replace the winner.
      await stale.reload()
      await enter(stale)
      assert.equal(await stale.locator('#wish').inputValue(), winner)
      const records = await Promise.all(
        pages.map((page) =>
          page.evaluate(
            (k) => [k, k + '_checkpoint'].map((name) => JSON.parse(localStorage.getItem(name))),
            key,
          ),
        ),
      )
      for (const record of records.flat())
        assert.deepEqual(record, { ...completed, draftLetter: { ...completed.draftLetter, wish: winner } })
      await note(mode + ' #' + (i + 1), {
        winner,
        warning,
        verifiedRecords: records.flat().length,
        viaTitle: i === 1,
      })
    }
    await ctx.close()
  }
})
