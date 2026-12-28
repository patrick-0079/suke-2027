import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { build } from 'esbuild'
import { chromium } from 'playwright'

const dir = 'tmp/qa/terrain-audit'
const src = `
import { World } from './src/world'
import { Traveller, journeys } from './src/player'
import { Soundscape } from './src/sounds'
import { prefs, newSave, safePoints, tasks, delta, dist } from './src/lore'
const cfg={...prefs,sound:false,quality:0,assist:false}
const s=newSave(),w=new World(document.createElement('canvas'),s,cfg)
window.fixture={w,s,sound:new Soundscape(cfg),Traveller,journeys,newSave,safePoints,tasks,delta,dist}
`
const js = (await build({ stdin: { contents: src, resolveDir: process.cwd() }, bundle: true, write: false }))
  .outputFiles[0].text
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const page = await browser.newPage({ offline: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.addScriptTag({ content: js })
  const report = await page.evaluate(() => {
    const { w, s, sound, Traveller, journeys, newSave, safePoints, tasks, delta, dist } = window.fixture
    const round = (n) => +n.toFixed(3)
    const result = { runs: [], abilities: [], failures: [] }

    // Follow the paving, spoon, leaf centres, red carpet and floating slates.
    // These are steering landmarks. Only keyboard inputs move the courier.
    function route(book, bridge) {
      const leaves = book.map((row, j) => [53 + (j + 1) * 2.25, 49 + row * 2.5])
      const gap = [[-49, 36], ...bridge.map((row, j) => [-49 - (j + 1) * 1.5, 36 + row * 1.6])]
      const water = [
        [-12, 48],
        [0.5, 48.6],
      ]
      return [
        [[-100, 25.7]],
        [
          [-100, 32],
          [-95, 35],
          [-86, 33],
          [-73, 36],
          [-65, 36],
        ],
        [
          [-38, 36],
          [-30, 42],
          [-22, 44.4],
        ],
        water,
        [
          [-12, 48],
          [-22, 44.4],
        ],
        water,
        [
          [4, 49],
          [32, 49],
          [51, 49],
        ],
        [[53, 49], ...leaves, [68.5, 49]],
        [
          [79, 49],
          [79, 44],
          [79, 12],
        ],
        [[79, 6.7]],
        [[79, -45]],
        [[26, -38]],
        [[17, -38]],
        [[9, -38]],
        [[-2, -38]],
        [[-14, -38]],
        [[-43, 38]],
        [[-47, 36]],
        [...gap, [-65, 36]],
        [...gap.slice().reverse(), [-41, 36], [-41, 23.2]],
        [[0, -86]],
      ]
    }

    function campaign(fps, sprint, book, bridge) {
      Object.assign(s, newSave())
      const run = { fps, sprint, book, bridge, stages: [], rides: [], notes: [] }
      result.runs.push(run)
      const frame = 1 / fps,
        steps = Math.ceil(frame * 90),
        dt = frame / steps
      const check = (condition, why) => {
        if (!condition) throw Error(why)
      }
      const p = new Traveller(
        w,
        sound,
        (msg) => run.notes.push(msg),
        (id) => {
          const { level, end } = journeys[id]
          // Match Game.land only after the actual timed flight reaches its destination.
          const drift = dist(p.p.x, p.p.z, end[0], end[2])
          check(
            level === s.i + 1 && drift < 0.75 && Math.abs(p.p.y - end[1]) < 0.01,
            'Flight ended off course',
          )
          run.rides.push({ id, drift: round(drift), rings: id === 'glide' ? p.passed : undefined })
          s.i = level
          p.teleport(end)
        },
      )
      const point = () => p.here.map(round)
      p.navigate = () => {
        throw Error('Unexpected automatic navigation')
      }
      p.teleport(safePoints[0], 0, false)
      const flights = { 1: 'fold', 9: 'glide', 10: 'wire', 15: 'wind', 19: 'lift' }
      let leg, target
      function tick() {
        for (let n = 0; n < steps; n++) {
          const { x, y, z } = p.p
          p.update(dt)
          const distance = dist(x, z, p.p.x, p.p.z)
          check(!p.onRoute && !p.lost && p.grounded, 'Fell, lost footing or used automatic navigation')
          check(distance <= 6.11 * dt && Math.abs(y - p.p.y) <= 0.499, 'Unexpected position change')
          leg.metres += distance
          leg.seconds += dt
        }
      }
      function walk([x, z]) {
        target = [x, z]
        const left = () => dist(x, z, p.p.x, p.p.z)
        const offset = () => delta(p.yaw, Math.atan2(x - p.p.x, p.p.z - z))
        const turn = () => (offset() > 0 ? 'ArrowRight' : 'ArrowLeft')
        const until = leg.seconds + 2
        while (Math.abs(offset()) > 1.08 * frame) {
          check(leg.seconds < until, 'Turn timed out')
          const key = turn()
          p.keys.add(key)
          tick()
          p.keys.delete(key)
        }
        const deadline = leg.seconds + left() / 2.7 + 1
        p.keys.add('KeyW')
        if (sprint) p.keys.add('ShiftLeft')
        // Allow for coasting after the key is released. Recheck heading only
        // when the next landmark falls visibly to one side.
        while (left() > (sprint ? 0.34 : 0.21)) {
          check(leg.seconds < deadline, 'Blocked before reaching landmark')
          const key = turn()
          if (left() > 0.65 && Math.abs(offset()) > Math.max(0.045, frame * 1.25)) p.keys.add(key)
          tick()
          p.keys.delete(key)
        }
        p.keys.clear()
        for (let j = 0; j < Math.ceil(0.26 * fps); j++) tick()
        check(left() < 0.5, 'Overshot landmark')
        leg.stops.push(point())
      }
      try {
        for (const [i, points] of route(book, bridge).entries()) {
          const q = tasks[i]
          check(s.i === i, 'Unexpected chapter')
          leg = { i, name: q.name, from: point(), stops: [], metres: 0, seconds: 0, water: p.water }
          run.stages.push(leg)
          check(p.water === [3, 5, 17].includes(i), 'Incorrect water state')
          points.forEach(walk)
          leg.metres = round(leg.metres)
          leg.seconds = round(leg.seconds)
          check(p.near(q.at, q.r), 'Outside interaction range')
          if (i === 20) break
          // Simulate the completed dialogue/puzzle only after reaching its trigger.
          if (i === 6) s.route = book
          if (i === 17) {
            s.heard = true
            s.draftPath = bridge
          }
          if (flights[i]) {
            p.begin(flights[i])
            const cap = Math.ceil((journeys[flights[i]].length + 0.1) / dt)
            for (let k = 0; k < cap && p.ride; k++) p.update(dt)
            check(!p.ride && p.grounded, 'Flight did not land')
          } else {
            s.i++
            p.lastSafe = safePoints[s.i]
          }
        }
        check(run.rides.length === 5 && run.stages.length === 21, 'Incomplete trip')
      } catch (e) {
        result.failures.push({ fps, sprint, i: s.i, at: point(), target, error: String(e), notes: run.notes })
      }
    }

    const hint = [0, -1, -1, 0]
    campaign(60, false, hint, hint)
    campaign(30, true, [-1, -2, -1, 0], [1, 0, -1, 0])
    campaign(15, true, [1, 1, 1, 0], [-1, 0, 1, 0])
    campaign(144, false, [-1, -1, 0, 0], [1, 1, 1, 0])

    // Isolated input probes on the same level paving, plus a sea crossing.
    function probe(name, i, jump, { sprint = false, bonus = false, sea = false } = {}) {
      Object.assign(s, newSave(), { i, bonus })
      const notes = []
      const p = new Traveller(
        w,
        sound,
        (msg) => notes.push(msg),
        () => {},
      )
      p.bonus = bonus
      const [x, y, z] = sea ? [17, 0.45, -38] : safePoints[0]
      p.teleport([x, y, z], sea ? -Math.PI / 2 : Math.PI / 2, false)
      p.keys.add('KeyW')
      if (sprint) p.keys.add('ShiftLeft')
      if (jump) p.jump()
      let peak = 0,
        airtime = 0,
        glide = 0,
        speed = 0
      for (let k = 0; k < 240; k++) {
        if (jump === 'tap' && k === 12) p.jumping = false
        p.update(1 / 120)
        peak = Math.max(peak, p.p.y - y)
        speed = Math.max(speed, Math.hypot(p.vx, p.vz))
        if (!p.grounded) airtime++
        if (p.gliding) glide++
      }
      const sample = {
        name,
        i,
        peak: round(peak),
        air: round(airtime / 120),
        glide: round(glide / 120),
        speed: round(speed),
        metres: round(dist(x, z, p.p.x, p.p.z)),
        notes,
      }
      result.abilities.push(sample)
      const wet = [3, 5, 17].includes(i) || bonus,
        launch = jump && !wet
      const spread = launch && jump === 'hold' && i >= 9 && !sea
      const walkingSpeed = wet ? (sprint ? 4.22 : 3.08) : sprint ? 6.1 : 3.69
      const expected = spread ? 6.86 : walkingSpeed
      // Account for walking before the leaves open and after touchdown.
      const travel = walkingSpeed * (2 - sample.glide) + expected * sample.glide
      if (
        !p.grounded ||
        p.lost ||
        Math.abs(speed - expected) > 0.05 ||
        Math.abs(sample.metres - travel) > 0.8 ||
        (launch ? peak < 1.3 || peak > 1.6 || airtime < 95 : peak > 0.001 || airtime) ||
        (spread ? glide < 80 : glide) ||
        (wet && jump && !notes.some((m) => m.includes('露水')))
      ) {
        result.failures.push(sample)
      }
    }
    probe('walk', 0)
    probe('sprint', 0, null, { sprint: true })
    probe('jump before unlock', 8, 'hold')
    probe('jump and release', 9, 'tap')
    probe('jump and glide', 9, 'hold')
    probe('sea suppresses glide', 14, 'hold', { sea: true })
    for (const i of [3, 5, 17]) probe('carry dew', i, 'hold', { sprint: i === 5 })
    probe('extra dew', 21, 'hold', { bonus: true })
    return result
  })
  await fs.mkdir(dir, { recursive: true })
  await fs.writeFile(dir + '/walking.json', JSON.stringify({ ...report, errors }, null, 2))
  for (const r of report.runs)
    console.log(
      r.fps,
      'fps',
      r.sprint ? 'sprint' : 'walk',
      r.stages.length,
      'stages,',
      r.rides.length,
      'rides',
    )
  console.log(report.abilities.length, 'movement probes')
  assert.deepEqual(errors, [])
  assert.deepEqual(report.failures, [])
} finally {
  await browser.close()
}
