import { run, note, next, wait, act, shot, key } from './harness.mjs'
await run(async (make) => {
  for (const [device, width, height, touch] of [
    ['phone', 320, 568, true],
    ['desktop', 900, 600, false],
    ['landscape', 568, 320, true],
  ]) {
    const id = device
    const ctx = await make({
      viewport: { width, height },
      isMobile: touch,
      hasTouch: touch,
      deviceScaleFactor: 1,
    })
    const pg = await ctx.newPage()
    pg.setDefaultTimeout(25000)
    const state = () =>
      pg.evaluate((key) => {
        const g = window.adventure || { s: JSON.parse(localStorage.getItem(key) || '{}') }
        const buttons = [...document.querySelectorAll('button,#joy')]
          .filter((x) => x.getClientRects().length)
          .map((x) => {
            const r = x.getBoundingClientRect()
            const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
            return {
              name: x.dataset.act || x.id,
              text: x.innerText,
              rect: [r.left, r.top, r.width, r.height].map(Math.round),
              hit: x.contains(at),
            }
          })
        const cam = g.w?.camera
        const down = cam ? (-Math.asin(cam.getWorldDirection(cam.position.clone()).y) * 180) / Math.PI : null
        return {
          index: g.s.i,
          stored: JSON.parse(localStorage.getItem(key))?.i,
          panel: g.panel,
          xyz: g.p?.here,
          savedAt: JSON.parse(localStorage.getItem(key))?.at,
          yaw: g.p?.yaw,
          vel: g.p?.speed,
          focus: document.activeElement.id,
          down,
          text: document.body.innerText,
          blocked: buttons.filter((x) => !x.hit),
          buttons,
        }
      }, key)
    await pg.goto(next)
    await pg.waitForTimeout(650)
    await note(id + ' cover', await state())
    await shot(pg, id + '-cover')
    if (touch) await act(pg, 'play').tap()
    else await pg.keyboard.press('Enter')
    await wait(pg, '#hud')
    await pg.waitForTimeout(550)
    await shot(pg, id + '-play')
    await note(id + ' play', await state())
    const cdp = await ctx.newCDPSession(pg)
    const press = async (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    async function forward() {
      if (touch) {
        const r = await pg.locator('#joy').boundingBox()
        if (!r) {
          await note('joystick missing', await state())
          throw Error('joystick missing')
        }
        const x = r.x + r.width / 2,
          y = r.y + r.height / 2
        await press('touchStart', [{ x, y, id: 0 }])
        await press('touchMove', [{ x, y: y - r.height * 0.43, id: 0 }])
      } else await pg.keyboard.down('w')
    }
    async function release() {
      if (touch) await press('touchEnd', [])
      else await pg.keyboard.up('w')
    }
    await forward()
    const arrived = await pg
      .locator('#act')
      .waitFor({ timeout: 16500 })
      .then(
        () => true,
        () => false,
      )
    // Keep moving until the mailbox, even on a fast renderer.
    if (touch && arrived) await pg.waitForTimeout(1500)
    await release()
    await pg.waitForTimeout(300)
    await note(id + ' arrived=' + arrived, await state())
    await shot(pg, id + '-arrival')
    if (arrived) {
      if (touch) await pg.locator('#act').tap()
      else await pg.keyboard.press('e')
      await pg.waitForTimeout(400)
      await note(id + ' take letter', await state())
      await shot(pg, id + '-letter')
      if (touch) await pg.locator('#overlay button:visible').last().tap()
      else await pg.keyboard.press('e')
      await pg.waitForTimeout(500)
      await note(id + ' depart', await state())
      await shot(pg, id + '-depart')
      await pg.waitForTimeout(2900)
      await note(id + ' settled', await state())
      await shot(pg, id + '-settled')
      await forward()
      const atPlane = await pg
        .waitForFunction(() => document.querySelector('#act')?.innerText.includes('准备出发'), null, {
          timeout: 36000,
        })
        .then(
          () => true,
          () => false,
        )
      await release()
      await pg.waitForTimeout(300)
      await note(id + ' plane=' + atPlane, await state())
      await shot(pg, id + '-plane')
    }
    await ctx.close()
  }
})
