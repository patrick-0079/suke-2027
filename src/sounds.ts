import { prefs, clamp } from './lore'
type Track = 'travel' | 'finale'
type Playback = { kind: Track; source: AudioBufferSourceNode; bus: GainNode; start: number; volume: number }
const trackGain = { travel: 2.12, finale: 1.8 }
const effectsGain = 1.8

// Keep quiet passages linear. Overlapping fireworks and knocks approach the
// ceiling gradually. Scaling before the shaper gives it 12 dB of input headroom.
function mixBus(c: AudioContext, output: GainNode) {
  const sum = c.createGain(),
    guard = c.createWaveShaper(),
    curve = new Float32Array(4097)
  const knee = 0.68,
    ceiling = 0.87,
    span = ceiling - knee
  for (let i = 0; i < curve.length; i++) {
    const x = 4 * ((2 * i) / (curve.length - 1) - 1),
      a = Math.abs(x)
    curve[i] = a <= knee ? x : Math.sign(x) * (knee + span * Math.tanh((a - knee) / span))
  }
  sum.gain.value = 0.25
  guard.curve = curve
  guard.oversample = '2x'
  sum.connect(guard)
  guard.connect(output)
  return sum
}

// Both recordings live inside the local HTML. Decode lazily after a gesture.
// Sound effects are generated separately and always have a visual cue.
export class Soundscape {
  readonly supported = typeof AudioContext !== 'undefined'
  context?: AudioContext
  master?: GainNode
  noise?: AudioBuffer
  breeze?: GainNode
  suppressed = false
  private buffers = new Map<Track, AudioBuffer | null>()
  private loaded = new Set<Track>()
  private cursor = 0
  private playing?: Playback
  private mix?: GainNode
  private fx?: GainNode
  private prepare(kind: Track, c: AudioContext) {
    if (this.loaded.has(kind)) return
    this.loaded.add(kind)
    try {
      const base64 = document.getElementById(kind)?.textContent?.trim()
      if (!base64) return
      const raw = atob(base64)
      const data = new Uint8Array(raw.length)
      for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i)
      void c
        .decodeAudioData(data.buffer)
        .then((b) => this.buffers.set(kind, b))
        .catch(() => this.buffers.set(kind, null))
    } catch {
      this.buffers.set(kind, null)
    }
  }
  private fadeOut(fade: number) {
    const last = this.playing
    if (!last) return
    const { source, bus, start, kind } = last,
      time = source.context.currentTime
    if (kind === 'travel') this.cursor = (time - start) % source.buffer!.duration
    bus.gain.cancelScheduledValues(time)
    bus.gain.setTargetAtTime(0, time, fade * 0.21)
    source.stop(time + fade)
    this.playing = undefined
  }
  // The finale follows the same clock as the fireworks, including late entries
  // and waking up a sleeping tab. There is never a second countdown.
  score(kind: Track | '', volume = 1, at = 0) {
    const c = this.context
    if (!c || !this.mix) return
    if (!this.config.sound || !this.config.music || this.suppressed) kind = ''
    if (this.playing && this.playing.kind !== kind) this.fadeOut(kind === 'finale' ? 0.42 : 0.83)
    if (!kind || c.state !== 'running') return
    volume *= trackGain[kind]
    if (!this.loaded.has(kind)) this.prepare(kind, c)
    const buffer = this.buffers.get(kind)
    if (!buffer) return
    if (kind === 'finale') {
      if (at < 0 || at >= buffer.duration) {
        this.fadeOut(0.24)
        return
      }
      if (this.playing && Math.abs(c.currentTime - this.playing.start - at) > 0.29) this.fadeOut(0.093)
    }
    if (this.playing) {
      if (this.playing.volume !== volume) {
        this.playing.bus.gain.setTargetAtTime(volume, c.currentTime, 0.254)
        this.playing.volume = volume
      }
      return
    }
    const source = c.createBufferSource(),
      bus = c.createGain()
    source.buffer = buffer
    source.loop = kind === 'travel'
    source.connect(bus)
    bus.connect(this.mix)
    const now = c.currentTime,
      offset = source.loop ? this.cursor : at
    bus.gain.value = 0
    bus.gain.setTargetAtTime(volume, now, source.loop ? 0.391 : 0.082)
    source.start(now, offset)
    this.playing = { source, bus, kind, start: now - offset, volume }
    source.onended = () => {
      source.disconnect()
      bus.disconnect()
      if (this.playing?.source === source) this.playing = undefined
    }
  }
  constructor(public config: typeof prefs) {}
  init() {
    if (!this.config.sound || !this.supported) return
    try {
      if (!this.context) {
        const c = (this.context = new AudioContext())
        this.master = c.createGain()
        this.master.gain.value = this.suppressed ? 0 : clamp(this.config.volume, 0, 1)
        this.master.connect(c.destination)
        this.mix = mixBus(c, this.master)
        this.fx = c.createGain()
        this.fx.gain.value = this.config.effects ? effectsGain : 0
        this.fx.connect(this.mix)
        const n = (this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)),
          samples = n.getChannelData(0)
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
        const osc = c.createBufferSource()
        osc.buffer = n
        osc.loop = true
        const f = c.createBiquadFilter()
        f.type = 'lowpass'
        f.frequency.value = 430
        this.breeze = c.createGain()
        this.breeze.gain.value = 0.036
        osc.connect(f)
        f.connect(this.breeze)
        this.breeze.connect(this.fx)
        osc.start()
      }
      if (this.context.state === 'suspended') void this.context.resume().catch(() => {})
      this.apply()
    } catch {}
  }
  apply() {
    if (this.context) {
      this.fx?.gain.setTargetAtTime(this.config.effects ? effectsGain : 0, this.context.currentTime, 0.027)
      if (!this.config.sound || !this.config.music || this.suppressed) this.fadeOut(0.18)
      this.master!.gain.setTargetAtTime(
        this.config.sound && !this.suppressed ? clamp(this.config.volume, 0, 1) : 0,
        this.context.currentTime,
        0.026,
      )
    }
  }
  wind(strength: number) {
    if (this.context) this.breeze!.gain.setTargetAtTime(strength, this.context.currentTime, 0.47)
  }
  sound(freq: number, target: number, v: number, duration: number, delay = 0, noise = false) {
    const c = this.context
    if (!c || !this.config.sound || !this.config.effects || this.suppressed) return
    try {
      const t = c.currentTime + delay,
        l = c.createGain()
      l.gain.setValueAtTime(0.0001, t)
      l.gain.exponentialRampToValueAtTime(v, t + 0.014)
      l.gain.exponentialRampToValueAtTime(0.0001, t + duration)
      l.connect(this.fx?.context === c ? this.fx : this.master!)
      if (noise) {
        let a = c.createBufferSource()
        a.buffer = this.noise!
        a.loop = true
        const filter = c.createBiquadFilter()
        filter.type = 'bandpass'
        filter.Q.value = 0.72
        filter.frequency.setValueAtTime(freq, t)
        filter.frequency.exponentialRampToValueAtTime(target, t + duration)
        a.connect(filter)
        filter.connect(l)
        a.start(t, Math.random())
        a.stop(t + duration + 0.014)
      } else {
        const a = c.createOscillator()
        a.frequency.setValueAtTime(freq, t)
        a.frequency.exponentialRampToValueAtTime(target, t + duration)
        a.connect(l)
        a.start(t)
        a.stop(t + duration + 0.014)
      }
    } catch {}
  }
  tap() {
    this.sound(720, 360, 0.112, 0.087)
    this.sound(1300, 650, 0.067, 0.09, 0, true)
  }
  foot() {
    this.sound(540 + 110 * Math.random(), 135, 0.124, 0.16, 0, true)
    this.sound(161, 77, 0.05, 0.091)
  }
  jump() {
    this.sound(210, 571, 0.104, 0.217)
    this.sound(2300, 870, 0.078, 0.3, 0, true)
  }
  fall() {
    this.sound(401, 81, 0.114, 0.38)
    this.sound(2700, 650, 0.27, 0.53, 0, true)
  }
  page(delay = 0) {
    this.sound(420, 2990, 0.11, 0.47, delay, true)
    this.sound(2633, 377, 0.16, 0.38, delay + 0.138, true)
  }
  grow() {
    this.sound(950, 2630, 0.12, 0.63, 0, true)
    this.sound(320, 890, 0.087, 0.26)
    this.sound(1210, 730, 0.041, 0.41, 0.1)
  }
  drop() {
    this.sound(610, 1540, 0.17, 0.19)
    this.sound(405, 1380, 0.118, 0.29, 0.092)
    this.sound(970, 520, 0.09, 0.42, 0, true)
  }
  knock(hard = false, d = 0) {
    this.sound(hard ? 200 : 290, hard ? 95 : 112, hard ? 0.51 : 0.28, 0.284, d)
    this.sound(1200, 409, hard ? 0.33 : 0.17, 0.177, d, true)
  }
  pattern(seq = [0, 1, 0], delay = 0) {
    seq.forEach((v, j) => this.knock(v === 1, delay + j * 0.36))
  }
  burst(k = 1) {
    // Most launches come in simultaneous pairs. Leave room for the score.
    k *= 0.72
    this.sound(104, 32, 0.36 * k, 1.3)
    this.sound(290, 78, 0.53 * k, 1.61, 0, true)
    this.sound(3100, 380, 0.13 * k, 1.89, 0.08, true)
    for (let i = 0; i < 12; i++)
      this.sound(1800 + 2600 * Math.random(), 1230, 0.075 * k, 0.13, 0.22 + Math.random() * 0.77, true)
  }
}
