import * as T from 'three'
import { loadGame, storeGame, currentRecord } from './saves'
import {
  tasks,
  chapter,
  stops,
  side,
  secrets,
  safePoints,
  clamp,
  smooth,
  seed,
  dist,
  delta,
  PI,
  stamps,
  seeds,
  prefs,
  newSave,
  type Save,
  type Triple,
  read,
  write,
  midnight,
  moonMasks,
  endLetter,
  count,
} from './lore'
import { World } from './world'
import { Traveller, journeys, type Ride } from './player'
import { Soundscape } from './sounds'
import { MouseLook } from './mouse'
import { MoonDesk, postcard } from './moon'
import { Puzzles } from './puzzles'
import { Journal } from './journal'
import { Festival, timeLeft } from './festival'
import { greetings, abilities, travelText, learned, collectionGoal } from './story'
import { $, set, esc, icon, button, dialog, visible, label, initIcons, download } from './ui'
declare const __QA__: boolean
declare const __HOMEPAGE__: string
const canvas = $<HTMLCanvasElement>('scene'),
  cfgKey = 'suke2027_prefs_v1'
const mobile =
  matchMedia('(pointer:coarse)').matches ||
  (innerWidth <= 1024 && navigator.maxTouchPoints > 0 && matchMedia('(hover:none)').matches)

