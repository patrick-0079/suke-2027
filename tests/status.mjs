import { run, debug, assert, path, fs, sharp } from './lib.mjs'
const sizes = [
  [320, 460],
  [320, 480],
  [390, 480],
  [412, 412],
  [425, 540],
  [426, 540],
  [390, 260],
  [420, 320],
  [426, 240],
  [470, 320],
  [568, 232],
  [640, 280],
  [681, 300],
  [768, 541],
  [320, 568],
  [360, 640],
  [393, 852],
  [520, 320],
  [568, 320],
  [600, 360],
  [667, 375],
  [700, 500],
  [740, 360],
  [812, 375],
  [844, 390],
  [960, 540],
  [1024, 600],
  [901, 696],
  [940, 740],
  [981, 710],
  [1024, 768],
  [1060, 720],
  [1061, 700],
  [1120, 840],
  [1130, 696],
  [1152, 720],
  [1180, 740],
  [1200, 700],
  [1240, 768],
  [1280, 720],
  [1366, 768],
  [1600, 900],
  [1920, 1080],
]
const name = process.argv[2] || 'status'
await run(name, async ({ go, page, click, root, note }) => {
  await go(debug)
  if (process.argv.includes('--css')) await page.addStyleTag({ path: 'src/game.css' })
  await click('play')
  await page.waitForFunction(() => adventure.playing)
  await page.evaluate(() => {
    adventure.playing = false
    adventure.pref.sound = false
    adventure.appearance()
  })
  const samples = [],
    bad = []
  for (let [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    const result = await page.evaluate(() => {
      const game = adventure,
        { p, s, w } = game,
        o = []
      const hud = [
        'notice',
        'mission',
        'topright',
        'skills',
        'legend',
        'route',
        'act',
        'pin',
        'joy',
        'listen',
        'jump',
      ]
      for (const touch of [false, true]) {
        game.pref.touch = touch
        game.appearance()
        for (const [i, pos, stamps, bonus, msg] of [
          [0, [-100, 0, 36], 0, false, '笃、咚、笃。邮局里还有一封信。'],
          [1, [-65, 0, 36], 0, false, '去纸渡口，三颗种子正在等你。'],
          [3, [-22, 0, 45.06], 0, false, '学会接露　·　双叶捧住水珠，稳稳地走。'],
          [6, [51, 6, 49], 0, false, '纸飞机折成了小蓝蝶。它叫折页，会替你带路。'],
          [7, [51, 6, 49], 0, false, '学会扎根　·　你长出的路会一直留在书页上。'],
          [10, [79, 9, -44.9], 3, false, '找到红色开关了。'],
          [13, [9, 0.45, -38], 0, false, '轻、重、轻。前方还有一道模糊的回声。'],
          [17, [-47, 0, 36], 0, true, '捧着这滴水，去河边浇醒枯根。'],
          [19, [-62, 0, 36], 1, false, '折页接住了你。路和邮包都还在。'],
          [
            20,
            [-22, 0, 45.06],
            0,
            false,
            '叶印 10 / 12　·　星愿温室　　没有在冬夜开花的种子，也有它的春天。',
          ],
          [21, [-55.7, 0.12, 37.5], 7, false, '12 / 12　·　叶印集齐！新邮戳「十二盏灯」已收进明信片。'],
          [21, [0, 6, -86], 7, false, '另一页已保存新进度。本页不再自动保存。'],
          [21, [12, 0, 27], 0, true, '暂时无法保存。请保留此页，游戏会自动重试。'],
        ]) {
          Object.assign(s, {
            i,
            stamps,
            route: i >= 7 ? [0, 1, 1, 0] : [],
            draftPath: i >= 18 ? [0, 1, 1, 0] : [],
          })
          p.bonus = bonus
          p.teleport(pos)
          w.rig(p.yaw, p.pitch, 6.36, true, 0.1, true, p.p.y)
          w.camera.updateMatrixWorld()
          for (let notify of [false, true]) {
            if (notify) game.note(msg, 9)
            else document.getElementById('notice').hidden = true
            game.updateHud()
            const shapes = hud
              .map((id) => [id, document.getElementById(id).getBoundingClientRect()])
              .filter(([, r]) => r.width > 0 && r.height > 0)
            const hits = []
            for (let [j, [a, r]] of shapes.entries()) {
              if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5)
                hits.push(a + ' [offscreen]')
              for (let [b, t] of shapes.slice(j + 1)) {
                const dx = Math.min(r.right, t.right) - Math.max(r.left, t.left),
                  dy = Math.min(r.bottom, t.bottom) - Math.max(r.top, t.top)
                if (dx > 2 && dy > 2) hits.push(a + ' ' + b)
              }
            }
            let gap = null
            if (notify && innerWidth > 900 && innerHeight > 695) {
              const y = p.p.clone().project(w.camera).y
              gap = Math.floor(
                document.getElementById('notice').getBoundingClientRect().top - (1 - y) * innerHeight * 0.5,
              )
              if (gap < 10) hits.push('notice at feet')
            }
            o.push({ width: innerWidth, height: innerHeight, touch, i, notify, hits, gap })
          }
        }
      }
      return o
    })
    samples.push(...result)
    bad.push(...result.filter((row) => row.hits.length))
    if (result.some((r) => r.hits.length) || [320, 520, 1024].includes(width)) {
      await page.evaluate(() => {
        const f = adventure
        f.w.resize()
        f.p.draw(2.4, 1)
        f.w.draw(2.4, 0.02, f.w.night, false, true)
        f.updateHud()
      })
      await sharp(await page.screenshot())
        .jpeg()
        .toFile(path.join(root, width + 'x' + height + '.jpg'))
    }
  }
  const groups = [...new Set(bad.flatMap((r) => r.hits.map((k) => k + ' ' + (r.touch ? 'touch' : 'keys'))))]
  await fs.writeFile(
    path.join(root, 'notices.json'),
    JSON.stringify({ samples: samples.length, groups, bad }, null, 2),
  )
  note('提示文案、图标和交互热区检查', { samples: samples.length, bad: bad.length, groups })
  const gaps = samples.filter((s) => s.gap !== null)
  note(
    '按任务抽查桌面提示与脚下的最小间距（像素）',
    [0, 1, 3, 6, 7, 13, 17, 19, 20, 21].map((i) => [
      i,
      Math.min(...gaps.filter((s) => s.i === i).map((s) => s.gap)),
    ]),
  )
  assert.equal(bad.length, 0)
})
