import { run, debug, assert, fs, path } from './lib.mjs'
await run('quality', async ({ page, go, click, root, key, loc, shot, note }) => {
  await go(debug)
  await click('play')
  await loc('#hud').waitFor()
  const inject = async (ms, frames) =>
    page.evaluate(
      ([ms, frames]) => {
        const { w, p } = adventure
        let switches = 0
        for (let j = 0; j < frames; j++) if (w.pace(ms / 1000)) switches++
        p.draw(2, 0.02)
        w.draw(2, 0.02, w.night, false, true)
        const { width, height } = w.renderer.domElement,
          { triangles, calls } = w.renderer.info.render
        return {
          width,
          height,
          triangles,
          calls,
          switches,
          quality: w.quality,
          adaptive: w.pref.autoQuality,
          eco: w.eco,
        }
      },
      [ms, frames],
    )
  const normal = await inject(33, 70)
  assert(normal.adaptive && !normal.eco && normal.quality === 1)
  assert(!(await inject(2750, 1)).switches)
  assert(!(await inject(33, 12)).switches)
  const light = await inject(135, 30)
  assert(light.eco && light.switches === 1 && light.quality === 0 && light.width * light.height <= 384000)
  assert(light.triangles <= normal.triangles)
  await shot('eco')
  await key('Escape')
  await click('settings')
  const quality = loc('select[data-pref=quality]')
  assert.equal(await quality.inputValue(), '-1')
  await quality.selectOption('2')
  await click('close')
  const manual = await inject(160, 40)
  assert(!manual.eco && !manual.adaptive && manual.quality === 2)
  await page.reload()
  await click('play')
  await loc('#hud').waitFor()
  const loaded = await inject(160, 40)
  assert(!loaded.eco && !loaded.adaptive && loaded.quality === 2)
  await key('Escape')
  await click('settings')
  await quality.selectOption('-1')
  await click('close')
  const back = await inject(33, 15)
  assert(back.adaptive && !back.eco && back.quality === 1)
  const stats = { normal, light, manual, loaded, back }
  note('单次长帧不降档，持续低帧率减载，手选高清跨刷新保留，恢复自动调节', stats)
  await fs.writeFile(path.join(root, 'metrics.json'), JSON.stringify(stats, null, 2))
})
