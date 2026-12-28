// Advance an actual camera orbit, including the spring between frames.
// Look for a blocked eye, a prop across the courier, or an abrupt camera cut.
export function orbit(w, p, s, configure) {
  const g = w.ground,
    rnd = (v) => +v.toFixed(4),
    pos = () => p.here.map(rnd)
  const stage = (i, stamps) => {
    s.stamps = stamps
    configure(i)
  }
  const cases = [
    [-112, 0, 3.2],
    [-91, 0, 11],
    [-75, 0, -20],
    [-40.67, 0, -96.15],
    [-100, 0, 25],
    [-64, 0, 33],
    [-26, 0, -74],
    [-70, 0, -19],
    [-22, 0.13, 43.26],
    [-12, 0.31, 38],
    [0, 0.31, 48],
    [-41, 0.26, 23],
    [-40, 0, 18.5],
    [79, 9, -46],
    [69, 6, 49],
    [82, 6, 41],
    [79, 0, 30],
    [16.6, 0, 49],
    [17, 0, 50.7],
    [19.8, 0, 49],
    [37, 0, -33.32],
    [41, 0, -38],
    [53, 0, -82],
    [61, 9, -52],
    [74, 9, -42],
    [0, 6.4, -98.6],
    [114, 0, 79],
    [116.58, 0, 79],
    [133.79, 0, 98.79],
    [-33, 0, -75],
    [-34.56, 0, -74],
    [26, 0, -38],
    [15, 0, -4],
    [-31, 0, 44],
    // The last six were reached on foot while checking close-ups.
    [-39.4, 0, 18.42],
    [-40.34, 0, -96.02],
    [-41.56, 0.3, 19.93],
    [37.89, 0, -33.36],
    [-34.74, 0.06, -75.84],
    [84.87, 0, 71.87],
  ]
  const table = []
  for (const pos0 of cases) {
    stage(pos0[0] === -41 ? 19 : pos0[0] === 0 && pos0[2] === 48 ? 3 : pos0[0] === -64 ? 1 : 21, 7)
    p.teleport(pos0, 0, false)
    p.pitch = 0.19
    p.len = 6.36
    const row = {
      pos: pos(),
      frames: 304,
      peak: 0,
      jerks: 0,
      pitch: 0,
      orbit: 0,
      short: 10,
      bad: 0,
      blocked: 0,
      clip: 0,
      vertices: 0,
      clippedParts: 0,
      minClearance: Infinity,
    }
    let last
    for (let n = 0; n < row.frames; n++) {
      p.yaw = (n * Math.PI) / 150
      p.draw(n / 60, 1 / 60)
      const a = w.camera.position
      const angle = Math.atan2(p.p.x - a.x, a.z - p.p.z) - p.yaw
      row.orbit = Math.max(row.orbit, Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))))
      row.pitch = Math.max(row.pitch, w.camera.userData.lift)
      row.short = Math.min(row.short, w.camera.userData.dist)
      if (last && n > 1) {
        const step = a.distanceTo(last)
        if (step > 0.82) row.jerks++
        if (step > row.peak) {
          row.peak = step
          row.at = n
        }
      }
      const near = w.camera.near
      const eye = a.clone().addScaledVector(w.camera.getWorldDirection(a.clone()), near)
      if (near > 0.074) {
        row.clip++
        // Compare the actual animated mesh to the plane independently.
        // Even a few missing vertices can look like a bite in a leaf.
        const normal = w.camera.getWorldDirection(a.clone())
        const q = a.clone()
        w.hero.base.updateWorldMatrix(true, true)
        w.hero.base.traverseVisible((o) => {
          if (!o.isMesh) return
          const v = o.geometry.getAttribute('position')
          let min = Infinity
          for (let j = 0; j < v.count; j++) {
            const depth = q.fromBufferAttribute(v, j).applyMatrix4(o.matrixWorld).sub(a).dot(normal)
            min = Math.min(min, depth - near)
          }
          row.vertices += v.count
          row.minClearance = Math.min(row.minClearance, min)
          if (min < 0.001) row.clippedParts++
        })
      }
      if (g.obscures(eye.x, eye.z, 0.065, eye.y - 0.06, eye.y + 0.06)) row.bad++
      for (let i = 1; i < 35; i++) {
        const t = (i / 35) * (1 - near / w.camera.userData.dist),
          x = p.p.x + (a.x - p.p.x) * t,
          z = p.p.z + (a.z - p.p.z) * t,
          y = p.p.y + 0.95 + (a.y - p.p.y - 0.95) * t
        if (g.obscures(x, z, 0.057, y - 0.04, y + 0.04)) {
          row.blocked++
          break
        }
      }
      last = a.clone()
    }
    for (let k of ['orbit', 'pitch', 'peak', 'short']) row[k] = rnd(row[k])
    table.push(row)
  }
  return table
}
