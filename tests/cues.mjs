import { run, debug, assert } from './lib.mjs'
await run('cues', async ({ page, go, click, key, loc, act, note, shot, pause }) => {
  await go(debug)
  await click('play')
  await loc('#hud').waitFor()
  await page.setViewportSize({ width: 1280, height: 720 })
  const start = async (i, at, other = [], stamps = 0, bonus = false) => {
    await page.evaluate(
      ({ i, at, stamps, other, bonus }) => {
        const g = adventure,
          { w, p, s } = g
        Object.assign(s, {
          i,
          other,
          stamps,
          route: i >= 7 ? [0, -1, -1, 0] : [],
          draftPath: [],
        })
        w.stage.bridges()
        w.invalidate()
        p.teleport(at)
        p.bonus = bonus
        g.updateHud()
        document.querySelector('#notice').hidden = true
      },
      { i, at, stamps, other, bonus },
    )
    await pause(215)
  }
  const title = async (t, side = false) => {
    await loc('#task').filter({ hasText: t }).waitFor({ timeout: 2000 })
    assert.equal(await loc('#task').innerText(), t)
    if (side) {
      assert.equal(await loc('#pin').isVisible(), false)
      assert((await act('guide').innerText()).includes('继续主线'))
    }
    await click('tip')
    await loc('.layer-tip').waitFor()
    assert((await loc('#overlay').innerText()).includes(t))
  }
  const startAction = async (t, action, layer, side = false) => {
    await loc('#act').filter({ hasText: action }).waitFor({ timeout: 2000 })
    await title(t, side)
    assert.equal(await act('doHere').innerText(), action)
    await click('doHere')
    await loc('.layer-' + layer).waitFor()
  }
  await start(6, [64, 6, 39], [-1, -2, -3, -4])
  await shot('folded')
  await startAction('取下折角邮票', '取折角邮票', 'story', true)
  await click('ok')
  await loc('#hud').waitFor()
  await page.waitForFunction(() => adventure.s.stamps === 2 && adventure.p.p.x === 50)
  await shot('soil')
  await startAction('从土座长出叶桥', '扎根', 'roots')
  await key('Escape')
  await start(6, [43, 6, 49])
  await title('走到书页尽头')
  assert(await act('goto').isVisible())
  await key('Escape')
  await start(6, [9, 1, 49])
  await title('沿银匙登上书山')
  await key('Escape')
  note('登山、书页、折角邮票、回到土座和重新扎根的提示与实际操作', true)
  await start(7, [50, 6, 49])
  assert.equal(await loc('#task').innerText(), '走过叶桥，拉开红书签')
  assert(await loc('#pin').isVisible())
  assert((await loc('#act').innerText()).includes('可选'))
  await click('map')
  await click('tab-2')
  await click('side-1')
  await title('让叶桥托起折角', true)
  await key('Escape')
  await click('guide')
  await loc('#act').filter({ hasText: '拉书签' }).waitFor({ timeout: 7500 })
  await page.waitForFunction(() => !adventure.p.onRoute)
  note('主桥接通后保留书签方向，从手帐切换到折角后可直接回主线', true)
  await start(7, [64, 6, 39])
  assert((await loc('#act').innerText()).includes('查看折角'))
  await key('e')
  await loc('.layer-tip').waitFor()
  assert.equal(await act('doHere').innerText(), '乘书签回土座')
  await key('Escape')
  assert.equal(await page.evaluate(() => adventure.p.p.x), 64)
  await title('让叶桥托起折角', true)
  await key('e')
  await page.waitForFunction(() => !adventure.p.onRoute && adventure.context()[0] === 'root')
  await startAction('让叶桥托起折角', '再长一条叶桥', 'roots', true)
  await key('Escape')
  note('未接折角时从邮票台引导回土座', true)
  await start(6, [-34, 0, 55])
  await startAction('浇醒叶子小凳', '查看叶凳', 'story', true)
  await click('ok')
  await loc('#hud').waitFor()
  await page.waitForFunction(() => !adventure.p.onRoute && adventure.context()[0] === 'water')
  await title('替豆点接露', true)
  await click('doHere')
  await page.waitForFunction(
    () => !adventure.p.onRoute && adventure.p.bonus && adventure.context()[0] === 'side0',
  )
  await shot('bench')
  await startAction('浇醒叶子小凳', '浇醒叶凳', 'story', true)
  await click('ok')
  assert.equal(await page.evaluate(() => adventure.s.stamps), 1)
  note('从卷叶顶部走下，捧回额外露水并取得邮票', true)
  await start(3, [-34, 0, 55])
  await startAction('浇醒叶子小凳', '浇醒叶凳', 'story', true)
  assert.equal(await page.evaluate(() => adventure.s.stamps), 1)
  await click('ok')
  await start(10, [92, 9, -49])
  await shot('flag')
  await startAction('让两面风旗同向', '调整风旗', 'vane', true)
  await key('Escape')
  await start(8, [79, 18, 12])
  await shot('mast')
  await title('在书顶撑起纸帆')
  assert.equal(await act('doHere').innerText(), '升帆')
  await click('doHere')
  await page.waitForFunction(() => adventure.s.i === 9 && !adventure.panel)
  assert.equal(await loc('#task').innerText(), '乘风飞向电台')
  note('有露水和无露水的叶凳、风旗、书顶纸帆', true)
  // A player can finish the stamp letters before the leaves or vice versa.
  // Change only the collected bits to exercise the live HUD invalidation.
  await start(21, [0, 6, -86])
  for (const [stars, stamps, label, shortcut, destination] of [
    [0, 0, '还差 12 枚叶印、3 枚邮票。', 'openLetters', '.letters'],
    [4095, 5, '叶印齐了，还差 1 枚邮票。', 'openLetters', '.letters'],
    [4091, 7, '邮票齐了，还差 1 枚叶印。', 'openLeaves', '.gems'],
    [4095, 7, '收齐啦！快去相机拍张「围读」合影。', 'card', '#cardPage'],
  ]) {
    await page.evaluate(
      ([stars, stamps]) => {
        Object.assign(adventure.s, { stars, stamps, seen: true })
        adventure.updateHud()
      },
      [stars, stamps],
    )
    assert.equal(await loc('#questHint').textContent(), label)
    assert.equal(await act('guide').isVisible(), false)
    for (const action of ['tip', 'map']) {
      await click(action)
      assert((await loc('#overlay').innerText()).includes(label))
      assert.equal(await act('home').innerText(), '回到窗台')
      await click(shortcut)
      await loc(destination).waitFor()
      await key('Escape')
      await loc('#hud').waitFor()
    }
  }
  await start(21, [-95, 0, 40], [], 7)
  assert((await act('guide').innerText()).includes('去窗台'))
  await key('q')
  assert((await loc('#notice').innerText()).includes('围读'))
  await click('map')
  await click('home')
  await loc('#hud').waitFor()
  assert((await loc('#notice').innerText()).includes('回到了窗台'))
  note('尾声四种收集进度、任务卡和手帐快捷入口、回到窗台', true)
})
