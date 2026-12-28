import { run, play, click, note, setup, key, wait, fillStorage } from './harness.mjs'
await run(async (make) => {
  const ctx = await make()
  const page = await setup(ctx, 20, [0, 6.4, -86])
  await play(page)
  await page.keyboard.press('e')
  await wait(page, '#wish')
  const status = () =>
    page.evaluate(
      (key) => ({
        record: JSON.parse(localStorage.getItem(key))?.draftLetter?.wish,
        checkpoint: JSON.parse(localStorage.getItem(key + '_checkpoint'))?.draftLetter?.wish,
        temporary: window.adventure ? !adventure.storage : undefined,
        ui: document.querySelector('#overlay .note')?.innerText,
        notice: document.querySelector('#notice')?.innerText,
      }),
      key,
    )
  await fillStorage(page)
  await page.locator('#wish').fill('容量不足时的输入')
  await note('overflow', await status())
  await page.evaluate(() => localStorage.removeItem('audit-fill'))
  // Resume the game without making a second edit. The periodic save must
  // recover the text that failed to persist while the quota was exhausted.
  await click(page, 'close')
  await wait(page, '#hud')
  await page.waitForFunction(
    (k) => JSON.parse(localStorage.getItem(k))?.draftLetter?.wish === '容量不足时的输入',
    key,
  )
  await note('capacity restored', await status())
  await page.keyboard.press('e')
  await wait(page, '#wish')
  await page.locator('#wish').fill('空间恢复后的输入')
  await note('subsequent edit', await status())
  await click(page, 'close')
  await page.keyboard.press('Escape')
  await wait(page, '.layer-pause')
  await note('pause', await status())
  await page.reload()
  await play(page)
  await page.keyboard.press('e')
  await wait(page, '#wish')
  await note('reopen', { ...(await status()), wish: await page.locator('#wish').inputValue() })
  await ctx.close()
})
