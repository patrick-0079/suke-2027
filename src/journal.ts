import { icon, button, $, xbtn, set } from './ui'
import { chaptersText, abilities, learned, collectionGoal } from './story'
import {
  PI,
  TAU,
  stops,
  chapter,
  side,
  tasks,
  secrets,
  bookStacks,
  count,
  stamps,
  seeds,
  dist,
  clamp,
} from './lore'
import { roads } from './land'
import type { Game } from './main'

export class Journal {
  selected = -1
  private revealLocation = false
  tab = 0
  constructor(public f: Game) {}
  open(tab = 0) {
    const g = this.f,
      s = g.s,
      t = tasks[s.i]
    this.tab = tab
    this.revealLocation = false
    const nav = ['桌上地图', '绒叶成长', '伙伴来信', '叶印']
      .map((a, j) => button('tab-' + j, a, tab === j ? 'sel' : ''))
      .join('')
    let content = ''
    if (tab === 0) {
      const goal = collectionGoal(s)
      let idx = this.selected
      if (idx === -1) idx = this.selected = stops.reduce((a, p, j) => (s.i >= p.level ? j : a), 0)
      content = `<div class="twoMap">
 <div><div class="atlas"><canvas width="1080" height="800" id="chart" aria-label="四周是笔筒、茶杯、耳机、书山和北窗的桌面地图"></canvas><div id="mapDots"></div></div>
 <div class="key"><span><i></i>小苏</span><span><i></i>主线</span><span><i></i>叶印</span><span>270 × 200 米</span></div></div>
 <div class="sideMap">
 <div class="sup">${g.currentChapter}</div><h3>${t.name}</h3><p class="note">${goal?.hint || t.tip}</p>
 <div class="choices">${button('home', goal ? '回到窗台' : '回任务起点', 'ghost') + (goal ? button(goal.action, goal.label, 'primary', 'post') : button('goto', '折页带路', 'primary', 'wing'))}</div>
 <div class="places">${stops.map((a, j) => `<button data-act="mark-${j}" class="${s.i < a.level ? 'locked' : ''} ${idx === j ? 'sel' : ''}">${1 + j}　${a.name}</button>`).join('')}</div>
 <p id="location"></p></div></div>`
    } else if (tab === 1) {
      content = `<div class="collection">${abilities.map(([level, n, des, ic]) => `<div class="panel ${!learned(s, level) ? 'dim' : ''}">${icon(ic)}<h3>${n}</h3><p>${learned(s, level) ? des : '尚未长成'}</p></div>`).join('')}</div>
 <div class="log">${chaptersText.map(([i, d], j) => `<div class="panel ${s.i < i ? 'dim' : ''}"><div class="sup">${chapter[j]}</div><p>${s.i >= i ? d : '等下一页展开。'}</p></div>`).join('')}</div>`
    } else if (tab === 2) {
      content = `<div class="letters">${side
        .map((a, j) => {
          const complete = !!(s.stamps & (1 << j)),
            active = s.i >= a.level
          const ask = ['走到一半，可以坐一下吗？', '上回我们读到哪一页了？', '风小一点的话，我也能飞。'][j]
          let reward = [
            s.i < 19
              ? '宽叶长成了软凳。给豆点留半边，想象它在身边的样子。'
              : '软凳浇开了。回茶谷或桥中央，坐在豆点身边。',
            s.i < 19
              ? '双人书签夹好了。等麦粒过桥，一起从这一页读下去。'
              : '折角里夹好了双人书签。回到那一页，和麦粒一起读。',
            '风旗指向同一边。纸飞机们在升风台旁等你。',
          ][j]
          return `<div class="panel"><div class="sup">${icon(complete ? 'stamp' : 'post')} ${seeds[j]}　·　${complete ? stamps[j] + ' 邮票' : a.name}</div><h3>「${ask}」</h3><p>${complete ? reward : a.description}</p>${complete ? button('stamp-' + j, s.stamp === j + 1 ? '已印在明信片上' : '印在明信片上', s.stamp === j + 1 ? 'sel' : 'ghost') : active ? button('side-' + j, '去看看', 'ghost', 'wing') : '<small>到达后展开</small>'}</div>`
        })
        .join(
          '',
        )}</div><p class="note">三封委托都可以在通关后补齐。${s.stamps === 7 ? (s.seen ? '相机已解锁「围读」合影。' : '通关后就能在相机里拍「围读」合影了。') : '收齐三枚邮票，可在相机里拍一张围读合影。'}</p>`
    } else {
      content = `<div class="sup">${count(s.stars)} / 12　·　${s.stars === 4095 ? '收齐了！明信片多了一枚「十二盏灯」邮戳。' : '沿着金色叶芽走一圈'}</div><div class="gems">${secrets.map(([x, z, n, d], j) => `<div class="panel"><div class="sup">${icon(s.stars & (1 << j) ? 'leaf' : 'pin')} ${n}</div><p>${s.stars & (1 << j) ? d : `离这里约 ${Math.round(dist(g.p.p.x, g.p.p.z, x, z))} 米`}</p>${s.i < 2 && x > -49 ? '<small>搭过纸飞机后可达</small>' : button('star-' + j, s.stars & (1 << j) ? '回访' : '去寻找', 'ghost', 'wing')}</div>`).join('')}</div>`
    }
    g.modal(
      'journal',
      `<article class="window journal">${xbtn}<div class="tabs">${nav}</div><div class="journalBody">${content}</div></article>`,
    )
    if (!tab) this.paint()
  }
  paint() {
    const f = this.f,
      s = f.s,
      p = f.p,
      t = tasks[s.i],
      c = $<HTMLCanvasElement>('chart').getContext('2d')!
    c.setTransform(4, 0, 0, 4, 540, 400)
    c.fillStyle = '#e5c693'
    c.fillRect(-135, -100, 270, 200)
    const disk = (x: number, z: number, r: number, a: string) => {
      c.beginPath()
      c.arc(x, z, r, 0, TAU)
      c.fillStyle = a
      c.fill()
    }
    const rect = (x: number, z: number, w: number, d: number, col: string) => {
      c.fillStyle = col
      c.fillRect(x - w / 2, z - d / 2, w, d)
    }
    const line = (points: number[][], width: number, col: string) => {
      c.lineCap = 'round'
      c.lineJoin = 'round'
      c.beginPath()
      points.forEach(([x, y], j) => (j ? c.lineTo(x, y) : c.moveTo(x, y)))
      c.lineWidth = width
      c.strokeStyle = col
      c.stroke()
    }
    for (let z = -100; z < 100; z += 2)
      for (let x = -135; x < 135; x += 2) {
        let y = f.w.ground.get(x, z)
        if (y > 0 || z < -58 || x < -106 || x > 105 || z > 75)
          rect(
            x + 1,
            z + 1,
            2,
            2,
            z < -58 || x > 105 || z > 75 || x < -106 ? '#f6e8cd' : y > 0.76 ? '#93a66f' : '#b3ba7b',
          )
      }
    for (let a of roads) {
      line(a, 2, '#c79966')
      line(a, 1.27, '#ffedcb')
    }
    rect(-55, 0, 12, 201, '#85cbc7')
    rect(-55, 0, 8.6, 201, '#55a6b8')
    for (let z = -95; z < 98; z += 10) {
      const x = -55 + 2.4 * Math.sin(z * 0.19)
      line(
        [
          [x, z],
          [x, z + 2.5],
        ],
        0.76,
        '#c5f0dc',
      )
      line(
        [
          [x + 1.5, z - 1],
          [x + 1.5, z],
        ],
        0.56,
        '#c5f0dc',
      )
    }
    for (const z of [-84, -55, -26, 9, 55, 84]) {
      const x = -55 + 2 * Math.sin(z)
      disk(x, z, 1.37, '#a65f36')
      disk(x, z, 0.87, '#ffda7b')
    }
    line(
      [
        [-61, 36],
        [-49, 36],
      ],
      s.i >= 18 ? 4 : 1,
      s.i >= 18 ? '#a6c264' : '#eed5a3',
    )
    disk(-100, 13, 11, '#85483b')
    disk(-100, 13, 8, '#bf7850')
    disk(-12, 27, 16, '#fff5d9')
    disk(-12, 27, 12, '#cc8d43')
    line(
      [
        [-19, 36],
        [-24, 43],
        [-44, 38],
      ],
      1.7,
      '#76a6b9',
    )
    rect(79, -56, 39, 44, '#75536b')
    disk(79, -62, 13, '#312d47')
    disk(79, -62, 10, '#b17b59')
    rect(6, -38, 41, 28, '#43374b')
    rect(6, -38, 37, 20, '#6589a1')
    rect(0, -87, 53, 25, '#ae6e49')
    disk(0, -86, 6, '#ffe6a6')
    for (let [x, z, w, h] of [
      [42.5, 49, 21, 14],
      [76, 49, 28, 14],
      [79, 10, 20, 16],
      ...bookStacks.map(([x, z, , w, d]) => [x, z, w, d]),
    ]) {
      rect(x, z, w, h, '#965265')
      rect(x, z, w - 2, h - 2, '#f4dba5')
    }
    if (s.i >= 6)
      line(
        [
          [0, 49],
          [32, 49],
        ],
        3,
        '#e9ece4',
      )
    if (s.i >= 8)
      line(
        [
          [79, 49],
          [79, 14],
        ],
        4,
        '#b56255',
      )
    if (s.i >= 10)
      line(
        [
          [79, 2],
          [79, -35],
        ],
        1.35,
        '#fff5c7',
      )
    if (s.i >= 12)
      line(
        [
          [24, -38],
          [s.i >= 14 ? -12 : s.i === 13 ? 8 : 16, -38],
        ],
        2.5,
        '#d2e0d1',
      )
    if (s.route.length)
      line([[53, 49], ...s.route.map((q, j) => [53 + (j + 1) * 2.25, 49 + 2.5 * q])], 2, '#738a4a')
    if (s.other.length)
      line(
        [
          [53, 49],
          [62, 39],
        ],
        2,
        '#71893a',
      )
    for (let [j, [x, z]] of secrets.entries()) {
      disk(x, z, 2.18, '#fff6d5')
      disk(x, z, 1.48, s.stars & (1 << j) ? '#429575' : '#875989')
    }
    c.save()
    c.translate(t.at[0], t.at[2])
    c.rotate(PI / 4)
    rect(0, 0, 6.4, 6.4, '#fffcde')
    rect(0, 0, 4.5, 4.5, '#e66330')
    c.restore()
    if (dist(t.at[0], t.at[2], p.p.x, p.p.z) < 7.1) {
      c.beginPath()
      c.arc(t.at[0], t.at[2], 6.45, 0, TAU)
      c.lineWidth = 1.6
      c.strokeStyle = '#eb6829'
      c.stroke()
    }
    disk(p.p.x, p.p.z, 3.94, '#ffffff')
    disk(p.p.x, p.p.z, 3.18, '#186983')
    c.save()
    c.translate(p.p.x, p.p.z)
    c.rotate(p.yaw)
    c.fillStyle = '#135574'
    c.beginPath()
    c.moveTo(0, -8.3)
    c.lineTo(2.48, -3.36)
    c.lineTo(-2.48, -3.36)
    c.fill()
    c.restore()
    c.fillStyle = '#563b32'
    c.font = 'bold 6px serif'
    c.fillText('N', -126, -84)
    line(
      [
        [-124, -82],
        [-124, -74],
      ],
      0.64,
      '#563b32',
    )
    // Keep controls clear of the current position, heading and destination.
    set(
      'mapDots',
      stops
        .map(
          ({ name, level }, j) =>
            `<button title="${name}" data-act="mark-${j}" aria-label="${name}" class="${s.i < level ? 'locked' : ''} ${this.selected === j ? 'sel' : ''}">${j + 1}</button>`,
        )
        .join(''),
    )
    const dots = $('mapDots').querySelectorAll('button'),
      scale = Math.max(0.4, c.canvas.clientWidth / 270)
    const radius = (dots[0].offsetWidth / 2 + 2) / scale
    const used: number[][] = [
      [p.p.x, p.p.z, 5.4],
      [p.p.x + 7 * Math.sin(p.yaw), p.p.z - 7 * Math.cos(p.yaw), 2.55],
      [t.at[0], t.at[2], 6],
      ...secrets.map(([x, z]) => [x, z, 2.15]),
    ]
    stops.forEach(({ at: [x, , z] }, j) => {
      let best = Infinity,
        bx = x,
        bz = z
      const pitch = j === 2 ? PI : 0
      for (let i = 0; i < 24; i++)
        for (let step = 0; step < 5; step++) {
          const a = (i * TAU) / 24 + pitch,
            r = radius + 4 + step * 4
          const u = clamp(x + Math.sin(a) * r, -135 + radius, 135 - radius),
            v = clamp(z - Math.cos(a) * r, -100 + radius, 100 - radius)
          let score = step * 3 + Math.min(i, 24 - i) + Math.abs(r - dist(x, z, u, v)) * 2
          for (const [px, pz, extra] of used) score += Math.max(0, radius + extra - dist(u, v, px, pz)) * 150
          if (score < best) {
            best = score
            bx = u
            bz = v
          }
        }
      const el = dots[j]
      el.style.left = (135 + bx) / 2.7 + '%'
      el.style.top = (100 + bz) / 2 + '%'
      used.push([bx, bz, radius + 0.55])
    })
    const idx = this.selected,
      item = stops[idx]
    set(
      'location',
      `<span>${item.description}</span>${s.i >= item.level ? button('travel-' + idx, '前往', 'primary', 'pin') : '<span class="note">沿主线解锁</span>'}`,
    )
    if (this.revealLocation) $('location').scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  select(j: number) {
    this.selected = j
    this.revealLocation = true
    document.querySelectorAll('.places button').forEach((q, i) => q.classList.toggle('sel', i === j))
    this.paint()
  }
}
