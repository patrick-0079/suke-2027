import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import sharp from 'sharp'
const b = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  p.on('pageerror', (e) => console.error(e))
  p.on('console', (m) => console.log(m.type(), m.text().slice(0, 470)))
  p.setDefaultTimeout(7000)
  const shot = async (name) => {
    await p.waitForTimeout(400)
    const ss = await p.screenshot()
    await sharp(ss)
      .resize(940)
      .jpeg({ quality: 91 })
      .toFile('tmp/qa/q-' + name + '.jpg')
  }
  await p.goto(pathToFileURL(path.resolve('tmp/qa/debug.html')).href)
  await shot('title')
  await p.locator('#startgame').click()
  await p.waitForSelector('#hud', { state: 'visible' })
  await shot('start')
  await p.keyboard.press('f')
  await p.waitForSelector('#act')
  await p.keyboard.press('e')
  await shot('story')
  await p.locator('[data-act=ok]').click()
  await p.keyboard.press('g')
  await shot('map')
  await p.keyboard.press('Escape')
  await p.evaluate(() => {
    let f = adventure
    f.s.i = 6
    f.p.teleport([51, 6, 49], 1.57, false)
    f.w.invalidate()
    f.interact()
  })
  await shot('root')
  await p.keyboard.press('Escape')
  await p.evaluate(() => {
    let f = adventure
    f.s.i = 20
    f.p.teleport([0, 6, -86], 0, false)
    f.w.invalidate()
    f.interact()
  })
  await shot('moon')
  await p.locator('[data-act=seal]').click()
  await p.locator('[data-act=send]').click()
  await shot('count')
  await p.evaluate(() => {
    adventure.festival.start = performance.now() - 3000
  })
  await shot('show')
  await p.locator('#skip').click()
  await shot('letter')
  await p.locator('[data-act=card]').click()
  await shot('card')
} finally {
  await b.close()
}
