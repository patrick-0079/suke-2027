import { run, debug, assert } from './lib.mjs'
await run('precision', async ({ page, go, key, loc, act, click, shot, save, note }) => {
  await go(debug)
  await click('play')
  await loc('#hud').waitFor()
  const press = async (...keys) => {
    for (const k of keys) await key(k)
  }
  const stage = async (i, pos) =>
    page.evaluate(
      ([i, pos]) => {
        const f = adventure
        f.close()
        f.s.i = i
        f.w.invalidate()
        f.p.teleport(pos)
        f.resume()
        f.save()
      },
      [i, pos],
    )
  await stage(6, [51, 6.4, 49])
  await key('e')
  assert(await act('undoRoot').isDisabled())
  await press('w', 'w', 'd', 'w', 'd', 'w')
  assert.deepEqual((await save()).seedPath, [0, -1, -1, 0])
  assert.match(await loc('.steps').innerText(), /E 接桥/)
  assert.doesNotMatch(await loc('.steps').innerText(), /＋/)
  await press('s', 'd', 'w')
  await shot('bridge')
  await key('e')
  assert.equal((await save()).i, 7)
  note('只用键盘绕开裂口、撤回重长、接桥', true)
  await stage(19, [-41, 0, 23])
  await press('e', 'Tab', 'Shift+Tab')
  assert.equal(await page.evaluate(() => document.activeElement.dataset.act), 'windReset')
  await press('Tab', 'Tab', 'Enter', 'Enter')
  assert.equal(await page.evaluate(() => document.activeElement.dataset.act), 'vane-0')
  assert.deepEqual((await save()).liftVanes, [0, 3, 1])
  await shot('vane')
  await click('windReset')
  await press('1', '1', '2', '3', '3')
  assert.deepEqual((await save()).liftVanes, [0, 0, 0])
  await press('e')
  await loc('#journey').waitFor()
  await press('Enter', 'Enter')
  await loc('#hud').waitFor()
  assert.equal((await save()).i, 20)
  note('风帆面板焦点循环，连续按回车，数字键调向并升空', true)
  await key('f')
  await loc('#act:visible').waitFor()
  await key('e')
  await click('clear')
  const marker = loc('#sugar')
  let clicks = 0
  for (const [width, height, large] of [
    [1366, 768, false],
    [320, 568, false],
    [520, 320, true],
    [393, 852, true],
  ]) {
    await page.setViewportSize({ width, height })
    const isLarge = await page.evaluate(() => !!document.querySelector('.largeGrid'))
    if (large !== isLarge) await click('zoomGrid')
    await marker.scrollIntoViewIfNeeded()
    await page.waitForTimeout(160)
    if (width === 1366) {
      const r = await marker.boundingBox()
      await page.mouse.click(r.x + 1, r.y + 4)
      assert.equal(await loc('#sugar .lit').count(), 0, 'outer border must ignore clicks')
    }
    const cells = await loc('#sugar i').evaluateAll((items) =>
      items.map((el) => {
        const r = el.getBoundingClientRect()
        return [r.x, r.y, r.right, r.bottom]
      }),
    )
    const mask = Array(81).fill('0')
    assert.equal(cells.length, 81)
    for (let i = 0; i < 81; i++) {
      const [x, y, right, bottom] = cells[i]
      // Every tile, within a pixel of the corner furthest from the board centre.
      const px = i % 9 > 4 ? x + 0.8 : right - 0.8,
        py = i >= 45 ? y + 0.8 : bottom - 0.8
      await page.mouse.click(px, py)
      mask[i] = '1'
      const now = await marker.getAttribute('aria-activedescendant')
      assert.equal(now, 'dot-' + i, JSON.stringify([i, width, height, cells[i]]))
      clicks++
    }
    assert.equal((await save()).draft, mask.join(''))
    await click('clear')
    await key('Control+z')
    assert.equal((await save()).draft, mask.join(''))
    await key('Control+Shift+z')
    assert.equal((await save()).draft, '0'.repeat(81))
    await click('rub')
    await page.mouse.click(cells[0][0] + 2, cells[0][1] + 2)
    await click('undo')
    assert.equal((await save()).draft, mask.join(''), 'empty erasing must not consume the next undo')
    await click('clear')
  }
  note('四种尺寸逐格点靠近边缘的位置，放大、框边、无效擦除和快捷撤销', clicks)
  await key('Escape')
  await loc('#wish').focus()
  await page.keyboard.type('a')
  await key('Control+z')
  assert.equal(await loc('#wish').inputValue(), '')
  assert.equal((await save()).draft, '0'.repeat(81))
  note('输入框内使用浏览器的文字撤销，画面不变', true)
})
