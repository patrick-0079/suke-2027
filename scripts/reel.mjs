import { run, debug, prod, path, fs, assert, sharp } from '../tests/lib.mjs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
const release = createHash('sha256')
  .update(await fs.readFile(prod))
  .digest('hex')

// Render a short, locally reproducible play reel. All views are real game frames.
// The same actions and sound generators run on a fixed clock during capture.
const fps = 30,
  rate = 48000
const proof = process.argv.includes('--proof')
const shots = [
  ['portrait', 3.1, 0, [-100, 0, 36], 0, 0.108],
  ['post', 3.7, 0, [-100, 0, 36], 0, 0.14],
  ['friends', 2.5, 1, [-67.37, 0, 36.06], 1.46, 0.415],
  ['fold', 2.7, 1, [-64, 0, 36], Math.PI / 2, 0.15],
  ['dew', 2.6, 2, [-22.85, 0, 45.21], 0.23, 0.12],
  ['spoon', 3.1, 5, [-0.72, 0.31, 48.8], Math.PI / 2, 0.05],
  ['leaves', 3.5, 6, [51, 6, 49], 1.57, 0.18],
  ['glide', 3.6, 9, [79, 18, 6], 0, 0.21],
  ['echo', 2.9, 12, [17, 0.45, -38], -Math.PI / 2, 0.17],
  ['lift', 5.4, 19, [-41, 0, 23], 0, 0.19],
  ['draw', 3.2, 20, [0, 6, -86], 0, 0.2],
  ['window', 6.4, 20, [0, 6, -86], 0, 0.2],
  ['together', 3.3, 21, [0, 6, -81], 0, 0.18],
]
const total = shots.reduce((n, q) => n + Math.round(q[1] * fps), 0)
const seconds = total / fps
const target = 'release/今晚换我们画月亮-实机短片.mp4'
const folder = proof ? 'proof1' : 'reel'
const out = path.resolve('tmp/qa', folder)
const filename = path.join(out, 'encoded.mp4')
const from = Number(process.argv.find((a) => a.startsWith('--from='))?.slice(7) || 0)
if (!process.argv.includes('--encode')) {
  await run(
    folder,
    async ({ go, page, click, root, note }) => {
      await go(debug)
      await click('play')
      await page.waitForFunction(() => adventure?.playing)
      await page.evaluate(
        ({ fps, rate, seconds, shots }) => {
          const g = adventure,
            { p, w, s, sound, festival } = g
          g.playing = false
          g.pref.quality = 2
          w.resize()
          const id = (k) => document.getElementById(k)
          const dt = 1 / fps
          // Schedule the real in-game noise and action cues into an offline WAV buffer.
          const ctx = new OfflineAudioContext(1, Math.round(rate * seconds), rate)
          const master = ctx.createGain()
          master.connect(ctx.destination)
          master.gain.value = 0.57
          const breeze = ctx.createGain(),
            noise = ctx.createBufferSource(),
            lp = ctx.createBiquadFilter()
          lp.type = 'lowpass'
          lp.frequency.value = 430
          noise.buffer = sound.noise
          noise.loop = true
          noise.connect(lp)
          lp.connect(breeze)
          breeze.connect(master)
          noise.start()
          breeze.gain.value = 0.036
          let now = 0,
            lit = 0,
            marks = []
          const cue = sound.sound.bind(sound)
          Object.assign(sound, {
            context: ctx,
            master,
            breeze,
            suppressed: false,
            init: () => {},
            sound: (a, b, vol, len, delay = 0, hiss = false) => cue(a, b, vol, len, delay + now, hiss),
            wind: (strength) => breeze.gain.setTargetAtTime(strength, now, 0.25),
          })
          window.wav = async () => {
            const buf = await ctx.startRendering(),
              data = buf.getChannelData(0),
              result = new Int16Array(data.length)
            let peak = 0,
              energy = 0
            for (let i = 0; i < data.length; i++) {
              peak = Math.max(peak, Math.abs(data[i]))
              energy += data[i] ** 2
              result[i] = Math.round(32767 * Math.tanh(data[i] * 1.44))
            }
            const bytes = new Uint8Array(result.buffer)
            let raw = ''
            for (let j = 0; j < bytes.length; j += 8192)
              raw += String.fromCharCode(...bytes.subarray(j, j + 8192))
            return { raw: btoa(raw), peak, rms: Math.sqrt(energy / data.length) }
          }
          const smooth = (x) => {
            x = Math.min(1, Math.max(x, 0))
            return x * x * (3 - 2 * x)
          }
          window.frameFor = ([j, k, n, take]) => {
            const [name, duration, i, at, yaw, pitch] = shots[j]
            const t = k / fps,
              ratio = t / duration,
              begin = k === 0
            const when = (x) => k === Math.round(x * fps)
            now = n / fps
            g.t = now + 1.7
            const show = name === 'window'
            const ui = name === 'leaves' || name === 'draw'
            if (begin) {
              if (g.pointCamera) g.stopPhoto()
              if (festival.on) festival.stop()
              g.close()
              for (const id_ of ['hud', 'notice', 'photo', 'journey', 'theatre', 'start'])
                id(id_).hidden = true
              Object.assign(s, {
                i,
                route: i >= 7 ? [0, -1, -1, 0] : [],
                draftPath: i >= 18 ? [0, 1, 1, 0] : [],
                stamps: i === 21 ? 7 : 0,
                stars: i === 21 ? 4095 : 0,
                seen: i === 21,
                seedPath: [],
                other: [],
              })
              p.teleport(at, yaw, false)
              w.invalidate()
              p.len = 6.36
              p.wave = 0
              p.pitch = pitch
              p.bloomPreview = true
              w.hero.bloom = i === 21 ? 1 : 0
              sound.wind(0.036)
              if (name === 'portrait') {
                w.hero.base.rotation.y = 0.21
                g.camera()
                p.len = 3.311
                p.wave = 0
                p.pose = 'wave'
              }
              if (name === 'post') {
                w.hero.base.rotation.y = 0
                p.wave = 1.16
                sound.pattern([0, 1, 0], 0.13)
              }
              if (name === 'friends') {
                p.len = 5.44
                sound.pattern([0, 1, 0], 0.4)
              }
              if (['fold', 'glide', 'lift'].includes(name)) p.begin(name)
              if (name === 'dew') {
                p.len = 4.93
                w.hero.base.rotation.y = -0.2
              }
              if (name === 'leaves') g.puzzles.bridge(false)
              if (name === 'echo') sound.wind(0.009)
              if (name === 'draw') {
                g.moon.open()
                marks = Array.from(s.mask).flatMap((a, j) => (a === '1' ? [j] : []))
                s.draft = '0'.repeat(81)
                g.moon.redraw()
                lit = 0
              }
              if (show) {
                sound.wind(0.019)
                festival.launch(s.mask, -1.83, false, true)
              }
              if (name === 'together') {
                g.camera()
                g.groupShot()
                p.wave = 1.45
              }
            }
            if (name === 'portrait') {
              p.yaw = 0.073 - 0.219 * smooth(ratio)
              p.len = 3.36 - 0.46 * smooth(ratio)
              if (when(1.4)) p.pose = 'smile'
              if (when(2.52)) p.pose = 'wave'
            }
            if (name === 'post') {
              p.len = 7.24 - 1.52 * smooth(ratio)
              if (t > 1.25) p.keys.add('KeyW')
              if (when(3.51)) sound.page()
            }
            if (name === 'friends') {
              p.yaw = 1.497 + 0.14 * smooth(ratio)
              p.len = 6.14 - 1.32 * smooth(ratio)
            }
            if (name === 'dew') {
              p.yaw = 0.41 - 0.54 * smooth(ratio)
              p.len = 5.65 - 1.52 * smooth(ratio)
              if (when(0.42)) {
                s.i = 3
                p.wave = 0.6
                sound.drop()
                w.invalidate()
              }
            }
            if (name === 'spoon') {
              if (when(0.16)) {
                s.i = 6
                sound.grow()
                w.invalidate()
                w.stage.animatedStep = 6
                w.stage.moveTime = g.t
              }
              if (t > 1.35) {
                p.keys.add('KeyW')
                p.keys.add('ShiftLeft')
              }
            }
            if (name === 'leaves')
              for (let a = 0; a < 4; a++) if (when(0.44 + a * 0.565)) g.puzzles.draw([0, -1, 0, 1][a])
            if (name === 'echo') {
              if (when(0.35)) {
                p.listen()
                s.i = 13
                w.invalidate()
                w.stage.animatedStep = 13
                w.stage.moveTime = g.t
              }
              if (t > 1.71) p.keys.add('KeyW')
            }
            if (name === 'draw') {
              const target = Math.min(
                marks.length,
                Math.max(0, Math.floor(((t - 0.12) * marks.length) / 2.37)),
              )
              while (lit < target) {
                g.moon.last = -1
                g.moon.paint(marks[lit++], true)
                if (lit % 4 === 0) sound.tap()
              }
            }
            if (show) {
              const tt = t - 1.83
              festival.update(tt)
              p.bloomPreview = tt >= 0
            }
            if (name === 'together') p.len = 5.65 - 0.66 * smooth(ratio)
            if (name === 'lift' && begin) for (let h = 0; h < 195; h++) p.fly(1 / 90)
            if (!ui && !show && !g.pointCamera) for (let a = 0; a < 3; a++) p.update(dt / 3)
            p.draw(g.t, dt, g.pointCamera, show, g.posing)
            if (!take) return null
            w.draw(g.t, dt, show ? 1 : w.night, show, true)
            if (p.lost) throw Error('Unexpected fall in ' + name)
            if (ui) return 'ui'
            return w.renderer.domElement.toDataURL('image/jpeg', 0.957).split(',')[1]
          }
        },
        { fps, rate, seconds, shots },
      )
      let n = 0
      for (const [j, [name, length]] of shots.entries()) {
        const count = Math.round(length * fps)
        const picks = [0.067, 0.34, 0.65, 0.935].map((v) => Math.round(v * count))
        for (let k = 0; k < count; k++, n++) {
          const take = j >= from && (!proof || picks.includes(k))
          const data = await page.evaluate((args) => window.frameFor(args), [j, k, n, take])
          if (!data) continue
          const file = path.join(root, String(n).padStart(5, '0') + '.jpg')
          const frame =
            data === 'ui' ? await page.screenshot({ type: 'jpeg', quality: 97 }) : Buffer.from(data, 'base64')
          if (proof) await sharp(frame).resize(864).jpeg({ quality: 93 }).toFile(file)
          else await fs.writeFile(file, frame)
        }
        note('镜头 ' + (j + 1) + ' ' + name, [length, n])
      }
      assert.equal(n, total)
      const { peak, raw, rms } = await page.evaluate(() => window.wav())
      assert(peak > 0.01 && rms > 0.0005)
      await fs.writeFile(path.join(root, 'cues.s16le'), Buffer.from(raw, 'base64'))
      note('实际游戏音效', { seconds, peak, rms })
    },
    { device: { viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 } },
  )
}
if (!proof) {
  await fs.mkdir('release', { recursive: true })
  const starts = Object.fromEntries(
    shots.map(([n], j) => [n, shots.slice(0, j).reduce((t, a) => t + a[1], 0)]),
  )
  // Leave the listening scene to the three knocks. The string phrase opens
  // on the first burst, just as in the full in-game countdown.
  const travelEnd = starts.echo
  const finaleStart = starts.window + 1.83 - 10
  const soundtrack = [
    '[1:a]aresample=48000,pan=stereo|c0=c0|c1=c0,volume=.87[fx]',
    `[2:a]aresample=48000,atrim=duration=${travelEnd},afade=t=in:d=0.52,afade=t=out:st=${travelEnd - 1.067}:d=1.03,volume=.732[travel]`,
    `[3:a]aresample=48000,atrim=duration=${seconds - finaleStart},afade=t=in:d=0.41,volume=.79,adelay=${Math.round(finaleStart * 1000)}:all=1[finale]`,
    `[fx][travel][finale]amix=inputs=3:duration=first:normalize=0,loudnorm=I=-19:TP=-2.2:LRA=11,aresample=48000,afade=t=in:d=0.1,afade=t=out:st=${seconds - 1.26}:d=1.26[mix]`,
  ].join(';')
  execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-framerate',
      String(fps),
      '-i',
      path.join(out, '%05d.jpg'),
      '-f',
      's16le',
      '-ar',
      String(rate),
      '-ac',
      '1',
      '-i',
      path.join(out, 'cues.s16le'),
      '-i',
      'assets/travel.mp3',
      '-i',
      'assets/finale.mp3',
      '-filter_complex',
      soundtrack,
      '-map',
      '0:v:0',
      '-map',
      '[mix]',
      '-vf',
      `scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,fade=in:d=0.28,fade=out:st=${seconds - 0.65}:d=0.65`,
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-colorspace',
      'bt709',
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '18',
      '-threads',
      '6',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      '-t',
      String(seconds),
      filename,
    ],
    { stdio: 'inherit' },
  )
  const report = JSON.parse(
    execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', filename], {
      encoding: 'utf8',
    }),
  )
  const [v, a] = report.streams
  assert.equal(+v.nb_frames, total)
  assert.equal(v.width, 1600)
  assert.equal(v.height, 900)
  assert.equal(v.codec_name, 'h264')
  assert.equal(a.codec_name, 'aac')
  assert(Math.abs(+report.format.duration - seconds) < 0.05)
  await fs.writeFile(
    path.join(out, 'video.json'),
    JSON.stringify(
      {
        seconds,
        frames: total,
        width: v.width,
        height: v.height,
        bytes: +report.format.size,
        video: v.codec_name,
        audio: a.codec_name,
        release,
        sha256: createHash('sha256')
          .update(await fs.readFile(filename))
          .digest('hex'),
        scenes: shots.length,
      },
      null,
      2,
    ),
  )
  await fs.rename(filename, target)
  console.log(target, seconds + 's', total + ' frames')
}
