import { run, prod, saveKey, assert, fs } from './lib.mjs'
// Check the release as it is distributed. Progress is entirely browser-local.
await run('autosave', async ({ page, go, loc, click, act, note, shot, key, save }) => {
  const requests = []
  page.on('download', (d) => requests.push(d.suggestedFilename()))
  page.on('filechooser', () => requests.push('filechooser'))
  const forbidden =
    /导入存档|导出存档|导入旅行存档|importFile|suke-2027\/moon-post-v1|application\/json|给旅程留个备份|旅行存档-|type=["']file["']|设置里导出/
  assert(!forbidden.test(await fs.readFile(prod, 'utf8')), 'Progress file operation still present')
  const hud = () => loc('#hud').waitFor()
  const options = async (name) => {
    await click('settings')
    assert.equal(
      await loc(
        'input[type=file],[data-act=archive],[data-act=import],[data-act=export],[data-act=restore]',
      ).count(),
      0,
    )
    assert.doesNotMatch(await loc('#overlay').innerText(), /导入|导出|存档|备份/)
    assert.deepEqual(
      await loc('.layer-settings .choices button').evaluateAll((els) => els.map((el) => el.dataset.act)),
      ['full', 'close'],
    )
    await shot(name)
    await key('Escape')
  }
  await go(prod)
  await options('title')
  await click('help')
  const help = await loc('#overlay').innerText()
  assert.match(help, /当前浏览器/)
  assert.doesNotMatch(help, /导入|导出/)
  await key('Escape')
  await click('play')
  await hud()
  await key('f')
  await loc('#act:visible').waitFor()
  await key('e')
  await click('ok')
  await key('Escape')
  await options('in-game')
  await hud()
  const original = await save()
  assert.equal(original.i, 1)
  await page.reload()
  await click('play')
  await hud()
  assert.deepEqual(await save(), original)
  note('标题页和暂停页设置，进度仅在本机自动保存', true)
  // Simulate transient read denial after a successful save. Recovery must
  // not be misclassified as another window taking over the save.
  await page.evaluate(() => {
    const get = Storage.prototype.getItem
    Storage.prototype.getItem = () => {
      throw new DOMException('Storage not available', 'SecurityError')
    }
    window.restoreRead = () => {
      Storage.prototype.getItem = get
    }
  })
  await key('Escape')
  assert.match(await loc('.layer-pause .note').innerText(), /无法保存/)
  await page.evaluate(() => window.restoreRead())
  await key('Escape')
  await key('Escape')
  assert.match(await loc('.layer-pause .note').innerText(), /已经自动保存/)
  await key('Escape')
  note('游戏过程中临时无法读取存储，恢复后继续自动保存', true)
  await page.evaluate((k) => localStorage.setItem(k, '{partial'), saveKey)
  await page.reload()
  await click('play')
  await hud()
  assert.equal((await save()).i, 1)
  note('主记录损坏后从检查点继续', true)
  await key('Escape')
  await click('title')
  await click('reset')
  const popup = page.waitForEvent('popup')
  await page.evaluate(() => window.open(location.href, '_blank') && true)
  const newer = await popup
  newer.on('download', (d) => requests.push(d.suggestedFilename()))
  newer.on('filechooser', () => requests.push('filechooser'))
  await newer.locator('#startgame').click()
  await newer.locator('#hud').waitFor()
  await newer.keyboard.down('w')
  await newer.waitForTimeout(560)
  await newer.keyboard.up('w')
  await newer.keyboard.press('Escape')
  await newer.locator('.layer-pause').waitFor()
  await page.bringToFront()
  await loc('.layer-reset').waitFor({ state: 'hidden' })
  assert.equal(await act('new').count(), 0)
  const after = await save()
  assert.notDeepEqual(after.at, original.at)
  assert.equal(after.i, 1)
  await newer.close()
  note('另一页已前进时，过期的重新出发确认自动取消', true)
  await click('reset')
  await key('Escape')
  assert.equal((await save()).i, 1)
  await click('reset')
  await click('new')
  await hud()
  assert.equal((await save()).i, 0)
  assert.equal(await page.evaluate((k) => JSON.parse(localStorage.getItem(k + '_checkpoint')).i, saveKey), 0)
  assert.deepEqual(requests, [])
  note('取消后保留进度，明确重开后更新检查点，全程无进度文件', true)
})
