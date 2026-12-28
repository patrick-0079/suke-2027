import fs from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const pageFile = resolve('output/正式版角色对照.html')
const dir = 'tmp/qa/model-review'
await fs.mkdir(dir, { recursive: true })
const b = await chromium.launch({ channel: 'msedge', headless: true })
const failures = []
const sizes = [
  [1440, 900],
  [1280, 720],
  [1024, 768],
  [850, 610],
  [810, 375],
  [660, 820],
  [520, 320],
  [390, 844],
  [320, 568],
]
try {
  const context = await b.newContext({ offline: true })
  const p = await context.newPage()
  p.on('pageerror', (e) => failures.push(e.message))
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) failures.push(r.url())
  })
  await p.goto(pathToFileURL(pageFile).href)
  const images = await p.evaluate(async () =>
    Promise.all(
      [...document.images].map(async (img) => {
        await img.decode()
        return [img.naturalWidth, img.naturalHeight]
      }),
    ),
  )
  assert.deepEqual(images, [
    [1600, 960],
    [1600, 960],
  ])
  const links = await p.evaluate(() => [...document.links].map((a) => a.href))
  if (!process.argv.includes('--preview')) {
    for (const url of links) {
      const u = new URL(url)
      assert.equal(u.protocol, 'file:')
      const text = await fs.readFile(fileURLToPath(u), 'utf8')
      if (u.hash) assert(text.includes(`id="${u.hash.slice(1)}"`))
    }
  }
  async function check(mode) {
    const problems = await p.evaluate(() => {
      const problems = []
      if (document.documentElement.scrollWidth > innerWidth) problems.push('horizontal scroll')
      for (const el of document.querySelectorAll('button,a')) {
        if (
          !el.getClientRects().length ||
          el.clientWidth < el.scrollWidth - 1 ||
          el.clientHeight < el.scrollHeight - 1
        )
          problems.push(el.textContent)
        const { x, y, width, height } = el.getBoundingClientRect()
        if (x < 0 || x + width > innerWidth + 0.5) problems.push('outside ' + el.textContent)
        if (
          y + height / 2 > 0 &&
          y + height / 2 < innerHeight &&
          !el.contains(document.elementFromPoint(x + width / 2, y + height / 2))
        )
          problems.push('missed ' + el.textContent)
      }
      return problems
    })
    assert.deepEqual(problems, [], mode + ' / ' + p.viewportSize().width + ' ' + problems.join(' '))
  }
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height })
    await p.evaluate(() => scrollTo(0, 0))
    await check('side')
    if ([1440, 850, 390, 320].includes(width))
      await p.screenshot({ path: dir + '/side-' + width + '.png', fullPage: true })
    const press = async (label) => p.getByRole('button', { name: label }).click()
    for (let k = 0; k < 8; k++) {
      await p.locator('.options button').nth(k).click()
      assert.equal(await p.locator('.options [aria-pressed=true]').count(), 1)
      assert.equal(await p.locator('.row span').textContent(), String(k + 1).padStart(2, '0') + ' / 08')
    }
    await press('下一个')
    assert.match(await p.locator('h2').textContent(), /绵毛水苏/)
    await p.keyboard.press('ArrowLeft')
    assert.match(await p.locator('h2').textContent(), /纸蝴蝶/)
    await press('正面')
    await press('拖动对照')
    await check('split')
    const range = p.locator('#range')
    await range.scrollIntoViewIfNeeded()
    await range.press('ArrowLeft')
    assert.equal(await range.inputValue(), '49')
    const r = await range.boundingBox()
    await p.mouse.move(r.x + r.width * 0.49, r.y + r.height / 2)
    await p.mouse.down()
    await p.mouse.move(r.x + r.width * 0.75, r.y + r.height / 2, { steps: 6 })
    await p.mouse.up()
    assert(Math.abs(+(await range.inputValue()) - 75) <= 5)
    await range.press('Home')
    assert.equal(await range.inputValue(), '0')
    await range.press('End')
    assert.equal(await range.inputValue(), '100')
    await range.evaluate((el) => {
      el.value = 50
      el.dispatchEvent(new Event('input'))
    })
    await p.evaluate(() => scrollTo(0, 0))
    if ([1440, 850, 390, 320].includes(width))
      await p.screenshot({ path: dir + '/split-' + width + '.png', fullPage: true })
    await p.keyboard.press('Escape')
    assert(!(await range.isVisible()))
  }
  assert.deepEqual(failures, [])
  console.log('模型对照、8 个角度和角色、键盘、拖动、链接', sizes)
} finally {
  await b.close()
}
