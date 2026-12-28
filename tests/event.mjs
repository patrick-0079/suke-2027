import { run, assert, debug } from './lib.mjs'
const zero = Date.parse('2027-01-01T00:00:00+08:00')
await run('event', async ({ page, go, act, loc, key, click, save, pause, note, shot }) => {
  const time = (s) => page.clock.setFixedTime(new Date(zero + s * 1000))
  const hud = () => loc('#hud').waitFor()
  await time(27.9)
  await go(debug)
  await click('preview')
  await loc('#theatre').waitFor()
  const initial = await page.evaluate(() => [
    adventure.s.i,
    adventure.festival.time,
    adventure.festival.story,
    adventure.festival.ps.length,
  ])
  assert(initial[0] === 0 && initial[1] > 27.8 && !initial[2] && initial[3] > 0)
  await click('skip')
  assert.equal(await save(), null)
  note('标题入场跟随真实进度，不提前送信、不写入存档', initial)
  await time(-100)
  await click('play')
  await hud()
  await page.evaluate(() => {
    let f = adventure
    f.s.i = 6
    f.w.invalidate()
    f.p.teleport([51, 6.39, 49])
    f.resume()
    f.save()
  })
  await key('e')
  await click('root1')
  await click('root0')
  let state = await save()
  await time(-6)
  await key('n')
  await loc('#theatre').waitFor()
  await time(14)
  await pause(240)
  assert.equal(await page.evaluate(() => adventure.w.hero.bloom), 0)
  await time(60.1)
  await loc('#puzzleBody').waitFor()
  assert.equal(await loc('.board .bud').count(), 2)
  assert.deepEqual(await save(), { ...state, watched: true })
  await key('Escape')
  note('扎根中观景后回原位保留两格，主线与观景标记独立', true)
  await time(-5)
  await key('Space')
  await pause(200)
  assert(!(await page.evaluate(() => adventure.p.grounded)))
  await key('n')
  await loc('#theatre').waitFor()
  await key('Escape')
  await hud()
  assert(await page.evaluate(() => adventure.p.grounded))
  assert.equal((await save()).i, 6)
  note('滞空进入观景后回安全落脚点', true)
  await time(-75)
  await page.evaluate(() => {
    let f = adventure
    Object.assign(f.s, { i: 20, route: [0, 1, 1, 0], draftPath: [0, 1, 1, 0] })
    f.w.invalidate()
    f.p.teleport([0, 6, -86])
    f.resume()
    f.save()
  })
  await key('e')
  await click('template-1')
  const s = await save()
  await loc('#wish').fill('新年好呀')
  await time(-1)
  await key('n')
  await time(2)
  await pause(330)
  assert(await loc('#wish').evaluate((e) => e === document.activeElement))
  assert.equal(await loc('#wish').inputValue(), '新年好呀n')
  assert(!(await loc('#theatre').isVisible()))
  await loc('#sugar').focus()
  await key('n')
  await loc('#theatre').waitFor()
  assert.equal(
    await page.evaluate(() => adventure.festival.moon.children[0].count / 3),
    s.mask.split('1').length - 1,
  )
  await click('skip')
  await loc('#wish').waitFor()
  assert.equal(await loc('#wish').inputValue(), '新年好呀n')
  assert.equal((await save()).draft, s.draft)
  assert.equal((await save()).i, 20)
  note('跨年不抢输入焦点，观景只读确认稿，退出保留祝福和草稿', true)
  await key('Escape')
  await time(89)
  await key('Escape')
  await click('watch')
  await loc('#theatre').waitFor()
  assert(!(await page.evaluate(() => adventure.festival.real)))
  await click('skip')
  assert(await act('watch').isVisible())
  await key('Escape')
  await hud()
  await key('e')
  await click('seal')
  await click('send')
  await page.evaluate(() => {
    adventure.festival.start = performance.now() - 26100
  })
  await page.waitForFunction(() => adventure.festival.shot === 1)
  await shot('01-friends', 680)
  for (const [time, name] of [
    [34, '02-route'],
    [42, '03-desk'],
    [50, '04-night'],
    [55.65, '05-glyph'],
  ]) {
    await page.evaluate((t) => {
      let f = adventure.festival
      for (let h = f.time + 0.12; h < t; h += 0.12) f.update(h)
      f.start = performance.now() - 1000 * t
    }, time)
    await shot(name, 95)
  }
  await click('skip')
  await click('close')
  await key('Escape')
  await click('settings')
  await loc('[data-pref=reduced]').check()
  await click('close')
  await key('n')
  await loc('#theatre').waitFor()
  await page.evaluate(() => {
    adventure.festival.start = performance.now() - 39500
  })
  await pause(250)
  assert.equal(await page.evaluate(() => adventure.festival.shot), 0)
  await click('skip')
  await hud()
  assert.equal((await save()).i, 21)
  note('剧情机位、回看、低动态固定机位', true)
})
