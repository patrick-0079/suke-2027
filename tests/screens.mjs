import { run, debug, assert, path, sharp, fs } from './lib.mjs'
const target = process.argv[2] || 'checkScreen'
await run(target, async ({ page, go, click, key, note, loc, pause, shot, root }) => {
  await go(debug)
  const size = async (width, height) => page.setViewportSize({ width, height })
  const widths = [
    [320, 568],
    [390, 844],
    [768, 1024],
    [1366, 768],
    [2560, 1080],
    [844, 390],
    [568, 320],
    [1024, 768],
  ]
  const multi = async (name, all = widths) => {
    for (const [w, h] of all) {
      await size(w, h)
      await pause(285)
      const shot = await page.screenshot()
      await sharp(shot)
        .resize({ width: Math.min(1520, w), withoutEnlargement: true })
        .jpeg({ quality: 91 })
        .toFile(path.join(root, name + w + '.jpg'))
    }
  }
  await multi('01-title')
  await click('settings')
  await multi('02-settings')
  await key('Escape')
  await size(1366, 768)
  await click('play')
  await loc('#hud').waitFor()
  await key('p')
  await click('selfie')
  await page.mouse.wheel(0, -1004)
  await pause(850)
  await multi('03-close')
  await click('pose')
  await click('pose')
  await pause(430)
  await multi('03-smile', [
    [320, 568],
    [1366, 768],
    [844, 390],
  ])
  await key('Escape')
  await page.evaluate(() => {
    const g = adventure
    Object.assign(g.s, { i: 21, seen: true, stamps: 7, stamp: 2, stars: 4095 })
    g.w.invalidate()
    g.p.teleport([0, 6, -86], 0, false)
    g.w.weather.night = 0.13
  })
  await key('p')
  await click('groupShot')
  await pause(750)
  await multi('04-party')
  await key('Escape')
  await page.evaluate(() => adventure.sit('book'))
  await pause(900)
  await multi('05-reading', [
    [1366, 768],
    [320, 568],
    [390, 844],
    [844, 390],
  ])
  await key('Escape')
  await page.evaluate(() => adventure.sit('bridge'))
  await pause(820)
  await multi('06-bridge', [
    [1366, 768],
    [320, 568],
  ])
  await key('Escape')
  await size(1366, 768)
  await page.evaluate(() => adventure.p.teleport([0, 6, -86]))
  await key('n')
  await loc('#theatre').waitFor()
  await page.evaluate(() => (adventure.festival.start = performance.now() - 1.5 * 1000))
  await multi('07-night', [
    [1366, 768],
    [320, 568],
    [844, 390],
  ])
  await click('skip')
  await page.evaluate(() => {
    const g = adventure
    g.s.i = 19
    g.p.teleport([-41, 0, 23])
    g.ride('lift')
    g.p.fly(1.371)
    g.p.draw(1.37, 0.1)
    g.w.draw(1.37, 0.1, g.w.night)
    g.playing = false
  })
  await shot('08-lift', 30)
  note('检查八种屏幕标题、设置、相机、读书、聚会、桥与烟花', widths)
})
