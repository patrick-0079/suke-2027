import { run, debug, sharp, path, fs, assert } from './lib.mjs'
const display = process.argv[2] || 'panels'
const sizes = [
  [320, 568],
  [375, 667],
  [393, 852],
  [520, 320],
  [568, 320],
  [640, 360],
  [667, 375],
  [844, 390],
  [960, 540],
  [1024, 600],
  [1024, 768],
  [1280, 720],
  [1366, 768],
  [1440, 900],
]
await run(display, async ({ page, go, click, root, note, pause }) => {
  await go(debug)
  await click('play')
  await page.waitForFunction(() => adventure?.playing)
  await page.evaluate(() => {
    let f = adventure
    f.playing = false
    f.pref.sound = false
    f.appearance()
    Object.assign(f.s, {
      i: 21,
      stamps: 7,
      stars: 4095,
      stamp: 4,
      seen: true,
      wish: '第一盏灯送给你。愿明年窗边还有一朵小小的花，陪你一起看星光，也记得说晚安。',
      signed: '小苏和书桌上的三位新朋友',
      draftPath: [0, -1, -1, 0],
      route: [0, 1, 1, 0],
    })
    f.photo = document.createElement('canvas')
    f.photo.width = 1702
    f.photo.height = 787
    f.w.invalidate()
    f.p.teleport([0, 6, -86])
  })
  const problems = [],
    clips = []
  let samples = 0
  for (const [width, height] of sizes) {
    const dir = width + 'x' + height
    await page.setViewportSize({ width, height })
    await pause(100)
    const { overlaps, total } = await page.evaluate(() => {
      const f = adventure,
        p = f.p,
        w = f.w
      document.getElementById('hud').hidden = false
      document.getElementById('notice').hidden = true
      const overlaps = [],
        items = new Set()
      let total = 0
      for (const touch of [true, false]) {
        f.pref.touch = touch
        f.appearance()
        f.hudState = ''
        for (const [i, x, y, z] of [
          [0, -100, 0, 36],
          [1, -98, 0, 30],
          [6, -1, 0.31, 47.5],
          [19, -61.79, 0, 36],
          [13, 9, 0.45, -38],
        ]) {
          f.s.i = i
          p.teleport([x, y, z])
          p.snap = true
          for (let j = 0; j < 20; j++) {
            p.yaw = (j / 10) * Math.PI
            p.pitch = [0.194, 0.61, -0.42][j % 3]
            w.rig(p.yaw, p.pitch, 6.36, true, 0.1, true, p.p.y)
            w.camera.updateMatrixWorld()
            f.updateHud()
            const all = [
              'pin',
              'mission',
              'topright',
              'act',
              'route',
              'skills',
              'legend',
              'joy',
              'listen',
              'jump',
            ]
            const rects = all
              .map((e) => [e, document.getElementById(e).getBoundingClientRect()])
              .filter(([id, r]) => r.width > 0 && r.height > 0)
            for (let [k, [a, r]] of rects.entries())
              for (let [b, q] of rects.slice(k + 1)) {
                const dx = Math.min(r.right, q.right) - Math.max(r.left, q.left)
                const dy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top)
                if (dx > 2 && dy > 2) {
                  let key = a + '-' + b + '-' + touch
                  if (!items.has(key)) {
                    overlaps.push([key, i, j, Math.floor(dx * dy)])
                    items.add(key)
                  }
                }
              }
            total++
          }
        }
      }
      document.getElementById('hud').hidden = true
      f.pref.touch = innerWidth < 1100
      f.appearance()
      f.s.i = 21
      f.w.resize()
      p.teleport([0, 6, -86])
      return { overlaps, total }
    })
    samples += total
    if (overlaps.length) problems.push([dir, overlaps])
    let names = [
      'pause',
      'settings',
      'help',
      'story',
      'echo',
      'wind',
      'sealed',
      'letter',
      'card',
      'journal',
      'moon',
      'roots',
      'bridge',
    ]
    for (const name of names) {
      const metrics = await page.evaluate((name) => {
        const f = adventure
        f.close()
        f.s.i = 21
        if (name === 'story')
          f.story(
            '纸渡口　·　轻、重、轻',
            '纸飞机只有一个座位',
            '麦粒拿尺子敲了三下。星灯河太宽，大家的根都够不着对岸。<br><br>豆点把小苏推上纸飞机。<br>「你到了那边，还看得见我们吗？」',
            '出发',
            () => {},
          )
        else if (name === 'moon') f.moon.open()
        else if (name === 'sealed') f.moon.seal()
        else if (name === 'journal') f.journal.open()
        else if (name === 'wind') f.puzzles.wind(true)
        else if (name === 'echo') f.puzzles.listen()
        else if (name === 'roots' || name === 'bridge') {
          const b = name === 'roots'
          f.s.route = []
          f.s.other = []
          f.s.i = b ? 6 : 17
          f.p.teleport(b ? [51, 6, 49] : [-47, 0, 36])
          f.puzzles.bridge(!b)
          f.puzzles.rows = [0, -1, -1, 0]
          f.puzzles.display()
          f.p.draw(13, 1)
          f.w.draw(13, 0.2, f.w.night, false, true)
        } else f[name]()
        const box = document.querySelector('.window')
        if (!box) throw Error(name)
        const r = box.getBoundingClientRect(),
          bad = []
        for (const e of box.querySelectorAll('button,input,textarea,select,#sugar')) {
          const q = e.getBoundingClientRect()
          if (q.height && q.width && (q.bottom > r.bottom + 1 || q.top < r.top - 1))
            bad.push(e.dataset.act || e.dataset.pref || e.id)
        }
        return [box.scrollHeight - box.clientHeight, bad, box.scrollWidth - box.clientWidth]
      }, name)
      if (metrics[0] > 2 || metrics[1].length || metrics[2] > 2) clips.push([dir, name, ...metrics])
      if (
        [320, 520, 844, 1366].includes(width) &&
        ['pause', 'settings', 'sealed', 'letter', 'card', 'roots', 'bridge'].includes(name)
      ) {
        await pause(240)
        if (name === 'roots' || name === 'bridge')
          await page.evaluate(() => {
            let f = adventure
            f.p.draw(13, 1)
            f.w.draw(13, 0.2, f.w.night, false, true)
          })
        const buf = await page.screenshot()
        await sharp(buf)
          .jpeg({ quality: 88 })
          .toFile(path.join(root, dir + '-' + name + '.jpg'))
      }
    }
    await page.evaluate(() => adventure.close())
  }
  await fs.writeFile(path.join(root, 'metrics.json'), JSON.stringify({ samples, problems, clips }, null, 2))
  note('HUD positions checked', samples)
  note('control overlaps', problems)
  const priority = clips.filter((x) => (x[2] > 2 && x[1] !== 'help') || x[4] > 2)
  note('clipping (excluding scrolling help)', priority)
  assert.equal(problems.length, 0)
  assert.equal(priority.length, 0)
})
