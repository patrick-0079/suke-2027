// Resource counters, repeated preview and return to a running save. No change to user data.
import { run, prod, debug, assert, fs } from './lib.mjs'
import { createHash } from 'node:crypto'
const release = createHash('sha256')
  .update(await fs.readFile(prod))
  .digest('hex')
await run(
  'reentry',
  async ({ page, go, click, key, loc, note, save, shot }) => {
    await go(debug)
    await click('play')
    await loc('#hud').waitFor()
    const data = await page.evaluate(async () => {
      const g = adventure
      const tick = () => new Promise((resolve) => requestAnimationFrame(resolve))
      const samples = []
      g.pref.sound = false
      g.sound.apply()
      g.title()
      for (let i = 0; i < 40; i++) {
        await g.play(true)
        await tick()
        g.finish()
        if (g.playing || g.festival.on || g.panel || document.querySelector('#start').hidden)
          throw Error('preview ' + i)
        await g.play()
        await tick()
        g.journal.open(i % 4)
        g.close()
        g.camera()
        g.stopPhoto()
        await tick()
        g.title()
        const r = g.w.renderer.info
        samples.push({
          id: i,
          geometries: r.memory.geometries,
          textures: r.memory.textures,
          programs: r.programs.length,
          canvases: document.querySelectorAll('canvas').length,
          scene: g.w.scene.children.length,
        })
      }
      return samples
    })
    note('40 次观景、继续、手帐、相机和返回标题页，预热后与末次的资源计数', [data[7], data.at(-1)])
    for (const key of ['geometries', 'textures', 'programs', 'canvases', 'scene'])
      assert(data.at(-1)[key] <= data[7][key] + 1, JSON.stringify(data))
    await go(prod)
    await click('play')
    await loc('#hud').waitFor()
    await key('f')
    await loc('#act:visible').waitFor()
    await key('e')
    await click('ok')
    await loc('#hud').waitFor()
    const has = await page.evaluate(() => {
      const e = document.querySelector('#scene').getContext('webgl2').getExtension('WEBGL_lose_context')
      if (!e) return false
      e.loseContext()
      return true
    })
    assert(has)
    await loc('[data-act="reload"]').waitFor()
    await shot('loss')
    await click('reload')
    await loc('#startgame').waitFor()
    await click('play')
    await loc('#hud').waitFor()
    assert.equal((await save()).i, 1)
    assert.equal(
      release,
      createHash('sha256')
        .update(await fs.readFile(prod))
        .digest('hex'),
    )
    note('正式版模拟图形上下文丢失，点重新载入后保留取信进度', { release })
  },
  { device: { viewport: { width: 960, height: 540 } } },
)
