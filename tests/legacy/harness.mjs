import { prod } from '../lib.mjs'
import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
export const root = path.resolve('tmp/qa/legacy')
await fs.mkdir(root, { recursive: true })
export const old = process.env.SUKE_AUDIT_LEGACY || null
export const next = pathToFileURL(process.env.SUKE_AUDIT_TARGET || path.resolve(prod)).href
export const key = 'suke2027_adventure_v1',
  prefs = 'suke2027_prefs_v1'
export const zero = Date.parse('2027-01-01T00:00:00+08:00')
export const info = []
export async function note(name, value) {
  info.push({ name, value })
  console.log(name, JSON.stringify(value).slice(0, 650))
  await fs.writeFile(
    path.join(root, process.argv[1].split(/[\\/]/).at(-1).split('.')[0] + '.json'),
    JSON.stringify(info, null, 2),
  )
}
export async function run(fn) {
  const b = await chromium.launch({ channel: 'msedge', headless: true })
  try {
    const make = async (opts = {}) => {
      const ctx = await b.newContext({
        offline: true,
        viewport: { width: 900, height: 600 },
        acceptDownloads: false,
        ...opts,
      })
      ctx.on('page', (page) => {
        page.setDefaultTimeout(18000)
        page.on('pageerror', (e) => note('error', e.stack))
        page.on('download', () => note('error', '自动存档期间意外触发文件下载'))
        page.on('filechooser', () => note('error', '自动存档期间意外打开文件选择框'))
        page.on('request', (r) => {
          if (/^https?:/.test(r.url())) note('network', r.url())
        })
      })
      return ctx
    }
    await fn(make)
  } finally {
    await b.close()
  }
}
export const act = (pg, id) => pg.locator('[data-act="' + id + '"]:visible').first()
export const click = (pg, id) => act(pg, id).click()
export const read = (pg, k = key) => pg.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), k)
export const at = (pg, ms) => pg.clock.setFixedTime(new Date(zero + ms))
export const shot = (pg, name) => pg.screenshot({ path: path.join(root, name + '.jpg'), quality: 90 })
export const wait = (pg, id) => pg.locator(id).first().waitFor()
export const play = async (pg) => {
  await click(pg, 'play')
  await wait(pg, '#hud')
}
export const fillStorage = (page) =>
  page.evaluate(() => {
    let low = 0,
      high = 6 * 1024 * 1024,
      hitQuota = false
    while (low < high) {
      const n = Math.ceil((low + high) / 2)
      try {
        localStorage.setItem('audit-fill', 'x'.repeat(n))
        low = n
      } catch (error) {
        if (error.name !== 'QuotaExceededError') throw error
        hitQuota = true
        high = n - 1
      }
    }
    if (!hitQuota) throw Error('未触发真实存储配额限制')
    return low
  })
export async function setup(ctx, stage, xyz, extra = {}) {
  const page = await ctx.newPage()
  await page.goto(next)
  await page.evaluate(
    (prefs) => localStorage.setItem(prefs, JSON.stringify({ quality: 0, sound: false, reduced: true })),
    prefs,
  )
  let base = await page.evaluate(() => window.adventure?.s)
  if (stage !== undefined && !base) {
    await page.reload()
    await play(page)
    base = await read(page)
    await page.keyboard.press('Escape')
    await click(page, 'title')
  }
  if (stage !== undefined)
    await page.evaluate(({ key, save }) => localStorage.setItem(key, JSON.stringify(save)), {
      key,
      save: {
        ...base,
        i: stage,
        at: xyz,
        route: stage >= 7 ? [0, -1, -1, 0] : [],
        draftPath: stage >= 18 ? [0, -1, -1, 0] : [],
        heard: stage >= 18,
        seen: stage === 21,
        ...extra,
      },
    })
  await page.reload()
  return page
}