type GuideGoal = {
  at: Triple
  title: string
  group: string
  help: string
  bench?: boolean
  fold?: boolean
  star?: number
}
const proj = new T.Vector3()
export class Game {
  get currentChapter() {
    return this.s.i === 21 && this.s.day ? '尾声 · 新年的夜晚' : chapter[tasks[this.s.i].c]
  }
  knownRecord = currentRecord()
  private resetRecord?: string | null
  conflict = false
  s: Save = loadGame()
  lastRecord = ''
  pref = read(cfgKey, { ...prefs, touch: mobile, quality: mobile ? 0 : 1 })
  sound = new Soundscape(this.pref)
  w!: World
  p!: Traveller
  festival!: Festival
  moon = new MoonDesk(this)
  puzzles = new Puzzles(this)
  journal = new Journal(this)
  playing = false
  building = false
  preview = false
  panel = ''
  panelId = 0
  accept?: () => void
  toast = 0
  private cardFeedback = 0
  storage = true
  exposure = 0
  t = 0
  last = 0
  nextSave = 0
  clockMode = ''
  lastCaption = ''
  lastCount = -1
  invited = false
  afterPreview?: () => void
  get live() {
    return Date.now() >= midnight - 60000 && Date.now() < midnight + 60000
  }
  navText = ''
  pinTitle = ''
  skillID = ''
  hudState = ''
  photo?: HTMLCanvasElement
  pointCamera = false
  private mouse!: MouseLook
  private mailStep = 0
  posing = false
  private closeUp = false
  oldYaw = 0
  oldPitch = 0
  oldLen = 0
  oldFace = 0
  private photoBend: Traveller['followBend'] = false
  private photoTurn: number | null = null
  startPos?: Triple
  tour?: GuideGoal
  reroute?: { goal?: GuideGoal; stop: number }
  constructor() {
    this.pref.volume = clamp(Number(this.pref.volume) || 0, 0, 1)
    // A previous build wrote its factory level on the first launch, even
    // before the player opened settings. Apply the new default only once.
    if (this.pref.volumeVersion < 1) {
      if (this.pref.volume === 0.48 && this.pref.sound) this.pref.volume = prefs.volume
      this.pref.volumeVersion = 1
    }
    if (this.pref.volume === 0) this.pref.sound = false
    this.pref.quality = clamp(Math.round(Number(this.pref.quality) || 0), 0, 2)
    this.pref.look = clamp(Number(this.pref.look) || 1, 0.3, 2.5)
    initIcons()
    const r = seed(7726)
    set(
      'stardust',
      Array.from(
        { length: 47 },
        () =>
          `<i style="--x:${r() * 100}%;--y:${r() * 110}%;--d:${2.9 + 5 * r()}s;--size:${1.42 + r() * 3.8}px;--offset:${-8 * r()}s"></i>`,
      ).join(''),
    )
    this.bind()
    this.storage = write(cfgKey, this.pref)
    this.appearance()
    this.titleInfo()
    addEventListener('resize', () => {
      this.moon?.finishStroke()
      this.w?.resize()
      if (this.panel === 'moon') this.moon.previewSky()
      if (this.panel === 'journal' && !this.journal.tab) this.journal.paint()
    })
    document.addEventListener('visibilitychange', () => {
      this.sound.suppressed = document.hidden
      this.sound.apply()
      if (document.hidden) {
        this.moon?.finishStroke()
        this.p?.resetKeys()
        this.save()
      }
      this.last = performance.now()
    })
    window.addEventListener('pagehide', () => {
      this.moon?.finishStroke()
      this.save()
    })
    window.addEventListener('blur', () => {
      this.moon?.finishStroke()
      this.p?.resetKeys()
      this.save()
    })
    window.addEventListener('storage', () => this.refreshTitle())
    window.addEventListener('focus', () => this.refreshTitle())
    if (__QA__) (window as any).adventure = this
  }
  refreshTitle() {
    if (this.playing || this.conflict || !this.storage) return
    const latest = currentRecord()
    if (latest === undefined || latest === this.knownRecord) return
    if (this.panel === 'reset') {
      this.close()
      this.note('另一页刚保存了进度，已取消重新出发。', 4.5)
    }
    this.takeSave(loadGame())
    this.titleInfo()
  }
  takeSave(state: Save) {
    this.conflict = false
    this.knownRecord = currentRecord()
    Object.assign(this.s, state)
    this.lastRecord = ''
    this.moon = new MoonDesk(this)
    this.journal = new Journal(this)
    this.photo = undefined
    if (this.w) {
      this.w.invalidate()
      this.w.hero.bloom = state.seen ? 1 : 0
    }
  }
  titleInfo() {
    const s = this.s,
      has = !!s.at || s.i > 0 || s.stars > 0
    document.querySelector('#startgame span')!.textContent = has
      ? s.i === 21
        ? '回到书桌'
        : '继续远行'
      : '背上邮包'
    set(
      'resumeInfo',
      (has
        ? this.currentChapter + '　·　' + count(s.stars) + ' 枚叶印' + button('reset', '重新出发')
        : '单人冒险　·　' + (this.storage ? '自动存档' : '临时存档')) +
        (this.conflict ? '　多窗口暂存中' : !this.storage ? '　浏览器限制了本地保存' : ''),
    )
  }
  appearance() {
    document.body.classList.toggle('touch-ui', this.pref.touch)
    document.body.classList.toggle('reduced', this.pref.reduced)
    for (const b of document.querySelectorAll<HTMLElement>('[data-act=audio]')) {
      if (!this.sound.supported) {
        b.hidden = true
        continue
      }
      b.innerHTML = icon(this.pref.sound ? 'sound' : 'mute')
      b.title = this.pref.sound ? '全部静音 · M' : '开启声音 · M'
      b.setAttribute('aria-label', b.title)
    }
    this.sound.apply()
  }
  async ready() {
    if (this.w) return true
    if (this.building) return false
    this.building = true
    visible('boot')
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    try {
      this.w = new World(canvas, this.s, this.pref)
      this.p = new Traveller(
        this.w,
        this.sound,
        (m) => this.note(m, 2.9),
        (m) => this.land(m),
      )
      this.festival = new Festival(this.w, this.sound)
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault()
        this.save()
        this.modal(
          'failure',
          dialog(
            '树洞邮局',
            '画面暂时中断',
            `<p>浏览器的图形上下文已丢失。请重新载入游戏，继续上一次存档。</p><div class="choices">${button('reload', '重新载入', 'primary')}</div>`,
            '',
            false,
          ),
        )
      })
      this.last = performance.now()
      requestAnimationFrame(this.frame)
      return true
    } catch (err) {
      console.error(err)
      this.modal(
        'failure',
        dialog(
          '画面未能启动',
          '请检查浏览器图形加速',
          `<p>本作需要 WebGL 2。请用支持硬件加速的新版 Edge 或 Chrome 打开文件。</p><p class="note">${esc(String(err))}</p><div class="choices">${button('reload', '重试', 'primary')}</div>`,
        ),
      )
      return false
    } finally {
      this.building = false
      visible('boot', false)
    }
  }
  async play(preview = false, reset = false) {
    if (this.building) return
    this.sound.init()
    this.sound.tap()
    if (!(await this.ready())) return
    if (reset && (this.panel !== 'reset' || this.resetRecord !== currentRecord())) {
      this.close()
      this.refreshTitle()
      this.note('本地进度有变化，已取消重新出发。', 4.5)
      return
    }
    this.close()
    this.tour = undefined
    this.reroute = undefined
    if (reset) this.takeSave(newSave())
    else this.refreshTitle()
    this.playing = true
    this.preview = preview
    visible('start', false)
    this.mailStep = 0
    this.p.bonus = this.s.bonus
    this.p.teleport(this.s.at ?? safePoints[this.s.i], this.s.yaw, !this.s.at)
    this.p.len = 6.36
    if (this.s.at) this.p.resumeBend()
    this.w.weather.night = this.w.night
    this.last = performance.now()
    this.hudState = ''
    this.skillID = ''
    this.navText = ''
    this.p.bloomPreview = true
    if (preview) {
      this.show(this.live)
      return
    }
    const fresh = !this.s.at && this.s.i === 0
    this.resume()
    this.save()
    this.updateHud()
    if (fresh) {
      this.w.hero.base.rotation.y = 0
      this.p.wave = 1.4
      this.sound.pattern([0, 1, 0], 0.34)
      this.note('笃、咚、笃。邮局里还有一封信。', 3.75)
    } else this.note('欢迎回来　·　' + this.p.target.name, 2.8)
  }
  title() {
    this.mouse.release()
    if (!this.preview) this.save()
    this.festival?.stop()
    this.p?.stop()
    this.playing = false
    this.preview = false
    this.clockMode = ''
    this.close()
    this.sound.wind(0)
    this.sound.score('')
    this.refreshTitle()
    this.titleInfo()
    for (let id of ['hud', 'journey', 'photo', 'theatre', 'notice']) visible(id, false)
    visible('start')
  }
  save() {
    if (!this.playing || this.preview || !this.p) return
    if (this.p.grounded && !this.p.ride && !this.festival.on && !this.pointCamera && this.p.p.y > -0.21) {
      this.s.at = this.p.here
      // Saving while an interaction turns the camera should not leave the
      // player facing back across a just-completed bridge on their return.
      this.s.yaw = this.p.targetAngle ?? this.p.yaw
    }
    this.s.bonus = this.p.bonus
    // file:// pages can share storage. A stale pagehide must never undo the
    // progress in a newer tab. Keep the older session in memory only.
    if (this.conflict) return
    const latest = currentRecord()
    if (latest !== undefined && latest !== (this.knownRecord ?? null)) {
      this.conflict = true
      this.note('另一页已保存新进度。本页不再自动保存。', 5.6)
      return
    }
    const record = JSON.stringify({ ...this.s, at: undefined, yaw: undefined })
    const ok = latest !== undefined && storeGame(this.s, record !== this.lastRecord)
    if (ok) {
      this.lastRecord = record
      this.knownRecord = JSON.stringify(this.s)
      if (!this.storage) this.note('已恢复自动保存。当前进度已存好。', 3.3)
      this.storage = true
    }
    if (!ok && this.storage) {
      this.storage = false
      this.note('暂时无法保存。请保留此页，游戏会自动重试。', 6)
    }
  }
  note(text: string, time = 2.55) {
    label('notice', text)
    visible('notice')
    clearTimeout(this.toast)
    this.toast = window.setTimeout(() => visible('notice', false), time * 1000)
  }
  modal(id: string, html: string, dark = true) {
    this.mouse.suspend()
    const active = document.activeElement
    const keep =
      id === this.panel &&
      active instanceof HTMLButtonElement &&
      active.matches(':focus-visible') &&
      $('overlay').contains(active)
        ? active.dataset.act
        : undefined
    this.panel = id
    this.panelId++
    this.accept = undefined
    $('start').inert = true
    this.p?.resetKeys()
    if (this.p) this.p.route = []
    visible('notice', false)
    visible('hud', false)
    set('overlay', html)
    $('overlay').className = 'layer-' + id
    visible('overlay')
    visible('shade', dark)
    $('overlay').scrollTop = 0
    const heading =
      $('overlay').querySelector('h2')?.textContent || (id === 'journal' ? '旅行手帐' : '树洞邮局')
    $('overlay').setAttribute('aria-label', heading)
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    if (keep)
      $('overlay')
        .querySelector<HTMLButtonElement>('button[data-act="' + keep + '"]:not(:disabled)')
        ?.focus()
  }
  resume() {
    if (!this.playing || this.panel || this.festival?.on || this.pointCamera || this.p?.ride) return
    this.mouse.resume()
    visible('hud')
    this.hudState = ''
    this.skillID = ''
    this.navText = ''
    this.updateHud()
    this.sound.wind(this.s.i >= 11 && this.s.i < 16 ? 0.009 : 0.036)
  }
  close() {
    if (this.panel === 'moon') this.moon.finishStroke()
    if (this.pointCamera) this.stopPhoto()
    if (this.panel === 'wait') this.clockMode = ''
    if (this.panel === 'roots') {
      this.w.stage.bridges()
      if (this.w.camera.view?.enabled) this.w.camera.clearViewOffset()
    }
    if (this.panel === 'story' && this.accept) {
      const run = this.accept
      this.accept = undefined
      this.panel = ''
      this.close()
      run()
      return
    }
    this.panel = ''
    this.panelId++
    this.accept = undefined
    $('start').inert = false
    visible('overlay', false)
    visible('shade', false)
    set('overlay', '')
    if (this.p) {
      this.p.pose = 'idle'
      this.p.resetKeys()
    }
    this.resume()
  }
  story(top: string, title: string, text: string, cta: string, then: () => void) {
    this.modal(
      'story',
      dialog(
        top,
        title,
        `<p>${text}</p><div class="choices">${button('ok', cta, 'primary', 'right')}</div>`,
        'story',
        false,
      ),
      false,
    )
    this.accept = then
  }
  // Step back from the letter slot while reading. From right against the door
  // the next camera angle otherwise points straight down at the hero.
  private clearDoor(dt: number) {
    if (!this.mailStep) return
    const p = this.p,
      dz = Math.max(0, this.mailStep - p.p.z)
    const step = Math.min(dz, dt * 3.76)
    p.p.z += step
    p.walkPhase += step * 3.52
    p.speed = dt < 0.2 && step < dz ? 0.756 : 0
    if (step >= dz) this.mailStep = 0
  }
  advance(i: number, msg = '') {
    this.tour = undefined
    this.s.i = i
    this.p.route = []
    this.p.wave = 0.61
    this.p.lastSafe = safePoints[i]
    this.w.invalidate()
    if (!this.pref.reduced) {
      this.w.stage.animatedStep = i
      this.w.stage.moveTime = this.t
    }
    if (this.pref.assist) this.p.aim()
    this.hudState = ''
    this.navText = ''
    this.skillID = ''
    this.save()
    if (!this.panel) this.updateHud()
    if (msg) this.note(msg, 3.1)
  }
  ride(mode: Ride) {
    this.close()
    this.save()
    this.p.begin(mode)
    this.mouse.suspend()
    visible('hud', false)
    visible('notice', false)
    visible('journey')
    label('flyText', travelText[mode])
    this.sound.wind(0.168)
  }
  land(id: Ride) {
    const q = journeys[id],
      i = this.s.i === 21 ? 21 : q.level
    this.s.i = i
    this.p.teleport(q.end)
    this.w.invalidate()
    this.p.aim(true)
    this.p.wave = 0.76
    if (id === 'glide' && this.p.passed === 63) this.s.landing = true
    this.save()
    visible('journey', false)
    this.resume()
    this.sound.grow()
    if (id === 'fold')
      this.note(
        this.pref.touch
          ? '折页变成了小蓝蝶。点「挥叶」，和对岸打个招呼。'
          : '折页变成了小蓝蝶。按 Q 挥叶，和对岸打个招呼。',
        4.5,
      )
    if (id === 'wire') this.note('风声忽然小了。试着让叶尖碰一碰水。', 3.6)
    if (id === 'wind') this.note('三颗种子还在等你，先捧一滴露水。', 3.6)
    if (id === 'glide')
      this.note(
        (this.p.passed === 63 ? '三个风圈全都穿过了！' : '平稳落地。') +
          (i === 21 ? '' : '　找到电台的红开关。'),
        3.6,
      )
    if (id === 'lift')
      this.story(
        '月盘窗台　·　2026 年的最后一晚',
        '一人留一个位置',
        '豆点压住盘沿，麦粒分好九乘九个格子。蒲绒轻轻吹走雪花。<br>「小苏，把那瓶糖浆拿出来吧。」',
        '去画月亮',
        () => this.close(),
      )
  }

  // The drop collected for the return bridge belongs to the bridge.
  private get benchReady() {
    return this.p.bonus || this.s.i === 3 || this.s.i === 5
  }
  context(): [string, string] {
    const p = this.p,
      s = this.s,
      i = s.i,
      q = tasks[i]
    if (!p.grounded) return ['', '']
    if (p.near(q.at, q.r) || (i === 1 && this.w.ground.paperHeight(p.p.x, p.p.z) > 0)) return ['quest', q.act]
    for (let [j, l] of side.entries())
      if (i >= l.level && !(s.stamps & (1 << j)) && p.near(l.at, 2.42))
        return [
          'side' + j,
          [this.benchReady ? '浇醒叶凳' : '查看叶凳', s.other.length ? '取折角邮票' : '查看折角', '调整风旗'][
            j
          ],
        ]
    if (s.stamps & 1 && p.near([-34, 0.48, 55], 2.08))
      return ['seat-tea', i < 19 ? '想象和豆点并肩' : '和豆点坐一会儿']
    if (i >= 18 && s.stamps & 1 && p.near([-55.6, 0.12, 37.5], 1.67))
      return ['seat-bridge', i < 19 ? '想象并肩看水光' : '并肩看水光']
    if (s.stamps & 2 && p.near([64, 6, 39], 2.16))
      return ['seat-book', i < 19 ? '想象和麦粒共读' : '和麦粒共读']
    if (i >= 6 && !s.other.length && !(s.stamps & 2) && p.near([51, 6, 49], 2.51))
      return ['root', '再长一条叶桥']
    if (i >= 6 && p.near([-22, 0, 43], 2.8) && !(s.stamps & 1))
      return ['water', p.bonus ? '放下露水' : '接一滴额外的露水']
    if (i === 21 && p.near([79, 18, 6], 2.8)) return ['reflight', '再飞一次']
    if (p.near([-100, 0, 25], 2.76) && i > 0) return ['mail', '查看邮包']
    if (p.near([-65, 0, 36], 2.8) && i > 1 && i < 18) return ['seed', '听伙伴说话']
    if (p.near([-100, 0, 3], 3.6)) return ['echo', '轻敲树皮']
    // Land beyond the return prompt. A second E at the end of the flight
    // should not send the courier straight back to the departure pier.
    if (i >= 2 && i < 18 && (p.near([-62, 0, 36], 3) || p.near([-47, 0, 36], 1.7)))
      return ['cross', p.p.x < -55 ? '乘纸渡去茶谷' : '乘纸渡回西岸']
    if (i >= 20 && p.near([-41, 0, 23], 3)) return ['window', '前往窗台']
    if (i >= 6 && p.bonus) return ['empty', '放下额外的露水']
    return ['', '']
  }
  private bookmarkReturn() {
    this.sound.page()
    this.p.teleport([50, 6, 49], PI / 2, false)
    // Returning from the optional book must rejoin the curved main bridge.
    this.p.resumeBend()
    if (!this.s.other.length && this.s.i >= 7) this.guideSide(1)
    this.updateHud()
    this.save()
  }
  gainStamp(i: number) {
    const s = this.s
    s.stamps |= 1 << i
    s.stamp = i + 1
    this.sound.grow()
    this.w.invalidate()
    this.save()
    this.hudState = ''
    const lines = [
      '那片卷起来的宽叶摊开了，刚好够豆点坐一会儿。桥上也会为它留一个位置。',
      '折角里藏着一张双人书签，上面是麦粒的字。<br>「记住了！明年就从这一页开始读。」',
      '两面风旗一起转向。蒲绒在信纸上画了把小伞，风一吹，伞从纸上飞了起来。',
    ]
    this.story(
      seeds[i] + '的来信　·　收到了新邮票',
      '「' + stamps[i] + '」',
      lines[i] +
        (i === 0 && (s.i === 2 || s.i === 4) ? '<br>这滴水留给豆点了。回泉眼再捧一滴吧。' : '') +
        (s.stamps === 7
          ? '<br><br>三枚邮票集齐啦！' + (s.seen ? '' : '跨年后，') + '打开相机选「围读」，就能拍全家福。'
          : ''),
      i === 1 ? '乘书签回土座' : '好好收进口袋',
      () => {
        this.close()
        if (i === 1) this.bookmarkReturn()
      },
    )
  }
  interact(quiet = false) {
    const [token] = this.context(),
      p = this.p,
      s = this.s,
      i = s.i
    if (!token) {
      if (!quiet) {
        p.aim()
        this.note(collectionGoal(s)?.hint || p.target.tip, 3.26)
      }
      return
    }
    p.route = []
    p.vx = p.vz = p.speed = 0
    this.sound.tap()
    if (token.startsWith('seat-')) {
      this.sit(token.slice(5))
      return
    }
    switch (token) {
      case 'water':
      case 'empty':
        p.bonus = !p.bonus
        this.sound.drop()
        this.note(p.bonus ? '往南走，把这滴水送到叶子小凳。' : '露珠落回了小溪。')
        this.save()
        if (p.bonus && this.tour?.bench) this.guideSide(0)
        return
      case 'side0':
        if (!this.benchReady) {
          this.story(
            '豆点的来信',
            '一张卷起来的凳子',
            '先到茶杯下多捧一滴水，再带回来浇开这片宽叶。',
            '去接露',
            () => this.guideSide(0),
          )
          return
        }
        this.sound.drop()
        if (i === 3 || i === 5) this.advance(i - 1)
        p.bonus = false
        this.gainStamp(0)
        return
      case 'side1':
        if (!s.other.length) {
          this.action('tip')
          return
        }
        this.sound.page()
        this.gainStamp(1)
        return
      case 'side2':
        this.puzzles.wind(false)
        return
      case 'root':
        this.puzzles.bridge()
        return
      case 'reflight':
        this.ride('glide')
        return
      case 'mail':
        this.journal.open(1)
        return
      case 'window':
        this.moveTo(7)
        return
      case 'seed':
        this.journal.open(2)
        return
      case 'echo':
        this.sound.pattern()
        this.note(i >= 21 ? '笃，咚，笃。小苏的叶尖也敲了三下。' : '笃，咚，笃。木纹里还有小小的回声。')
        if (i >= 21) this.sound.pattern(undefined, 1.46)
        return
      case 'cross':
        p.teleport(p.p.x < -55 ? [-45, 0, 36] : [-65, 0, 36])
        this.save()
        return
    }
    switch (i) {
      case 0:
        this.sound.page()
        if (p.p.z < 26.53 && Math.abs(p.p.x + 100) < 2.77 && p.p.y < 0.43) this.mailStep = 26.53
        this.story(
          '树洞邮局　·　最后一封信',
          '请在月光下展开',
          '金印还封着，信封背面写着这行小字。封口旁系着一颗方糖和一只空瓶。<br><br>窗外没有月亮。小苏抖了抖叶子。<br>「平时都是酥壳念信给我们听。今晚，换我们给她画一枚吧。」',
          '背好邮包',
          () => {
            this.close()
            this.clearDoor(1)
            this.advance(1, '去纸渡口，三颗种子正在等你。')
          },
        )
        break
      case 1:
        this.sound.pattern()
        this.story(
          '纸渡口　·　轻、重、轻',
          '纸飞机只有一个座位',
          '麦粒拿尺子敲了三下。星灯河太宽，大家的根都够不着对岸。<br><br>豆点把小苏推上纸飞机。<br>「你到了那边，还看得见我们吗？」',
          '出发',
          () => this.ride('fold'),
        )
        break
      case 2:
      case 4:
      case 16: {
        const bench = this.tour?.bench && i !== 16
        this.sound.drop()
        if (i !== 16) p.bonus = false
        this.advance(
          i + 1,
          i === 2 && s.stamps & 1
            ? '接到了！现在去银匙，试试这滴水。'
            : i === 2
              ? '学会接露　·　双叶捧住水珠，稳稳地走。'
              : i === 4
                ? '再试一次，把方糖放进匙头。'
                : '捧着这滴水，去河边浇醒枯根。',
        )
        if (bench) this.guideSide(0)
        break
      }
      case 3:
        this.sound.drop()
        this.advance(4, '糖屑散开了。再接一滴，融化邮包里的方糖。')
        break
      case 5:
        this.sound.drop()
        this.advance(6)
        this.story(
          '茶雾谷　·　装好第一瓶月光',
          '银匙翘起来了',
          '糖浆从叶尖流进小瓶。匙头慢慢沉下，另一端越升越高，刚好搭在一摞书上。',
          '走上银匙',
          () => this.close(),
        )
        break
      case 6:
        this.puzzles.bridge()
        break
      case 7:
        this.sound.page()
        this.advance(8, '红书签铺成了阶梯，沿着灯往上走。')
        break
      case 8:
        p.bonus = false
        this.sound.grow()
        this.advance(9, '学会展叶　·　在空中按住跳跃，就能滑翔。')
        break
      case 9:
        p.bonus = false
        this.ride('glide')
        break
      case 10:
        this.sound.drop()
        this.sound.page(0.438)
        this.story(
          '风口电台　·　意外来风',
          '等等，我的信！',
          '开关「嗒」地亮了。电台里先传来一声水滴，接着是翻书的沙沙声。窗缝猛地灌进一阵风。<br><br>金印信封越过桌沿，落进了那副巨大的耳机里。',
          '顺着耳机线追上去',
          () => this.ride('wire'),
        )
        break
      case 11:
      case 12:
        p.listen()
        this.advance(
          i + 1,
          i === 11
            ? '学会倾听　·　叶尖碰到水面，第一段浮石升起来了。'
            : '轻、重、轻。前方还有一道模糊的回声。',
        )
        break
      case 13:
        this.puzzles.listen()
        break
      case 14:
        this.sound.page()
        this.advance(15, '信封上粘着一小片蓝纸，和出发时的纸飞机一样。')
        break
      case 15:
        this.story(
          '静音海　·　回信',
          '「看得见，豆点。」',
          '窗台就在前面。小苏回头望去，树洞的灯还亮着，灯下一小截红围巾正使劲地晃。<br><br>「我一直都看得见。」<br>「折页，咱们回去接他们。」',
          '回去接大家',
          () => this.ride('wind'),
        )
        break
      case 17:
        this.puzzles.bridge(true)
        break
      case 18:
        this.sound.pattern()
        this.advance(19)
        this.story(
          '共生桥　·　两个方向',
          '「我来接你们啦！」',
          '豆点指了指桥的另一半。<br>「我们也来接你呀。」<br><br>蒲绒头顶的小伞往东一偏。<br>「起风了，一起去升风台！」',
          '一起走',
          () => this.close(),
        )
        break
      case 19:
        this.puzzles.wind(true)
        break
      case 20:
      case 21:
        this.moon.open()
        break
    }
  }
  lead(goal?: GuideGoal) {
    const p = this.p
    const walking = p.onRoute
    this.tour = goal
    if (!p.grounded || p.ride) {
      this.note('落稳脚再出发。')
      this.tour = undefined
      return
    }
    if (p.navigate(goal?.at || p.target.at)) return
    this.tour = undefined
    if (walking) return
    const target = goal?.at || p.target.at
    const stop = goal
      ? stops
          .map((q, j) => ({ q, j }))
          .filter(({ q }) => q.level <= this.s.i && q.at[0] < -55 === target[0] < -55)
          .sort(
            (a, b) =>
              dist(a.q.at[0], a.q.at[2], target[0], target[2]) -
              dist(b.q.at[0], b.q.at[2], target[0], target[2]),
          )[0]?.j
      : -1
    if (stop === undefined) {
      this.note('目的地在河对岸。跟着主线搭纸飞机后就可以过去。', 4)
      return
    }
    this.reroute = { goal, stop }
    const name = stop < 0 ? '本步起点' : stops[stop].name
    this.modal(
      'reroute',
      dialog(
        '折页带路　·　换一个起点',
        '这条路暂时走不通',
        `<p>从「${name}」出发，跟着折页继续${goal ? '「' + goal.title + '」' : '当前任务'}。已收集的物品会保留。</p><div class="choices">${button('close', '留在这里', 'ghost') + button('reroute', '换起点出发', 'primary', 'wing')}</div>`,
      ),
    )
  }
  guideSide(j: number) {
    const needsWater = j === 0 && !this.benchReady
    let at: Triple = needsWater ? [-22, 0, 43] : j === 1 && !this.s.other.length ? [51, 6, 49] : side[j].at
    this.close()
    this.p.route = []
    this.lead({
      at,
      group: seeds[j] + '的来信',
      title: needsWater ? '替豆点接露' : j === 1 && !this.s.other.length ? '回到书山土座' : side[j].name,
      help: needsWater ? '先去泉眼捧一滴额外的露水。' : side[j].description,
      bench: needsWater,
      fold: j === 1 && !this.s.other.length,
    })
  }
  moveTo(index: number) {
    const s = stops[index]
    if (!s || this.s.i < s.level) return
    this.tour = undefined
    this.close()
    this.p.teleport(s.at, s.face, false)
    this.p.resumeBend()
    this.sound.page()
    this.save()
    this.note('抵达　·　' + s.name)
  }
  listen() {
    if (this.panel === 'roots') {
      this.puzzles.hear()
      return
    }
    if (!this.p || this.panel || this.p.ride || this.festival.on) return
    if (this.s.i >= 11 && this.s.i <= 13 && this.p.near(this.p.target.at, this.p.target.r)) this.interact()
    else if (this.s.i >= 11) {
      this.p.listen()
      this.note('笃　·　咚　·　笃　　' + (collectionGoal(this.s)?.hint || this.p.target.tip))
    } else {
      this.p.wave = 1.1
      if (this.s.i === 2) {
        if (this.w.greetingUntil <= this.t) {
          this.sound.pattern(undefined, 0.38)
          this.w.greetingUntil = this.t + 1.96
          this.note(
            this.p.p.x < -55
              ? '小苏挥了挥叶子，麦粒又敲了三下。笃，咚，笃。'
              : '小苏挥了挥叶子。对岸回了三声。笃，咚，笃。',
            3.27,
          )
        }
      } else this.note('小苏挥了挥叶子。倾听会在静音海学会。')
    }
  }
  collect() {
    if (!this.p.grounded || this.p.ride || this.panel || this.pointCamera) return
    const s = this.s,
      p = this.p
    for (let [j, [x, z, n, d]] of secrets.entries())
      if (!(s.stars & (1 << j)) && p.near([x, 0, z], 1.75)) {
        s.stars |= 1 << j
        this.sound.grow()
        p.wave = 0.69
        this.w.stage.coin[j].visible = false
        this.note(
          s.stars === 4095
            ? '12 / 12　·　叶印集齐！新邮戳「十二盏灯」已收进明信片。'
            : '叶印 ' + count(s.stars) + ' / 12　·　' + n + '　　' + d,
          4.17,
        )
        this.save()
        this.hudState = ''
        break
      }
  }
  // Once a detour ends the main task is still stored in the journal. Keep
  // the local action in view until the player takes it or walks away.
  private cue(what: string) {
    const { s, p } = this
    // The bookmark bridge and optional stamp share the very same soil.
    // Finishing the main bridge must leave its destination in view.
    if (what === 'root' && s.i === 7 && !this.tour?.fold && !s.seedPath.length) return
    if (what === 'root' || (what === 'side1' && !s.other.length))
      return {
        title: '让叶桥托起折角',
        hint: '从土座向右上角连长四片叶子。',
        action: what === 'root' ? '再长一条叶桥' : '乘书签回土座',
        group: '麦粒的来信',
      }
    if (what === 'side1' && s.other.length)
      return {
        title: '取下折角邮票',
        hint: '翻开书页，取完邮票就能回到土座。',
        action: '取折角邮票',
        group: '麦粒的来信',
      }
    if (what === 'water' && !p.bonus)
      return {
        title: '替豆点接露',
        hint: '捧好这一滴，送到南边的叶子小凳。',
        action: '接一滴额外的露水',
        group: '豆点的来信',
      }
    if (what === 'side0')
      return {
        title: '浇醒叶子小凳',
        hint: this.benchReady ? '把露水送给卷起的叶子。' : '先去茶杯下捧一滴露水。',
        action: this.benchReady ? '浇醒叶凳' : '查看叶凳',
        group: '豆点的来信',
      }
    if (what === 'side2')
      return {
        title: '让两面风旗同向',
        hint: '转动风旗，让蒲绒搭上顺风。',
        action: '调整风旗',
        group: '蒲绒的来信',
      }
    if (s.i === 6 && p.p.y > 5.54 && p.p.x > 30 && p.p.x < 54 && Math.abs(p.p.z - 49) < 7) {
      if (what === 'quest')
        return {
          title: '从土座长出叶桥',
          hint: s.other.length ? '折角已接通，这次长向红书签。' : '长四片叶子，接到红书签。',
          action: '扎根',
        }
      return {
        title: '走到书页尽头',
        hint: '站上褐色的圆形土座，扎根长出叶桥。',
      }
    }
    if (s.i === 8 && p.p.y >= 17.95 && p.p.z < 18.7 && Math.abs(p.p.x - 79) < 10)
      return {
        title: '在书顶撑起纸帆',
        hint: '走到纸帆旁，迎着风升帆。',
        action: what === 'quest' ? '升帆' : undefined,
      }
    return
  }
  updateHud() {
    const p = this.p,
      s = this.s,
      q = p.target,
      goal = p.onRoute ? this.tour : undefined,
      [what, verb] = this.context(),
      cue = !goal && !p.onRoute ? this.cue(what) : undefined,
      token =
        s.i +
        '-' +
        s.day +
        '-' +
        s.stars +
        '-' +
        s.stamps +
        '-' +
        this.pref.labels +
        (goal?.title || cue?.hint || '')
    if (token !== this.hudState) {
      this.hudState = token
      label('chap', goal?.group || cue?.group || this.currentChapter)
      label('task', goal?.title || cue?.title || q.name)
      label('questHint', goal?.help || cue?.hint || collectionGoal(s)?.hint || greetings[s.i])
      visible('questHint', this.pref.labels)
      set(
        'count',
        icon('leaf') + ' ' + count(s.stars) + ' / 12　' + icon('stamp') + ' ' + count(s.stamps) + ' / 3',
      )
      $('listen').setAttribute('aria-label', s.i >= 11 ? '倾听' : '挥叶')
      set('listen', icon(s.i >= 11 ? 'ear' : 'leaf') + '<span>' + (s.i >= 11 ? '倾听' : '挥叶') + '</span>')
    }
    const a = [s.i, p.water, s.stamps, s.other.length].join()
    if (this.skillID !== a) {
      this.skillID = a
      set(
        'skills',
        abilities
          .filter(([i]) => learned(s, i))
          .map(([, n, d, ic]) => `<span title="${n}　${d}">${icon(ic)}</span>`)
          .join('') +
          (p.water
            ? `<b>${icon('drop')}捧着露水</b>`
            : s.i >= 6 && s.i < 21
              ? `<b>${icon('drop')}糖浆</b>`
              : ''),
      )
    }
    const guide = [what, p.onRoute, this.pref.touch, verb, s.i, cue?.group].join()
    if (this.navText !== guide) {
      this.navText = guide
      const stamp = what === 'root' && !cue?.group
      set('act', '<kbd>E</kbd>' + (stamp ? '折角邮票（可选）' : verb))
      const optional = stamp || what === 'cross' || what === 'empty' || (what === 'water' && p.bonus)
      $('act').classList.toggle('primary', !optional)
      $('act').classList.toggle('ghost', optional)
      visible('act', !!what)
      const routeLabel = s.i === 21 ? '去窗台' : cue?.group ? '继续主线' : '跟随折页'
      set('route', p.onRoute ? icon('pause') + '停止带路' : icon('wing') + routeLabel + ' <kbd>F</kbd>')
      $('route').classList.toggle('active', p.onRoute)
      visible('route', this.pref.assist && (p.onRoute || what !== 'quest') && (!cue?.group || s.i < 21))
    }
    let [x, y, z] = goal?.at || q.at,
      px = p.p.x,
      pz = p.p.z,
      d = dist(px, pz, x, z)
    const el = $('pin')
    if (cue?.group || (!goal && (what === 'quest' || s.i === 21)) || (goal && d < 2) || !this.pref.labels) {
      el.hidden = true
      return
    }
    el.hidden = false
    // Keep the marker above the lettering on the radio. Blend the height
    // across the approach so the marker doesn't jump at eight metres.
    const pinHeight = !goal && s.i === 10 ? 3.65 : 2.45 + 0.67 * smooth((d - 5.5) / 4.5)
    proj.set(x, y + pinHeight, z).project(this.w.camera)
    // A passed target can still be in front of the lens. Its label would
    // slide down over the courier as the player walks away.
    const bearing = delta(p.yaw, Math.atan2(x - px, pz - z))
    const back = proj.z > 1 || proj.z < -1 || (Math.cos(bearing) < -0.15 && Math.abs(proj.x) < 0.52)
    let X = proj.x,
      Y = proj.y
    const out = back || Math.abs(X) > 0.89 || Math.abs(Y) > 0.78
    if (out) {
      X = clamp(Math.sin(bearing) * 1.6, -0.84, 0.84)
      Y = back ? -0.39 : clamp(Y, -0.49, 0.49)
      if (back && Math.abs(X) < 0.52) X = bearing < 0 ? -0.79 : 0.79
      el.firstElementChild!.setAttribute('style', 'transform:rotate(' + (bearing - PI / 2) + 'rad)')
    } else el.firstElementChild!.removeAttribute('style')
    el.classList.toggle('away', out)
    this.placePin(el, (1 + X) * innerWidth * 0.5, (1 - Y) * innerHeight * 0.5)
    let txt = Math.max(1, Math.round(d)) + ' m'
    if (this.pinTitle !== txt) {
      this.pinTitle = txt
      el.lastElementChild!.textContent = txt
    }
  }

  placePin(el: HTMLElement, u: number, v: number) {
    // Keep the direction marker off the controls, including on a 520 × 320 viewport.
    const half = 38,
      h = 56,
      pad = 9
    const bounds = [
      'mission',
      'topright',
      'route',
      'act',
      'joy',
      'rightbuttons',
      'jump',
      'listen',
      'legend',
      'skills',
      'notice',
    ]
      .map((id) => $(id).getBoundingClientRect())
      .filter((b) => b.width > 0 && b.height > 0)
    const x = clamp(u, half + pad, innerWidth - half - pad),
      y = clamp(v, h + pad, innerHeight - pad)
    let score = Infinity,
      X = x,
      Y = y
    const xs = [x, innerWidth * 0.5],
      ys = [y, innerHeight * 0.54]
    for (const b of bounds) {
      xs.push(b.left - half - pad, b.right + half + pad)
      ys.push(b.top - pad, b.bottom + pad + h)
    }
    for (const a of xs) {
      if (a < half + pad || a > innerWidth - half - pad) continue
      for (const b of ys) {
        if (b < h + pad || b > innerHeight - pad) continue
        const d = (a - x) ** 2 + (b - y) ** 2
        if (d >= score) continue
        if (
          bounds.some(
            (q) => a + half + 3 > q.left && a - half - 3 < q.right && b + 3 > q.top && b - h - 3 < q.bottom,
          )
        )
          continue
        score = d
        X = a
        Y = b
        if (d === 0) break
      }
      if (score === 0) break
    }
    el.style.left = X + 'px'
    el.style.top = Y + 'px'
  }
  // The clock can cross midnight while the sealed letter is still open.
  updateSealClock() {
    const wait = document.querySelector<HTMLButtonElement>('#overlay [data-act=wait]')
    if (!wait || Date.now() < midnight) return
    if (document.activeElement === wait)
      document.querySelector<HTMLElement>('#overlay [data-act=send]')?.focus()
    wait.remove()
    label('sealedWhen', '现在跨年会从 10 秒倒计时开始，烟花持续 60 秒。随时可以回来看。')
  }
  waitForNight() {
    if (Date.now() >= midnight) {
      this.updateSealClock()
      return
    }
    this.modal(
      'wait',
      dialog(
        '北京时间 · 2027.01.01',
        '还要等多久？',
        `<div class="timer" id="until">${timeLeft(midnight - Date.now())}</div><p>保持此页打开，最后十秒自动进入倒计时。时间取自设备时钟。${this.storage && !this.conflict ? '关闭页面后，画好的糖格依然留在存档里。' : '进度暂时只在本页保留，刷新或关闭后可能丢失。'}</p><div class="choices">${button('close', '回到书桌', 'ghost') + button('send', '现在跨年', 'primary')}</div>`,
      ),
    )
    this.clockMode = 'wait'
  }
  watch() {
    const p = this.p
    if (
      !this.playing ||
      this.preview ||
      this.festival.on ||
      this.pointCamera ||
      p.ride ||
      this.clockMode ||
      !['', 'pause', 'roots', 'vane', 'echo', 'moon', 'sealed', 'journal', 'letter'].includes(this.panel)
    )
      return
    if (this.panel === 'roots' && this.puzzles.waiting) return
    this.save()
    const at = p.grounded ? p.here : p.lastSafe || safePoints[this.s.i]
    const { yaw, pitch, len, pose, followBend, targetAngle } = p
    const face = this.w.hero.base.rotation.y,
      night = this.w.weather.night
    const panel = this.panel,
      shade = !$('shade').hidden
    const focus = document.activeElement as HTMLElement
    this.panel = ''
    visible('overlay', false)
    visible('shade', false)
    this.afterPreview = () => {
      this.preview = false
      p.teleport(at, yaw, false)
      p.pitch = pitch
      p.len = len
      p.pose = pose
      p.followBend = followBend
      p.targetAngle = targetAngle
      p.bloomPreview = true
      this.w.hero.base.rotation.y = face
      this.w.weather.night = night
      this.panel = panel
      if (panel) {
        visible('overlay')
        visible('shade', shade)
        if (panel === 'roots') this.puzzles.display()
        if (focus?.isConnected) focus.focus({ preventScroll: true })
      } else this.resume()
      this.save()
    }
    this.preview = true
    this.show(this.live)
  }
  show(real: boolean) {
    if (!this.afterPreview) {
      this.close()
      this.save()
    }
    this.mouse.suspend()
    this.lastCaption = ''
    this.lastCount = -1
    this.photo = undefined
    this.p.teleport([0, 6, -86], 0, false)
    this.p.bloomPreview = false
    this.w.hero.bloom = 0
    this.sound.wind(0.02)
    visible('hud', false)
    visible('theatre')
    visible('journey', false)
    visible('notice', false)
    this.festival.launch(
      this.s.mask,
      real ? (Date.now() - midnight) / 1000 : -10,
      real,
      !this.preview || this.s.seen,
    )
    this.w.weather.night = 1
    this.w.weather.sky.uniforms.morning.value = 0
    set('skip', (this.preview ? '返回' : '读信') + ' ' + icon('next'))
    this.festivalText(this.festival.time)
  }
  festivalText(t: number) {
    let remaining = Math.max(0, Math.ceil(-t))
    if (remaining !== this.lastCount) {
      this.lastCount = remaining
      label('seconds', remaining ? String(remaining) : '')
      $('seconds').classList.remove('beat')
      if (remaining) {
        void $('seconds').offsetWidth
        $('seconds').classList.add('beat')
      }
    }
    let tag =
      t < 0
        ? '2026.12.31　·　一起倒数'
        : t < 6.4
          ? '2027.01.01　　新年快乐'
          : t >= 53.8
            ? '给酥壳 Sarika　·　今晚，换我们画月亮'
            : ''
    const scene = this.festival.shot
    if (scene === 1) tag = t < 25.78 ? '平时，你念晚安给我们听。' : '今晚，换我们陪你到十二点。'
    if (scene === 2)
      tag =
        t < 39.44
          ? '原来，我们走了一整晚的路，就在你的书桌上。'
          : '出发时只有一张纸。回来时，我们长出了一座桥。'
    $('festText').style.opacity = '' + this.festival.fade
    this.p.bloomPreview = t >= 0 && (!this.preview || this.s.seen)
    if (this.lastCaption !== tag) {
      this.lastCaption = tag
      label('caption', tag)
    }
  }
  capture() {
    const out = document.createElement('canvas'),
      r = this.w.renderer
    out.width = r.domElement.width
    out.height = r.domElement.height
    out.getContext('2d')!.drawImage(r.domElement, 0, 0)
    return out
  }
  snapshot() {
    download(this.w.still(), '小苏的跨年留影-' + Date.now() + '.png')
    this.note('画面已交给浏览器保存。')
  }
  finish() {
    if (!this.festival.on) return
    const f = this.festival,
      attended = f.real && Date.now() >= midnight
    if (!this.preview) this.makePhoto()
    f.stop()
    visible('theatre', false)
    if (this.preview) {
      const complete = this.afterPreview
      this.afterPreview = undefined
      if (complete) {
        if (attended) this.s.watched = true
        complete()
      } else this.title()
      return
    }
    if (attended) this.s.watched = true
    this.s.seen = true
    this.s.i = 21
    this.p.teleport([0, 6, -81], 0, false)
    this.w.invalidate()
    this.save()
    this.letter()
  }
  letter() {
    const s = this.s
    const text =
      s.wish.trim() || s.signed.trim()
        ? `<div class="personal">${esc(s.wish)} ${s.signed ? '　—— ' + esc(s.signed) : ''}</div>`
        : ''
    this.modal(
      'letter',
      dialog(
        '树洞邮局　·　在月光下展开',
        '给酥壳 Sarika',
        `<div class="letterbody" tabindex="0" aria-label="新年回信，可上下滚动">${endLetter.map((s) => `<p>${s}</p>`).join('')}${text}
 <p class="sign">小苏、豆点、麦粒、蒲绒　敬上</p></div>
 <div class="choices">${button('close', '回到书桌') + button('send', '再看烟花', 'ghost') + button('card', '制作明信片', 'primary', 'post')}</div>`,
        'letter wide',
      ),
    )
  }
  makePhoto() {
    const { w, p, festival: f, sound } = this
    const stored = p.here,
      angle = p.yaw,
      tilt = p.pitch,
      face = w.hero.base.rotation.y
    const disabled = sound.suppressed
    try {
      sound.suppressed = true
      p.teleport([0, 6, -86], 0, false)
      p.bloomPreview = true
      w.hero.bloom = 1
      w.setSurface(1702, 787, 1)
      w.camera.aspect = 1702 / 787
      w.camera.fov = 57
      w.camera.updateProjectionMatrix()
      f.launch(this.s.mask, -1, false)
      for (let t = -0.8; t < 4.01; t += 0.2) f.update(t)
      f.update(4.03)
      f.fire.material.uniforms.screen.value = 960
      p.draw(4.03, 0.5, false, true)
      w.draw(4.03, 0.033, 1, true, true)
      this.photo = this.capture()
    } finally {
      sound.suppressed = disabled
      f.stop()
      w.resize()
      p.teleport(stored, angle, false)
      p.pitch = tilt
      w.hero.base.rotation.y = face
      p.draw(this.t, 0.036)
      w.draw(this.t, 0.036, w.night, false, true)
    }
  }
  card() {
    if (!this.photo) this.makePhoto()
    const s = this.s
    const stampBtn = ['月光邮戳', ...stamps, '十二盏灯']
      .map((n, j) =>
        !j || (j === 4 ? s.stars === 4095 : s.stamps & (1 << (j - 1)))
          ? button('use-' + j, n, s.stamp === j ? 'sel' : 'ghost')
          : '',
      )
      .join('')
    this.modal(
      'card',
      dialog(
        '仅保存到此设备　·　1800 × 1200',
        '窗台上的合影',
        `<div id="printArea"></div>
 <div class="choices marks">${stampBtn}</div>
 <label class="opt"><input id="localPrint" type="checkbox" ${s.print ? 'checked' : ''}/>印上祝福和署名</label>
 <div class="choices">${button('letter', '读信') + button('close', '回到书桌', 'ghost') + button('download', '<span id="cardFeedback" aria-live="polite">保存明信片</span>', 'primary', 'post')}</div>`,
        'card wide',
      ),
    )
    const redraw = () => {
      const a = postcard(s, this.photo)
      a.id = 'cardPage'
      $('printArea').replaceChildren(a)
    }
    redraw()
    $('localPrint').onchange = () => {
      s.print = $<HTMLInputElement>('localPrint').checked
      redraw()
      this.save()
    }
  }
  camera() {
    if (!this.p.grounded || this.p.ride) {
      this.note('双脚落地后，就可以拍照了。')
      return
    }
    this.close()
    this.save()
    this.pointCamera = true
    this.mouse.resume()
    this.w.portraitBlur = this.w.quality > 0
    $('lensBtn').setAttribute('aria-pressed', String(this.w.portraitBlur))
    this.closeUp = false
    label('faceBtn', '看镜头')
    label('poseBtn', this.p.water ? '笑一笑' : '挥叶')
    $('faceBtn').setAttribute('aria-pressed', 'false')
    $('poseBtn').setAttribute('aria-pressed', 'false')
    $('flowerBtn').setAttribute('aria-pressed', String(this.p.bloomPreview))
    const p = this.p
    this.photoBend = p.followBend
    this.photoTurn = p.targetAngle
    this.oldYaw = p.yaw
    this.oldPitch = p.pitch
    this.oldLen = p.len
    this.oldFace = this.w.hero.base.rotation.y
    if (this.w.groupInReach) this.w.hero.base.rotation.y = -p.yaw
    p.stop()
    visible('photo')
    visible('hud', false)
    visible('flowerBtn', this.s.i >= 21)
    document.querySelector('[data-act=groupShot]')?.remove()
    if (this.s.stamps === 7 && this.s.i >= 21)
      $('flowerBtn').insertAdjacentHTML('afterend', button('groupShot', '围读', 'ghost'))
    visible('notice', false)
    document.querySelector('#photo .eyeline')!.textContent = this.pref.touch
      ? '拖动转向　·　双指缩放'
      : '滚轮缩放 · P 保存 · ~ 切换鼠标 · Esc 返回'
  }
  openBook(x: number, y: number, z: number, scale: number) {
    const b = this.w.stage
    b.reading.visible = true
    b.reading.position.set(x, y, z)
    b.reading.scale.setScalar(scale)
    b.reading.rotation.x = 0.124
    b.pageTime = this.t - (this.pref.reduced ? 2 : 0)
    this.sound.page()
  }
  sit(kind: string) {
    this.camera()
    this.startPos = this.p.here
    const pos: Triple =
      kind === 'book' ? [63.396, 6.33, 39] : kind === 'bridge' ? [-56.21, 0.12, 37.39] : [-34.61, 0.49, 55]
    this.p.teleport(pos, 0, false)
    this.w.hero.base.rotation.y = 0.169
    this.w.bench = kind
    if (this.s.i < 19)
      document.querySelector('#photo .eyeline')!.textContent =
        kind === 'book' ? '这一页，等你来一起读。' : '等你过了桥，我们就这样坐。'
    this.p.len = innerHeight > innerWidth ? 4.21 : 3.81
    this.p.pitch = 0.155
    if (kind === 'book') this.openBook(64, 6.471, 39.96, 0.74)
    visible('notice', false)
    document.querySelector('[data-act=groupShot]')?.remove()
  }
  groupShot() {
    if (!this.startPos) this.startPos = this.p.here
    this.p.teleport([-0.67, 6, -86.33], 0, false)
    this.p.len = 5.24
    this.p.pitch = 0.144
    visible('notice', false)
    this.posing = true
    this.closeUp = false
    label('faceBtn', '看镜头')
    label('poseBtn', this.p.water ? '笑一笑' : '挥叶')
    $('faceBtn').setAttribute('aria-pressed', 'false')
    $('poseBtn').setAttribute('aria-pressed', 'false')
    document.querySelector('[data-act=groupShot]')?.remove()
    this.w.hero.base.rotation.y = 0
    this.p.wave = 1.3
    this.openBook(0, 6.49, -85.04, 0.96)
  }
  stopPhoto() {
    let p = this.p
    this.pointCamera = false
    this.w.portraitBlur = false
    this.posing = false
    this.w.bench = ''
    this.w.stage.reading.visible = false
    if (this.startPos) {
      p.teleport(this.startPos, this.oldYaw, false)
      this.startPos = undefined
    }
    p.followBend = this.photoBend
    p.targetAngle = this.photoTurn
    p.yaw = this.oldYaw
    p.pitch = this.oldPitch
    p.len = this.oldLen
    this.w.hero.base.rotation.y = this.oldFace
    p.bloomPreview = true
    visible('photo', false)
    visible('notice', false)
  }
  settings() {
    const b = this.pref
    const toggle = (id: keyof typeof prefs, title: string) =>
      `<label class="row"><span>${title}</span><input data-pref="${id}" type="checkbox" ${b[id] ? 'checked' : ''}/></label>`
    this.modal(
      'settings',
      dialog(
        '树洞邮局',
        '游戏设置',
        `
 <div class="settingList">${toggle('sound', '全部声音')}
 <label class="row"><span>总音量 <span id="volumeReading">${Math.round(b.volume * 100)}%</span></span><input type="range" aria-label="总音量" data-pref="volume" min="0" max="1" value="${b.volume}" step=".01"/></label>
 ${toggle('music', '背景音乐') + toggle('effects', '环境与动作音效')}
 <label class="row"><span>画质</span><select data-pref="quality"><option value="-1" ${b.autoQuality ? 'selected' : ''}>自动 · ${this.w?.eco ? '流畅优先' : b.quality ? '标准' : '轻量'}</option>${['轻量 · 省电', '标准 · 阴影', '高清 · 精细阴影'].map((n, j) => `<option value="${j}" ${!b.autoQuality && b.quality === j ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
 <label class="row"><span>视角灵敏度</span><input type="range" data-pref="look" min=".3" max="2.5" value="${b.look}" step=".1"/></label>
 ${toggle('assist', '自动转向和折页带路') + toggle('labels', '目标标记和任务提示') + toggle('touch', '显示触屏摇杆和按键') + toggle('reduced', '减少闪烁和动态效果')}</div>
 <div class="choices">${button('full', '切换全屏', 'ghost', 'full') + button('close', '完成', 'primary', 'check')}</div>`,
      ),
    )
    if (!this.sound.supported) {
      const list = document.querySelector('.settingList')!
      for (const id of ['sound', 'volume', 'music', 'effects'])
        list
          .querySelector('[data-pref="' + id + '"]')
          ?.closest('.row')
          ?.remove()
      list.insertAdjacentHTML(
        'beforebegin',
        '<p class="note">这个浏览器不支持游戏音频。倾听时看水纹的大小，也能认出伙伴的暗号。</p>',
      )
    }
    for (let e of document.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-pref]'))
      e.oninput = () => {
        const k = e.dataset.pref!,
          value = e instanceof HTMLInputElement && e.type === 'checkbox' ? e.checked : Number(e.value)
        if (k === 'quality') {
          this.pref.autoQuality = value === -1
          this.pref.quality = this.pref.autoQuality ? (mobile ? 0 : 1) : Number(value)
          if (this.w) {
            this.w.eco = false
            this.w.slow = 0
            this.w.resize()
          }
          const entry = e.querySelector('option[value="-1"]')
          if (entry) entry.textContent = '自动 · ' + (mobile ? '轻量' : '标准')
        } else Object.assign(this.pref, { [k]: value })
        if (k === 'assist' && this.p) {
          if (this.pref.assist) this.p.aim()
          else {
            this.p.followBend = false
            this.p.targetAngle = null
          }
        }
        const turnsOn =
          ((k === 'sound' || k === 'music' || k === 'effects') && value) ||
          (k === 'volume' && Number(value) > 0)
        if (turnsOn && !this.pref.effects && !this.pref.music) {
          this.pref.effects = this.pref.music = true
          for (const cb of document.querySelectorAll<HTMLInputElement>(
            '[data-pref=effects],[data-pref=music]',
          ))
            cb.checked = true
        }
        if (turnsOn) {
          this.pref.sound = true
          if (!this.pref.volume) this.pref.volume = prefs.volume
        } else if (k === 'volume') this.pref.sound = false
        if ((k === 'effects' || k === 'music') && !this.pref.effects && !this.pref.music) {
          this.pref.sound = false
          document.querySelector<HTMLInputElement>('[data-pref=sound]')!.checked = false
        }
        if (this.sound.supported) {
          document.querySelector<HTMLInputElement>('[data-pref=sound]')!.checked = this.pref.sound
          document.querySelector<HTMLInputElement>('[data-pref=volume]')!.value = String(this.pref.volume)
          label('volumeReading', Math.round(this.pref.volume * 100) + '%')
        }
        if (this.pref.sound) this.sound.init()
        this.appearance()
        write(cfgKey, this.pref)
      }
  }
  help() {
    const info = [
      [
        '移动与观察',
        'WASD 移动，Shift 快跑。空格跳，学会展叶后在空中按住滑翔。滚轮调远近，方向键也能转动镜头。',
      ],
      [
        '鼠标视角',
        '单击场景或按 ~ 锁定鼠标，直接移动鼠标转向。左键互动，右键挥叶或倾听。按 ~ 或 Esc 释放鼠标，仍可按住左键拖动。',
      ],
      [
        '互动与找路',
        '靠近发光点按 E，按 Q 倾听或挥叶。R 转向目标，F 让折页带路，移动可随时接管。卡住时按 H 回任务起点。',
      ],
      [
        '手帐与拍照',
        'G 查看地图、传送或追踪委托。P 进入相机，再按一次下载。N 去窗边看烟花。M 静音，Esc 暂停或退出面板。',
      ],
      ['触屏', '建议横屏。左下摇杆拉满快跑，右手拖动画面转向。点任务卡看提示，点金色按钮互动。'],
      ['离线存档', '进度自动保存在当前浏览器。请从同一位置打开游戏，清除浏览器数据会丢失进度。'],
    ]
    this.modal(
      'help',
      dialog(
        '绒叶旅行手册',
        '怎么出发',
        '<div class="helpRows">' +
          info.map(([n, d]) => `<div class="gridrow"><b>${n}</b><p>${d}</p></div>`).join('') +
          `</div><div class="choices">${button('close', '知道了', 'primary')}</div>`,
        'wide guide',
      ),
    )
  }
  about() {
    const source =
      location.origin + '/' === __HOMEPAGE__
        ? '<a class="sourceLink" href="/source.zip" download="suke-2027-source.zip">下载源码 · MITNC-1.0</a>'
        : ''
    this.modal(
      'credits',
      dialog(
        '非官方粉丝作品　·　Web 单机版 1.0.7',
        '今晚，换我们画月亮',
        `<p class="quote">今年最后一封信，寄给一直在收信的人。</p><p>给酥壳 Sarika 和陪她一路走来的大家。小苏是一株绵毛水苏，它想做的事很小，刚好需要一整张书桌的冒险。</p><p class="note">全篇故事、角色和信件皆为同人虚构。游戏里的「寄出」只会点亮窗外的月光，不会把信息发送给任何人。</p><p class="note">第三人称体素冒险　·　Three.js 引擎<br>角色与场景由程序建模，封面为 AI 辅助制作的插画。原创配乐《邮包里的春天》和《窗边的零点》由 Sound 生成，动作与环境音由浏览器实时合成。</p><div class="choices">${button('close', '收好', 'primary')}${source}</div>`,
        'wide',
      ),
    )
  }
  pause() {
    if (this.p?.ride || this.festival?.on) return
    this.save()
    this.modal(
      'pause',
      dialog(
        '单机冒险　·　' + this.currentChapter,
        '让叶子歇一歇',
        `
 <div class="menu">${button('close', '继续远行', 'primary', 'leaf') + button('map', '地图和手帐', 'ghost', 'map') + button('camera', '拍张照片', 'ghost', 'camera') + button('help', '操作说明', 'ghost', 'hint') + button('settings', '游戏设置', 'ghost', 'gear') + button('home', this.s.i === 21 ? '回到窗台' : '回任务起点', 'ghost', 'pin') + button('title', '回标题页', 'ghost', 'post')}
 ${this.s.seen ? button('letter', '再读信', 'ghost', 'post') + button('light', this.s.day ? '换回清晨' : '切换夜色', 'ghost', 'star') : ''}${button('watch', this.live ? '零点观景' : this.s.seen ? '重看烟花' : '去窗边看', 'ghost', 'moon')}</div>
 <p class="note">${this.conflict ? '另一页已保存新进度。本页不再自动保存。刷新将载入另一页的进度。' : this.storage ? '已经自动保存到当前浏览器。' : '暂时无法保存。进度仅在本页保留，刷新或关闭后可能丢失。'}</p>`,
      ),
    )
  }
  action(a: string) {
    this.sound.init()
    if (a !== 'audio' && a !== 'interact') this.sound.tap()
    const p = this.p
    if (a === 'play') void this.play()
    else if (a === 'preview') void this.play(true)
    else if (a === 'reload') location.reload()
    else if (a === 'credits') this.about()
    else if (a === 'help') this.help()
    else if (a === 'pause') this.pause()
    else if (a === 'reset') {
      this.resetRecord = currentRecord()
      this.modal(
        'reset',
        dialog(
          '重新出发',
          '重新打开第一封信？',
          `<p>从树洞开始新的冒险会覆盖本机现有进度，包括邮票、月亮和祝福。</p><div class="choices">${button('close', '保留进度', 'ghost') + button('new', '重新出发', 'primary')}</div>`,
        ),
      )
    } else if (a === 'new') void this.play(false, true)
    else if (a === 'audio') {
      if (!this.sound.supported) {
        this.note('这个浏览器不支持游戏音频。倾听时可以看水纹的大小。')
        return
      }
      this.pref.sound = !this.pref.sound
      if (this.pref.sound) {
        if (!this.pref.music && !this.pref.effects) this.pref.music = this.pref.effects = true
        if (this.pref.volume === 0) this.pref.volume = prefs.volume
        this.sound.init()
        this.sound.tap()
      }
      this.appearance()
      write(cfgKey, this.pref)
    } else if (a === 'full') {
      try {
        const r = document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
        void r.catch(() => this.note('浏览器没有开放全屏，可尝试 F11。'))
      } catch {
        this.note('浏览器没有开放全屏，可尝试 F11。')
      }
    } else if (a === 'settings') this.settings()
    else if (a === 'title') this.title()
    else if (a === 'close' && this.panel === 'moon' && document.querySelector('.largeGrid'))
      this.moon.click('zoomGrid')
    else if (a === 'close' || a === 'ok') this.close()
    else if (a === 'home') {
      this.tour = undefined
      this.close()
      p.home()
      this.save()
    } else if (a === 'map' || a === 'openLetters' || a === 'openLeaves') {
      this.journal.selected = -1
      this.journal.open(a === 'openLetters' ? 2 : a === 'openLeaves' ? 3 : 0)
    } else if (a === 'tip') {
      const goal = p.onRoute ? this.tour : undefined
      if (goal) {
        this.modal(
          'tip',
          dialog(
            esc(goal.group),
            esc(goal.title),
            `<p>${esc(goal.help)}</p><p class="note">停下后可以继续主线，随时从手帐再出发。</p><div class="choices">${button('close', '停止带路') + button('map', '地图', 'ghost', 'map') + button('continueTour', '继续带路', 'primary', 'wing')}</div>`,
          ),
        )
        return
      }
      const q = p.target,
        cue = !p.onRoute ? this.cue(this.context()[0]) : undefined
      if (cue?.action) {
        this.modal(
          'tip',
          dialog(
            cue.group || this.currentChapter,
            cue.title,
            `<p>${cue.hint}</p><div class="choices">${button('close', '返回') + button('map', '手帐', 'ghost', 'map') + button('doHere', cue.action, 'primary', 'leaf')}</div>`,
          ),
        )
        return
      }
      const collection = collectionGoal(this.s)
      if (collection) {
        this.modal(
          'tip',
          dialog(
            this.currentChapter,
            q.name,
            `<p>${collection.hint}</p><p class="note">${q.tip}</p>
          <div class="choices">${button('home', '回到窗台') + button('map', '手帐', 'ghost', 'map') + button(collection.action, collection.label, 'primary', 'post')}</div>`,
          ),
        )
        return
      }
      this.modal(
        'tip',
        dialog(
          this.currentChapter,
          cue?.title || q.name,
          `<p>${cue?.hint || q.tip}</p><p class="note">${this.pref.touch ? '点击发光标记可以调整方向。' : '按 R 面向目标，按 F 让折页带路。'} 卡住时可以回到这一步的起点。</p><div class="choices">${button('home', '回任务起点') + button('map', '地图', 'ghost', 'map') + button('goto', '折页带路', 'primary', 'wing')}</div>`,
        ),
      )
    } else if (a === 'doHere' && this.panel === 'tip') {
      this.close()
      if (this.context()[0] === 'side1' && !this.s.other.length) this.bookmarkReturn()
      else this.interact()
    } else if (a === 'continueTour' && this.tour) {
      const goal = this.tour
      this.close()
      this.lead(goal)
    } else if (a === 'goto') {
      this.close()
      p.route = []
      this.lead()
    } else if (a === 'reroute' && this.reroute) {
      const { stop, goal } = this.reroute
      this.reroute = undefined
      if (stop < 0) {
        this.close()
        p.home()
        this.save()
      } else this.moveTo(stop)
      this.tour = goal
      p.navigate(goal?.at || p.target.at)
    } else if (a === 'orient') {
      if (p.onRoute && this.tour) p.turnAt(this.tour.at)
      else p.aim(false, true)
    } else if (a === 'guide') this.lead()
    else if (a === 'mouse') this.mouse.toggle()
    else if (a === 'interact') this.interact()
    else if (a === 'listen') this.listen()
    else if (a === 'land' && p.ride) p.fly(0, true)
    else if (a === 'snap') this.snapshot()
    else if (a === 'camera') this.camera()
    else if (a === 'focus') {
      this.w.portraitBlur = !this.w.portraitBlur
      $('lensBtn').setAttribute('aria-pressed', String(this.w.portraitBlur))
    } else if (a === 'groupShot') this.groupShot()
    else if (a === 'pose') {
      p.wave = 0
      p.pose = p.pose === 'wave' ? 'smile' : p.pose === 'smile' ? 'idle' : p.water ? 'smile' : 'wave'
      label(
        'poseBtn',
        p.pose === 'wave' ? '笑一笑' : p.pose === 'smile' ? '站好' : p.water ? '笑一笑' : '挥叶',
      )
      $('poseBtn').setAttribute('aria-pressed', String(p.pose !== 'idle'))
    } else if (a === 'selfie') {
      this.w.hero.base.rotation.y = -p.yaw
      p.wave = 0
      if (!this.posing && !this.w.bench) {
        this.closeUp = !this.closeUp
        p.len = this.closeUp ? 2.96 : this.oldLen
        p.pitch = this.closeUp ? 0.092 : this.oldPitch
        label('faceBtn', this.closeUp ? '拉远' : '看镜头')
        $('faceBtn').setAttribute('aria-pressed', String(this.closeUp))
      }
    } else if (a === 'flower') {
      p.bloomPreview = !p.bloomPreview
      $('flowerBtn').setAttribute('aria-pressed', String(p.bloomPreview))
    } else if (a === 'skip') this.finish()
    else if (a === 'light' && this.s.i === 21) {
      this.s.day = 1 - this.s.day
      this.close()
      this.save()
    } else if (a === 'watch') this.watch()
    else if (a === 'send') {
      if (this.panel === 'letter') this.watch()
      else this.show(false)
    } else if (a === 'wait') this.waitForNight()
    else if (a === 'moon') this.moon.open()
    else if (a === 'default') {
      this.s.draft = moonMasks[0]
      this.moon.seal()
    } else if (a === 'letter') this.letter()
    else if (a === 'card') this.card()
    else if (a === 'download') {
      download($<HTMLCanvasElement>('cardPage').toDataURL('image/png'), '今晚换我们画月亮-新年明信片.png')
      // Keep the acknowledgement inside the button on short and portrait screens.
      const feedback = $('cardFeedback')
      feedback.textContent = '已请求保存'
      clearTimeout(this.cardFeedback)
      this.cardFeedback = window.setTimeout(() => {
        feedback.textContent = '保存明信片'
      }, 2300)
    } else if (a.startsWith('use-')) {
      this.s.stamp = Number(a.split('-')[1])
      this.save()
      this.card()
    } else if (this.panel === 'journal') {
      const [what, raw] = a.split('-'),
        j = Number(raw)
      if (what === 'tab') this.journal.open(j)
      else if (what === 'mark') this.journal.select(j)
      else if (what === 'travel') this.moveTo(j)
      else if (what === 'side') this.guideSide(j)
      else if (what === 'stamp') {
        this.s.stamp = j + 1
        this.save()
        this.journal.open(2)
      } else if (what === 'star') {
        const [x, z, title, words] = secrets[j]
        this.close()
        p.route = []
        if (p.near([x, 0, z], 1.75)) {
          this.tour = undefined
          if (this.s.stars & (1 << j)) this.note(title + '　·　' + words, 4.17)
          else this.collect()
          return
        }
        this.lead({
          at: [x, 0, z],
          group: '叶印　·　自由探索',
          star: this.s.stars & (1 << j) ? j : undefined,
          title,
          help:
            this.s.stars & (1 << j) ? '回到叶芽旁，再读一次这里的留言。' : '靠近金色叶芽就能把它收入手帐。',
        })
      }
    } else if (this.panel === 'moon') this.moon.click(a)
    else if (this.panel) this.puzzles.action(a)
  }
  key(e: KeyboardEvent) {
    const k = e.code,
      p = this.p,
      isText =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
    if (e.type === 'keyup') {
      p?.keys.delete(k)
      if (p && k === 'Space') p.jumping = false
      return
    }
    if (e.isComposing || e.altKey || this.building) return
    if (e.ctrlKey || e.metaKey) {
      if (this.panel === 'moon' && !isText && (k === 'KeyZ' || k === 'KeyY')) {
        e.preventDefault()
        if (this.moon.cursor === null) this.moon.click(k === 'KeyY' || e.shiftKey ? 'redo' : 'undo')
      }
      return
    }
    if (
      !isText &&
      !this.panel &&
      this.playing &&
      !p.ride &&
      !this.festival.on &&
      (k === 'Backquote' || e.key === '~' || e.key === '`')
    ) {
      e.preventDefault()
      if (!e.repeat) this.mouse.toggle()
      return
    }
    if (k === 'Tab') {
      if (this.mouse.busy) this.mouse.release()
      if (this.panel) {
        const controls = Array.from(
          $('overlay').querySelectorAll<HTMLElement>(
            'button:enabled, textarea:enabled, input:enabled, select:enabled, a[href], [tabindex="0"]',
          ),
        ).filter((b) => b.getClientRects().length)
        const current = controls.indexOf(document.activeElement as HTMLElement)
        if (
          controls.length &&
          (current === -1 || (e.shiftKey ? !current : current === controls.length - 1))
        ) {
          e.preventDefault()
          controls[e.shiftKey ? controls.length - 1 : 0].focus()
        }
      }
      return
    }
    if (isText && k !== 'Escape') return
    if (k === 'KeyM' && !e.repeat && this.panel !== 'settings') {
      this.action('audio')
      return
    }
    if (k === 'KeyN' && !e.repeat && this.playing) {
      this.watch()
      return
    }
    if (k === 'Escape') {
      e.preventDefault()
      if (e.repeat) return
      if (!this.panel && this.mouse.escape()) return
      if (this.panel === 'moon' && document.querySelector('.largeGrid')) this.moon.click('zoomGrid')
      else if (this.panel || this.pointCamera) this.close()
      else if (this.playing) {
        if (this.festival.on) this.finish()
        else if (this.p.ride) this.p.fly(0, true)
        else this.pause()
      }
      return
    }
    if (
      (k === 'Space' || k === 'Enter') &&
      document.activeElement instanceof HTMLButtonElement &&
      document.activeElement.matches(':focus-visible')
    )
      return
    if (e.repeat) {
      if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(k)) e.preventDefault()
      return
    }
    if (this.panel) {
      if (['Space', 'Enter', 'KeyE'].includes(k) && this.panel === 'story') {
        e.preventDefault()
        this.close()
      } else if (
        this.panel === 'tip' &&
        (k === 'KeyE' || k === 'Enter') &&
        $('overlay').querySelector('[data-act="doHere"]')
      ) {
        e.preventDefault()
        this.action('doHere')
      } else if (this.panel === 'roots') {
        e.preventDefault()
        this.puzzles.key(k)
      } else if (this.panel === 'echo' && /^(Digit|Numpad)[123]$/.test(k))
        this.puzzles.chooseBeat(Number(k.at(-1)) - 1)
      else if (this.panel === 'vane') {
        if (/^(Digit|Numpad)[123]$/.test(k)) {
          const index = Number(k.at(-1)) - 1
          if (index < this.puzzles.vane.length) this.action('vane-' + index)
        } else if ((k === 'KeyE' || k === 'Enter') && $('overlay').querySelector('[data-act="windDone"]'))
          this.action('windDone')
      } else if (this.panel === 'journal' && k === 'KeyG') this.close()
      return
    }
    if (!this.playing) {
      if (k === 'Enter' || k === 'Space') {
        e.preventDefault()
        void this.play()
      }
      return
    }
    if (this.festival.on) {
      if (k === 'KeyP') this.snapshot()
      return
    }
    if (!p) return
    this.sound.init()
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(k)) e.preventDefault()
    p.keys.add(k)
    if (p.ride) {
      if (k === 'Enter') p.fly(0, true)
      return
    }
    if (k === 'KeyP') {
      if (this.pointCamera) this.snapshot()
      else this.camera()
      return
    }
    if (this.pointCamera) {
      if (k === 'KeyQ') this.snapshot()
      return
    }
    switch (k) {
      case 'KeyG':
        this.action('map')
        break
      case 'KeyE':
      case 'Enter':
        this.interact()
        break
      case 'Space':
        p.jump()
        break
      case 'KeyR':
        this.action('orient')
        break
      case 'KeyQ':
        this.listen()
        break
      case 'KeyF':
        this.lead()
        break
      case 'KeyH':
        this.action('home')
        break
      case 'KeyC':
        this.action('tip')
        break
    }
  }
  bind() {
    window.addEventListener('keydown', (e) => this.key(e))
    window.addEventListener('keyup', (e) => this.key(e))
    // A secondary touch on a button does not reliably generate a browser
    // click while the first finger holds the joystick.
    const taps = new Map<number, { button: HTMLButtonElement; x: number; y: number }>()
    let forwarded: { button: HTMLButtonElement; id: number; until: number } | undefined
    const releaseTap = (e: PointerEvent) => {
      const state = taps.get(e.pointerId)
      taps.delete(e.pointerId)
      if (!state || e.type === 'pointercancel') return
      const { button, x, y } = state
      if (
        !button.isConnected ||
        button.disabled ||
        button.closest('[hidden]') ||
        Math.hypot(e.clientX - x, e.clientY - y) > 17
      )
        return
      const up = document.elementFromPoint(e.clientX, e.clientY)
      if (!up || !button.contains(up)) return
      e.preventDefault()
      forwarded = { button, id: e.pointerId, until: performance.now() + 480 }
      button.click()
      button.blur()
    }
    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' || e.isPrimary) return
      const button = (e.target as Element).closest<HTMLButtonElement>(
        '#hud button[data-act],#overlay button[data-act],#photo button[data-act],#journey button[data-act],#theatre button[data-act]',
      )
      if (button) taps.set(e.pointerId, { button, x: e.clientX, y: e.clientY })
    })
    document.addEventListener('pointerup', releaseTap)
    document.addEventListener('pointercancel', releaseTap)
    document.addEventListener('click', (e) => {
      if (
        forwarded &&
        e.isTrusted &&
        'pointerId' in e &&
        forwarded.id === e.pointerId &&
        performance.now() < forwarded.until &&
        forwarded.button.contains(e.target as Node)
      ) {
        forwarded = undefined
        return
      }
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')
      if (!b || b.hasAttribute('disabled') || b.closest('[hidden]') || this.building) return
      if (this.panel && !$('overlay').contains(b)) return
      const a = b.dataset.act!
      if (e instanceof MouseEvent && e.detail > 0) b.blur()
      this.action(a)
    })
    // Windows sends contextmenu on release, after a right click may have
    // opened a listening puzzle over the game. Consume only that gesture.
    let sceneRight = false
    document.addEventListener(
      'mousedown',
      () => {
        sceneRight = false
      },
      true,
    )
    document.addEventListener(
      'mouseup',
      (e) => {
        if (e.button === 2)
          window.setTimeout(() => {
            sceneRight = false
          }, 0)
      },
      true,
    )
    window.addEventListener('blur', () => {
      sceneRight = false
    })
    document.addEventListener(
      'contextmenu',
      (e) => {
        if (sceneRight || e.target === canvas || e.target === $('joy')) e.preventDefault()
      },
      true,
    )
    let drag = -1,
      joy = -1,
      jump = -1,
      ox = 0,
      oy = 0,
      pan = 0,
      start = 0
    let pinch = -1,
      px = 0,
      py = 0
    const resetPointers = () => {
      drag = joy = jump = pinch = -1
      taps.clear()
      ;($('joy').firstElementChild as HTMLElement).style.transform = ''
    }
    window.addEventListener('blur', resetPointers)
    document.addEventListener('visibilitychange', resetPointers)
    const canLook = () => this.playing && !this.panel && !this.festival.on
    const rotate = (dx: number, dy: number, scale: number) => {
      if (!dx && !dy) return
      const p = this.p
      p.targetAngle = null
      p.followBend = false
      const gain = this.pref.look * scale
      p.yaw += dx * gain
      p.pitch = clamp(p.pitch + dy * gain, -0.58, 1.27)
    }
    this.mouse = new MouseLook(
      canvas,
      () => canLook() && !this.p.ride && !this.building,
      (x, y) => rotate(x, y, 0.0029),
      () => {
        resetPointers()
        this.p?.resetKeys()
      },
      (fallback) => {
        const text = fallback
          ? '浏览器限制了锁定，可在窗口内转向。按 ~ 显示鼠标。'
          : this.pointCamera
            ? '左键拍照　·　滚轮缩放　·　~ 释放鼠标'
            : '左键互动　·　右键挥叶或倾听　·　~ 释放鼠标'
        this.note(text, 3.6)
      },
    )
    const primary = (acquiring = false) => {
      if (this.pointCamera) {
        this.snapshot()
        return
      }
      const token = this.context()[0]
      // Re-acquiring the mouse is not an instruction to fast travel.
      if (acquiring && (token === 'cross' || token === 'window' || token === 'reflight' || token === 'root'))
        return
      // A click to lock the mouse must never discard carried water.
      if (token && token !== 'empty' && !(token === 'water' && this.p.bonus)) this.interact(true)
    }
    canvas.addEventListener('mousedown', (e) => {
      if (
        !canLook() ||
        this.p.ride ||
        (
          e as MouseEvent & {
            sourceCapabilities?: { firesTouchEvents: boolean }
          }
        ).sourceCapabilities?.firesTouchEvents
      )
        return
      if (e.button === 2) {
        e.preventDefault()
        sceneRight = true
        if (!this.pointCamera) this.listen()
      } else if (e.button === 0 && this.mouse.active) {
        e.preventDefault()
        primary()
      }
    })
    canvas.addEventListener('pointerdown', (e) => {
      if (!canLook() || this.mouse.busy || e.button !== 0) return
      if (drag !== -1) {
        if (e.pointerType === 'touch' && pinch === -1 && !this.p.ride) {
          pinch = e.pointerId
          px = e.clientX
          py = e.clientY
          pan = 100
          canvas.setPointerCapture(pinch)
        }
        return
      }
      drag = e.pointerId
      ox = e.clientX
      oy = e.clientY
      pan = 0
      start = Date.now()
      canvas.setPointerCapture(drag)
    })
    canvas.addEventListener('pointermove', (e) => {
      if (!canLook()) return
      if (pinch !== -1 && (e.pointerId === pinch || e.pointerId === drag)) {
        const d = Math.max(24, Math.hypot(ox - px, oy - py))
        if (e.pointerId === drag) {
          ox = e.clientX
          oy = e.clientY
        } else {
          px = e.clientX
          py = e.clientY
        }
        this.p.len = clamp(
          (this.p.len * d) / Math.max(24, Math.hypot(ox - px, oy - py)),
          2.49,
          this.pointCamera ? 15 : 9.5,
        )
        return
      }
      if (drag !== e.pointerId) return
      let p = this.p,
        x = e.clientX - ox,
        y = e.clientY - oy
      ox = e.clientX
      oy = e.clientY
      pan += Math.abs(x) + Math.abs(y)
      if (p.ride) {
        p.joyX = clamp(x / 7, -1, 1)
        return
      }
      rotate(x, y, e.pointerType === 'touch' ? 0.0063 : 0.0047)
    })
    const dropCam = (e: PointerEvent) => {
      if (e.pointerId === pinch) {
        pinch = -1
        return
      }
      if (e.pointerId !== drag) return
      if (pinch !== -1) {
        drag = pinch
        pinch = -1
        ox = px
        oy = py
        return
      }
      drag = -1
      if (this.p.ride) this.p.joyX = 0
      if (
        e.type === 'pointerup' &&
        e.isPrimary &&
        e.button === 0 &&
        canLook() &&
        !this.p.ride &&
        pan < 5 &&
        Date.now() - start < 330
      ) {
        const inPhoto = !!this.pointCamera
        if (!inPhoto) primary(e.pointerType === 'mouse')
        if (e.pointerType === 'mouse' && (inPhoto || !this.pointCamera)) {
          if (this.panel || this.p.ride) this.mouse.afterInteraction()
          else this.mouse.engage([e.clientX, e.clientY])
        }
      }
    }
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      canvas.addEventListener(name, dropCam)
    window.addEventListener(
      'wheel',
      (e) => {
        if (!canLook() || this.p.ride || e.ctrlKey) return
        e.preventDefault()
        this.p.len = clamp(this.p.len + e.deltaY * 0.006, 2.49, this.pointCamera ? 15 : 9.5)
      },
      { passive: false },
    )
    const base = $('joy'),
      stick = base.firstElementChild as HTMLElement
    const slide = (e: PointerEvent) => {
      if (e.pointerId !== joy) return
      let a = base.getBoundingClientRect(),
        x = e.clientX - a.left - a.width / 2,
        y = e.clientY - a.top - a.height / 2
      const max = a.width * 0.34,
        d = Math.hypot(x, y),
        r = Math.max(max, d)
      let u = x / r,
        v = y / r
      if (d < max * 0.13) u = v = 0
      stick.style.transform = `translate(${u * max}px,${v * max}px)`
      this.p.joyX = u
      this.p.joyY = v
      this.p.joySprint = d >= max * 0.9
    }
    base.onpointerdown = (e) => {
      if (joy !== -1) return
      joy = e.pointerId
      base.setPointerCapture(joy)
      slide(e)
    }
    base.onpointermove = slide
    base.onpointerup =
      base.onpointercancel =
      base.onlostpointercapture =
        (e) => {
          if (e.pointerId === joy) {
            joy = -1
            stick.style.transform = ''
            this.p.joyX = this.p.joyY = 0
            this.p.joySprint = false
          }
        }
    const b = $('jump')
    b.onpointerdown = (e) => {
      e.preventDefault()
      jump = e.pointerId
      b.setPointerCapture(jump)
      this.p.jump()
    }
    b.onpointerup =
      b.onpointercancel =
      b.onlostpointercapture =
        (e) => {
          if (e.pointerId === jump) {
            this.p.jumping = false
            jump = -1
          }
        }
  }
  frame = (now: number) => {
    requestAnimationFrame(this.frame)
    if (!this.playing) {
      this.last = now
      return
    }
    const elapsed = (now - this.last) / 1000
    let dt = clamp(elapsed, 0.001, 0.097)
    this.last = now
    const w = this.w,
      p = this.p,
      f = this.festival
    if (!this.panel && !this.pointCamera && !document.hidden && w.pace(elapsed) && !f.on)
      this.note('已暂时调低画质，设置里可以手动切换。', 3.1)
    if (!this.invited && this.live && !this.panel && !f.on && !this.pointCamera && !p.ride) {
      this.invited = true
      this.note(
        this.pref.touch
          ? '窗边亮灯了，暂停菜单里可以选「零点观景」。'
          : '窗边的灯亮了。按 N 观景，返回后接着冒险。',
        6,
      )
    }
    if (this.panel === 'sealed') this.updateSealClock()
    if (this.clockMode === 'wait') {
      label('until', timeLeft(midnight - Date.now()))
      if (Date.now() >= midnight - 10000) this.show(Date.now() < midnight + 60000)
    }
    this.t += dt
    if (this.mailStep && this.panel === 'story') this.clearDoor(this.pref.reduced ? 1 : dt)
    const pause = this.panel && !['roots', 'story', 'vane', 'echo'].includes(this.panel)
    if (!f.on) {
      const silent =
        (this.s.i >= 11 && this.s.i < 16) ||
        (this.s.i === 10 && p.ride === 'wire') ||
        this.panel === 'failure' ||
        this.clockMode === 'wait'
      this.sound.score(silent ? '' : 'travel', this.panel ? 0.393 : p.ride ? 0.893 : 0.74)
    }
    if (pause && now - this.exposure < 180) return
    this.exposure = now
    if (f.on) {
      const t = f.clock()
      this.sound.score('finale', 0.949, t + 10)
      if (t >= 60) {
        this.finish()
        return
      }
      f.update(t)
      this.festivalText(t)
      p.draw(this.t, dt, false, true)
      w.hero.base.visible = true
      w.stage.effect.visible = w.stage.sign.visible = false
      w.draw(this.t, dt, 1, true)

      return
    }
    if (!this.panel && !this.pointCamera) {
      const steps = Math.ceil(dt * 90)
      for (let k = 0; k < steps; k++) {
        p.update(dt / steps)
        if (this.panel) break
      }
      if (
        this.tour &&
        !this.panel &&
        !p.onRoute &&
        !((this.tour.bench || this.tour.fold) && p.near(this.tour.at, 2.85))
      ) {
        const { star, at, title } = this.tour
        if (star !== undefined && this.s.stars & (1 << star) && p.near(at, 1.75) && !p.lost) {
          this.note(title + '　·　' + secrets[star][3], 4.17)
        }
        this.tour = undefined
      }
      this.collect()
      if (now > this.nextSave && p.grounded) {
        this.save()
        this.nextSave = now + 3300
      }
    } else if (this.pointCamera) {
      p.wave = Math.max(0, p.wave - dt)
      p.yaw += dt * 1.81 * (Number(p.keys.has('ArrowRight')) - Number(p.keys.has('ArrowLeft')))
    }
    p.draw(this.t, dt, this.pointCamera, false, this.posing, this.closeUp)
    w.draw(this.t, dt, w.night)

    if (!this.panel && !p.ride && !this.pointCamera) this.updateHud()
  }
}
new Game()
