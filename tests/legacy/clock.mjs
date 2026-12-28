import { run, setup, note, play, click, key, shot, at, wait, act } from './harness.mjs'
await run(async (make) => {
  const ctx = await make()
  const p = await setup(ctx, 20, [0, 6.4, -86])
  const state = () =>
    p.evaluate((key) => {
      const g = window.adventure,
        f = g?.festival,
        overlay = document.querySelector('#overlay')
      const s = g?.s || JSON.parse(localStorage.getItem(key))
      return {
        mode: overlay.hidden ? '' : overlay.className.replace('layer-', ''),
        real: f?.real,
        on: !document.querySelector('#theatre').hidden,
        i: s.i,
        watched: s.watched,
        seconds: document.querySelector('#seconds').textContent,
        time: f?.time,
        focus: document.activeElement.dataset.act,
        when: document.querySelector('#sealedWhen')?.innerText,
        buttons: [...document.querySelectorAll('button[data-act]')]
          .filter((b) => b.getClientRects().length)
          .map((b) => b.dataset.act),
      }
    }, key)
  await at(p, -75000)
  await play(p)
  for (const ms of [-60001, -60000, -10001, -10000, -1, 0, 1, 59999, 60000]) {
    await at(p, ms)
    await p.keyboard.press('n')
    await wait(p, '#theatre')
    await p.waitForTimeout(120)
    await note('N at ' + ms, await state())
    await p.keyboard.press('Escape')
    await wait(p, '#hud')
  }
  await at(p, -10500)
  await p.keyboard.press('e')
  await click(p, 'seal')
  await click(p, 'wait')
  await at(p, -10001)
  await p.waitForTimeout(300)
  await note('wait -10.001', await state())
  await at(p, -10000)
  await wait(p, '#theatre')
  await note('wait -10.000', await state())
  await at(p, -1)
  await p.waitForTimeout(200)
  await note('last second', await state())
  await at(p, 0)
  await p.waitForTimeout(200)
  await note('at midnight', await state())
  await at(p, 59999)
  await p.waitForTimeout(220)
  await note('last frame', await state())
  await at(p, 60000)
  await wait(p, '.layer-letter')
  await note('at end', await state())
  await click(p, 'close')
  await p.keyboard.press('h')
  await p.keyboard.press('f')
  await wait(p, '#act')
  await at(p, -20000)
  await p.keyboard.press('e')
  await click(p, 'seal')
  const button = act(p, 'wait')
  await button.focus()
  await at(p, -1)
  await p.waitForTimeout(200)
  await note('sealed -1', await state())
  await at(p, 0)
  await button.waitFor({ state: 'hidden' })
  await note('sealed 0', await state())
  await at(p, 80000)
  await p.waitForTimeout(300)
  await note('cross after seal', await state())
  await shot(p, 'clock-sealed-after')
  await click(p, 'moon')
  await at(p, -20000)
  await click(p, 'seal')
  await button.focus()
  await at(p, 80000)
  await button.waitFor({ state: 'hidden' })
  await note('sealed direct +80000', await state())
  await click(p, 'send')
  await wait(p, '#theatre')
  await note('explicit replay', await state())
  await ctx.close()
})
