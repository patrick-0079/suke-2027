import { run, debug, assert, prefsKey } from './lib.mjs'

await run(
  'loudness',
  async ({ go, page, key, click, loc, note }) => {
    await go(debug)
    const prefs = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), prefsKey)
    const legacy = async (volume, sound = true) => {
      await page.evaluate(
        ([key, cfg]) => localStorage.setItem(key, JSON.stringify(cfg)),
        [prefsKey, { volume, sound }],
      )
      await page.reload()
      return prefs()
    }
    const initial = await prefs()
    assert.equal(initial.volume, 0.8)
    assert.equal(initial.volumeVersion, 1)
    assert.equal((await legacy(0.48)).volume, initial.volume)
    const muted = await legacy(0.48, false)
    assert(!muted.sound && muted.volume === 0.48)
    assert.equal((await legacy(0.32)).volume, 0.32)
    const zero = await legacy(0)
    assert(!zero.sound && zero.volume === 0)
    assert(await page.evaluate(() => !adventure.sound.context))
    await key('m')
    assert.equal((await prefs()).volume, initial.volume)
    await click('settings')
    const slider = loc('[data-pref=volume]')
    assert.equal(await loc('#volumeReading').innerText(), '80%')
    await slider.fill('0.48')
    await slider.press('ArrowUp')
    assert.equal(await loc('#volumeReading').innerText(), '49%')
    await slider.press('ArrowDown')
    await page.reload()
    assert.equal((await prefs()).volume, 0.48, '手动调回旧默认值只能按玩家设置播放')
    await click('settings')
    await slider.fill('0')
    assert(!(await loc('[data-pref=sound]').isChecked()))
    await slider.fill('0.32')
    assert(await loc('[data-pref=sound]').isChecked())
    await click('close')
    await key('m')
    await page.waitForFunction(() => adventure.sound.master.gain.value < 0.00001)
    assert(!(await prefs()).sound)
    await key('m')
    await page.waitForFunction(() => Math.abs(adventure.sound.master.gain.value - 0.32) < 0.001)
    assert.equal((await prefs()).volume, 0.32)
    note('静音、零音量与自选音量保留，旧默认响度仅升级一次，滑条可逐格调节，M 键恢复原值', true)

    // Render the game's complete Web Audio graph into memory. The offline
    // clock stays at zero while scheduling. No speakers or system volume changes.
    const result = await page.evaluate(async (level) => {
      const rate = 44100,
        decoder = new OfflineAudioContext(2, 128, rate),
        tracks = {}
      for (const kind of ['travel', 'finale']) {
        const raw = atob(document.getElementById(kind).textContent.trim()),
          bytes = new Uint8Array(raw.length)
        for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i)
        tracks[kind] = await decoder.decodeAudioData(bytes.buffer)
      }
      const render = async (kind, cues, volume = level, seconds = tracks[kind]?.duration || 2) => {
        const c = new OfflineAudioContext(2, Math.round(rate * seconds), rate),
          native = window.AudioContext,
          random = Math.random,
          s = new adventure.sound.constructor({
            ...adventure.pref,
            volume,
            sound: true,
            music: !!kind,
            effects: !!cues.length,
          })
        let seed = 5823
        try {
          Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
          // Only the scheduling step needs a running context. Restore the
          // original state before offline rendering begins.
          window.AudioContext = function () {
            return c
          }
          Object.defineProperty(c, 'state', { configurable: true, value: 'running' })
          s.init()
          s.breeze.gain.cancelScheduledValues(0)
          s.breeze.gain.value = 0
          if (kind) {
            s.loaded.add(kind)
            s.buffers.set(kind, tracks[kind])
            s.score(kind, kind === 'travel' ? 0.74 : 0.949)
          }
          for (const [name, ...args] of cues) s[name](...args)
        } finally {
          delete c.state
          window.AudioContext = native
          Math.random = random
        }
        const buffer = await c.startRendering()
        let peak = 0,
          energy = 0
        for (let ch = 0; ch < 2; ch++) {
          const data = buffer.getChannelData(ch)
          for (const x of data) {
            peak = Math.max(peak, Math.abs(x))
            energy += x * x
          }
        }
        const db = (x) => Number((20 * Math.log10(Math.max(1e-9, x))).toFixed(2))
        return { peakDb: db(peak), rmsDb: db(Math.sqrt(energy / (buffer.length * 2))) }
      }
      const travel = await render('travel', []),
        finale = await render('finale', []),
        effects = {}
      for (const name of ['tap', 'foot', 'jump', 'fall', 'page', 'grow', 'drop', 'knock', 'pattern', 'burst'])
        effects[name] = await render('', [[name]])
      effects.hard = await render('', [['knock', true]])
      const stack = [['burst', 0.78], ['burst', 0.78], ['burst', 0.97], ['knock', true], ['drop']]
      const loud = await render('finale', stack, 1, 3),
        silent = await render('finale', stack, 0, 3)
      return { travel, finale, effects, loud, silent }
    }, initial.volume)
    const { travel, finale, effects, loud, silent } = result
    note('旅途和烟花全曲的双声道峰值及均方根电平（dBFS）', { travel, finale })
    note('常用音效（dBFS）', effects)
    note('烟花、敲击和露珠同时播放，满音量与零音量（dBFS）', { loud, silent })
    for (const music of [travel, finale]) {
      assert(music.rmsDb > -23.5 && music.rmsDb < -18)
      assert(music.peakDb < -2 && music.peakDb > -7)
    }
    for (const [name, fx] of Object.entries(effects))
      assert(fx.peakDb > -26 && fx.peakDb < -2, name + ' ' + JSON.stringify(fx))
    assert(effects.hard.rmsDb > effects.knock.rmsDb + 3)
    assert(loud.peakDb > -3 && loud.peakDb < -1)
    assert.equal(silent.peakDb, -180)
  },
  { autoplay: false },
)
