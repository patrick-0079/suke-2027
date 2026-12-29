import { run, debug, prod, assert, path, sharp } from './lib.mjs'

// node tests/mouse.mjs [debug.html] [game.html] [result directory under tmp/qa]
const [debugFile = debug, gameFile = prod, output = 'mouse'] = process.argv.slice(2)
await run(
  output,
  async ({ page, go, loc, click, key, pause, note, root, shot }) => {
    const mouse = page.mouse,
      x = 640,
      y = 405
    const state = async (mode) => {
      await page.waitForFunction(
        (mode) => {
          const active = document.body.classList.contains('mouse-look'),
            lock = document.pointerLockElement,
            canvas = document.getElementById('scene')
          if (mode === 'native') return active && lock === canvas
          if (mode === 'local') return active && !lock
          return !active && !lock && !window.adventure?.mouse.busy
        },
        mode,
        { timeout: 5000 },
      )
      const active = mode !== 'free'
      assert.equal(await loc('#mouseSwitch').getAttribute('aria-pressed'), String(active))
      assert.equal(await loc('#mouseMode').textContent(), active ? '释放鼠标' : '锁定鼠标')
      assert.equal(await loc('#scene').evaluate((e) => getComputedStyle(e).cursor === 'none'), active)
    }
    const yaw = () => page.evaluate(() => adventure.p.yaw)
    const hud = () => loc('#hud').waitFor()
    const toggle = async (mode, code = 'Backquote') => {
      await key(code)
      await state(mode)
    }
    // Start the release before creating debug fixtures. Chromium can share file storage between pages.
    await go(gameFile)
    assert.equal(await page.evaluate(() => typeof window.adventure), 'undefined')
    await click('full')
    await page.waitForFunction(() => !!document.fullscreenElement)
    await click('play')
    await hud()
    await mouse.click(x, y)
    await state('native')
    await key('g')
    await state('free')
    await key('g')
    await state('native')
    await toggle('free')
    await page.evaluate(() => document.exitFullscreen())
    await state('free')
    await hud()
    note('正式页面进入全屏、点击锁定、手帐释放与恢复、退出全屏', true)

    await go(debugFile)
    await click('play')
    await hud()
    const c = await page.context().newCDPSession(page)
    const touch = async (selector) => {
      await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
      const box = selector ? await loc(selector).boundingBox() : null
      if (selector) assert(box, '不可见的触控按钮 ' + selector)
      const point = box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : { x, y }
      await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...point, id: 1 }] })
      await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await c.send('Emulation.setTouchEmulationEnabled', { enabled: false })
      await pause(130)
      await state('free')
    }
    const original = await yaw()
    await mouse.move(x, y)
    await mouse.down()
    await mouse.move(x + 106, y + 20, { steps: 4 })
    await mouse.up()
    await state('free')
    assert(Math.abs((await yaw()) - original) > 0.3)
    await mouse.down()
    await pause(370)
    await mouse.up()
    await state('free')
    await touch()
    await mouse.click(x, y)
    await state('native')
    await shot('locked')
    const start = await yaw()
    await page.evaluate(() => {
      window.moves = []
      document.addEventListener('mousemove', (e) => {
        if (e.isTrusted && document.pointerLockElement) window.moves.push([e.buttons, e.clientX, e.movementX])
      })
    })
    await mouse.move(x + 2520, y, { steps: 12 })
    const radians = (await yaw()) - start,
      moves = await page.evaluate(() => window.moves)
    assert(radians > 2 * Math.PI, '相对移动没有绕过整圈')
    assert(moves.length > 1 && moves.every(([buttons, client]) => !buttons && client === moves[0][1]))
    await mouse.move(x, y, { steps: 4 })
    await page.evaluate(() => (adventure.p.wave = 0))
    await mouse.click(x, y, { button: 'right' })
    assert(await page.evaluate(() => adventure.p.wave > 0))
    await state('native')
    await touch()
    await toggle('native', 'Shift+Backquote')
    await toggle('free')
    await click('mouse')
    await state('native')
    await toggle('free', 'Escape')
    await hud()
    note('普通拖动、触摸与原生锁定区分，右键挥叶，~ 和 Esc 释放', { radians, moves: moves.length })

    await toggle('native')
    await key('g')
    await loc('.journal').waitFor()
    await state('free')
    await click('tab-2')
    await state('free')
    await click('close')
    await state('native')
    await toggle('free')
    await page.evaluate(() => adventure.p.teleport([-100, 0, 25]))
    await mouse.click(x, y)
    await loc('.layer-story').waitFor()
    await state('free')
    await click('ok')
    await state('native')
    await page.evaluate(() => adventure.p.teleport([-64, 0, 36]))
    await mouse.click(x, y)
    await loc('.layer-story').waitFor()
    await key('Enter')
    await loc('#journey').waitFor()
    await state('free')
    await key('Enter')
    await hud()
    await state('native')
    await toggle('free')
    assert.notEqual(await page.evaluate(() => adventure.context()[0]), 'cross')
    await page.evaluate(() => adventure.p.teleport([-47, 0, 36]))
    await page.waitForFunction(() => adventure.context()[0] === 'cross')
    await mouse.click(x, y)
    await state('native')
    assert.equal(await page.evaluate(() => adventure.p.p.x), -47)
    await mouse.click(x, y)
    await page.waitForFunction(() => adventure.p.p.x === -65)
    await toggle('free')
    await page.evaluate(() => adventure.p.teleport([-62, 0, 36]))
    await click('interact')
    await page.waitForFunction(() => adventure.p.p.x === -45)
    assert.notEqual(await page.evaluate(() => adventure.context()[0]), 'cross')
    note('纸渡落地不误返，渡口单击先锁鼠标，再次单击或点互动键才渡河', true)
    await page.evaluate(() => adventure.p.teleport([-22, 0, 43]))
    await mouse.click(x, y)
    await state('native')
    assert.equal(await page.evaluate(() => adventure.s.i), 3)
    await key('n')
    await loc('#theatre').waitFor()
    await state('free')
    await key('Escape')
    await hud()
    await state('native')
    note('自由状态点场景也可取信和接露，手帐、剧情、飞行和观景期间释放，返回后恢复', true)

    await toggle('free')
    // The preceding cases request ten locks in quick succession. Edge can
    // rate-limit the next case on fast machines. Separate the cases here,
    // keeping the two Esc presses and the next lock request back-to-back.
    await pause(2100)
    await key('p')
    await loc('#photo').waitFor()
    await state('free')
    let photos = 0
    const tally = () => photos++
    page.on('download', tally)
    await mouse.click(x, y)
    await state('native')
    await pause(120)
    assert.equal(photos, 0, '相机第一次点击只锁定鼠标')
    const before = await page.evaluate(() => adventure.p.len)
    await mouse.wheel(0, 200)
    await page.waitForFunction((old) => adventure.p.len !== old, before)
    const download = page.waitForEvent('download')
    await mouse.click(x, y)
    const file = await download,
      dst = path.join(root, 'photo.png')
    await file.saveAs(dst)
    page.off('download', tally)
    assert.equal(photos, 1)
    const info = await sharp(dst).metadata()
    assert(info.format === 'png' && info.width >= 640 && info.height >= 360)
    await toggle('free', 'Escape')
    assert(await loc('#photo').isVisible())
    await key('Escape')
    await hud()
    await state('free')
    note('相机第一次点击锁定，滚轮缩放后再点只保存一张，先释放再退出', [info.width, info.height])

    await page.evaluate(() => {
      const f = adventure
      f.s.i = 13
      f.w.invalidate()
      f.p.teleport([9, 0.45, -38])
      f.resume()
      document.addEventListener('contextmenu', (e) => (window.echoMenu = e), { capture: true, once: true })
    })
    await mouse.move(x, y)
    await toggle('native')
    // The press opens a puzzle and releases pointer lock. By the time Edge
    // requests a context menu, the cursor may be over an answer button.
    await mouse.down({ button: 'right' })
    await loc('.layer-echo').waitFor()
    await pause(150)
    await mouse.up({ button: 'right' })
    await state('free')
    const menu = await page.evaluate(() => {
      const e = window.echoMenu
      return e && { target: e.target.nodeName, prevented: e.defaultPrevented }
    })
    assert(!menu || menu.prevented, JSON.stringify(menu))
    await click('echo-1')
    await state('native')
    assert.equal(await page.evaluate(() => adventure.s.i), 14)
    await toggle('free')
    note('右键倾听开启听声辨路，松开时不会触发浏览器菜单', menu ?? '浏览器未请求菜单')

    // Disable Playwright's perpetual foreground emulation so this blank tab
    // actually blurs the game. Neither the game nor the tab goes online.
    await c.send('Emulation.setFocusEmulationEnabled', { enabled: false })
    await toggle('native')
    const [tab] = await Promise.all([
      page.waitForEvent('popup'),
      page.evaluate(() => {
        window.open('about:blank', '_blank')
      }),
    ])
    const other = await page.context().newCDPSession(tab)
    await other.send('Emulation.setFocusEmulationEnabled', { enabled: false })
    const switchTabs = async () => {
      await tab.bringToFront()
      await page.waitForFunction(() => !document.hasFocus(), null, { polling: 40 })
      assert(await page.evaluate(() => !document.pointerLockElement))
      await page.bringToFront()
      await page.waitForFunction(() => document.hasFocus())
      await pause(120)
      await state('free')
    }
    await switchTabs()
    await toggle('native')
    await key('g')
    await loc('.journal').waitFor()
    await switchTabs()
    await key('g')
    await hud()
    await pause(180)
    await state('free')
    await tab.close()
    await c.send('Emulation.setFocusEmulationEnabled', { enabled: true })
    note('真实切换标签页，场景和手帐两处失焦都不会重新占用鼠标', true)

    // After exercising native pointer lock, model restricted browser hosts.
    for (const reason of ['denied', 'missing', 'throws', 'silent']) {
      await page.evaluate((reason) => {
        const canvas = document.getElementById('scene')
        canvas.requestPointerLock =
          reason === 'missing'
            ? undefined
            : () => {
                if (reason === 'silent') return
                const error = new DOMException('Not available', 'NotAllowedError')
                if (reason === 'throws') throw error
                return Promise.reject(error)
              }
      }, reason)
      await toggle('local')
      const start = await yaw()
      await mouse.move(x, y)
      await mouse.move(x + 135, y + 12, { steps: 3 })
      assert(Math.abs((await yaw()) - start) > 0.2)
      await toggle('free', 'Escape')
    }
    // A timed fallback cannot undo an explicit release while the request
    // is still pending.
    await key('Backquote')
    await toggle('free', 'Escape')
    await pause(1200)
    await state('free')
    await page.evaluate(() => {
      delete document.getElementById('scene').requestPointerLock
    })
    await toggle('native')
    await page.evaluate(() => document.exitPointerLock())
    await state('free')
    await hud()
    note('锁定被拒、接口缺失、同步异常及无回调时均可转向，浏览器主动释放后保持自由', true)

    await page.evaluate(() => {
      const f = adventure
      f.s.i = 0
      f.pref.touch = true
      f.appearance()
      f.w.invalidate()
      f.p.teleport([-100, 0, 36])
      f.resume()
    })
    await toggle('native')
    await key('g')
    await loc('.journal').waitFor()
    await state('free')
    await touch('.journal .xbtn')
    await hud()
    await page.evaluate(() => (adventure.p.wave = 0))
    await touch('#listen')
    assert(await page.evaluate(() => adventure.p.wave > 0))
    await page.evaluate(() => adventure.p.teleport([-100, 0, 25]))
    await mouse.click(x, y)
    await loc('.layer-story').waitFor()
    await touch('[data-act=ok]')
    await hud()
    assert.equal(await page.evaluate(() => adventure.s.i), 1)
    await touch('#hud [data-act=map]')
    await loc('.journal').waitFor()
    await touch('.journal .xbtn')
    await hud()
    note('鼠标打开手帐和信件，手指关闭后不重锁，触屏挥叶和地图按钮可点', true)
  },
  { device: { viewport: { width: 1280, height: 720 } } },
)
