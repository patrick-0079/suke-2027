import { run, next, root, wait, note, play, click } from './harness.mjs'
import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

// A sandbox with no same-origin permission gives a real SecurityError on localStorage access.
await run(async (make) => {
  const ctx = await make()
  const page = await ctx.newPage()
  const wrapper = path.join(root, 'opaque-window.html')
  await fs.writeFile(
    wrapper,
    '<!doctype html><body style="margin:0"><iframe title="Preview" style="border:0;width:100vw;height:100vh" sandbox="allow-scripts" src="' +
      next +
      '"></iframe></body>',
  )
  await page.goto(pathToFileURL(wrapper).href)
  let frame = page.frames().at(-1)
  const state = () =>
    frame.evaluate(() => {
      let store
      try {
        store = localStorage.length
      } catch (e) {
        store = e.name
      }
      return {
        store,
        info: document.querySelector('#resumeInfo').innerText,
        note: document.querySelector('#overlay .note')?.innerText,
        title: document.querySelector('#startgame')?.innerText,
        task: document.querySelector('#task')?.innerText,
      }
    })
  await wait(frame, '#startgame')
  await note('new opaque preview', await state())
  await play(frame)
  const first = (await state()).task
  await page.keyboard.press('f')
  await wait(frame, '#act')
  await click(frame, 'interact')
  await click(frame, 'ok')
  await wait(frame, '#hud')
  const second = (await state()).task
  assert.notEqual(second, first)
  await page.keyboard.press('Escape')
  await wait(frame, '.layer-pause')
  await note('paused', await state())
  await click(frame, 'title')
  await note('returned to title', await state())
  await play(frame)
  assert.equal((await state()).task, second)
  await note('resume in memory', await state())
  await page.reload()
  frame = page.frames().at(-1)
  await wait(frame, '#startgame')
  await play(frame)
  assert.equal((await state()).task, first)
  await note('reload resets', await state())
  await ctx.close()
})
