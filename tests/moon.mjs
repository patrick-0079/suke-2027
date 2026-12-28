import { run, debug, assert, saveKey, prod, fs, path, sharp } from './lib.mjs'
const newyear = Date.parse('2027-01-01T00:00:00+08:00')
await run('moon', async ({ page, go, click, loc, key, act, save, shot, note, root, pause }) => {
  await page.clock.setFixedTime(new Date(newyear - 20000))
  const clock = async (s) => page.clock.setFixedTime(new Date(newyear + s * 1000))
  await go(debug)
  await click('play')
  await loc('#hud').waitFor()
  await page.evaluate(() => {
    const f = adventure
    Object.assign(f.s, { i: 20, route: [0, -1, -1, 0], draftPath: [0, -1, -1, 0], stamps: 7 })
    f.w.invalidate()
    f.p.teleport([0, 6, -86])
    f.resume()
    f.save()
  })
  await key('e')
  await click('clear')
  const r = await loc('#sugar').boundingBox()
  const coord = (x, y) => [r.x + ((x + 0.5) * r.width) / 9, r.y + ((y + 0.5) * r.height) / 9]
  await page.mouse.move(...coord(0, 0))
  await page.mouse.down()
  await page.mouse.move(...coord(8, 8), { steps: 2 })
  await page.mouse.up()
  let state = await save()
  assert.equal(state.draft, '1000000000'.repeat(8) + '1')
  await click('undo')
  assert.equal((await save()).draft, '0'.repeat(81))
  await click('redo')
  await click('rub')
  await page.mouse.click(...coord(1, 1))
  assert.equal((await save()).draft[10], '0')
  await click('brush')
  await page.mouse.click(...coord(7, 2))
  await loc('#sugar').focus()
  await key('ArrowRight')
  await key('Space')
  let mask = (await save()).draft
  assert.equal(mask[25] + mask[26], '11')
  await loc('#wish').fill('🍀'.repeat(34) + '👩‍🎨🌙多了！')
  await loc('#signed').fill('小苏'.repeat(7))
  state = await save()
  assert.equal(state.wish, '')
  assert.equal(state.draftLetter.wish, '🍀'.repeat(34) + '👩‍🎨🌙')
  assert.equal(state.draftLetter.signed, '小苏'.repeat(6))
  await loc('#wish').fill('月亮 <b>亮</b> & 新年快乐')
  await loc('#signed').fill('“一封信”')
  await key('Escape')
  await page.reload()
  await click('play')
  await loc('#hud').waitFor()
  await key('e')
  assert.equal(await loc('#sugar .lit').count(), 10)
  assert.equal((await save()).draft, mask)
  await shot('01-brush')
  note('9×9 斜线连笔，键盘细修，撤销重做，表情和读档', mask)
  await click('seal')
  await click('wait')
  await loc('#until').waitFor()
  await page.waitForFunction(() => document.getElementById('until')?.textContent?.includes('20'))
  await shot('02-wait')
  await click('close')
  await clock(-8.5)
  await pause(280)
  assert(!(await loc('#theatre').isVisible()))
  await clock(-15)
  await key('e')
  await click('seal')
  await click('wait')
  await clock(-9.32)
  await loc('#theatre').waitFor()
  await page.waitForFunction(() => document.getElementById('seconds').textContent === '10')
  await clock(-0.25)
  await page.waitForFunction(() => document.getElementById('seconds').textContent === '1')
  await clock(0)
  await page.waitForFunction(() => document.getElementById('seconds').textContent === '')
  await clock(4)
  await shot('03-zero')
  const shape = await page.evaluate(() => {
    const g = adventure.festival.moon.children[0]
    const list = []
    for (let j = 0; j < g.count; j += 3) {
      const a = g.instanceMatrix.array
      list.push(Math.round(a[j * 16 + 12] / 1.21 + 4) + 9 * Math.round(4 - a[j * 16 + 13] / 1.21))
    }
    return list
  })
  assert.deepEqual(
    shape.map((n) => n + 0),
    [...mask].flatMap((ch, j) => (ch === '1' ? [j] : [])),
  )
  await clock(55.76)
  await page.waitForFunction(() => adventure.festival.time > 55.7)
  const lights = await page.evaluate(() => {
    const f = adventure.festival,
      v = f.coords
    const set = []
    let j = 0
    for (const p of f.ps) {
      if (p.birth > f.time) continue
      if (p.lock)
        set.push(
          9 * Math.round(4 - (v[j * 3 + 1] - f.moon.position.y) / 1.21) + Math.round(v[j * 3] / 1.21 + 4),
        )
      for (let k = 0; k < p.trail; k++) if (f.time - p.birth >= k * 0.036) j++
    }
    return set
  })
  assert.deepEqual(
    lights.map((x) => x + 0),
    shape.map((x) => x + 0),
  )
  note('最后一轮烟花逐点核对', lights)
  await shot('05-glyph')
  await clock(59.87)
  await pause(340)
  assert(await loc('#theatre').isVisible())
  await clock(60.02)
  await loc('.letter').waitFor()
  assert.equal((await save()).i, 21)
  assert.equal((await save()).mask, mask)
  assert.equal(await loc('.personal b').count(), 0)
  assert((await loc('.personal').innerText()).includes('<b>亮</b>'))
  note('模拟北京时间跨年，取消等待、末十秒、零点、+60，糖格逐点和 3D 月亮吻合', shape)
  await click('card')
  await loc('#cardPage').waitFor()
  const hash = async () =>
    await page.evaluate(() => {
      let v = document.getElementById('cardPage').toDataURL()
      let x = 0
      for (let i = 0; i < v.length; i++) x = (Math.imul(x, 31) + v.charCodeAt(i)) >>> 0
      return x
    })
  const unprinted = await hash()
  assert.equal(await loc('#localPrint').isChecked(), false)
  await loc('#localPrint').check()
  assert.notEqual(unprinted, await hash())
  await loc('#localPrint').uncheck()
  assert.equal(unprinted, await hash())
  await page.evaluate(() => {
    const f = adventure
    f.s.wish = '第二次祝福'
    f.s.signed = '另一位小苏'
    f.card()
  })
  assert.equal(unprinted, await hash())
  const stamps = []
  for (let j = 0; j < 4; j++) {
    await click('use-' + j)
    stamps.push(await hash())
    const img = await page.evaluate(
      () => document.getElementById('cardPage').toDataURL('image/png').split(',')[1],
    )
    await fs.writeFile(path.join(root, 'stamp' + j + '.png'), Buffer.from(img, 'base64'))
  }
  assert.equal(new Set(stamps).size, 4)
  note('未勾选印字时改变文本不改变图片，四种邮戳独立', true)
  const cards = await page.evaluate(() => {
    const f = adventure,
      s = f.s
    const { wish, signed, print, stamp } = s
    const inputs = [
      '酥壳，新年快乐！今晚这朵小花，开在你的窗前。',
      '新年快乐。今晚，换我们陪你到十二点。',
      '远方的雪一直落着，等一封温暖的信。'.repeat(2),
      '灯'.repeat(36),
      'Sarika, happy new year! Stay cozy.',
      '🍀'.repeat(34) + '👩‍🎨🌙',
      '在那本雪白的书上，我悄悄写下了「明年再见」。',
      '祝你新年快乐，新的一年心想事成，平平安安！',
      '今夜，想邀请 Sarika 一起看看 2027 的星空。',
    ]
    const ctx = CanvasRenderingContext2D.prototype,
      draw = ctx.fillText
    let lines = [],
      signature
    ctx.fillText = function (value, x, y, max) {
      if (this.canvas.width === 1800 && (x === 975 || x === 1493)) {
        const run = { value, x, y, w: this.measureText(value).width, max }
        if (x === 975) lines.push(run)
        else signature = run
      }
      return draw.apply(this, arguments)
    }
    try {
      return inputs.map((text, i) => {
        lines = []
        signature = null
        Object.assign(s, { wish: text, signed: '一二三四五六七八九十冬雪', print: true, stamp: i % 4 })
        f.card()
        return { text, lines, signature }
      })
    } finally {
      ctx.fillText = draw
      Object.assign(s, { wish, signed, print, stamp })
      f.card()
    }
  })
  for (const { text, lines, signature } of cards) {
    assert(lines.length > 0 && lines.length <= 3)
    assert.equal(
      lines
        .map((l) => l.value)
        .join('')
        .replaceAll(' ', ''),
      text.replaceAll(' ', ''),
    )
    for (const l of lines) {
      assert.doesNotMatch(l.value, /^[。，、？！：；）》」』”…,.!?;:]/)
      assert.doesNotMatch(l.value, /[（《「『“]$/)
      assert(l.x + Math.min(l.max, l.w) < 1515 && l.y < 1040)
      assert(!l.value.startsWith('\u200d') && !l.value.endsWith('\u200d'))
    }
    assert(signature.value.endsWith('冬雪') && signature.y >= lines.at(-1).y + 75 && signature.x < 1500)
  }
  assert(cards[4].lines.every((l) => l.value.split(' ').every((t) => cards[4].text.split(' ').includes(t))))
  note(
    '祝福按字宽换行，核对中文标点、英文单词、组合表情、长署名和邮票间隔',
    cards.map((c) => c.lines.length),
  )
  await click('close')
  await key('h')
  await key('f')
  await loc('#act').waitFor()
  await key('e')
  await click('template-2')
  await click('seal')
  assert.equal(await act('wait').count(), 0)
  await click('close')
  await key('Escape')
  await click('letter')
  await click('card')
  await shot('04-after-change')
  const same = await page.evaluate(() => {
    const f = adventure,
      g = f.festival.moon.children[0]
    return [g.count / 3, f.s.mask.split('1').length - 1]
  })
  assert.equal(same[0], same[1], 'Postcard photo was not refreshed after editing the moon')
  note('跨年后隐藏等候，新图案在同一局更新明信片', same)
})
await run('temporary', async ({ page, go, click, loc, key, save, shot, note, pause }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('Storage disabled', 'SecurityError')
      },
    }),
  )
  await go(prod)
  assert((await loc('#resumeInfo').innerText()).includes('临时存档'))
  await click('play')
  await loc('#hud').waitFor()
  await key('f')
  await loc('#act').waitFor()
  await key('e')
  await click('ok')
  await key('Escape')
  const message = await loc('.layer-pause .note').innerText()
  assert.match(message, /暂时无法保存.*仅在本页保留.*刷新或关闭后可能丢失/)
  assert.doesNotMatch(message, /导出|导入|备份/)
  await click('title')
  await click('play')
  await loc('#hud').waitFor()
  assert((await loc('#task').innerText()).includes('纸飞机'))
  await page.reload()
  await click('play')
  await loc('#hud').waitFor()
  assert.match(await loc('#task').innerText(), /取出最后一封信/)
  note('禁止本地存储时临时进度仅在同页保留，刷新后从树洞重新开始', true)
})
