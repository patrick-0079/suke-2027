import { run, debug, assert } from './lib.mjs'

await run(
  'rotation',
  async ({ page, go, act, loc, pause, save, shot, note }) => {
    await go(debug)
    const tap = (a) => act(a).tap()
    const size = async (width, height) => {
      await page.setViewportSize({ width, height })
      await pause(150)
    }
    // Locator.tap() scrolls an obscured control into view. Use its actual screen
    // coordinates to check what someone holding the phone can reach immediately.
    const point = async (selector) => {
      const p = await loc(selector).evaluate((el) => {
        const r = el.getBoundingClientRect(),
          x = r.x + r.width / 2,
          y = r.y + r.height / 2
        const visible = [r.top + 2, y, r.bottom - 2].every((v) =>
          el.contains(document.elementFromPoint(x, v)),
        )
        return { x, y, visible }
      })
      assert(p.visible, selector + ' is clipped or covered ' + JSON.stringify(p))
      return { x: p.x, y: p.y }
    }
    const direct = async (selector) => {
      const p = await point(selector)
      await page.touchscreen.tap(p.x, p.y)
    }
    await tap('play')
    await loc('#hud').waitFor()
    const close = '.journal .xbtn',
      travel = '#location [data-act="travel-1"]'
    for (const [w, h] of [
      [320, 505],
      [568, 265],
      [320, 460],
      [568, 232],
    ]) {
      await size(w, h)
      await tap('map')
      await direct('#mapDots [data-act="mark-7"]')
      assert.equal(await loc('#location .note').innerText(), '沿主线解锁')
      await point('#location .note')
      await point(close)
      await direct('.places [data-act="mark-1"]')
      await point(travel)
      await point(close)
      await shot('map-' + w + '-' + h, 80)
      await size(h, w)
      await point(travel)
      await point(close)
      await direct(close)
      await loc('#hud').waitFor()
    }
    await size(320, 505)
    await tap('map')
    await direct('#mapDots [data-act="mark-1"]')
    await direct(travel)
    await loc('#hud').waitFor()
    assert.equal((await save()).at[0], -70)
    note('短屏选择地标后可看到解锁说明或前往按钮，旋转后仍能关闭手帐并抵达纸渡口', true)

    await size(393, 680)
    await page.evaluate(() => {
      const f = adventure
      Object.assign(f.s, { i: 20, route: [1, 1, 1, 0], draftPath: [0, 0, -1, 0], heard: true })
      f.w.invalidate()
      f.p.teleport([0, 6, -86])
      f.resume()
      f.save()
    })
    await tap('interact')
    await tap('clear')
    await tap('zoomGrid')
    const c = await page.context().newCDPSession(page)
    const touch = (type, ...points) =>
      c.send('Input.dispatchTouchEvent', {
        type: 'touch' + type,
        touchPoints: points.map((p, i) => ({ ...p, id: i + 1 })),
      })
    const dot = (n) => point('#dot-' + n)
    const check = async (expected) => {
      const shown = await loc('#sugar .lit').evaluateAll((items) => items.map((el) => Number(el.dataset.dot)))
      assert.deepEqual(shown, expected)
      assert.equal((await save()).draft, Array.from({ length: 81 }, (_, i) => +expected.includes(i)).join(''))
      assert.equal(await page.evaluate(() => adventure.moon.cursor), null)
    }
    const p = await dot(13)
    await touch('Start', p)
    await size(680, 393)
    await check([13])
    await touch('Move', { x: p.x + 2, y: p.y + 1 })
    await touch('End')
    await check([13])
    await shot('rotate')
    await tap('undo')
    await check([])

    // The aborted stroke must not consume the undo slot or discard a redo.
    await touch('Start', await dot(30))
    await touch('Move', await dot(32))
    await touch('Cancel')
    await check([])
    await touch('Start', await dot(30))
    await touch('Start', await dot(30), await dot(64))
    await touch('End')
    await check([])
    await tap('redo')
    await check([13])
    note('按住糖格转屏不跨格连线，系统取消和双指取消都保留原来的重做记录', true)

    // Headless tabs can remain visible even when another tab is brought to
    // the front. Exercise the lifecycle handlers explicitly with a real stroke.
    for (const event of ['blur', 'visibilitychange', 'pagehide']) {
      await touch('Start', await dot(30))
      await touch('Move', await dot(32))
      await page.evaluate((name) => {
        if (name === 'visibilitychange') {
          Object.defineProperty(document, 'hidden', { configurable: true, value: true })
          try {
            document.dispatchEvent(new Event(name))
          } finally {
            delete document.hidden
            document.dispatchEvent(new Event(name))
          }
        } else window.dispatchEvent(new Event(name))
      }, event)
      await check([13, 30, 31, 32])
      await touch('Move', await dot(64))
      await touch('End')
      await check([13, 30, 31, 32])
      await tap('undo')
      await check([13])
    }
    await tap('redo')
    await check([13, 30, 31, 32])
    await tap('zoomGrid')
    // Test the visible viewport left by mobile browser controls. Locator.tap
    // can otherwise scroll the last row into view and mask a clipped button.
    for (const [width, height] of [
      [320, 460],
      [320, 505],
      [375, 704],
      [412, 765],
      [568, 232],
      [568, 250],
      [568, 265],
      [866, 287],
    ]) {
      await size(width, height)
      for (const selector of ['#sugar', '#wish', '#signed', '#print', '.desk .choices [data-act="close"]'])
        await point(selector)
      await check([13, 30, 31, 32])
      await direct('.desk [data-act="seal"]')
      await act('send').waitFor()
      await point('.layer-sealed [data-act="send"]')
      await direct('.layer-sealed [data-act="moon"]')
      await loc('#sugar').waitFor()
    }
    await size(412, 765)
    // Android Chrome can consume the next tap as a fling stop after a fast
    // stroke. Check the gesture boundary as well as the resulting click.
    await page.evaluate(() => {
      const results = (window.deskEvents = { starts: [], seals: 0 })
      document.addEventListener(
        'touchstart',
        (e) => {
          results.starts.push([e.target.closest('#sugar') ? 'grid' : 'control', e.defaultPrevented])
        },
        { passive: true },
      )
      document.addEventListener(
        'click',
        (e) => {
          if (e.target.closest('[data-act="seal"]')) results.seals++
        },
        true,
      )
    })
    const left = await dot(55),
      right = await dot(61)
    await touch('Start', left)
    await touch('Move', right)
    await touch('End')
    await direct('.desk [data-act="seal"]')
    await act('send').waitFor()
    const events = await page.evaluate(() => window.deskEvents)
    assert.deepEqual(events.starts, [
      ['grid', true],
      ['control', false],
    ])
    assert.equal(events.seals, 1)
    const s = await save()
    assert.equal(s.mask, s.draft)
    assert.equal(s.mask.slice(55, 62), '1111111')
    note('滑动铺糖后立即封信，画板拦截滑动手势，按钮只触发一次并保留最后七格', true)
    note('模拟失焦、切后台和离页后停笔，先前画下的部分可整笔撤销、重做和封信', true)
    note('横竖屏切换后可直接封信、继续画或现在跨年，返回绘制时保留四格月光', true)
  },
  { device: { viewport: { width: 320, height: 505 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } },
)
