import { run, debug, assert, fs, path, sharp } from './lib.mjs'
const name = process.argv[2] || 'sky'
await run(name, async ({ page, go, click, root, note }) => {
  await go(debug)
  await click('preview')
  await page.waitForFunction(() => window.adventure?.festival?.on)
  await page.evaluate(() => {
    const g = adventure
    g.playing = false
    g.sound.suppressed = true
    g.sound.apply()
  })
  const yearChecks = []
  for (const [k, width, height] of [
    ['wide', 1440, 810],
    ['small', 520, 320],
    ['port', 393, 852],
    ['tiny', 320, 568],
    ['ultra', 2520, 1080],
    ['card', 1702, 787],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(150)
    await page.evaluate((k) => {
      const g = adventure
      Object.assign(g.s, { i: 21, seen: true, route: [0, -1, -1, 0], draftPath: [0, -1, -1, 0] })
      g.w.invalidate()
      g.w.resize()
      g.festival.launch(['tiny', 'ultra'].includes(k) ? '1'.repeat(81) : g.s.mask, -10, false, true)
    }, k)
    const list =
      k === 'wide'
        ? [
            -10, -1, 0.25, 1.75, 3.6, 4.16, 5.65, 8.2, 12.99, 20.5, 27.93, 31.53, 40, 48, 55.61, 56.72, 58.5,
            59.8,
          ]
        : k === 'card'
          ? [4.03]
          : k === 'ultra' || k === 'tiny'
            ? [3.61, 4.16, 57.29]
            : [4.16, 8.2, 23, 57.29]
    let prev = -10
    for (const [i, t] of list.entries()) {
      const { image, n, points, safe } = await page.evaluate(
        ([prev, t]) => {
          const g = adventure,
            w = g.w,
            f = g.festival
          for (let x = prev + 0.166; x < t; x += 0.166) f.update(x)
          f.update(t)
          g.festivalText(t)
          g.p.bloomPreview = t >= 0
          w.hero.bloom = t >= 2 ? 1 : 0
          g.p.draw(t + 23, 1, false, true)
          w.draw(t + 22, 0.016, 1, true, true)
          const points = []
          let safe = 1
          if (f.title.visible && f.title.scale.x > 0.8 && !f.shot) {
            const bottom = document.querySelector('#caption').getBoundingClientRect().bottom / innerHeight
            const v = w.position.clone()
            f.title.traverse((o) => {
              if (!o.isInstancedMesh) return
              for (let j = 0; j < o.count; j++) {
                v.fromArray(o.instanceMatrix.array, j * 16 + 12)
                  .applyMatrix4(o.matrixWorld)
                  .project(w.camera)
                points.push([(v.x + 1) / 2, (1 - v.y) / 2])
              }
            })
            // Even a drawing filled to the very first row must fit below the caption.
            v.set(0, 5.45, 0.55).applyMatrix4(f.moon.matrixWorld).project(w.camera)
            safe = (1 - v.y) / 2 - bottom
          }
          return {
            image: w.renderer.domElement.toDataURL('image/png'),
            n: f.fire.geometry.drawRange.count,
            points,
            safe,
          }
        },
        [prev, t],
      )
      prev = t
      const buffer = Buffer.from(image.split(',')[1], 'base64')
      if ((t >= 3.6 && t <= 13.3) || t >= 56.72) {
        // Check actual rendered samples, not just that the year mesh is enabled.
        assert.equal(points.length, 41, k + '/' + t)
        const { data, info } = await sharp(buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true })
        const lost = points.filter(([x, y]) => {
          const j = (Math.floor(y * info.height) * info.width + Math.floor(x * info.width)) * 3
          return !(data[j] > 190 && data[j + 1] > 145 && data[j + 2] < 221)
        })
        yearChecks.push({ k, t, samples: points.length, lost: lost.length, clearance: safe * height })
      }
      await sharp(buffer)
        .jpeg({ quality: 94 })
        .toFile(path.join(root, k + String(i).padStart(2, '0') + '.jpg'))
      if (n > 24000) throw new Error('overflow')
    }
    note(k + ' times', list)
  }
  const issues = yearChecks.filter((o) => o.lost || o.clearance < 1)
  await fs.writeFile(path.join(root, 'year.json'), JSON.stringify(yearChecks, null, 2))
  note('年份 2027 逐块可见、画满 81 格时月亮与字幕留白', {
    frames: yearChecks.length,
    samples: yearChecks.reduce((a, b) => a + b.samples, 0),
    issues,
  })
  assert.deepEqual(issues, [])
})
