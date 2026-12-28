import { run, setup, note, play, key, shot, wait, fillStorage } from './harness.mjs'
await run(async (make) => {
  const ctx = await make()
  const stale = await setup(ctx, 20, [0, 6.4, -86])
  await play(stale)
  await stale.keyboard.press('e')
  await wait(stale, '#wish')
  const popup = stale.waitForEvent('popup')
  await stale.evaluate(() => {
    window.open(location.href, '_blank')
  })
  const fresh = await popup
  await play(fresh)
  await fresh.keyboard.press('e')
  await wait(fresh, '#wish')
  const quota = await fillStorage(stale)
  await note('quota-actual-fill', quota)
  await stale.locator('#wish').fill('旧窗口暂存的祝福')
  const inspect = async (p) =>
    p.evaluate(
      (key) => ({
        loaded: window.adventure?.s.draftLetter,
        stored: JSON.parse(localStorage.getItem(key)).draftLetter,
        checkpoint: JSON.parse(localStorage.getItem(key + '_checkpoint')).draftLetter,
        available: window.adventure?.storage,
        conflict: window.adventure?.conflict,
        note: document.getElementById('notice').textContent,
      }),
      key,
    )
  await note('A quota reached', await inspect(stale))
  await shot(stale, 'quota-stale')
  await fresh.evaluate(() => localStorage.removeItem('audit-fill'))
  await fresh.locator('#wish').fill('新窗口写入的最新祝福')
  await note('B saved', await inspect(fresh))
  await stale.waitForFunction(
    (k) => JSON.parse(localStorage.getItem(k)).draftLetter?.wish === '新窗口写入的最新祝福',
    key,
  )
  await note('A saw B save', await inspect(stale))
  await stale.reload()
  await note('A pagehide', await inspect(stale))
  await fresh.waitForTimeout(450)
  await note('B after old window closes', await inspect(fresh))
  await ctx.close()
})
