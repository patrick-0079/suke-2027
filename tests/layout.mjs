import { run, assert, fs, debug, path } from './lib.mjs'
const proposed = process.argv.includes('--css')
await run(proposed ? 'layout-draft' : 'layout', async ({ page, go, click, key, note, shot, root }) => {
  await go(debug)
  if (proposed) await page.addStyleTag({ content: await fs.readFile('src/game.css', 'utf8') })
  await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' })
  const candidates = [
    [320, 568],
    [360, 640],
    [375, 667],
    [390, 844],
    [412, 915],
    [480, 800],
    [560, 720],
    [600, 800],
    [630, 800],
    [654, 905],
    [700, 800],
    [768, 1024],
    [820, 1180],
    [1024, 1366],
    [520, 320],
    [568, 320],
    [640, 360],
    [667, 375],
    [740, 360],
    [844, 390],
    [904, 420],
    [914, 412],
    [932, 430],
    [980, 506],
    [960, 540],
    [1024, 600],
    [1024, 768],
    [1280, 720],
    [1366, 768],
    [1536, 864],
    [1920, 1080],
    [2560, 1080],
    [3440, 1440],
    [636, 541],
    [1024, 1024],
    [720, 700],
    [640, 620],
    [550, 620],
  ]
  const errors = [],
    clips = []
  let tests = 0
  for (const [w, h] of candidates) {
    await page.setViewportSize({ width: w, height: h })
    for (const mode of ['title', 'saved', 'settings', 'photo']) {
      const { bad, overflow } = await page.evaluate((mode) => {
        const g = adventure
        if (mode === 'settings') g.settings()
        else if (mode === 'photo') {
          g.close()
          document.querySelector('#start').hidden = true
          document.querySelector('#photo').hidden = false
          document.querySelector('#photo .eyeline').textContent = '滚轮缩放 · P 保存 · Esc 返回'
          if (!document.querySelector('[data-act=groupShot]'))
            document
              .querySelector('#flowerBtn')
              .insertAdjacentHTML('afterend', '<button class="ghost" data-act="groupShot">围读</button>')
        } else {
          document.querySelector('#photo').hidden = true
          document.querySelector('#start').hidden = false
          g.s.at = mode === 'saved' ? [0, 6, -81] : undefined
          g.s.i = mode === 'saved' ? 21 : 0
          g.titleInfo()
        }
        const overlay = document.getElementById('overlay')
        const selector =
          mode === 'settings'
            ? '#overlay button,#overlay select,#overlay input'
            : mode === 'photo'
              ? '#photo button,#photo .eyeline'
              : '#start button,#start footer>span,#start .brand,#start h1,#start .covercopy>p,#start .eyeline'
        const boxes = [...document.querySelectorAll(selector)]
          .filter((n) => n.getClientRects().length)
          .map((n) => ({
            ...n.getBoundingClientRect().toJSON(),
            title: n.innerText || n.getAttribute('title') || n.dataset.pref || n.className,
          }))
        const bad = []
        for (let i = 0; i < boxes.length; i++) {
          const a = boxes[i]
          if (a.left < -0.8 || a.right > innerWidth + 0.8 || a.top < -0.8 || a.bottom > innerHeight + 0.8)
            bad.push(['out', a.title])
          for (const b of boxes.slice(i + 1)) {
            if (
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1.5 &&
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1.5
            )
              bad.push([a.title, b.title])
          }
        }
        const dialog = mode === 'settings' ? overlay.querySelector('.window') : null
        return { bad, overflow: dialog ? dialog.scrollHeight - dialog.clientHeight : 0 }
      }, mode)
      if (bad.length) errors.push({ w, h, mode, bad })
      if (overflow > 1) clips.push([w, h, mode, overflow])
      if (
        bad.length ||
        overflow > 1 ||
        ([320, 390, 720, 768, 1024, 1280, 1366].includes(w) && mode !== 'photo')
      )
        await shot(mode + '-' + w + 'x' + h, 0)
      tests++
    }
  }
  await fs.writeFile(path.join(root, 'metrics.json'), JSON.stringify({ tests, errors, clips }, null, 2))
  note('标题、新旧存档、设置和相机尺寸检查', { tests, errors, clips })
  assert.equal(errors.length + clips.length, 0)
})
