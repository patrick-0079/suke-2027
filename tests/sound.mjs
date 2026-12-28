import { run, debug, assert, prefsKey } from './lib.mjs'
const target = process.argv[2] || 'music'
await run(
  target,
  async ({ go, page, key, click, loc, note, pause, shot }) => {
    await go(debug)
    const shown = async (s) => loc(s).waitFor()
    const setting = async (k, on) => loc('[data-pref="' + k + '"]').setChecked(on)
    const ready = async (kind) =>
      page.waitForFunction((k) => window.adventure.sound.playing?.kind === k, kind)
    const energy = async () =>
      page.evaluate(async () => {
        const s = window.adventure.sound,
          c = s.context,
          a = c.createAnalyser()
        a.fftSize = 2048
        const samples = new Float32Array(a.fftSize)
        s.master.connect(a)
        let m = 0
        for (let i = 0; i < 4; i++) {
          await new Promise((r) => setTimeout(r, 100))
          a.getFloatTimeDomainData(samples)
          let sum = 0
          for (const x of samples) sum += x * x
          m = Math.max(m, Math.sqrt(sum / samples.length))
        }
        s.master.disconnect(a)
        return m
      })
    assert(await page.evaluate(() => !adventure.sound.context))
    await click('settings')
    if (!(await page.evaluate(() => adventure.sound.supported))) {
      assert((await loc('#overlay').innerText()).includes('水纹'))
      await click('close')
      await click('play')
      await shown('#hud')
      assert.equal(await loc('[data-act=audio]:visible').count(), 0)
      await key('m')
      assert((await loc('#notice').innerText()).includes('水纹'))
      await page.evaluate(() => {
        const g = adventure
        g.s.i = 13
        g.w.invalidate()
        g.p.teleport([9, 0.45, -38])
      })
      await key('q')
      await shown('.layer-echo')
      await click('echo-1')
      await page.waitForFunction(() => adventure.s.i === 14)
      note('浏览器没有 Web Audio 接口时进入无声模式，依靠水纹解谜', true)
      return
    }
    await setting('effects', false)
    await click('close')
    await click('play')
    await shown('#hud')
    await ready('travel')
    const travel = await page.evaluate(() => adventure.sound.playing.source.buffer.duration)
    assert(Math.abs(travel - 97) < 0.12)
    const musicRms = await energy()
    assert(musicRms > 0.0001)
    await key('m')
    await pause(440)
    const silence = await energy()
    assert(silence < 0.000005)
    await key('m')
    await ready('travel')
    await key('Escape')
    await click('settings')
    await setting('effects', true)
    await setting('music', false)
    await shot('fx')
    await click('close')
    await page.waitForFunction(() => !adventure.sound.playing)
    await pause(280)
    const on = await page.evaluate(() => [
      adventure.pref.effects,
      adventure.pref.sound,
      adventure.sound.fx.gain.value,
    ])
    assert(on[0] && on[1] && on[2] > 0.9)
    await page.reload()
    const cfg = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), prefsKey)
    assert(cfg.sound && cfg.effects && !cfg.music)
    await click('settings')
    await setting('music', true)
    await click('close')
    await click('play')
    await shown('#hud')
    await ready('travel')
    note('本地配乐解码、仅音乐、全局静音、仅音效与重载', { travel, musicRms, silence })
    await page.evaluate(() => {
      adventure.s.i = 13
      adventure.w.invalidate()
    })
    await page.waitForFunction(() => !adventure.sound.playing)
    await page.evaluate(() => {
      adventure.s.i = 16
      adventure.w.invalidate()
    })
    await ready('travel')
    await key('n')
    await shown('#theatre')
    await ready('finale')
    const finale = await page.evaluate(() => adventure.sound.playing.source.buffer.duration)
    assert(Math.abs(finale - 70) < 0.12)
    const zero = Date.parse('2027-01-01T00:00:00+08:00')
    const diff = () =>
      page.evaluate(() => {
        const g = adventure,
          p = g.sound.playing
        return Math.abs(g.festival.clock() + 10 - (p.source.context.currentTime - p.start))
      })
    await pause(450)
    const offset = await diff()
    assert(offset < 0.36)
    await key('m')
    await page.waitForFunction(() => !adventure.sound.playing)
    await pause(333)
    await key('m')
    await ready('finale')
    const late = await diff()
    assert(late < 0.36)
    await click('skip')
    await shown('#hud')
    await ready('travel')
    await page.clock.setFixedTime(new Date(zero + 31500))
    await key('n')
    await shown('#theatre')
    await ready('finale')
    const jump = await diff()
    assert(jump < 0.36)
    note('静音海、倒计时、重新启用声音和从 +31.5 秒加入时的配乐同步', { finale, offset, late, jump })
    await click('skip')
    await shown('#hud')
    await ready('travel')
    await key('Escape')
    await click('title')
    await shown('#start')
    assert(await page.evaluate(() => !adventure.sound.playing))
    note('观景返回、标题页收声', true)
  },
  { autoplay: false },
)
