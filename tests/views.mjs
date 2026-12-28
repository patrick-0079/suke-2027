import { run, debug, fs, path, sharp } from './lib.mjs'
const cases = {
  '21-hollow': [0, -100, 0, 25, 3.14159, 0.207],
  '22-waterfall': [2, -22, 0, 43, 3.14159, 0.207],
  '23-sugar': [3, 1, 0.31, 48, -1.5708, 0.21],
  '24-windmill': [21, -101, 0, -62, 3.14159, 0.207],
  '25-gang': [19, -65, 0, 36, 1.57, 0.207],
  '26-sail': [19, -41, 0, 23, 0, 0.21],
  '27-chair': [6, -34, 0, 55, 0, 0.207],
  '28-window': [20, 0, 6, -86, 0, 0.207],
  '29-cup': [2, -24, 0, 45.49, 0.03, 0.06, 4.58],
  '30-seed': [1, -66.2, 0, 36, 1.48, 0.06, 5.18],
  '01-post': [0, -100, 0, 36, 0, 0.145],
  '02-cross': [1, -70, 0, 36, 1.57, 0.175],
  '03-tea': [2, -32, 0, 42, 1.35, 0.043, 6.4],
  '04-stream': [2, -24, 0, 46, 0.32, 0.13],
  '05-spoon': [5, -7, 0, 48, 1.62, 0.053],
  '06-climb': [6, 14, 0, 49, 1.57, -0.019],
  '07-library': [7, 48, 6, 49, 1.57, 0.33],
  '08-stair': [8, 79, 6, 50, 0, -0.14],
  '09-mast': [9, 79, 18, 12, 0, 0.267],
  '10-radio': [10, 79, 9, -40, 0, -0.18],
  '11-ear': [11, 27, 0, -38, -1.57, 0.18],
  '12-hear': [13, 16, 0.5, -38, -1.57, 0.17],
  '13-bridge': [18, -44, 0, 36, -1.57, 0.145],
  '14-lift': [19, -41, 0, 29, 0, 0.144],
  '15-glass': [20, 0, 6, -79, 0, 0.21],
  '16-around': [21, -99, 0, -53, 0, -0.079],
  '17-crystal': [21, 51, 0, -65, 0, 0.11],
  '18-town': [21, -77, 0, 80, 3.14, 0.17],
  '19-land': [21, 100, 0, 0, -1.5, 0.3],
  '20-star': [21, -123, 0, 70, 0.35, 0.02],
}
const dir = process.argv[2] || 'scenes'
await run(dir, async ({ go, page, click, root, shot }) => {
  await go(debug)
  await click('play')
  await page.waitForFunction(() => window.adventure?.playing)
  await page.evaluate(() => {
    const f = adventure
    f.playing = false
    document.getElementById('notice').hidden = true
  })
  for (let [n, args] of Object.entries(cases)) {
    if (process.argv.length > 3 && !process.argv.slice(3).includes(n.split('-')[0])) continue
    let url = await page.evaluate(([i, x, y, z, yaw, pitch = 0.15, len = 6.36]) => {
      let f = adventure,
        p = f.p,
        w = f.w
      Object.assign(f.s, {
        i,
        stamps: i >= 17 ? 7 : 0,
        route: i >= 7 ? [0, -1, -1, 0] : [],
        draftPath: i >= 18 ? [0, 1, 1, 0] : [],
      })
      p.teleport([x, y, z], yaw, false)
      p.pitch = pitch
      p.len = len
      w.invalidate()
      w.hero.bloom = i >= 21 ? 1 : 0
      p.draw(2.4, 2, false, false)
      w.draw(2.4, 0.016, w.night, false, true)
      return w.renderer.domElement.toDataURL()
    }, args)
    await sharp(Buffer.from(url.split(',')[1], 'base64'))
      .resize(1120)
      .jpeg({ quality: 91 })
      .toFile(path.join(root, n + '.jpg'))
  }
})
