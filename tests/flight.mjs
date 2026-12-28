import { run, debug, assert, path, sharp } from './lib.mjs'
await run(
  process.argv[2] || 'flight',
  async ({ go, page, click, root, note, loc }) => {
    await go(debug)
    await click('play')
    await loc('#hud').waitFor()
    const data = await page.evaluate(() => {
      const g = adventure,
        { p, w, s } = g
      g.playing = false
      g.sound.suppressed = true
      g.sound.apply()
      const abs = Math.abs
      const images = [],
        stats = []
      const world = w.hero.base.position.clone(),
        rel = world.clone(),
        center = world.clone()
      const corners = [world.clone(), world.clone(), world.clone()]
      // Intersect the actual triangles transformed into plane coordinates.
      const deckAt = (x, z) => {
        const wing = w.plane.children[x < 0 ? 0 : 1].children[0],
          vertices = wing.geometry.getAttribute('position')
        for (let k = 0; k < vertices.count; k += 3) {
          const [a, b, c] = corners.map((p, j) =>
            p.fromBufferAttribute(vertices, k + j).applyMatrix4(wing.parent.matrix),
          )
          const u = b.x - a.x,
            v = b.z - a.z,
            r = c.x - a.x,
            h = c.z - a.z,
            d = x - a.x,
            e = z - a.z
          const det = u * h - r * v
          const y = (d * h - e * r) / det,
            q = (u * e - d * v) / det
          if (y >= 0 && q >= 0 && y + q <= 1) return a.y + (b.y - a.y) * y + (c.y - a.y) * q
        }
        return NaN
      }
      for (const ride of ['fold', 'lift']) {
        s.i = ride === 'fold' ? 1 : 19
        w.invalidate()
        p.begin(ride)
        w.weather.night = w.night
        const length = ride === 'fold' ? 3.8 : 12
        let min = 1,
          max = -1,
          worst = 100,
          footSamples = 0,
          off = 0
        const soles = []
        const step = length / 360
        for (let n = 0; n < 360; n++) {
          const now = step * n
          p.joyX = Math.sin(n * 0.015)
          p.fly(n ? step : 0)
          p.draw(now, step)
          w.plane.updateMatrixWorld(true)
          let j = 0
          for (const actor of ride === 'lift' ? [w.hero, ...w.crew] : [w.hero]) {
            for (const foot of actor.feet) {
              foot.getWorldPosition(world)
              rel.copy(world)
              w.plane.worldToLocal(rel)
              const height =
                (rel.y - deckAt(rel.x, rel.z)) * w.plane.scale.y -
                (actor === w.hero ? 1.63 * 0.051 : 1.197 * 0.062)
              if (!isFinite(height)) throw new Error('Boot outside the folded paper')
              if (n === 0) soles[j++] = Number(height.toFixed(4))
              min = Math.min(min, height)
              max = Math.max(max, height)
              const edge = ((2.13 - rel.z) * 2.084) / 4.199 - abs(rel.x)
              worst = Math.min(worst, edge * w.plane.scale.x)
              if (edge < 0 || rel.z < -2.12) off++
              footSamples++
            }
          }
          if ([36, 120, 161, 194, 239, 324].includes(n)) {
            const c = w.camera
            center.copy(w.position)
            center.y += 0.77
            for (const [name, x, y, z] of [
              ['play', 0, 0, 0],
              ['bow', 1.29, 1.53, 6.21],
              ['profile', 6.48, 0.92, -0.63],
              ['above', 0, 7.42, -0.48],
            ]) {
              if (name !== 'play') {
                c.position.set(x, y, z).applyQuaternion(w.plane.quaternion).add(center)
                c.lookAt(center)
              }
              w.draw(now, 0.016, w.night, false, true)
              images.push([
                ride + '-' + String(n).padStart(3, '0') + '-' + name,
                w.renderer.domElement.toDataURL('image/jpeg', 0.94),
              ])
            }
          }
        }
        stats.push({ ride, min, max, worst, footSamples, off, soles })
        p.fly(0, true)
        p.draw(length, 0.02)
        if (abs(w.hero.base.rotation.x) > 0.001 || abs(w.hero.base.rotation.z) > 0.001)
          throw Error('Roll after landing')
      }
      return { images, stats }
    })
    for (const [filename, bytes] of data.images)
      await sharp(Buffer.from(bytes.split(',')[1], 'base64'))
        .jpeg({ quality: 93 })
        .toFile(path.join(root, filename + '.jpg'))
    note('纸飞机两次全程，靴底相对纸面的高度和距翼缘最近距离', data.stats)
    assert(data.stats.every((r) => r.off === 0 && r.worst > 0.12 && r.min > -0.015 && r.max < 0.015))
  },
  { device: { viewport: { width: 1024, height: 576 } } },
)
