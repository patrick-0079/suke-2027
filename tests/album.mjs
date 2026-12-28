import { run, debug, path, sharp, assert } from './lib.mjs'
// No AI render or post effects. These are snapshots of the game's WebGL canvas,
// staged at reproducible moments along the same ride, dawn and fireworks clocks.
const frames = {
  '01-post': { i: 0, at: [-100, 0, 36], pitch: 0.14, wave: 1, face: 0 },
  '02-crew': { i: 1, at: [-67.37, 0, 36.06], pitch: 0.415, yaw: 1.52, len: 5.68 },
  '03-water': { i: 3, at: [-22.95, 0, 45.49], pitch: 0.132, len: 5.21, yaw: 0.26, face: -0.09 },
  '04-leaves': { i: 7, at: [49.38, 6, 49], yaw: 1.52, pitch: 0.375, len: 7.9 },
  '05-glide': { i: 9, ride: 'glide', elapsed: 1.3, at: [79, 18, 6] },
  '06-ocean': { i: 13, at: [15.28, 0.45, -38], yaw: -1.56, pitch: 0.247, len: 6.66, echo: 1.11 },
  '07-bridge': { i: 18, at: [-46, 0, 36], yaw: -Math.PI / 2, pitch: 0.334, len: 6.38 },
  '08-aerial': { i: 21, at: [0, 6, -86], show: 40.5 },
  '09-window': { i: 21, at: [0, 6, -86], show: 3.61 },
  '10-dawn': { i: 21, at: [0, 6, -81], group: true },
  '11-sprout': { i: 21, at: [-34, 0, 55], bench: 'tea' },
  '12-book': { i: 21, at: [64, 6, 39], bench: 'book' },
  '13-breeze': { i: 21, at: [-101, 0, -57.6], yaw: -0.074, pitch: -0.047, face: 0, len: 4.9 },
  '14-silver': { i: 6, at: [15, 2.7, 49], yaw: 1.59, pitch: -0.047, len: 6.37 },
  '15-radio': { i: 10, at: [79, 9, -39], yaw: 0.01, pitch: -0.225, len: 7.21 },
  '16-return': { i: 15, ride: 'wind', elapsed: 4.21, at: [-14, 0, -38] },
  '17-camp': { i: 21, at: [-78, 0, 81], yaw: Math.PI, pitch: 0.13, len: 5.6, face: Math.PI },
  '18-whole': { i: 21, at: [0, 6, -86], show: 56.9 },
  '19-ferry': { i: 19, ride: 'lift', elapsed: 5.95, at: [-41, 0, 23] },
  '20-smile': { i: 0, at: [-100, 0, 36], pitch: 0.117, len: 2.936, face: 0.14, portrait: true },
  '21-midnight': { i: 21, at: [-101, 0, 6], pitch: 0.13, len: 3.49, face: -0.247, portrait: true, day: 1 },
}
await run(
  'album',
  async ({ go, page, click, root, note }) => {
    await go(debug)
    await click('play')
    await page.waitForFunction(() => adventure.playing)
    await page.evaluate(() => {
      const f = adventure
      f.playing = false
      f.sound.suppressed = true
      f.sound.apply()
      f.pref.quality = 2
      f.w.resize()
    })
    const completed = []
    const turnTimes = [0.2, 0.61, 0.86, 1.15, 1.4]
    const checkedPages = []
    for (const [name, frame] of Object.entries(frames)) {
      if (process.argv.length > 2 && !process.argv.slice(2).includes(name.slice(0, 2))) continue
      const url = await page.evaluate(([frame, times]) => {
        const g = adventure,
          { w, p, s, festival } = g
        if (g.pointCamera) g.stopPhoto()
        if (festival.on) festival.stop()
        const { i, at, yaw = 0, pitch = 0.16, len = 6.36, face, show, group, bench, ride, elapsed } = frame
        Object.assign(s, {
          i,
          seen: i === 21,
          day: frame.day || 0,
          stars: i === 21 ? 4095 : 0,
          stamps: i === 21 ? 7 : 0,
          route: i >= 7 ? [0, -1, -1, 0] : [],
          other: i === 21 ? [-1, -2, -3, -4] : [],
          draftPath: i >= 18 ? [0, 1, 1, 0] : [],
        })
        w.invalidate()
        p.teleport(at, yaw, false)
        p.pitch = pitch
        p.len = len
        p.bloomPreview = true
        p.wave = frame.wave || 0
        p.listening = frame.echo || 0
        w.hero.bloom = i === 21 ? 1 : 0
        if (face != null) w.hero.base.rotation.y = face
        let t = 2.4
        g.t = 0
        if (frame.portrait) {
          g.camera()
          p.pose = 'smile'
        }
        if (group) {
          g.camera()
          g.groupShot()
          p.wave = 0
        }
        if (bench) g.sit(bench)
        if (ride) {
          p.begin(ride)
          for (let n = 0; n < Math.round(90 * elapsed); n++) p.fly(1 / 90)
          t = elapsed
        }
        if (show != null) {
          festival.launch(s.mask, -10, false, true)
          for (let x = -10; x < show; x += 1 / 30) festival.update(x)
          festival.update(show)
          t = show + 11
        }
        if (group || bench === 'book') {
          // The book sits between the lens and the player. Compare each
          // pose to a second render with the ordinary, uncut lit surface.
          const surface = w.stage.spoon.children.find((o) => o.castShadow).material
          const parts = []
          w.stage.reading.traverse((o) => {
            if (o.isInstancedMesh) parts.push([o, o.material])
          })
          if (parts.length < 2 || !w.stage.reading.visible) throw Error('Missing book geometry')
          const canvas = document.createElement('canvas')
          canvas.width = 720
          canvas.height = 610
          const ctx = canvas.getContext('2d')
          const sample = () => {
            ctx.drawImage(w.renderer.domElement, -600, -470)
            return canvas.toDataURL('image/png')
          }
          for (const time of times) {
            p.draw(time, 1, true, false, g.posing)
            w.draw(time, 0.04, w.night, false, true)
            const visible = sample()
            for (const [o] of parts) o.material = surface
            w.expose()
            if (sample() !== visible) throw Error('Portrait cut the book at ' + time)
            for (const [o, material] of parts) o.material = material
          }
        }
        p.draw(t, 1, g.pointCamera, show != null, g.posing)
        w.draw(t, 0.04, show != null ? 1 : w.night, show != null, true)
        return w.renderer.domElement.toDataURL('image/png')
      }, [frame, turnTimes])
      if (frame.group || frame.bench === 'book') checkedPages.push(name)
      const img = sharp(Buffer.from(url.split(',')[1], 'base64'))
      const info = await img.metadata()
      assert.equal(info.width, 1920)
      const stats = await img.stats()
      assert(stats.entropy > 3, 'Unexpectedly dark frame ' + name)
      await img.jpeg({ quality: 94, chromaSubsampling: '4:4:4' }).toFile(path.join(root, name + '.jpg'))
      completed.push(name)
    }
    note('游戏内留影 1920 × 1080', completed)
    if (checkedPages.length) {
      note('围读与共读的翻页画面逐像素复核', {
        scenes: checkedPages,
        times: turnTimes,
        samples: turnTimes.length * checkedPages.length,
      })
    }
  },
  { device: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 } },
)
