import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { build } from 'esbuild'
import { chromium } from 'playwright'

const dir = 'tmp/qa/terrain-audit'
const src = `
import { World } from './src/world'
import { Traveller } from './src/player'
import { prefs, newSave, tasks, dist } from './src/lore'
import { Soundscape } from './src/sounds'
import { bodyHeight, bodyRadius, soleRadius, stepHeight } from './src/contact'
const cfg={...prefs,quality:0,sound:false},s=newSave()
const w=new World(document.createElement('canvas'),s,cfg)
window.fixture={w,s,sound:new Soundscape(cfg),Traveller,tasks,dist,bodyHeight,bodyRadius,soleRadius,stepHeight}
`
const js = (await build({ stdin: { contents: src, resolveDir: process.cwd() }, bundle: true, write: false }))
  .outputFiles[0].text
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1000, height: 640 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.addScriptTag({ content: js })
  const { cases, pictures } = await page.evaluate(() => {
    const { w, s, sound, Traveller, tasks, dist, bodyHeight, bodyRadius, soleRadius, stepHeight } =
      window.fixture
    const cases = [],
      pictures = {},
      g = w.ground,
      PI = Math.PI
    const round = (n) => +n.toFixed(4)
    const check = (condition, message) => {
      if (!condition) throw Error(message)
    }
    const hint = [0, -1, -1, 0]
    check(bodyRadius === 0.75 && bodyHeight === 2.34 && soleRadius === 0.18, 'Unexpected player dimensions')

    // Start each independent case once. All subsequent movement goes through
    // Traveller.update, including any recovery and the entire guided walk.
    function test(group, name, i, x, z, action, sprint = false, dt = 1 / 120) {
      Object.assign(s, { i, route: i >= 7 ? hint : [], draftPath: i >= 18 ? hint : [] })
      const row = { group, name, i, sprint, dt, notes: [] }
      cases.push(row)
      const p = new Traveller(
        w,
        sound,
        (msg) => row.notes.push(msg),
        () => {},
      )
      const point = () => p.here.map(round)
      p.teleport([x, g.at(x, z), z], 0, false)
      row.start = point()
      const stable = () =>
        p.grounded &&
        Math.abs(p.p.y - g.at(p.p.x, p.p.z, soleRadius, false, p.p.y)) < 0.01 &&
        !g.contacts.climbing &&
        p.p.y >= -0.18
      function walk(yaw, seconds, expectFall = false, strafe = false) {
        row.yaw = strafe ? yaw - PI / 2 : yaw
        row.seconds = seconds
        p.yaw = row.yaw
        row.input = strafe ? 'KeyD' : 'KeyW'
        p.keys.add(row.input)
        if (sprint) p.keys.add('ShiftLeft')
        let airborne = false
        for (let j = 0; j < Math.round(seconds / dt); j++) {
          const y = p.p.y,
            safe = p.lastSafe
          p.update(dt)
          if (!p.grounded) airborne = true
          if (expectFall && p.lost && !row.rescue) {
            row.rescue = point()
            row.expected = safe.map(round)
            check(
              dist(p.p.x, p.p.z, safe[0], safe[2]) < 0.01 && Math.abs(p.p.y - safe[1]) < 0.01,
              'Missed the last safe position',
            )
          }
          if (!expectFall)
            check(p.grounded && !p.lost && Math.abs(p.p.y - y) <= 0.499, 'Unexpected drop or step')
        }
        p.resetKeys()
        row.contact = point()
        check(stable(), 'Did not finish on solid ground')
        if (expectFall) {
          check(
            airborne && row.rescue && row.notes.length === 1 && row.notes[0].includes('接住'),
            'Expected exactly one recovery',
          )
        } else check(!row.notes.length, 'Unexpected movement warning')
      }
      function guide(goal = tasks[i].at, radius = tasks[i].r) {
        const before = row.notes.length,
          close = p.near(goal, 1.41)
        row.goal = goal
        row.radius = radius
        check(stable() && p.navigate(goal), 'F rejected this starting point')
        let ticks = 0
        while (p.onRoute && ticks * dt < 90) {
          p.update(dt)
          ticks++
          check(p.p.y >= -0.18 && p.grounded, 'Guide left solid ground')
        }
        row.guidedSeconds = round(ticks * dt)
        check(!p.onRoute && stable() && p.near(goal, radius), 'Guide did not reach interaction range')
        check(row.notes.length === before || (close && ticks === 0), 'Guide triggered a warning or rescue')
      }
      try {
        check(dist(p.p.x, p.p.z, x, z) < 0.001 && stable(), 'Invalid spawn')
        action({ p, row, walk, guide, point, stable })
        row.ok = true
      } catch (e) {
        row.ok = false
        row.error = String(e)
      }
      row.end = point()
    }

    // Walk into inside corners, release the controls, then press F. Headings
    // are multiples of pi/4. Include the longest substep in a capped frame.
    const corners = [
      ['silver north', 6, 30, 45, 3],
      ['silver south', 6, 30, 53, 1],
      ['book left', 8, 72, 39, 3],
      ['book right', 8, 86, 39, -3],
      ['sill left', 20, -8, -72, 1],
      ['sill right', 20, 8, -72, -1],
      ['radio south', 10, 102, -42, -1],
      ['radio north', 10, 102, -54, -3],
      ['post right', 1, -97.3, 26.6, -1],
      ['post left', 1, -102.7, 26.6, 1],
      ['waterfall', 3, -24, 44, 1],
      ['sugar', 4, 0, 45.8, 1],
    ]
    const falls = [
      ['river', 1, -64, 30, 2, 2.3],
      ['book bridge', 7, 51, 49, 2, 3.3],
      ['first slates', 12, 25, -38, -2, 3.67],
      ['second slates', 13, 17, -38, -2, 3.67],
      ['sea edge', 14, 9, -38, 0, 2.6],
      ['leaf bridge', 18, -47, 36.5, -2, 3.7],
      ['leaf return', 19, -65, 36.5, 2, 4.5],
    ]
    for (const dt of [1 / 120, 1 / 90, 1 / 144, 0.097 / 9])
      for (const sprint of [false, true]) {
        for (const [name, i, x, z, angle] of corners) {
          test(
            'corners',
            name,
            i,
            x,
            z,
            ({ p, row, walk, guide, point }) => {
              walk((angle * PI) / 4, 1.24)
              for (let j = 0; j < Math.round(1 / dt); j++) p.update(dt)
              row.contact = point()
              check(!row.notes.length && !p.lost, 'Unexpected rescue before F')
              guide()
            },
            sprint,
            dt,
          )
        }
        for (const [name, i, x, z, angle, seconds] of falls) {
          test(
            'falls',
            name,
            i,
            x,
            z,
            ({ walk, guide }) => {
              walk((angle * PI) / 4, seconds, true)
              guide()
            },
            sprint,
            dt,
          )
        }
      }

    // The stop distance guards both against passing through a solid and
    // against adding a much wider invisible wall around it.
    // The last column is the first blocking surface in world X or Z, not
    // the destination of the player. For tilted bricks it is the projected
    // edge in the outfit's vertical band, 0.498..2.34 m above the soles.
    // The rotated sign's gilt trim is 0.33 m deep along its local normal.
    const trim = (bodyRadius + 0.165) / Math.cos(0.33) - bodyRadius
    const cup = 9.45 + 4.06 * Math.sin(2 * 0.105)
    // Project the slanted root and crystal onto the travel axis. The
    // tangent points below come from clipping their rendered boxes to the
    // body band. Their sideways offset shortens the radius along travel.
    const inset = (offset) => bodyRadius - Math.sqrt(bodyRadius ** 2 - offset ** 2)
    const solids = [
      ['pencil', 21, 109, 0, 2, 111.0954],
      ['window east', 21, 22, -98, 2, 26 - 2.3],
      ['window west', 21, -22, -98, -2, -26 + 2.3],
      ['sail', 19, -41, 23, 0, 18.5 + 0.53],
      ['sail reverse', 19, -41, 14, 4, 18.5 - 0.53],
      ['sail west', 19, -44, 18.5, 2, -41 - 0.53],
      ['sail east', 19, -38, 18.5, -2, -41 + 0.53],
      ['book mast', 9, 73, 14, 0, 11 + 0.53],
      ['book mast reverse', 9, 73, 8, 4, 11 - 0.53],
      ['book mast west across trim', 9, 70.05, 11, 2, 73 - 0.53],
      ['book mast east', 9, 76, 11, -2, 73 + 0.53],
      ['signpost', 1, -94.47, 35.37, 0, 32.37 + trim],
      ['crystal', 21, 53, -78, 0, -83.09113 - inset(0.12345)],
      ['flag', 10, 93, -46, 0, -49 + 0.06],
      ['greenhouse', 21, 29, 8, 2, 31 - 0.355 / 2],
      // The gold band on the cup is a series of 0.53 m parallel strips.
      ['teacup', 3, -12, 43, 0, 27 - cup + 39 * 0.53],
      ['teacup reverse', 3, -12, 14, 4, 27 - cup],
      ['tree root', 1, -102.02, -2, 4, 1.3817 + inset(0.13781)],
      ['reading lamp', 1, -117, -14, 4, -4 - 8],
      ['reading lamp reverse', 1, -117, 7, 0, -4 + 8],
      ['post parcel', 1, -95.2, 21.3, 4, 24.61406 - 0.73],
      // This old approach now grazes the adjacent hedge before the post.
      ['post hedge', 1, -96.79, 31.3, 0, 30.64 + 0.739 / 2 - inset(0.734)],
      ['post lantern', 1, -96.79, 27, 4, 29.14 - 0.395 * 0.64],
      ['sill lamp', 20, 6.97, -61, 0, -64.34 + 0.345],
      ['sill lamp left', 20, -6.97, -61, 0, -64.34 + 0.345],
      ['switch front', 10, 79, -43, 0, -47.61 + 1.81],
      ['switch east', 10, 83, -47.61, -2, 79 + 2.35],
      ['switch west', 10, 74, -47.61, 2, 79 - 2.35],
      ['switch pressed', 11, 79, -43, 0, -47.61 + 1.81],
      ['radio landing lamp', 10, 96.96, -47, 0, -49.7 + 0.22 * 0.97],
      ['radio landing reverse', 10, 96.96, -52.7, 4, -49.7 - 0.22 * 0.97],
      ['boat north', 21, -79, 86, 4, 91.16 - 1.341 - 0.09],
      ['boat south', 21, -79, 97, 0, 91.16 + 1.341 + 0.09],
      ['boat west', 21, -82.77, 91, 2, -79 - 2.52],
      ['boat east', 21, -75.23, 91, -2, -79 + 2.52],
    ]
    for (const side of [-1, 1]) {
      const angle = side < 0 ? 0 : 4
      const rim = 0.395
      solids.push(
        ['book lamp ' + side, 8, 79, 43.025, 2 * side, 79 + side * (5.594 - rim * 0.84)],
        ['book lamp upper ' + side, 8, 79, 39.125, 2 * side, 79 + side * (5.594 - rim * 0.84)],
        ['radio stair lamp ' + side, 10, 98.89, -48, angle, -48 + side * (5.418 - rim * 0.71)],
        ['radio stairs ' + side, 10, 101, -48 + side * 6, 4 - angle, -48 + side * 3.95],
        ['sill lamp side ' + side, 20, 0, -64.34, side * 2, side * (7.26 - 0.365 * 0.85)],
      )
      for (const x of [-67, -43])
        solids.push(['pier ' + x + '/' + side, 1, x, 36, angle, 36 + side * (3.36 - 0.22)])
    }
    for (const [name, i, x, z, angle, face] of solids)
      for (const sprint of [false, true]) {
        test(
          'solids',
          name,
          i,
          x,
          z,
          ({ p, row, walk }) => {
            const yaw = (angle * PI) / 4
            const metres = Math.abs(face - (Math.abs(angle) === 2 ? x : z)) - bodyRadius
            walk(yaw, 3, false, sprint && Math.abs(angle) === 2)
            row.metres = round(dist(x, z, p.p.x, p.p.z))
            row.expected = round(metres)
            row.face = round(face)
            check(
              Math.abs(row.metres - metres) < 0.025 && Math.hypot(p.vx, p.vz) < 0.02,
              'Incorrect collision distance',
            )
            const blocked = (offset) =>
              g.contacts.intersects(
                p.p.x + offset * Math.sin(yaw),
                p.p.z - offset * Math.cos(yaw),
                bodyRadius,
                p.p.y + stepHeight,
                p.p.y + bodyHeight - 0.0001,
                s,
              )
            check(!blocked(0) && blocked(0.025), 'Body clips obstacle or stopped short of its face')
          },
          sprint,
        )
      }
    // The plinth is too high to walk onto. Jump onto the cap, both before
    // and after activation, from the front and from either flank.
    for (const i of [10, 11])
      for (const [name, x, z, angle] of [
        ['front', 79, -45, 0],
        ['west', 75.85, -47.61, PI / 2],
        ['east', 82.15, -47.61, -PI / 2],
      ]) {
        test('switch', name, i, x, z, ({ p, row, stable }) => {
          check(Math.abs(p.p.y - 9) < 0.001, 'Switch approach above the deck')
          p.yaw = angle
          p.keys.add('KeyW')
          p.jump()
          for (let j = 0; j < 150; j++) {
            p.update(1 / 120)
            if (j === 85) p.resetKeys()
            if (j === 45) check(!p.grounded && p.p.y > 10.2, 'Jump did not clear the cap')
          }
          row.expected = i === 10 ? 10.162 : 10.042
          check(!row.notes.length && !p.lost && stable(), 'Unstable switch landing')
          check(Math.abs(p.p.y - row.expected) < 0.001, 'Wrong cap height')
          check(Math.abs(p.p.x - 79) < 1.445 && Math.abs(p.p.z + 47.61) < 0.98, 'Missed the cap')
        })
      }
    for (const [name, i, x, z, goal, radius] of [
      ['post echo', 1, -100, 25.01, [-100, 0, 3], 3.6],
      ['stump to ferry', 1, -100, 3, [-64, 0, 36], 3.4],
      ['pencil', 21, 110.34, 0, [118, 0, 0], 1.75],
      ['radio', 10, 79, -45.04, [92, 9, -49], 2.42],
      ['sail', 19, -41, 17.19, [-41, 0.26, 23], 3.3],
      ['cup', 3, -12, 15.95, [1, 0, 48], 2.7],
      ['window', 20, 22.94, -98, [0, 6, -86], 3.4],
      ['lamp', 1, -117, -12.76, [-64, 0, 36], 3.4],
      ['crystal', 21, 53, -82.35, [54, 0, -78], 1.75],
    ])
      test('detours', name, i, x, z, ({ guide }) => guide(goal, radius))

    function lane(group, name, i, from, to, sprint) {
      const [x, y, z] = from,
        [u, h, v] = to
      test(
        group,
        name,
        i,
        x,
        z,
        ({ p, row, walk }) => {
          row.goal = to
          check(Math.abs(p.p.y - y) < 0.45, 'Wrong lane start height')
          walk(Math.atan2(u - x, z - v), dist(x, z, u, v) / (sprint ? 6.1 : 3.69) + 0.05)
          check(dist(u, v, p.p.x, p.p.z) < 0.18 && Math.abs(p.p.y - h) < 0.45, 'Lane blocked or wrong height')
        },
        sprint,
      )
    }
    for (const [name, i, from, to] of [
      ['behind tree', 1, [-100, 0, -2], [-100, 0, 3]],
      ['snow terrace below fir', 1, [-119.84, 0, -41.91], [-112.92, 0.48, -42.58]],
      ['north bank approach', 2, [-40.75, 0.48, -89.1], [-40.75, 0.72, -85]],
      ['book corner lamp', 2, [83.1, 0, 71], [83.1, 0, 77]],
      ['east library', 2, [91.75, 0, 58], [91.75, 0, 1]],
      ['east spines', 2, [90.1, 0, 30], [90.1, 0, 1]],
      ['east footpath', 2, [88, 0, 33.5], [109, 0, 33.5]],
      ['west library', 2, [39.25, 0, 40], [39.25, 0, 17]],
      ['west footpath', 2, [52.2, 0, 29], [52.2, 0, 4]],
      ['crystal east entry', 2, [60.36, 0, -81], [54.4, 0, -78.72]],
      ['beside mast east', 19, [-39.65, 0.26, 23], [-39.65, 0, 17]],
      ['beside mast west', 19, [-42.35, 0.26, 23], [-42.35, 0, 17]],
      ['between pencils', 21, [109, 0, 1.6], [122.5, 0, 1.6]],
      ['between flags', 10, [92, 9, -46], [92, 9, -51]],
      ['greenhouse gate', 21, [36, 0, -2], [36, 0, 19]],
      // The two kerb lights leave 4 - 2 * (0.395 * 0.74 + 0.75) metres
      // for the player centre. Stay a centimetre inside either limit.
      ['greenhouse west', 21, [35.06, 0, 0], [35.06, 0, 17]],
      ['greenhouse east', 21, [36.94, 0, 0], [36.94, 0, 17]],
      ['port west', 21, [-82.77, 0, 86.3], [-82.77, 0, 96.1]],
      ['port east', 21, [-75.23, 0, 86.3], [-75.23, 0, 96.1]],
      ['tent west', 21, [-34.61, 0, -79], [-34.61, 0, -69.8]],
      ['tent east', 21, [-31.39, 0, -79], [-31.39, 0, -69.8]],
      ['window walk', 20, [0, 6, -92], [19.5, 6, -92]],
    ]) {
      lane('passages', name, i, from, to, false)
      lane('passages', name + ' reverse', i, to, from, true)
    }

    function both(name, i, from, to) {
      lane('outbound', name, i, from, to, true)
      lane('return', name, i, to, from, false)
    }
    for (const x of [74.64, 74.8, 75.28, 76.14, 79, 82.72, 83.2, 83.36])
      both('book ' + x, 8, [x, 6, 49], [x, 18, 12])
    // The lower approach crosses a snow bank. Compare its elevation to the
    // underlying terrain separately from the raised steps and moon plate.
    for (const x of [-6.15, -5.6, -4, 0, 4, 5.6, 6.15])
      both('sill ' + x, 20, [x, g.get(x, -58), -58], [x, 6, -83])
    // The landing light is at (96.96, -49.7). Its two sides are separate
    // lanes. Check the actual edges of the treads up to the last flight too.
    for (const z of [-51.52, -51.2, -50.71, -48.69, -48, -46, -44.8, -44.48])
      both('radio ' + z, 10, [118, 0, z], [94, 9, z])
    for (const z of [-52.02, -51.95, -49.7, -44.05, -43.98])
      both('radio edge ' + z, 10, [118, 0, z], [100.52, 8.1, z])
    for (const z of [46.67, 46.8, 47, 48, 49, 50, 51, 51.32])
      both('spoon ' + z, 6, [1, 0.31, z], [36.75, 6.2, z])
    for (const z of [-35.31, -35.48, -36, -38, -39.4, -40.6, -40.69])
      both('sea ' + z, 14, [25, 0.12, z], [-14, 0.12, z])
    for (const z of [-35.2, -35.29, -40.71, -40.8])
      for (const side of [-1, 1])
        test(
          'seaOutside',
          'sea ' + z + '/' + side,
          14,
          side < 0 ? -14 : 25,
          z,
          ({ walk }) => walk((-side * PI) / 2, 3, true),
          true,
        )

    // Check the actual rendered pier geometry. Keep the six player views for
    // visual inspection alongside the numerical checks.
    const boxes = []
    for (const o of w.root.children)
      if (o.isInstancedMesh) {
        const e = o.instanceMatrix.array
        for (let j = 0; j < e.length; j += 16) {
          const x = e[j + 12],
            y = e[j + 13],
            z = e[j + 14]
          if (x > -77 && x < -41 && z > 31 && z < 40)
            boxes.push({ x, y, z, h: e[j + 5], dy: e[j + 9], dz: e[j + 10] })
        }
      }
    for (const x of [-67, -43])
      for (const z of [32.64, 39.36]) {
        const near = boxes.filter((b) => dist(x, z, b.x, b.z) < 0.01)
        const pole = near.some((b) => b.y - b.h / 2 <= 0.01 && b.y + b.h / 2 >= 3.5)
        const lamp = near.some((b) => b.y - b.h / 2 <= 3.51 && b.y + b.h / 2 >= 4.33)
        const cable = boxes.some(
          (b) =>
            Math.abs(b.dz) > 0.3 &&
            [-0.5, 0.5].some(
              (t) => dist(x, z, b.x, b.z + t * b.dz) < 0.01 && Math.abs(b.y + t * b.dy - 4.4) < 0.01,
            ),
        )
        cases.push({
          group: 'fixtures',
          name: 'pier lamp',
          x,
          z,
          pole,
          lamp,
          cable,
          ok: pole && lamp && cable,
        })
      }
    const sign = boxes.some((b) => dist(b.x, b.z, -75, 31.9) < 0.01 && Math.abs(b.h - 1.9) < 0.01)
    cases.push({
      group: 'fixtures',
      name: 'pier sign',
      ok: sign && g.at(-75, 31.9) > 2 && g.at(-69, 33.7) < 0.5,
    })
    for (const [name, i, x, z, yaw] of [
      ['far', 1, -77, 36, PI / 2],
      ['sign', 1, -78, 33.5, PI / 2 - 0.52],
      ['west', 1, -70, 36, PI / 2],
      ['near', 1, -65.13, 36, PI / 2],
      ['east', 18, -42, 36, -PI / 2],
      ['follow', 19, -65, 36, PI / 2],
    ])
      test('pier', name, i, x, z, ({ p, guide }) => {
        w.invalidate()
        p.yaw = yaw
        w.hero.base.rotation.y = PI - yaw
        p.pitch = 0.204
        p.draw(2, 0.016)
        w.draw(2, 0.016, w.night, false, true)
        pictures[name] = w.renderer.domElement.toDataURL('image/jpeg', 0.91).split(',')[1]
        guide()
      })
    return { cases, pictures }
  })
  const totals = {
    corners: 96,
    falls: 56,
    solids: 98,
    switch: 6,
    detours: 9,
    passages: 44,
    outbound: 43,
    return: 43,
    seaOutside: 8,
    fixtures: 5,
    pier: 6,
  }
  const failed = cases.filter((c) => !c.ok)
  const counts = Object.fromEntries(
    Object.keys(totals).map((group) => [group, cases.filter((c) => c.group === group).length]),
  )
  await fs.mkdir(dir, { recursive: true })
  for (const [key, data] of Object.entries(pictures))
    await fs.writeFile(dir + '/terrain-pier-' + key + '.jpg', Buffer.from(data, 'base64'))
  const summary = {
    engine: browser.version(),
    total: cases.length,
    passed: cases.length - failed.length,
    counts,
    failed,
    errors,
    cases,
  }
  await fs.writeFile(dir + '/terrain.json', JSON.stringify(summary, null, 2))
  console.log('Terrain', cases.length - failed.length, '/', cases.length, counts)
  if (failed.length) console.error(failed.slice(0, 5))
  assert.deepEqual(errors, [])
  assert.deepEqual(counts, totals)
  assert.equal(failed.length, 0, 'Terrain regression. See ' + dir + '/terrain.json')
  assert.equal(Object.keys(pictures).length, 6)
} finally {
  await browser.close()
}
