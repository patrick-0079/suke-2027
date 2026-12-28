import { run, assert, debug, fs, path } from './lib.mjs'

// A non-integral device or print scale must never request a viewport that
// extends beyond the real render buffer, even on the first frame after resize.
await run(
  'pixels',
  async ({ page, go, click, loc, root, note }) => {
    await go(process.argv[2] || debug)
    await click('play')
    await loc('#hud').waitFor()
    const rows = await page.evaluate(() => {
      const game = adventure,
        world = game.w,
        r = world.renderer,
        gl = r.getContext()
      game.playing = false
      game.sound.suppressed = true
      game.sound.apply()
      const rows = []
      const measure = (width, height, scale, stage) => {
        const viewport = Array.from(gl.getParameter(gl.VIEWPORT))
        const buffer = [0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight]
        rows.push({ width, height, scale, stage, viewport, buffer })
      }
      const samples = [
        [320, 568, 1920 / 568],
        [390, 844, 1920 / 844],
        [1366, 768, 1.35],
        [375, 812, 1.35],
        [1093, 615, 1.25],
        [1280, 720, 1.5],
        [1366, 768, 1],
        [568, 320, 1920 / 568],
        [812, 375, 1.35],
        [1702, 787, 1],
        [854, 480, Math.sqrt(384000 / (854 * 480))],
        [1117, 641, 1920 / 1117],
        [427, 833, 1.17],
        [901, 696, 1.25],
      ]
      try {
        for (const [w, h, dpr] of samples) {
          world.setSurface(w, h, dpr)
          measure(w, h, dpr, 'resize')
          world.expose()
          measure(w, h, dpr, 'draw')
        }
      } finally {
        world.resize()
      }
      measure(innerWidth, innerHeight, r.getPixelRatio(), 'restore')
      const expose = world.expose.bind(world)
      world.expose = () => {
        measure(innerWidth, innerHeight, r.getPixelRatio(), 'print')
        expose()
      }
      try {
        world.still()
      } finally {
        world.expose = expose
      }
      return rows
    })
    const bad = rows.filter((v) => v.viewport.some((x, i) => x !== v.buffer[i]))
    assert.equal(rows.filter((v) => v.stage === 'print').length, 2)
    await fs.writeFile(path.join(root, 'sizes.json'), JSON.stringify({ rows, bad }, null, 2))
    note('屏幕调整、留影、还原时比对 WebGL 视口与实际像素', { samples: rows.length, failures: bad.length })
    assert.deepEqual(bad, [])
  },
  { device: { viewport: { width: 320, height: 568 }, deviceScaleFactor: 1.35 } },
)
