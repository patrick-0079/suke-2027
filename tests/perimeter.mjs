import { run, saveKey, assert, fs, prod, prefsKey } from './lib.mjs'
import { createHash } from 'node:crypto'
// Disposable, offline player context. Make the checkpoints by relocating a
// fresh test save; screenshots and walks use only the shipped controls.
await run('1.0.3/views-check', async ({ page, go, save, note, shot, loc, key, click, pause }) => {
  const hash = createHash('sha256')
    .update(await fs.readFile(prod))
    .digest('hex')
  await go(prod)
  await click('play')
  await loc('#hud').waitFor()
  await key('Escape')
  const base = await save()
  await click('title')
  const visit = async (id, x, y, z, yaw, w = 2552, h = 1240) => {
    await page.setViewportSize({ width: w, height: h })
    await page.evaluate(
      ([key, pkey, data]) => {
        for (let k of [key, key + '_checkpoint']) localStorage.setItem(k, JSON.stringify(data))
        const prefs = JSON.parse(localStorage.getItem(pkey))
        Object.assign(prefs, { quality: 2, autoQuality: false })
        localStorage.setItem(pkey, JSON.stringify(prefs))
      },
      [saveKey, prefsKey, { ...base, i: 0, at: [x, y, z], stars: 1, yaw }],
    )
    await page.reload()
    await click('play')
    await loc('#hud').waitFor()
    await pause(550)
    assert.equal(await page.evaluate(() => typeof window.adventure), 'undefined')
    const s = await save()
    assert.equal(s.stars, 1)
    assert.equal(s.i, 0)
    const box = await loc('#scene').evaluate((c) => [c.width, c.height])
    assert.deepEqual(box, [w, h])
    const action = await page.evaluate(() => {
      const ids = ['mission', 'topright', 'act', 'route', 'pin', 'legend']
      return ids
        .map((id) => document.getElementById(id))
        .filter((e) => e.offsetWidth)
        .map((e) => {
          const r = e.getBoundingClientRect()
          const x = (r.left + r.right) / 2,
            y = (r.bottom + r.top) / 2
          return [e.id, e.contains(document.elementFromPoint(x, y))]
        })
    })
    for (const [k, v] of action) if (!['legend', 'pin'].includes(k)) assert(v, k)
    note(id, { hash, box, action, at: s.at, fixture: [x, y, z] })
    return s
  }
  const hold = async (keys, ms) => {
    for (const k of keys) await page.keyboard.down(k)
    await pause(ms)
    for (const k of [...keys].reverse()) await page.keyboard.up(k)
  }
  const steep = async (id) => {
    await hold(['ArrowDown'], 860)
    await shot(id, 290)
  }
  const finish = async (n, where) => {
    await key('Escape')
    await loc('.layer-pause').waitFor()
    const s = await save()
    assert.equal(s.i, 0)
    assert.equal(s.stars, 1)
    assert(where(s.at), n + ' ' + s.at.join(' '))
    note(n + ' stops', s.at)
    await click('title')
  }
  const north = await visit('雪村', -92.3, 0, -98.28, -0.04)
  assert(Math.abs(north.at[0] + 92.3) < 0.15)
  await shot('01-street')
  await hold(['Shift', 'w'], 820)
  await steep('02-street-edge')
  await finish('北街', ([x, y, z]) => Math.abs(x + 92.3) < 0.35 && z <= -98.3 && z >= -99.33 && y >= -0.1)
  const bank = await visit('河岸', -61.46, 0.24, -82, 1.82)
  assert(Math.abs(bank.at[0] + 61.46) < 0.02)
  await steep('03-bank')
  // Release on rescue, before continued forward input can carry us back onto the ice.
  await page.keyboard.down('w')
  try {
    await page.waitForFunction(
      () => document.querySelector('#notice').textContent.includes('折页接住'),
      null,
      {
        timeout: 4500,
      },
    )
  } finally {
    await page.keyboard.up('w')
  }
  await shot('04-back-on-bank')
  // A safe step can straddle the seam between the ice ledge and snow.
  // Check the support of the 18 cm sole, then actually walk back up the bank.
  await key('Escape')
  const [rx, ry, rz] = (await save()).at
  note('救援落脚点', [rx, ry, rz])
  assert(rx - 0.18 <= -61 && rx >= -61.47 && Math.abs(rz + 82) < 0.3 && ry >= -0.123)
  await click('close')
  await hold(['s'], 370)
  await shot('04-walk-up-bank')
  await finish(
    '跌入星灯河',
    ([x, y, z]) => x < rx - 0.5 && x <= -61.2 && x >= -63 && Math.abs(z + 82) < 1 && y >= -0.01,
  )
  await visit('纸翼', -66, 0, 36, Math.PI / 2, 1549, 1047)
  await hold(['ArrowDown'], 590)
  await hold(['Shift', 'w'], 1310)
  await shot('05-plane-stop')
  await key('Escape')
  const [px, py, pz] = (await save()).at
  // The rear crease is 2.14 m behind the pivot. The body must stop
  // against it before the feet can enter the paper, even while sprinting.
  const gap = -60.35 - 2.14 - px
  note('纸翼后缘净距', { px, py, pz, gap })
  assert(gap >= 0.749 && gap < 0.81 && Math.abs(pz - 36) < 0.01 && py < 0.21)
  await click('close')
  await hold(['w', 'Space'], 594)
  await shot('06-plane-top', 865)
  await finish('登上纸翼', ([x, y, z]) => x >= -62.22 && x <= -59 && y > 0.58)
  await visit('雪坡', -66.4, 0.48, 60.1, 0, 1549, 1047)
  await shot('07-snow')
  await hold(['ArrowDown'], 230)
  await hold(['Shift', 'w'], 645)
  await key('Space')
  await shot('08-shadow', 341)
  await shot('09-shadow-ground', 720)
  await finish('跳过雪阶', ([x, y, z]) => z < 58 && z > 52 && y >= -0.1)
  for (const [n, x, z, yaw] of [
    ['NW', -133.11, -98.45, -0.83],
    ['NE', 133.38, -98, 0.87],
    ['SW', -132.65, 97.7, -2.4],
    ['SE', 133.1, 97.67, 2.32],
  ]) {
    await visit(n, x, 0, z, yaw)
    await shot(n + '-straight')
    await hold(['Shift', 'w'], 830)
    await steep(n + '-down')
    await finish(n, ([cx, y, cz]) => Math.abs(cx - x) < 3 && Math.abs(cz - z) < 3 && y >= -0.19)
  }
  assert.equal(
    createHash('sha256')
      .update(await fs.readFile(prod))
      .digest('hex'),
    hash,
  )
  note('原图尺寸检查', {
    hash,
    edge: 4,
    river: 1,
    village: 1,
    snow: 1,
    wing: 1,
  })
})
