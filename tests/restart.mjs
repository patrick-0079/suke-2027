// Exercise browser-level persistence on a disposable profile, with no preload
// script, database writes, test build, or seed state.
import { chromium } from 'playwright'
import { fs, path, prod, saveKey, assert } from './lib.mjs'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { parseArgs } from 'node:util'
const { values } = parseArgs({ options: { previous: { type: 'string' } } })
const old = values.previous || prod
const root = path.resolve('tmp/qa/restart')
await fs.mkdir(root, { recursive: true })
const parent = await fs.realpath(root)
const tmp = await fs.mkdtemp(path.join(parent, 'cold-'))
const game = path.join(tmp, '今晚 换我们画月亮 #2027.html')
const url = pathToFileURL(game).href,
  profile = path.join(tmp, 'isolated')
const hash = async (file) =>
  createHash('sha256')
    .update(await fs.readFile(file))
    .digest('hex')
const result = {
  previous: await hash(old),
  release: await hash(prod),
  runs: [],
  external: [],
  errors: [],
  ok: false,
}
const record = () => fs.writeFile(path.join(root, 'test.json'), JSON.stringify(result, null, 2))
const navigate = async (label, callback) => {
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'msedge',
    headless: true,
    offline: true,
    viewport: { width: 1280, height: 720 },
    acceptDownloads: false,
  })
  try {
    const p = ctx.pages()[0] || (await ctx.newPage())
    p.setDefaultTimeout(32000)
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) result.external.push(r.url())
    })
    p.on('pageerror', (e) => result.errors.push(e.message))
    p.on('filechooser', () => result.errors.push('Unexpected file picker'))
    p.on('download', () => result.errors.push('Unexpected download'))
    const loc = (s) => p.locator(s),
      key = (k) => p.keyboard.press(k),
      click = (a) =>
        loc('[data-act="' + a + '"]:visible')
          .first()
          .click()
    const state = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), saveKey)
    const shot = async (name) => {
      await p.waitForTimeout(300)
      await p.screenshot({ path: path.join(root, name + '.png') })
    }
    const start = async () => {
      await click('play')
      await loc('#hud').waitFor()
      await p.waitForTimeout(270)
    }
    const use = async (name, actionKey = 'e') => {
      const b = loc('#act:visible').filter({ hasText: name })
      if (!(await b.count())) await key('f')
      await b.waitFor()
      await key(actionKey)
    }
    await p.goto(url)
    assert.equal(await p.evaluate(() => typeof window.adventure), 'undefined')
    const initial = await state()
    const heading = await loc('#startgame span').innerText()
    if (initial) assert.match(heading, initial.i === 21 ? /回到书桌/ : /继续/)
    else assert.match(heading, /背上邮包/)
    await callback({ p, loc, key, click, state, initial, start, use, shot })
    const finish = await state()
    const info = {
      label,
      heading,
      start: initial?.i ?? 0,
      end: finish.i,
      at: finish.at,
      tiles: finish.seedPath.length,
    }
    console.log(info)
    result.runs.push(info)
    await record()
    const closed = p.waitForEvent('close')
    await p.close({ runBeforeUnload: true })
    await closed
    return finish
  } finally {
    await ctx.close()
  }
}
try {
  await fs.copyFile(old, game)
  const water = await navigate(
    '取信、过河、接第一滴露水',
    async ({ start, use, click, state, shot, key, loc }) => {
      await start()
      await use('取信')
      await click('ok')
      await use('准备出发')
      await click('ok')
      await click('land')
      await loc('#hud').waitFor()
      await use('接露')
      await key('Escape')
      assert.equal((await state()).i, 3)
      await shot('01-water')
    },
  )
  await fs.copyFile(prod, game)
  const draft = await navigate(
    '浏览器重开后融糖、长两片叶',
    async ({ initial, click, key, use, state, start, loc, shot }) => {
      assert.deepEqual(initial, water)
      await click('settings')
      assert.equal(await loc('input[type=file]').count(), 0)
      assert.doesNotMatch(await loc('#overlay').innerText(), /导入|导出|存档/)
      await key('Escape')
      await start()
      await use('倾叶')
      await use('接露')
      await use('融糖')
      await click('ok')
      await use('扎根')
      await click('root1')
      await click('root0')
      assert.deepEqual((await state()).seedPath, [0, -1])
      await shot('02-draft')
    },
  )
  const middle = await navigate(
    '接完叶桥后在桥上停步',
    async ({ p, initial, key, start, click, loc, state, shot }) => {
      assert.deepEqual(initial, draft)
      await start()
      await key('e')
      assert.equal(await loc('.board .bud').count(), 2)
      await click('root1')
      await click('root2')
      await click('join')
      await loc('#hud').waitFor()
      await p.waitForTimeout(675)
      await p.keyboard.down('w')
      await p.waitForTimeout(2310)
      await p.keyboard.up('w')
      await p.waitForTimeout(430)
      await key('Escape')
      const s = await state()
      assert(s.at[0] > 53.2 && s.at[0] < 61.9 && s.at[1] >= 6)
      await shot('03-on-bridge')
    },
  )
  const bookmark = await navigate(
    '桥上重开后只按前进走到红书签',
    async ({ p, initial, key, start, loc, state, shot }) => {
      assert.deepEqual(initial, middle)
      await start()
      await shot('04-resumed')
      await p.keyboard.down('w')
      try {
        await loc('#act:visible').filter({ hasText: '拉书签' }).waitFor({ timeout: 7600 })
      } finally {
        await p.keyboard.up('w')
      }
      await key('e')
      assert.equal((await state()).i, 8)
      await shot('05-bookmark')
      // Snapshot after the interaction camera settles and flushes its yaw.
      // Its next pagehide save must match this stopped position exactly.
      await key('Escape')
      await loc('.layer-pause').waitFor()
    },
  )
  const wish = '新年的第一天，记得给自己留一盏灯。',
    signed = '小芽 🌱'
  // Keep using the same isolated browser profile and the in-game controls.
  // The following launches reach the windowsill, save without clicking the
  // draft button, close with a stroke active, and verify the sealed card.
  const written = await navigate(
    '未点保留草稿，直接在祝福框内关掉页面',
    async ({ p, initial, key, start, use, click, loc, state, shot }) => {
      assert.deepEqual(initial, bookmark)
      await start()
      const land = async () => {
        await click('land')
        await loc('#journey').waitFor({ state: 'hidden' })
      }
      await use('升帆')
      await use('起飞')
      await land()
      await use('打开电台')
      await click('ok')
      await land()
      await use('倾听', 'q')
      await use('倾听', 'q')
      await use('听声辨路')
      await click('echo-1')
      await use('取回信件')
      await use('借风回家')
      await click('ok')
      await land()
      await use('接露')
      await use('一起扎根')
      for (const n of [1, 0, 1, 2]) await click('root' + n)
      await click('hear')
      await click('join')
      await use('一起走')
      await click('ok')
      await use('调好风向')
      for (const n of [0, 0, 1, 2, 2]) await click('vane-' + n)
      await click('windDone')
      await land()
      await click('ok')
      await use('打开糖盘')
      await click('template-2')
      await loc('#signed').fill(signed)
      await loc('#print').check()
      await loc('#wish').fill(wish)
      assert(await loc('#wish').evaluate((el) => el === document.activeElement))
      const s = await state()
      assert.equal(s.i, 20)
      assert.deepEqual(s.draftLetter, { wish, signed, print: true })
      assert.notEqual(s.draft, s.mask)
      await shot('06-typing')
    },
  )
  const draftOnScreen = (loc) =>
    loc('#sugar i').evaluateAll((d) => d.map((b) => (b.classList.contains('lit') ? '1' : '0')).join(''))
  let painted
  await navigate('取回未封口的信，铺糖过程中直接关闭页面', async ({ p, initial, start, use, loc, shot }) => {
    assert.deepEqual(initial, written)
    await start()
    await use('打开糖盘')
    assert.equal(await loc('#wish').inputValue(), wish)
    assert.equal(await loc('#signed').inputValue(), signed)
    assert(await loc('#print').isChecked())
    assert.equal(await draftOnScreen(loc), written.draft)
    await shot('07-reopened')
    const at = async (id, steps = 1) => {
      const { x, y, width, height } = await loc('#dot-' + id).boundingBox()
      await p.mouse.move(x + width / 2, y + height / 2, { steps })
    }
    await at(0)
    await p.mouse.down()
    await at(2, 5)
    painted = await draftOnScreen(loc)
    assert.equal(painted, '111' + written.draft.slice(3))
    assert.notEqual(painted, written.draft)
    // No pointerup, input blur, or explicit save here. Closing the tab
    // triggers the actual browser's lifecycle events.
  })
  const sealed = await navigate(
    '查看未松开的最后一笔，封信，倒数并读回信',
    async ({ initial, start, use, loc, click, state, shot }) => {
      assert.deepEqual(initial, { ...written, draft: painted })
      await start()
      await use('打开糖盘')
      assert.equal(await draftOnScreen(loc), painted)
      await shot('08-held-stroke')
      await click('seal')
      await click('send')
      await loc('#theatre').waitFor()
      await click('skip')
      await loc('.letter').waitFor()
      await click('card')
      await loc('#localPrint').waitFor()
      assert(await loc('#localPrint').isChecked())
      await loc('#localPrint').uncheck()
      const done = await state()
      assert.equal(done.i, 21)
      assert.equal(done.mask, painted)
      assert.equal(done.wish, wish)
      assert.equal(done.print, false)
      await shot('09-no-print')
    },
  )
  await navigate(
    '通关后重开，确认明信片保留图案且不会自行印上署名',
    async ({ initial, start, loc, key, click, state, shot }) => {
      assert.deepEqual(initial, sealed)
      assert.equal(await loc('#startgame span').innerText(), '回到书桌')
      await start()
      await key('Escape')
      await click('letter')
      await click('card')
      await loc('#localPrint').waitFor()
      assert.equal(await loc('#localPrint').isChecked(), false)
      assert.equal((await state()).signed, signed)
      assert.equal((await state()).mask, painted)
      await shot('10-postcard')
    },
  )
  assert.equal(await hash(game), result.release)
  assert.equal(await hash(prod), result.release)
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.external, [])
  result.ok = true
} finally {
  await record()
  // Only erase this isolated test profile. Refuse moved or redirected paths.
  const verified = await fs.realpath(tmp)
  assert.equal(verified, tmp)
  assert.equal(path.dirname(verified), parent)
  assert(path.basename(verified).startsWith('cold-'))
  assert(!(await fs.lstat(verified)).isSymbolicLink())
  await fs.rm(verified, { recursive: true, maxRetries: 4, retryDelay: 350 })
}
