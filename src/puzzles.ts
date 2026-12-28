import { icon, button, xbtn, label, set, dialog } from './ui'
import { seeds } from './lore'
import type { Game } from './main'
export class Puzzles {
  end = false
  rows: number[] = []
  direction = 0
  waiting = false
  hint = false
  vane = [0, 2]
  target = 0
  task = ''
  hintStep = 0
  constructor(public f: Game) {}
  get s() {
    return this.f.s
  }
  bridge(end = false, reset = true) {
    this.end = end
    const s = this.s
    if (reset) {
      this.rows = (end ? s.half : s.seedPath).slice()
      this.direction = 0
      this.hint = false
      this.waiting = false
      if (!end && s.route.length && s.other.length) {
        this.f.note('两条叶桥都在，直接走过去吧。')
        return
      }
    }
    const g = this.f
    g.modal(
      'roots',
      `<div class="root-layout"><article class="window rootPanel">${xbtn}<div class="sup">${icon('roots')} ${end ? '共生桥 · 还有半座桥' : '共读书山 · 扎根'}</div><h2>${end ? '让两岸的叶尖相遇' : '让路从书上长出来'}</h2><div id="puzzleBody"></div></article></div>`,
      false,
    )
    g.p.pose = end ? 'bridge' : 'root'
    this.display()
  }
  blocked(delta: number) {
    const x = this.rows.length + 1,
      row = (this.rows.at(-1) || 0) + delta
    return row < (this.end ? -1 : -4) || row > 1 || (x === (this.end ? 3 : 2) && row === 0) || x > 4
  }
  display() {
    const g = this.f,
      s = this.s,
      path = this.rows,
      end = this.end,
      n = path.length
    let top = end ? -1 : -4,
      col = end ? 10 : 6
    if (n < 4 && this.blocked(this.direction)) this.direction = [0, -1, 1].find((d) => !this.blocked(d)) ?? 0
    const caption = end ? ['↖ 斜上', '← 平走', '↙ 斜下'] : ['↗ 斜上', '→ 平走', '↘ 斜下']
    let lines = ''
    for (let row = top; row <= 1; row++)
      for (let j = 0; j < col; j++) {
        const x = end ? 9 - j : j
        let className = '',
          text = ''
        if (x === 0) {
          if (!row) {
            text = '苏'
            className = 'me'
          }
        } else if (x === col - 1) {
          if (!row) {
            className = 'goal'
            text = end ? '友' : '签'
          }
          if (!end && row === -4) {
            className = 'postage'
            text = '票'
          }
        } else if (end && x >= 5) {
          if (!row) {
            className = s.heard ? 'together' : 'maybe'
            text = s.heard ? '◆' : '·'
          }
        } else if (path[x - 1] === row) {
          text = ''
          className = 'bud'
        } else if (x === (end ? 3 : 2) && !row) {
          className = 'blocked'
          text = '×'
        } else if (
          this.hint &&
          (end ? [0, -1, -1, 0] : s.route.length ? [-1, -2, -3, -4] : [0, -1, -1, 0])[x - 1] === row
        ) {
          className = 'maybe'
          text = '◇'
        } else if (
          x === n + 1 &&
          row === (path.at(-1) || 0) + this.direction &&
          !this.blocked(this.direction)
        ) {
          className = 'nextBud'
          text = '+'
        } else {
          text = '·'
          className = 'open'
        }
        const step = row - (path.at(-1) || 0)
        if (x === n + 1 && Math.abs(step) <= 1 && !this.blocked(step)) {
          const h = step === this.direction ? 'nextBud' : className === 'maybe' ? 'maybe' : 'option'
          lines += `<button type="button" data-act="bud${step + 1}" class="${h}" aria-label="${caption[step + 1]}长一格">${className === 'maybe' ? '◇' : '＋'}</button>`
        } else lines += `<span class="${className}">${text}</span>`
      }
    const done = n === 4,
      final = path.at(-1) === 0,
      leaf = path.at(-1) === -4,
      repeated = done && !end && final && s.route.length > 0
    let info = end
      ? '小苏从右岸往左长。绕开裂口，长到中间一行，再倾听。'
      : s.route.length
        ? '书签已接通。连续向右上长四次，去拿折角邮票。'
        : s.other.length
          ? '折角邮票的路已接通。这次对准右侧的书签。'
          : '长四片叶，绕开 ×，接到红书签。连走四次斜上可到邮票。'
    if (done)
      info = end
        ? this.waiting
          ? '轻，重，轻……对面也有一颗种子在努力。'
          : !s.heard
            ? '停一停，倾听伙伴的回应。'
            : final
              ? '两边的叶尖刚好碰在一起。'
              : '差了一行。撤回最后一片，对准伙伴的叶尖。'
        : leaf
          ? '看见麦粒的邮票了。'
          : final
            ? '叶子够到了红书签。'
            : '叶尖悬空了，退一格再试试。'
    if (repeated) info = '红书签已经接通。换个方向，连续斜上四次去取邮票。'
    const instructions = repeated
      ? g.pref.touch
        ? '点下方重新长叶'
        : '按 E 重新长叶'
      : !done
        ? g.pref.touch
          ? '点 ＋ 或方向键长叶'
          : n
            ? 'A D 选向　W 长叶　S 撤回'
            : '点 ＋　A D 选向　W 长叶'
        : this.waiting
          ? '听完这三声'
          : end && !s.heard
            ? g.pref.touch
              ? '点下方倾听'
              : '按 Q 倾听'
            : final || leaf
              ? g.pref.touch
                ? '点下方接桥'
                : '按 E 接桥'
              : g.pref.touch
                ? '退回一格换个方向'
                : '按 S 退回一格'
    const grow = (d: number, index: number) =>
      `<button data-act="root${index}" class="${this.direction === d ? 'sel' : 'ghost'}" ${this.blocked(d) ? 'disabled' : ''}>${caption[index]}</button>`
    let acts = `<div class="branches">${[-1, 0, 1].map(grow).join('')}</div>`
    if (repeated)
      acts = `<div class="branches">${button('restartRoot', '重新长向折角', 'primary', 'leaf')}</div>`
    else if (done)
      acts = `<div class="branches">${end && !s.heard ? `<button class="primary" data-act="hear" ${this.waiting ? 'disabled' : ''}>${icon('ear')} ${this.waiting ? '正在倾听…' : g.pref.touch ? '倾听伙伴' : '倾听伙伴 · Q'}</button>` : final || leaf ? button('join', end ? '合起两边的桥' : leaf ? '接到折角' : '接到书签', 'primary', 'leaf') : button('undoRoot', '退回一格', 'primary', 'undo')}</div>`
    set(
      'puzzleBody',
      `<p id="rootHelp" role="status">${info}</p>
 <div class="board" style="--col:${col}">${lines}</div>
 <div class="steps"><span>已长 ${n} / 4</span><span>${instructions}</span></div>
 ${acts}<div class="choices rootfb">${button('hintRoot', this.hint ? '隐藏提示' : '显示路线', '', 'hint') + (done && !(final || leaf) && (!end || s.heard) ? '' : button('undoRoot', '撤回', '', 'undo')) + (repeated ? '' : button('restartRoot', '重来'))}</div>`,
    )
    for (const b of document.querySelectorAll<HTMLButtonElement>('.rootfb button')) {
      if (b.dataset.act === 'undoRoot') b.disabled = this.waiting || !n
      if (b.dataset.act === 'restartRoot') b.disabled = this.waiting
    }
    g.w.stage.bridges(path, end, s.heard)
    g.w.lastShadow = -10
  }
  draw(delta: number) {
    if (this.waiting) return
    if (this.rows.length >= 4) {
      if (this.end && !this.s.heard) this.hear()
      else if (this.rows[3] === 0 || (!this.end && this.rows[3] === -4)) this.confirm()
      else this.undo()
      return
    }
    if (this.blocked(delta)) {
      this.f.note('这片叶子会碰到边沿或裂口，换个方向。')
      return
    }
    this.direction = delta
    this.rows.push((this.rows.at(-1) || 0) + delta)
    this.f.sound.grow()
    this.keep()
    if (!this.f.pref.reduced) this.f.w.stage.budTime = this.f.t
  }
  keep() {
    if (this.end) this.s.half = this.rows.slice()
    else this.s.seedPath = this.rows.slice()
    this.f.save()
    this.display()
  }
  hear() {
    if (this.waiting || this.rows.length !== 4 || this.s.heard || !this.end) return
    this.waiting = true
    this.f.sound.knock()
    this.f.sound.pattern([0, 1, 0], 0.83)
    this.display()
    const token = this.f.panelId
    setTimeout(
      () => {
        if (token !== this.f.panelId) return
        this.waiting = false
        this.s.heard = true
        this.f.sound.grow()
        this.keep()
      },
      this.f.pref.reduced ? 410 : 1850,
    )
  }
  undo() {
    if (this.waiting || !this.rows.length) return
    this.rows.pop()
    this.direction = 0
    this.keep()
  }
  confirm() {
    const g = this.f,
      s = this.s,
      r = this.rows
    if (r.length !== 4 || this.waiting) return
    if (this.end && !s.heard) {
      this.hear()
      return
    }
    if (r[3] !== 0 && (this.end || r[3] !== -4)) {
      g.note('叶尖还没对准，试着退回一格。')
      return
    }
    if (this.end) {
      s.draftPath = r.slice()
      s.half = []
      g.close()
      g.advance(18, '共生桥接通了。去接三颗种子。')
      g.sound.pattern()
      return
    }
    if (r[3] === 0 && s.route.length) {
      this.action('restartRoot')
      return
    }
    s.seedPath = []
    if (r[3] === -4) {
      if (s.stamps & 2) {
        g.close()
        g.save()
        g.note('折角邮票已经收好。可以去和麦粒共读。', 3.2)
        return
      }
      s.other = r.slice()
      g.close()
      g.w.invalidate()
      g.save()
      g.story(
        '麦粒的折角',
        '上回读到哪一页了？',
        s.route.length
          ? '折角连上了！邮票就在那本小书上。读完可以乘书签回到土座。'
          : '折角连上了！邮票就在那本小书上。取完可以乘书签回到土座，继续长主路。',
        '去取邮票',
        () => {
          g.guideSide(1)
        },
      )
    } else {
      s.route = r.slice()
      g.close()
      g.w.invalidate()
      if (s.i === 6)
        g.advance(
          7,
          s.other.length ? '两条路都长好了！去找红书签吧。' : '学会扎根　·　你长出的路会一直留在书页上。',
        )
      else {
        g.save()
        g.note('叶桥已经接通。')
      }
    }
  }
  listen() {
    const f = this.f
    f.modal(
      'echo',
      dialog(
        '静音海　·　听声辨路',
        '哪一圈是伙伴的回应？',
        `<p>麦粒把尺子轻轻敲在桌上。还记得纸渡口的暗号吗？</p>
 <div class="echoRows">${['轻　轻　轻', '轻　重　轻', '重　轻　重']
   .map(
     (n, j) =>
       `<button data-act="echo-${j}" class="ghost"><span>${j + 1}</span><span class="beats">${n
         .split('　')
         .map((v, k) => `<i class="${v === '重' ? 'heavy' : ''}" style="animation-delay:${k * 0.36}s"></i>`)
         .join('')}</span>${n}</button>`,
   )
   .join('')}</div>
 <p id="echoNote" class="note">三道方纹一小、一大、一小。静音时也能看见。</p>
 <div class="choices">${button('listenAgain', '再听一次', 'ghost', 'ear')}</div>`,
      ),
    )
    f.p.pose = 'listen'
    f.sound.pattern()
  }
  chooseBeat(i: number) {
    let g = this.f
    if (i !== 1) {
      g.sound.pattern(i === 0 ? [0, 0, 0] : [1, 0, 1])
      label('echoNote', '这是耳机自己的回声。找一找中间那声更重的水纹。')
      return
    }
    g.close()
    g.p.listen()
    g.advance(14, '轻、重、轻。是麦粒！最后几块石头浮上来了。')
  }
  wind(ending: boolean, reset = false) {
    const g = this.f
    this.task = ending ? 'lift' : 'flags'
    const key = ending ? 'liftVanes' : 'flags'
    if (reset) {
      g.s[key] = ending ? [2, 3, 1] : [0, 2]
      g.save()
    }
    this.vane = g.s[key]
    const target = ending ? 0 : this.vane[0]
    const ok = this.vane.every((v) => v === target)
    g.modal(
      'vane',
      dialog(
        ending ? '升风台 · 四位乘客' : '蒲绒的来信 · 风口电台',
        ending ? '大家都站稳了吗？' : '给蒲绒留一阵顺风',
        `
 <p>${ok ? (ending ? '三面帆都朝向北窗了。' : '两面旗朝向同一边了。') + (g.pref.touch ? '' : '按 E 确认。') : (ending ? '让三面帆朝向北窗 ↑。中帆也会带动右帆。' : '让两面旗朝同一个方向。') + (g.pref.touch ? '轻点一下，顺时针转 90°。' : '点击或按对应数字，顺时针转 90°。')}</p>
 <div class="vanes">${this.vane.map((v, j) => `<button class="ghost ${v === target ? 'lit' : ''}" data-act="vane-${j}"><span>${['↑', '→', '↓', '←'][v]}</span><i></i>${g.pref.touch ? '' : String(j + 1) + '　'}${ending ? seeds[j] : j ? '右旗' : '左旗'}</button>`).join('')}</div>
 <div class="choices">${ok ? button('windDone', ending ? '一起出发' : '系紧纸风标', 'primary', 'wing') : button('windReset', '重置', 'ghost', 'undo')}</div>`,
      ),
    )
  }
  action(a: string) {
    if (a.startsWith('root') || a.startsWith('bud')) this.draw(Number(a.at(-1)) - 1)
    else if (a === 'undoRoot') this.undo()
    else if (a === 'hintRoot') {
      this.hint = !this.hint
      this.display()
    } else if (a === 'restartRoot' && !this.waiting) {
      this.rows = []
      this.direction = 0
      this.keep()
    } else if (a === 'hear') this.hear()
    else if (a === 'join') this.confirm()
    else if (a.startsWith('echo-')) this.chooseBeat(Number(a.at(-1)))
    else if (a === 'listenAgain') this.f.sound.pattern()
    else if (a.startsWith('vane-')) {
      let j = Number(a.at(-1))
      this.vane[j] = (this.vane[j] + 1) % 4
      if (this.task === 'lift' && j === 1) this.vane[2] = (this.vane[2] + 1) % 4
      this.f.save()
      this.wind(this.task === 'lift')
    } else if (a === 'windReset') this.wind(this.task === 'lift', true)
    else if (a === 'windDone') {
      this.f.close()
      if (this.task === 'lift') this.f.ride('lift')
      else this.f.gainStamp(2)
    }
  }
  key(k: string) {
    if (k === 'KeyA' || k === 'ArrowLeft' || k === 'KeyD' || k === 'ArrowRight') {
      const step = k === 'KeyA' || k === 'ArrowLeft' ? -1 : 1
      for (let d = this.direction + step; d >= -1 && d <= 1; d += step) {
        if (this.blocked(d)) continue
        this.direction = d
        this.display()
        break
      }
    } else if (['KeyW', 'Enter', 'KeyE', 'Space', 'ArrowUp'].includes(k)) this.draw(this.direction)
    else if (k === 'KeyS' || k === 'Backspace' || k === 'ArrowDown') this.undo()
    else if (k === 'KeyQ') this.hear()
  }
}
