import { run, debug, assert, fs, path } from './lib.mjs'
await run('tracking', async ({ go, page, click, key, loc, act, shot, note, root, save, pause }) => {
  await go(debug)
  await click('play')
  await loc('#hud').waitFor()
  const journal = async (tab) => {
    await key('g')
    await click('tab-' + tab)
  }
  const warp = async (i, at) =>
    page.evaluate(
      ([i, at]) => {
        const f = adventure
        Object.assign(f.s, {
          i,
          stamps: 0,
          other: [],
          route: i >= 7 ? [0, -1, -1, 0] : [],
          draftPath: i >= 18 ? [0, -1, -1, 0] : [],
        })
        f.w.invalidate()
        f.p.bonus = false
        f.p.teleport(at)
        f.save()
        f.updateHud()
      },
      [i, at],
    )
  const arrive = async () =>
    page.evaluate(() => {
      const f = adventure
      for (let i = 0; i < 9000 && f.p.onRoute; i++) {
        f.p.update(1 / 90)
        f.collect()
      }
      f.updateHud()
      return {
        walk: f.p.onRoute,
        position: f.p.here,
        s: f.s,
        context: f.context(),
        lost: f.p.lost,
        main: f.p.target.name,
      }
    })
  await journal(3)
  assert(await act('star-0').isVisible())
  assert(!(await act('star-4').isVisible()))
  await key('g')
  await warp(3, [-22, 0, 45])
  const besidePool = (await save()).at
  assert(besidePool[0] === -22 && besidePool[2] === 45 && Math.abs(besidePool[1] - 0.132) < 0.01)
  await journal(3)
  await click('star-0')
  await act('reroute').waitFor()
  await shot('01-reroute')
  await click('close')
  assert.equal((await save()).i, 3)
  assert.deepEqual((await save()).at, besidePool)
  await journal(3)
  await click('star-0')
  await click('reroute')
  await page.waitForFunction(() => document.querySelector('#task').textContent.includes('雪松'))
  await shot('02-hunt')
  await click('tip')
  assert((await loc('#overlay').innerText()).includes('雪松下的灯'))
  await click('continueTour')
  await page.waitForFunction(() => adventure.p.onRoute)
  await key('r')
  const r = await arrive()
  assert(!r.walk && !r.lost)
  assert.equal(r.s.stars & 1, 1)
  assert.equal(r.s.i, 3)
  assert.equal(await loc('#task').innerText(), r.main)
  note('未开放叶印、换起点二次确认、提示、继续与回主线', r.position)
  await key('f')
  await act('reroute').waitFor()
  await click('reroute')
  await pause(65)
  assert.equal((await arrive()).context[0], 'quest')
  await journal(3)
  await click('star-7')
  await page.waitForFunction(() => adventure.p.onRoute)
  await page.keyboard.down('w')
  await pause(110)
  await page.keyboard.up('w')
  assert(!(await page.evaluate(() => adventure.p.onRoute || !!adventure.tour)))
  assert.equal(await loc('#task').innerText(), r.main)
  await warp(4, [0, 0, 48])
  await journal(2)
  await click('side-0')
  assert.equal((await arrive()).context[0], 'quest')
  await click('interact')
  await page.waitForFunction(() => adventure.p.onRoute)
  assert.equal((await arrive()).context[0], 'side0')
  await click('interact')
  await click('ok')
  assert.equal((await save()).i, 4)
  assert.equal((await save()).stamps, 1)
  await warp(3, [-34, 0, 55])
  await click('interact')
  await click('ok')
  assert.equal((await save()).i, 2)
  assert.equal(await loc('#skills span').count(), 1)
  await journal(1)
  assert((await loc('.collection .panel').first().innerText()).includes('捧在叶间'))
  await key('g')
  note('移动接管、支线中途补水、先浇凳仍保留技能', true)
  await warp(6, [-22, 0, 45.06])
  await click('interact')
  assert((await save()).bonus)
  await page.mouse.click(680, 442)
  await pause(50)
  assert(await page.evaluate(() => adventure.p.bonus))
  await page.evaluate(() => adventure.p.teleport([-25, 0, 48]))
  await page.mouse.click(680, 442)
  assert(await page.evaluate(() => adventure.p.bonus))
  await key('Backquote')
  await page.waitForFunction(
    () => !document.pointerLockElement && !document.body.classList.contains('mouse-look'),
  )
  await click('interact')
  assert(!(await save()).bonus)
  note('空地点按、旋转前轻点不会无意丢下露水', true)
  const results = []
  await key('g')
  for (const [width, height] of [
    [1440, 930],
    [1280, 720],
    [1024, 768],
    [844, 390],
    [812, 375],
    [520, 320],
    [393, 852],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    await pause(230)
    const q = await page.evaluate(() => {
      const f = adventure,
        b = document.getElementById('chart').getBoundingClientRect(),
        problems = []
      let checks = 0
      for (let i = 0; i < 22; i++) {
        f.s.i = i
        const target = f.p.target.at
        const points = [
          [...target],
          [target[0] + 4, 0, target[2] - 11],
          [-100, 0, 25],
          [-70, 0, 36],
          [0, 6, -86],
          [-48, 0, 36],
        ]
        for (const pos of points) {
          f.p.p.fromArray(pos)
          f.journal.paint()
          const dots = [...document.querySelectorAll('#mapDots button')].map((e) => e.getBoundingClientRect())
          const data = [
            ...dots.map((a) => [a.x + a.width * 0.5, a.y + a.height * 0.5, a.width * 0.5]),
            ...[pos, target].map(([x, y, z]) => [
              b.x + (b.width * (x + 135)) / 270,
              b.y + (b.height * (z + 100)) / 200,
              (4 * b.width) / 270,
            ]),
          ]
          for (let a = 0; a < 8; a++)
            for (let j = a + 1; j < data.length; j++) {
              const [x, y, r] = data[a],
                [u, v, s] = data[j]
              if (Math.hypot(x - u, y - v) < r + s - 0.5) problems.push({ i, pos, a, j })
            }
          checks++
        }
      }
      return { checks, problems }
    })
    results.push({ width, height, ...q })
  }
  await fs.writeFile(path.join(root, 'markers.json'), JSON.stringify(results, null, 2))
  const errors = results.flatMap((a) => a.problems)
  note('地图编号、主线和小苏的位置避让', {
    cases: results.reduce((n, v) => n + v.checks, 0),
    overlaps: errors.length,
  })
  assert.deepEqual(errors.slice(0, 3), [])
})
