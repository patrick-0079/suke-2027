import * as T from 'three'
import type { Ground } from './land'
import { seed } from './lore'
import { Vox, glow, lamp, lantern, tint } from './vox'

export const RIVER_LEVEL = -0.26
const centre = -55,
  half = 6
const snow = 0xe0edff,
  ice = 0x91c7dc,
  stone = 0x636885

// One opaque sheet, including the stretches under the two village bridges.
// Quantise the ripples in world space so they stay put when the lens turns.
function water(w: Ground, clock: { value: number }) {
  const material = new T.MeshLambertMaterial()
  material.onBeforeCompile = (s) => {
    s.uniforms.uRiverTime = clock
    s.vertexShader =
      'varying vec2 channel;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      channel = vec2(position.x, -position.y);`,
      )
    s.fragmentShader =
      `
      varying vec2 channel;
      uniform float uRiverTime;
      float fleck(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * vec3(.113, .109, .103));
        q += dot(q, q.yzx + 19.19);
        return fract((q.x+q.y)*q.z);
      }
    ` +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec2 p = floor(channel * vec2(8.,11.)) / vec2(8.,11.);
      float bank = 6. - abs(p.x);
      float bed = fleck(floor(p*vec2(1.95,.91)));
      float drift = p.y-uRiverTime*.48;
      float deep = bank + .37*sin(p.y*.91 + p.x) + .74*bed + .21*cos(p.y*2.7);
      vec3 blue = mix(vec3(.105,.515,.59),vec3(.025,.175,.35),smoothstep(.1,4.5,deep));
      blue *= .85 + .17*bed + .15*fleck(floor(p*vec2(3.,5.)));
      float swell = sin(drift*3.9+p.x) + .54*cos(drift*8.2 - 1.6*p.x + sin(drift*1.1));
      blue += vec3(.011,.035,.056)*swell;
      // Broken, staggered wavelets on top of the broader drift.
      vec2 grid = vec2(p.x*.74, drift*1.17);
      grid.y += .19*sin(p.x*1.8 + drift*.25) + .18*cos(p.y*.57 + uRiverTime*.72);
      grid.x += .53*sin(floor(grid.y)*9.1);
      float r = fleck(floor(grid));
      vec2 delta = fract(grid) - (.31+.38*fract(vec2(21.2,72.9)*r));
      float sparkle = smoothstep(-.28,.95,cos(uRiverTime*1.41 + 37.*r));
      float size = .17+.17*fract(r*8.3);
      float crest = 1.-smoothstep(size*.53,size,abs(delta.x)+abs(delta.y)*2.35);
      float trailing = 1.-smoothstep(.09,.2,abs(delta.x+.11)+abs(delta.y+.16)*2.9);
      float foam = (1.-smoothstep(.15,.81,deep))*.35;
      float detail = 1.-smoothstep(12.,59.,length(vViewPosition));
      float glint = (crest + .55*trailing*step(.84,r)) * step(.36,r) * (.115+.55*sparkle);
      diffuseColor.rgb = mix(blue,vec3(.83,1.,1.),foam + detail*glint);`,
      )
  }
  const sheet = new T.Mesh(new T.PlaneGeometry(2 * half, 900), material)
  sheet.name = 'river'
  sheet.position.set(centre, RIVER_LEVEL, 0)
  sheet.rotation.x = -Math.PI / 2
  sheet.receiveShadow = true
  w.root.add(sheet)
}

function banks(w: Ground) {
  const ledges = new Vox()
  const r = seed(3809),
    v = w.floor,
    d = w.detail
  for (const side of [-1, 1]) {
    const bank = centre + side * half
    for (let z = -170; z < 170; z += 2) {
      const Z = z + 1,
        dock = Math.abs(Z - 36) < 6
      const winter = Z < -44 || Z > 62
      const frost = Math.sin(Z * 0.19 + side) + Math.cos(Z * 0.062) + r() * 0.67
      // A recessed stone foot below the turf. The small ledges are wholly on
      // the wet side of the bank, never flush over a walking tile.
      const lip = 0.09 + 0.105 * r()
      v.b(bank - (side * lip) / 2, -0.295, Z, lip, 0.36, 2, tint(stone, 0.93 + r() * 0.19))
      if (dock || Math.abs(Z) > 155) continue
      if (frost > (winter ? -0.92 : 0.85)) {
        for (let part = 0; part < 2; part++) {
          const width = 0.24 + r() * 0.37 + Math.max(0, frost) * 0.38,
            x = bank - (side * width) / 2,
            b = Z + part - 0.5,
            // Keep the bank one ordinary step above the ice. A courier
            // carrying a drop cannot jump back onto high ground.
            top = Math.max(-0.122 + r() * 0.073, w.get(bank + side * 0.1, b) - 0.414)
          ledges.b(x, (top - 0.37) / 2, b, width, top + 0.37, 1, tint(ice, 0.91 + r() * 0.16))
          if (winter || r() < 0.39)
            ledges.b(x + side * 0.047, top + 0.035, b, width - 0.094, 0.07, 0.98, snow)
          if (r() < 0.4) v.b(bank - side * (width + 0.26), -0.228, b, 0.19 + r() * 0.21, 0.09, 0.24, ice)
        }
      }
      if (Math.abs(Z) > 98) continue
      if (r() < 0.22) {
        const colour = winter ? 0xe0b985 : 0x9da462
        for (let k = 0; k < 6; k++) {
          const x = bank - side * (0.18 + r() * 0.47),
            b = Z + r() * 1.21 - 0.64,
            height = 0.46 + r() * 0.67
          d.b(x, height / 2 - 0.31, b, 0.056, height, 0.054, tint(colour, 0.78 + 0.25 * r()))
          if (k % 2) {
            d.b(x, height - 0.275, b, 0.103, 0.254, 0.097, 0xab6b4b)
            d.b(x, height - 0.13, b, 0.106, 0.052, 0.102, winter ? snow : 0xf8db9f)
          }
        }
      }
      if (winter && w.get(bank + side * 0.1, Z) >= 0.46 && r() < 0.62) {
        const y = w.get(bank + side * 0.1, Z)
        for (let j = 0; j < 3; j++) {
          const h = 0.14 + r() * 0.33
          d.b(bank - side * 0.064, y - h / 2 - 0.024, Z - 0.54 + j * 0.29, 0.132, h, 0.15, 0xc2e4f5)
        }
      }
    }
    for (const z of side < 0 ? [-84, -47, -8, 22, 56, 88] : [-70, -29, 12, 51, 77]) {
      // Set the lamp one tile back. Leave a clear lane on the bank and a
      // way out of the ice even with the satchel and a drop of dew.
      const x = bank + side * 2.99,
        y = w.get(x, z + 0.5)
      v.b(x, y + 0.058, z + 0.5, 0.84, 0.116, 0.84, stone)
      w.lantern(x, y + 0.116, z + 0.5, 0.72)
    }
  }
  // Little paper lights tied to the shore. Leave the playable crossing clear.
  for (const [x, z] of [
    [-57.5, -79.6],
    [-51.6, -51],
    [-58.4, -13],
    [-52.8, 18],
    [-58, 61],
    [-53, 85],
  ]) {
    ledges.b(x, -0.216, z, 0.78, 0.143, 0.81, 0x8e4a43)
    ledges.b(x, -0.118, z, 0.76, 0.074, 0.74, 0xe1a255)
    lantern(ledges, x, -0.083, z, 0.69)
    w.sunLights.push(glow(w.root, x, 0.29, z, 2.56, 0xffaa46, 0.36))
    for (let k = 0; k < 3; k++)
      d.b(x + r() * 0.29 - 0.15, -0.248, z + 0.58 + 0.21 * k, 0.39 - 0.08 * k, 0.025, 0.064, lamp(0xffc989))
  }
  // Keep floating lamp bases and shore ice in the same draw batch as the
  // water details, with collision taken from their exact rendered volumes.
  w.contacts.include(ledges, 'bank')
  w.pond.blocks.push(...ledges.blocks)
}

function bridge(w: Ground, z: number) {
  const v = w.props
  for (let i = -8; i <= 8; i++) {
    const y = 0.14 + 1.18 * (1 - (i / 8) ** 2),
      base = Math.abs(i) > 5 ? -0.52 : y - 0.42 - 0.56 * (i / 5) ** 4,
      x = centre + i
    v.b(x, (base + y) / 2, z, 1, y - base, 3.5, i % 2 ? 0x936040 : 0x764343)
    v.b(x, y + 0.052, z, 1, 0.104, 3.42, 0xdfbf9a)
    for (const s of [-1, 1]) {
      const b = z + s * 1.66
      v.b(x, y + 0.178, b, 1, 0.185, 0.34, snow)
      if (i % 2 === 0) v.b(x, y + 0.58, b, 0.21, 1.1, 0.23, 0x653847)
      if (i < 8) v.beam([x, y + 1, b], [x + 1, y + 1 - ((2 * i + 1) * 1.18) / 64, b], 0.128, 0xa45b41)
      if (Math.abs(i) === 6) lantern(v, x, y + 1.09, b, 0.85)
    }
  }
}

// Sit a narrow rail just inside the snowbank at the real walking limit.
// Split at a change of grade so the posts reach the snow on both sides.
function boundary(w: Ground) {
  const v = w.rails,
    r = seed(61982),
    edgeX = 134.71,
    edgeZ = 99.71,
    post = 0.24
  const line = (side: number, vertical: boolean, start: number, end: number) => {
    const fixed = side * (vertical ? edgeX : edgeZ)
    const place = (t: number, y: number, length: number, h: number, depth: number, col: number) => {
      if (vertical) v.b(fixed, y, t, depth, h, length, col)
      else v.b(t, y, fixed, length, h, depth, col)
    }
    const points = [start]
    const levels: number[] = []
    for (let edge = vertical ? -100 : -135; edge < end; edge += 2) {
      if (edge + 2 <= start) continue
      const h = vertical ? w.get(fixed, edge + 1) : w.get(edge + 1, fixed)
      const i = levels.length - 1
      if (i < 0 || (edge - points[i] >= 5 && end - edge > 3.45) || Math.abs(levels[i] - h) > 0.25) {
        if (i >= 0) points.push(edge)
        levels.push(h)
      } else levels[i] = Math.max(levels[i], h)
    }
    points.push(end)
    for (let i = 0; i < points.length; i++) {
      const t = points[i]
      if (i < levels.length) {
        const width = points[i + 1] - t - post,
          mid = (t + points[i + 1]) / 2,
          y = levels[i] + 0.85
        place(mid, y, width, 0.174, 0.18, 0x985b43)
        if (width > 3 && r() < 0.29) place(mid + width * 0.09, y + 0.112, width * 0.43, 0.05, 0.166, snow)
      }
      // The long sides own the corner posts.
      if (!vertical && Math.abs(t) === edgeX) continue
      const left = levels[i - 1] ?? levels[0],
        right = levels[i] ?? left
      const footing = (u: number) => (vertical ? w.get(fixed, u) : w.get(u, fixed))
      const base = Math.min(footing(t - 0.12), footing(t + 0.12)) - 0.04,
        top = Math.max(left, right) + 1.09
      place(t, (base + top) / 2, post, top - base, post, 0x744238)
      if (i === 0 || i === levels.length || i % 3 === 1) {
        place(t, top + 0.044, 0.295, 0.088, 0.295, 0xd99951)
        place(t, top + 0.149, 0.314, 0.122, 0.314, snow)
      }
    }
  }
  for (const s of [-1, 1]) {
    line(s, true, -edgeZ, edgeZ)
    line(s, false, -edgeX, -61.19)
  }
  line(1, false, -48.81, edgeX)
  line(-1, false, -48.81, -26.18)
  line(-1, false, 26.18, edgeX)
  // Behind the moon dial use a low snow-capped sill, preserving the view.
  v.b(0, 6.42, -99.4, 51.54, 0.84, 0.28, 0x824f42)
  v.b(0, 6.906, -99.4, 51.57, 0.132, 0.304, snow)
}

// Keep a continuous, fogged floor to beyond the camera's far plane. Town
// streets and foundations sit on this apron, not on the playable height map.
function outside(w: Ground) {
  const v = w.pond,
    r = seed(18179)
  v.b(0, -1.42, 0, 990, 1, 990, 0x345675)
  for (const s of [-1, 1]) {
    v.b(s * 307.5, -0.505, 0, 345, 0.91, 960, 0xd7ddf4)
    v.b(-98, -0.505, s * 290, 74, 0.91, 380, 0xd7ddf4)
    v.b(43, -0.505, s * 290, 184, 0.91, 380, 0xd7ddf4)
    for (let n = -134; n <= 134; n += 2) {
      if (Math.abs(n - centre) < half) continue
      const h = w.get(n, s * 99) + 0.22 + 0.18 * r()
      v.b(n, (h - 0.05) / 2, s * 100.61, 2, h + 0.05, 1.22, tint(snow, 0.91 + 0.1 * r()))
    }
    for (let n = -99; n <= 99; n += 2) {
      const h = w.get(s * 134, n) + 0.28 + 0.28 * r()
      v.b(s * 135.87, (h - 0.05) / 2, n, 1.74, h + 0.05, 2, tint(snow, 0.93 + 0.091 * r()))
    }
    // Layered ridges rise behind the roofs. No wall across the foreground.
    for (let j = -11; j <= 11; j++) {
      for (const eastWest of [false, true]) {
        const u = j * 19 + 6 * r(),
          valley = !eastWest && Math.abs(u - centre) < 43,
          b = s * ((valley ? 267 : 191) + r() * 38),
          h = (12 + 23 * r() + 9 * Math.sin(j * 0.69 + s)) * (valley ? 0.41 : 1) + (eastWest ? 0.39 : 0),
          x = eastWest ? b : u,
          z = eastWest ? u : b
        for (let k = 0; k < 4; k++) {
          const width = 48 - 9.6 * k
          v.b(x, (h * (k + 0.5)) / 4 - 0.22, z, width, h / 4, width * 0.94, k > 1 ? 0xd5dff9 : 0x7884ae)
        }
      }
    }
  }
}

export function buildRiver(w: Ground, clock: { value: number }) {
  outside(w)
  water(w, clock)
  banks(w)
  boundary(w)
  bridge(w, -105.4)
  bridge(w, 108.4)
}
