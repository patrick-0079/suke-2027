import { prod, assert, path, fs, sharp, saveKey } from './lib.mjs'
import { createHash } from 'node:crypto'

// The caller just ran the full story on the offline release. Continue from
// that save, using only the controls available to a player.
export async function collectAll({ page, root, loc, act, click, key, pause, shot, note, save }) {
  const fingerprint = async () =>
    createHash('sha256')
      .update(await fs.readFile(prod))
      .digest('hex')
  const sha256 = await fingerprint()
  const sequence = async (...items) => {
    for (const id of items) await click(id)
  }
  const hud = () => loc('#hud').waitFor({ state: 'visible' })
  const resume = async () => {
    await key('Escape')
    await loc('.layer-pause').waitFor()
    const data = await save()
    await page.reload()
    await click('play')
    await hud()
    return data
  }
  const travel = async (j) => {
    await key('g')
    await loc('.places [data-act="mark-' + j + '"]').click()
    await click('travel-' + j)
    await hud()
  }
  const journal = async (tab, name) => {
    await key('g')
    await sequence('tab-' + tab, name)
    await pause(110)
    if (await act('reroute').isVisible()) await click('reroute')
    await hud()
  }
  const reach = async (match) => {
    await page.waitForFunction(
      (s) => {
        const el = document.getElementById('act')
        return (
          el.offsetWidth > 0 &&
          el.innerText.includes(s) &&
          !document.getElementById('route').classList.contains('active')
        )
      },
      match,
      { timeout: 65000 },
    )
    await key('e')
  }
  const before = await resume()
  assert.equal(before.i, 21)
  note('新档通关后从存档继续', [before.i, before.stamps, before.stars])
  await key('g')
  await click('openLetters')
  await loc('.letters').waitFor()
  await key('g')
  await travel(2)
  await journal(2, 'side-0')
  await reach('接一滴')
  await reach('浇醒叶凳')
  await click('ok')
  assert.equal((await save()).stamps, 1)
  note('豆点的邮票', true)
  await travel(3)
  await journal(2, 'side-1')
  await reach('再长一条')
  await sequence('root0', 'root0', 'root0', 'root0', 'join', 'ok')
  await reach('取折角')
  await click('ok')
  assert.equal((await save()).stamps, 3)
  note('麦粒的邮票', true)
  await travel(4)
  await journal(2, 'side-2')
  await reach('调整风旗')
  await sequence('vane-1', 'vane-1', 'windDone', 'ok')
  assert.equal((await save()).stamps, 7)
  await key('g')
  await click('openLeaves')
  await loc('.gems').waitFor()
  await click('tab-2')
  await shot('three')
  await key('g')
  note('蒲绒的邮票', true)
  const leaves = [
    [7, 4],
    [6, 4],
    [8, 4],
    [9, 3],
    [5, 5],
    [10, 5],
    [11, 7],
    [4, 2],
    [0, 0],
    [3, 1],
    [2, 1],
    [1, 0],
  ]
  for (const [j, from] of leaves) {
    if ((await save()).stars & (1 << j)) continue
    await travel(from)
    await journal(3, 'star-' + j)
    await page.waitForFunction(
      ([k, j]) => (JSON.parse(localStorage.getItem(k)).stars & (1 << j)) !== 0,
      [saveKey, j],
      { timeout: 70000 },
    )
    const s = await save()
    note('找到叶印 ' + (j + 1), [s.stars, ...s.at.map(Math.round)])
  }
  assert.equal((await save()).stars, 4095)
  await key('g')
  assert((await loc('.sideMap .note').first().textContent()).includes('围读'))
  await click('card')
  await loc('#cardPage').waitFor()
  await key('Escape')
  await hud()
  await key('g')
  await click('tab-3')
  await shot('twelve')
  await key('g')
  await travel(7)
  await key('p')
  await click('groupShot')
  await pause(1310)
  const pending = page.waitForEvent('download')
  await click('snap')
  const file = path.join(root, 'group.png')
  await (await pending).saveAs(file)
  const meta = await sharp(file).metadata()
  assert(meta.width >= 1920)
  await key('Escape')
  await hud()
  const day = (await save()).day
  await key('Escape')
  await click('light')
  assert.equal((await save()).day, 1 - day)
  assert.match(await loc('#chap').innerText(), day ? /清晨/ : /夜晚/)
  if (!(await loc('.layer-pause').isVisible())) await key('Escape')
  await click('light')
  assert.equal((await save()).day, day)
  assert.match(await loc('#chap').innerText(), day ? /夜晚/ : /清晨/)
  if (!(await loc('.layer-pause').isVisible())) await key('Escape')
  await sequence('letter', 'card', 'use-4')
  assert.equal((await save()).stamp, 4)
  await shot('postmark', 350)
  await key('Escape')
  await hud()
  const final = await resume()
  assert.equal((await save()).stamp, 4)
  for (const s of [final, await save()]) {
    assert.deepEqual(
      [s.i, s.stars, s.stamps, s.wish, s.signed, s.mask],
      [21, 4095, 7, before.wish, before.signed, before.mask],
    )
  }
  assert.equal(await fingerprint(), sha256)
  note('全部收集、围读合影、昼夜切换、十二盏灯邮戳和刷新续玩', {
    sha256,
    steps: 22,
    stamps: 3,
    leaves: 12,
    group: [meta.width, meta.height],
  })
}
