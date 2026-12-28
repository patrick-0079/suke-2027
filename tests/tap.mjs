import { run, assert, prod, path, sharp } from './lib.mjs'
// Release file only. Every gameplay action below goes through a real touch event.
await run(
  'tap',
  async ({ go, page, loc, act, pause, save, root, note, shot }) => {
    const tap = (name) => act(name).tap()
    const actions = async (list) => {
      for (const a of list) await tap(a)
    }
    const hud = () => loc('#hud').waitFor()
    const stage = async (n) => {
      await page.waitForFunction((n) => JSON.parse(localStorage.getItem('suke2027_adventure_v1')).i === n, n)
      note('阶段 ' + n, (await save()).at)
    }
    const next = async (word, name = 'interact') => {
      await hud()
      const active = loc('#act')
      if (!(await active.isVisible()) || !(await active.innerText()).includes(word)) {
        if (!(await act('guide').isVisible())) throw Error('No guide from ' + (await save()).i)
        await tap('guide')
      }
      await page.waitForFunction((word) => {
        const b = document.querySelector('#act')
        return !!b.offsetHeight && b.innerText.includes(word)
      }, word)
      await tap(name)
    }
    await go(prod)
    assert.equal(await page.evaluate(() => typeof window.adventure), 'undefined')
    await tap('play')
    await hud()
    await stage(0)
    await shot('01-start')
    await next('取信')
    await tap('ok')
    await stage(1)
    await next('准备出发')
    await actions(['ok', 'land'])
    await stage(2)
    await next('接露')
    await stage(3)
    await shot('02-water')
    await page.reload()
    await tap('play')
    await hud()
    await next('倾叶')
    await stage(4)
    await next('接露')
    await stage(5)
    await next('融糖')
    await tap('ok')
    await stage(6)
    await next('扎根')
    await actions(['bud2', 'root1', 'bud1', 'root0'])
    await shot('03-book')
    await tap('join')
    await stage(7)
    await hud()
    assert.equal(await loc('#task').innerText(), '走过叶桥，拉开红书签')
    assert((await loc('#act').innerText()).includes('可选'))
    assert(await loc('#pin').isVisible())
    assert(await act('guide').isVisible())
    await shot('03b-continue')
    await page.reload()
    await tap('play')
    await hud()
    assert.equal(await loc('#task').innerText(), '走过叶桥，拉开红书签')
    await next('拉书签')
    await stage(8)
    await next('升帆')
    await stage(9)
    await next('起飞')
    await tap('land')
    await stage(10)
    await next('打开电台')
    await actions(['ok', 'land'])
    await stage(11)
    await tap('audio')
    await next('倾听', 'listen')
    await stage(12)
    await next('倾听')
    await stage(13)
    await next('听声辨路', 'listen')
    await shot('04-echo')
    await actions(['echo-2', 'echo-1'])
    await stage(14)
    await next('取回信件')
    await stage(15)
    await next('借风回家')
    await actions(['ok', 'land'])
    await stage(16)
    await next('接露')
    await stage(17)
    await next('一起扎根')
    await actions(['root1', 'root1', 'root0', 'root2', 'hear'])
    await act('join').waitFor()
    await shot('05-bridge')
    await tap('join')
    await stage(18)
    await next('一起走')
    await tap('ok')
    await stage(19)
    await next('调好风向')
    await actions([
      'vane-1',
      'windReset',
      'vane-0',
      'vane-0',
      'vane-1',
      'vane-2',
      'vane-2',
      'windDone',
      'land',
    ])
    await stage(20)
    await tap('ok')
    await next('打开糖盘')
    await tap('clear')
    await page.setViewportSize({ width: 393, height: 852 })
    await pause(350)
    const r = await loc('#sugar').boundingBox()
    assert(r.height > 144)
    const c = await page.context().newCDPSession(page)
    const finger = (type, x, y) =>
      c.send('Input.dispatchTouchEvent', {
        type,
        touchPoints:
          x === undefined
            ? []
            : [{ id: 1, x: r.x + ((x + 0.5) * r.width) / 9, y: r.y + ((y + 0.5) * r.height) / 9 }],
      })
    await finger('touchStart', 1, 6)
    await finger('touchMove', 4, 3)
    await finger('touchMove', 7, 6)
    await finger('touchEnd')
    await pause(210)
    assert.equal(await loc('#sugar .lit').count(), 7)
    await shot('06-paint')
    await actions(['seal', 'send'])
    await loc('#theatre').waitFor()
    await page.setViewportSize({ width: 520, height: 320 })
    await shot('07-tick')
    await tap('skip')
    await stage(21)
    await tap('card')
    await shot('08-card')
    const pending = page.waitForEvent('download')
    await tap('download')
    assert.equal(await page.locator('#cardFeedback').innerText(), '已请求保存')
    assert.equal(await page.locator('#notice').isVisible(), false)
    const img = path.join(root, 'card.png')
    await (await pending).saveAs(img)
    const meta = await sharp(img).metadata()
    assert.equal(meta.width, 1800)
    assert.equal(meta.height, 1200)
    await tap('close')
    await hud()
    await actions(['pause', 'title', 'play'])
    await hud()
    assert.equal((await save()).mask.split('1').length - 1, 7)
    note('全流程触控，静音过海，竖屏手绘，旋转小屏，保存明信片和续玩', true)
  },
  { device: { viewport: { width: 812, height: 375 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } },
)
