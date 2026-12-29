import { $, esc, button, dialog, label } from './ui'
import { moonMasks, midnight, clamp, seed, stamps, type Save } from './lore'
import type { Game } from './main'
export function pixels(
  ctx: CanvasRenderingContext2D,
  mask: string,
  x: number,
  y: number,
  g: number,
  shine = true,
) {
  ctx.save()
  ctx.shadowColor = '#ffb849'
  ctx.shadowBlur = shine ? g * 1.17 : 0
  for (let i = 0; i < 81; i++)
    if (mask[i] === '1') {
      const u = x + ((i % 9) - 4.5) * g,
        v = y + (((i / 9) | 0) - 4.5) * g
      ctx.fillStyle = '#ffd375'
      ctx.fillRect(u, v, g - 0.23, g - 0.23)
      ctx.fillStyle = '#ffec9b'
      ctx.fillRect(u + 1, v + 1, g - 2, g - 2)
      ctx.fillStyle = '#fffee1'
      ctx.fillRect(u + 1, v + 1, g * 0.46, g * 0.13)
    }
  ctx.restore()
}
function sky(ctx: CanvasRenderingContext2D, w: number, h: number, mask: string) {
  const r = seed(232)
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#101e42')
  g.addColorStop(0.56, '#39446f')
  g.addColorStop(1, '#c5807e')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  for (let j = 0; j < 138; j++) {
    const s = 1 + r() * 2.24
    ctx.fillStyle = j % 3 ? '#fff3d3' : '#9ba2e2'
    const x = r() * w,
      y = r() * h
    ctx.fillRect(x, y, s, s)
    if (j % 13 === 1) {
      ctx.fillRect(x - s, y, 3 * s, s)
      ctx.fillRect(x, y - s, s, s * 3)
    }
  }
  for (let i = 0; i < 17; i++) {
    const x = (i * w) / 15,
      y = h * (0.8 + r() * 0.27)
    ctx.fillStyle = '#222746'
    ctx.fillRect(x, y, w / 14, h - y)
    for (let k = 0; k < 5; k++) {
      ctx.fillStyle = '#e8e5ff'
      ctx.fillRect(x - w * 0.008 + k * 0.008 * w, y - k * 3, w * (0.084 - k * 0.016), 4.5)
    }
    ctx.fillStyle = '#ffce78'
    ctx.fillRect(x + 0.018 * w, y + 9, 6, 8)
  }
  pixels(ctx, mask, w * 0.5, h * 0.418, Math.floor(h * 0.071))
}
export function letters(s: string) {
  const segmenter = (Intl as any).Segmenter
  return segmenter
    ? (Array.from(
        new segmenter('zh', { granularity: 'grapheme' }).segment(s),
        (n: any) => n.segment,
      ) as string[])
    : Array.from(s)
}
function clean(s: string, n: number) {
  return letters(s.replace(/[\u0000-\u001f]/g, ' '))
    .slice(0, n)
    .join('')
}
export class MoonDesk {
  saved: string[] = []
  redo: string[] = []
  brush = true
  stroke: boolean | null = null
  index = 40
  last = -1
  cursor: number | null = null
  private pending?: { draft: string; undo: string[]; redo: string[]; bounds: DOMRect }
  constructor(public game: Game) {}
  get s() {
    return this.game.s
  }
  // A layout or focus change ends the line at its last known tile. A cancelled
  // gesture instead restores the previous drawing and both history stacks.
  finishStroke(cancel = false) {
    const before = this.pending
    if (!before) return
    this.pending = undefined
    this.cursor = null
    this.stroke = null
    this.last = -1
    if (cancel || this.s.draft === before.draft) {
      this.saved = before.undo
      this.redo = before.redo
      this.s.draft = before.draft
      this.redraw()
    }
    this.game.save()
  }
  open() {
    const f = this.game,
      s = this.s
    const draft = s.draftLetter || s
    f.modal(
      'moon',
      dialog(
        '终章　·　月盘窗台',
        '给酥壳画一枚月亮',
        `
 <div class="moonSplit">
 <div><div id="sugar" role="grid" aria-label="九乘九糖格，按空格落笔" tabindex="0">${Array.from({ length: 81 }, (_, i) => `<i id="dot-${i}" data-dot="${i}" role="gridcell" aria-label="第 ${1 + Math.floor(i / 9)} 行，第 ${1 + (i % 9)} 列"></i>`).join('')}</div>
 <div class="brushes">${button('brush', '铺糖', 'ghost') + button('rub', '擦除', 'ghost') + button('undo', '撤销', '', 'undo') + button('redo', '重做') + button('clear', '清空')}</div>
 <div class="brushes models"><span>底稿</span><button id="zoomGrid" aria-expanded="false" data-act="zoomGrid" class="primary">放大</button>${['月牙', '满月', '小芽'].map((t, i) => button('template-' + i, t, 'ghost')).join('')}</div>
 </div>
 <div class="preview">
 <canvas id="tiny" width="544" height="278"></canvas>
 <div class="greeting"><label for="wish">想对她说的话 <small id="chars">0 / 36</small></label><textarea spellcheck="false" id="wish" rows="2" placeholder="新年快乐。今晚，也有人给你留灯。">${esc(draft.wish)}</textarea>
 <input spellcheck="false" id="signed" aria-label="署名，选填，最多十二字" value="${esc(draft.signed)}" placeholder="署名（选填，最多 12 字）"></div>
 <label class="opt"><input type="checkbox" id="print" ${draft.print ? 'checked' : ''}/>把祝福和署名印在明信片上</label>
 <p class="note">这封信只留在本机。拖动可连续铺糖，点亮的格子再点一次就会擦掉。</p>
 </div></div>
 <div class="choices">${button('close', '保留草稿', 'ghost') + button('seal', '把月光装进信里', 'primary', 'post')}</div>`,
        'desk',
      ),
    )
    const g = $('sugar')
    // On Android a fast stroke can start a browser fling that consumes the
    // next tap. Pointer events paint the grid. Claim only its touch gesture
    // so buttons, scrolling and text editing outside it stay native.
    g.addEventListener(
      'touchstart',
      (e) => {
        if (e.cancelable) e.preventDefault()
      },
      { passive: false },
    )
    this.cursor = null
    this.stroke = null
    const locate = (e: PointerEvent) => {
      // Use the centres of the actual tiles. The grid has a decorative border
      // and gaps of different widths at each breakpoint.
      const a = g.children[0].getBoundingClientRect()
      const b = g.children[80].getBoundingClientRect()
      if (e.clientX < a.left || e.clientX >= b.right || e.clientY < a.top || e.clientY >= b.bottom) return -1
      const i = Math.round(((e.clientX - a.left - a.width / 2) * 8) / (b.left - a.left))
      const j = Math.round(((e.clientY - a.top - a.height / 2) * 8) / (b.top - a.top))
      return j * 9 + i
    }
    const stop = (e: PointerEvent) => {
      if (e.pointerId === this.cursor) this.finishStroke(e.type === 'pointercancel')
    }
    g.onpointerdown = (e) => {
      if (e.pointerType === 'touch' && !e.isPrimary) {
        this.finishStroke(true)
        return
      }
      if (!e.isPrimary || e.button !== 0 || this.cursor !== null) return
      const i = locate(e)
      if (i < 0) return
      this.cursor = e.pointerId
      g.setPointerCapture(e.pointerId)
      e.preventDefault()
      this.pending = {
        draft: s.draft,
        undo: this.saved.slice(),
        redo: this.redo.slice(),
        bounds: g.getBoundingClientRect(),
      }
      this.saveStep()
      this.stroke = this.brush && s.draft[i] !== '1'
      this.last = -1
      this.paint(i, this.stroke)
      f.sound.tap()
    }
    g.onpointermove = (e) => {
      if (this.stroke !== null && e.pointerId === this.cursor && this.pending) {
        // The browser can deliver movement in the new layout before resize.
        const a = this.pending.bounds,
          b = g.getBoundingClientRect()
        if (a.x !== b.x || a.y !== b.y || a.width !== b.width || a.height !== b.height) {
          this.finishStroke()
          return
        }
        const i = locate(e)
        if (i !== -1) this.paint(i, this.stroke)
        else this.last = -1
      }
    }
    g.onpointerup = g.onpointercancel = g.onlostpointercapture = stop
    const textUpdate = () => {
      const e = $<HTMLTextAreaElement>('wish'),
        u = $<HTMLInputElement>('signed')
      const wish = clean(e.value, 36),
        signed = clean(u.value, 12)
      if (e.value !== wish) e.value = wish
      if (u.value !== signed) u.value = signed
      s.draftLetter = { wish, signed, print: $<HTMLInputElement>('print').checked }
      label('chars', letters(wish).length + ' / 36')
      f.save()
    }
    for (let n of ['wish', 'signed', 'print']) {
      $(n).addEventListener('input', (e) => {
        if (!(e as InputEvent).isComposing) textUpdate()
      })
      $(n).addEventListener('compositionend', textUpdate)
      $(n).addEventListener('change', textUpdate)
    }
    g.onkeydown = (e) => {
      let k = e.code
      if (['Space', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(k)) {
        e.stopPropagation()
        e.preventDefault()
        if (k === 'Space' || k === 'Enter') {
          if (e.repeat || this.cursor !== null || (!this.brush && s.draft[this.index] === '0')) return
          this.saveStep()
          this.last = -1
          this.paint(this.index, this.brush && s.draft[this.index] !== '1')
          f.save()
        } else {
          const x = this.index % 9,
            y = (this.index / 9) | 0
          this.index =
            9 * clamp(y + (k === 'ArrowUp' ? -1 : k === 'ArrowDown' ? 1 : 0), 0, 8) +
            clamp(x + (k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0), 0, 8)
          this.redraw()
        }
      }
    }
    label('chars', letters(draft.wish).length + ' / 36')
    this.redraw()
    g.focus({ preventScroll: true })
  }
  saveStep() {
    this.saved.push(this.s.draft)
    if (this.saved.length > 140) this.saved.shift()
    this.redo.length = 0
  }
  paint(i: number, on: boolean) {
    if (i === this.last) return
    let b = this.s.draft.split(''),
      v = on ? '1' : '0'
    if (this.last !== -1) {
      let x = this.last % 9,
        y = (this.last / 9) | 0,
        dx = (i % 9) - x,
        dy = ((i / 9) | 0) - y,
        steps = Math.max(Math.abs(dx), Math.abs(dy))
      for (let j = 1; j < steps; j++)
        b[Math.round(x + (j * dx) / steps) + Math.round(y + (j * dy) / steps) * 9] = v
    }
    b[i] = v
    this.s.draft = b.join('')
    this.index = this.last = i
    this.redraw()
  }
  previewSky() {
    const tiny = $<HTMLCanvasElement>('tiny')
    if (!tiny) return
    const b = tiny.getBoundingClientRect()
    if (!b.width || !b.height) return
    const w = 1088,
      h = Math.max(144, Math.round((1088 * b.height) / Math.max(1, b.width)))
    tiny.width = w
    tiny.height = h
    sky(tiny.getContext('2d')!, w, h, this.s.draft)
  }
  redraw() {
    const m = this.s.draft
    $('sugar').setAttribute('aria-activedescendant', 'dot-' + this.index)
    Array.from($('sugar').children).forEach((e, i) => {
      e.className = (m[i] === '1' ? 'lit ' : '') + (this.index === i ? 'current' : '')
      e.setAttribute('aria-selected', String(m[i] === '1'))
    })
    this.previewSky()
    for (let act of ['brush', 'rub'])
      document
        .querySelector('[data-act="' + act + '"]')
        ?.classList.toggle('sel', act === 'brush' ? this.brush : !this.brush)
    for (let act of ['undo', 'redo'])
      document.querySelector<HTMLButtonElement>('[data-act="' + act + '"]')!.disabled =
        (act === 'undo' ? this.saved : this.redo).length === 0
  }
  click(act: string) {
    this.finishStroke()
    const s = this.s,
      f = this.game
    if (act === 'zoomGrid') {
      const desk = $('sugar').closest('.desk')!
      const expanded = desk.classList.toggle('largeGrid')
      label('zoomGrid', expanded ? '收起' : '放大')
      $('zoomGrid').setAttribute('aria-expanded', String(expanded))
      $('sugar').focus({ preventScroll: true })
      desk.scrollTop = 0
      this.previewSky()
      return
    }
    if (act === 'brush') this.brush = true
    else if (act === 'rub') this.brush = false
    else if (act === 'undo' && this.saved.length) {
      this.redo.push(s.draft)
      s.draft = this.saved.pop()!
    } else if (act === 'redo' && this.redo.length) {
      this.saved.push(s.draft)
      s.draft = this.redo.pop()!
    } else if (act.startsWith('template-')) {
      const mask = moonMasks[Number(act.slice(-1))]
      if (s.draft !== mask) this.saveStep()
      s.draft = mask
      this.brush = true
    } else if (act === 'clear') {
      if (s.draft.includes('1')) this.saveStep()
      s.draft = '0'.repeat(81)
      this.brush = true
    } else if (act === 'seal') {
      if (!s.draft.includes('1')) {
        f.modal(
          'blank',
          dialog(
            '窗台月盘',
            '还没有点亮糖格',
            `<p>哪怕只有一颗星，它也会发光。</p><div class="choices">${button('moon', '再画一笔', 'ghost') + button('default', '用默认月牙', 'primary')}</div>`,
            '',
            false,
          ),
        )
        return
      }
      this.seal()
      return
    } else return
    this.redraw()
    f.save()
  }
  seal() {
    const f = this.game,
      s = this.s
    if (s.mask !== s.draft) f.photo = undefined
    if (s.draftLetter) {
      s.wish = s.draftLetter.wish
      s.signed = s.draftLetter.signed
      s.print = s.draftLetter.print
      s.draftLetter = null
    }
    s.mask = s.draft
    f.save()
    f.w.invalidate()
    f.modal(
      'sealed',
      dialog(
        '信已封好　·　树洞邮局',
        '这一次，一起等月亮',
        `
 <canvas id="finalSky" width="760" height="294"></canvas>
 <p>麦粒数了数。「一、二、三……小苏，咱们四个都到了。靠窗那个位置，给酥壳留着。」</p>
 <p class="note" id="sealedWhen">现在跨年会从 10 秒倒计时开始，烟花持续 60 秒。${Date.now() < midnight ? '也可以等到北京时间 2027 年 1 月 1 日零点。' : '随时可以回来看。'}</p>
 <div class="choices">${button('moon', '继续画') + button('close', '先回桌上', 'ghost') + (Date.now() < midnight ? button('wait', '等到零点', 'ghost') : '') + button('send', '现在跨年', 'primary', 'moon')}</div>`,
        'wide',
      ),
    )
    sky($<HTMLCanvasElement>('finalSky').getContext('2d')!, 760, 294, s.mask)
  }
}
function rounded(
  c: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  max: number,
  size: number,
  align: CanvasTextAlign = 'left',
  color = '#22243e',
  family = 'Microsoft YaHei',
) {
  c.save()
  c.fillStyle = color
  c.textAlign = align
  c.font = 'bold ' + size + 'px "' + family + '", sans-serif'
  c.fillText(s, x, y, max)
  c.restore()
}
// Small two-colour silhouettes keep the three companion stamps readable
// even when the 1800-pixel postcard is displayed on a phone.
const stampArt = [
  [
    '.........o...',
    '........ooo..',
    '.........o...',
    '...ggggggg...',
    '..ggggggggg..',
    '..ggggggggg..',
    'oo#########oo',
    'oo+++++++++oo',
    '..+.......+..',
    '..+.......+..',
    '....gg.gg....',
  ],
  [
    '.###.....###.',
    '.####...####.',
    '.#####.#####.',
    '.##++#.#++##.',
    '.#####.#####.',
    '.##++#.#++##.',
    '.#####.#####.',
    '.#####+#####.',
    '+++++o+o+++++',
    '.....ooo.....',
    '.....o.o.....',
  ],
  [
    '...........#.',
    '.........###.',
    '......#####+.',
    '....#####.#+.',
    '..#####..#+..',
    '######..##+..',
    '..++..####...',
    '....+##.##...',
    '...+#...#....',
    '...+.........',
    'o.o..........',
  ],
]
function partnerMark(c: CanvasRenderingContext2D, id: number) {
  const art = stampArt[id - 1]
  const color: Record<string, string> = {
    '#': '#fff3d5',
    '+': id === 3 ? '#9edcec' : '#efca7c',
    g: '#c6df91',
    o: id === 2 ? '#ff9883' : '#ffb568',
  }
  for (const [y, row] of art.entries())
    for (const [x, k] of [...row].entries())
      if (k !== '.') {
        c.fillStyle = color[k]
        c.fillRect(x * 10 - 65, y * 10 - 70, 10.35, 10.35)
      }
}
// A postcard has room for three lines and at most 36 graphemes. Compare
// each possible break with the same font and spacing used for printing.
function wishLines(c: CanvasRenderingContext2D, message: string) {
  const text = letters(message)
  c.save()
  c.font = 'bold 33px "STZhongsong", sans-serif'
  const width = [0]
  for (const glyph of text) width.push(width[width.length - 1] + c.measureText(glyph).width)
  c.restore()
  const n = text.length
  if (width[n] <= 525) return [message]
  const penalty = text.map((next, i) => {
    if (i === 0) return 0
    const prev = text[i - 1]
    if (/^[。，、？！：；）】》」』’”…～,.!?;:%)\]}]/.test(next) || /^[（【《「『‘“(\[{]/.test(prev))
      return 10000
    if (/^[a-z0-9]$/i.test(prev) && /^[a-z0-9]$/i.test(next)) return 180
    if (/^[。？！.!?]$/.test(prev)) return -36
    if (/^[，、；：,;:\s]$/.test(prev)) return -17
    return 0
  })
  let best = Infinity,
    ends = [n]
  const consider = (...breaks: number[]) => {
    let score = breaks.length === 3 ? 150 : 0,
      start = 0
    for (const k of breaks) {
      const size = width[k] - width[start]
      score += penalty[start] + ((size - width[n] / breaks.length) / 33) ** 2
      if (size > 525) score += 500 + (size - 525) ** 2 / 10
      start = k
    }
    if (score < best) {
      best = score
      ends = breaks
    }
  }
  for (let i = 1; i < n; i++) {
    consider(i, n)
    for (let j = i + 1; j < n; j++) consider(i, j, n)
  }
  return ends.map((end, index) =>
    text
      .slice(ends[index - 1] ?? 0, end)
      .join('')
      .trim(),
  )
}
export function postcard(s: Save, photo?: HTMLCanvasElement) {
  const page = document.createElement('canvas')
  page.width = 1800
  page.height = 1200
  const c = page.getContext('2d')!
  c.fillStyle = '#fff3d7'
  c.fillRect(0, 0, 1800, 1200)
  c.save()
  c.beginPath()
  c.roundRect(49, 49, 1702, 787, 19)
  c.clip()
  if (photo) {
    const scale = Math.max(1702 / photo.width, 787 / photo.height),
      w = scale * photo.width,
      h = scale * photo.height
    c.drawImage(photo, 900 - w / 2, 442 - h / 2, w, h)
  } else {
    c.translate(49, 49)
    sky(c, 1702, 787, s.mask)
  }
  c.restore()
  rounded(c, '今晚，换我们画月亮', 84, 951, 797, 73, 'left', '#27253e', 'STZhongsong')
  rounded(c, '给酥壳 Sarika 的新年信　/　树洞邮局　·　2027.01.01', 90, 1025, 799, 28, 'left', '#8a5144')
  rounded(
    c,
    [
      '从树洞邮局，寄往你的窗台。',
      '这半片叶子，留给你坐。',
      '这一页，等你一起读。',
      '愿明天的风，刚刚好。',
      '十二盏灯，照亮你回家的路。',
    ][s.stamp] || '从树洞邮局，寄往你的窗台。',
    90,
    1122,
    780,
    27,
    'left',
    '#455e52',
  )
  c.fillStyle = '#c88f63'
  c.fillRect(908, 898, 3, 216)
  const message = (s.print && s.wish.trim()) || '新年快乐。今晚，换我们陪你到十二点。'
  const lines = wishLines(c, message)
  for (const [i, line] of lines.entries())
    rounded(c, line, 975, 933 + (3 - lines.length) * 18 + 49 * i, 537, 33, 'left', '#613f43', 'STZhongsong')
  rounded(
    c,
    s.print && s.signed.trim() ? '—— ' + s.signed.trim() : '—— 小苏、豆点、麦粒和蒲绒',
    1493,
    1114,
    505,
    28,
    'right',
    '#64464e',
  )
  c.save()
  c.translate(1633, 995)
  c.rotate(0.074)
  let color = ['#82506d', '#54765a', '#ab5640', '#4b6c9c', '#604775'][s.stamp] ?? '#82506d'
  c.fillStyle = color
  c.fillRect(-90, -108, 180, 217)
  for (let k = -5; k <= 5; k++)
    for (let i of [-1, 1]) {
      c.fillStyle = '#fff3d7'
      c.beginPath()
      c.arc(i * 90, k * 19, 5.9, 0, Math.PI * 2)
      c.fill()
      if (Math.abs(k) < 5) {
        c.beginPath()
        c.arc(k * 19, i * 108, 5.9, 0, Math.PI * 2)
        c.fill()
      }
    }
  if (s.stamp === 4) {
    for (let j = 0; j < 12; j++) {
      const a = (j * 2 * Math.PI) / 12
      c.fillStyle = j % 3 ? '#f8d896' : '#ffeaae'
      c.fillRect(64 * Math.cos(a) - 4, 64 * Math.sin(a) - 22, 8, 8)
    }
  }
  if (s.stamp >= 1 && s.stamp <= 3) partnerMark(c, s.stamp)
  else pixels(c, s.mask, 0, -15, s.stamp === 4 ? 9 : 13, false)
  rounded(
    c,
    s.stamp === 4 ? '十二盏灯' : s.stamp ? stamps[s.stamp - 1] : '月光邮戳',
    0,
    79,
    144,
    25,
    'center',
    '#fff1cc',
  )
  c.restore()
  return page
}
