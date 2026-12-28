import { run, debug, assert, fs, path } from './lib.mjs'
await run(
  'board',
  async ({ go, page, act, loc, key, save, note, root, shot, pause }) => {
    await go(debug)
    await act('play').tap()
    await loc('#hud').waitFor()
    await page.evaluate(() => {
      const f = adventure
      Object.assign(f.s, { i: 20, route: [0, 1, 1, 0], draftPath: [0, 1, 1, 0] })
      f.w.invalidate()
      f.p.teleport([0, 6, -86])
      f.resume()
      f.save()
    })
    const tap = (a) => act(a).tap()
    await tap('interact')
    await tap('clear')
    await loc('#wish').fill('一格一格，亮起来。')
    const sizes = [
      [320, 568],
      [360, 640],
      [393, 852],
      [520, 320],
      [600, 360],
      [667, 375],
      [812, 375],
      [844, 390],
      [896, 414],
      [960, 540],
      [1024, 600],
    ]
    const rows = [],
      board = loc('#sugar')
    for (let [w, h] of sizes) {
      await page.setViewportSize({ width: w, height: h })
      await pause(120)
      const before = (await board.boundingBox()).width
      await tap('zoomGrid')
      await pause(90)
      const meta = await page.evaluate(() => {
        let panel = document.querySelector('.largeGrid')
        const problem = []
        for (let e of panel.querySelectorAll('button:not(:disabled),#sugar')) {
          const b = e.getBoundingClientRect()
          if (!b.width) continue
          if (b.x < 0 || b.y < 0 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5)
            problem.push(e.innerText + ' clipped')
          if (!e.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)))
            problem.push(e.innerText + ' covered')
        }
        const size = document.getElementById('sugar').getBoundingClientRect()
        return { w: size.width, h: size.height, scroll: panel.scrollHeight - panel.clientHeight, problem }
      })
      rows.push({ w, h, before, ...meta })
      if ([320, 393, 520, 812].includes(w) || meta.problem.length || meta.scroll > 2)
        await shot(w + '-' + h, 100)
      await tap('zoomGrid')
      assert.equal(await loc('#wish').inputValue(), '一格一格，亮起来。')
    }
    await fs.writeFile(path.join(root, 'grid.json'), JSON.stringify(rows, null, 2))
    note(
      '放大前后糖盘宽度',
      rows.map((a) => [a.before | 0, a.w | 0]),
    )
    assert(
      !rows.some(
        (a) => a.scroll > 2 || a.problem.length || Math.abs(a.w - a.h) > 1 || a.w < 224 || a.w < a.before + 8,
      ),
      JSON.stringify(
        rows.filter(
          (a) =>
            a.scroll > 2 || a.problem.length || Math.abs(a.w - a.h) > 1 || a.w < 224 || a.w < a.before + 8,
        ),
      ),
    )
    await page.setViewportSize({ width: 393, height: 852 })
    await tap('zoomGrid')
    const c = await page.context().newCDPSession(page)
    const r = await board.boundingBox()
    const touch = async (type, ps = []) =>
      c.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: ps.map(([x, y], i) => ({
          id: i + 1,
          x: r.x + ((x + 0.5) * r.width) / 9,
          y: r.y + ((y + 0.5) * r.height) / 9,
        })),
      })
    await touch('touchStart', [[3, 4]])
    await touch('touchMove', [[5, 4]])
    await touch('touchEnd')
    let mask = (await save()).draft
    assert.equal(mask.split('1').length - 1, 3)
    await touch('touchStart', [[1, 1]])
    await touch('touchStart', [
      [1, 1],
      [7, 7],
    ])
    await touch('touchMove', [
      [0, 0],
      [8, 8],
    ])
    await touch('touchEnd')
    assert.equal((await save()).draft, mask)
    assert.equal(await loc('.lit').count(), 3)
    await touch('touchStart', [[8, 0]])
    await touch('touchCancel')
    assert.equal(await loc('.lit').count(), 3)
    await tap('undo')
    assert.equal(await loc('.lit').count(), 0)
    await tap('redo')
    assert.equal(await loc('.lit').count(), 3)
    await page.setViewportSize({ width: 812, height: 375 })
    await pause(110)
    await key('Escape')
    assert.equal(await act('zoomGrid').innerText(), '放大')
    assert.equal(await loc('#wish').inputValue(), '一格一格，亮起来。')
    await tap('seal')
    assert.equal((await save()).mask, mask)
    note('双指和系统取消不落笔，撤销重做、转屏和封信保留原笔迹', true)
  },
  { device: { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } },
)
