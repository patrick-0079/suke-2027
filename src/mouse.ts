// A plain click on the world or the key left of 1 enables free look.
// Suspending for an in-game panel retains the player's intent. Losing
// browser focus or explicitly releasing the mouse always clears it.
export class MouseLook {
  private state: 'free' | 'request' | 'locked' | 'local' = 'free'
  private restore = false
  private exiting = false
  private serial = 0
  private quiet = false
  private anchor?: [number, number]
  private lostAt = -Infinity
  constructor(
    private canvas: HTMLCanvasElement,
    private allowed: () => boolean,
    private rotate: (dx: number, dy: number) => void,
    private clear: () => void,
    private feedback: (fallback: boolean) => void,
  ) {
    document.addEventListener('pointerlockchange', () => this.sync())
    document.addEventListener('pointerlockerror', () => this.local(this.serial))
    document.addEventListener('mousemove', (e) => {
      if (!this.active || !this.allowed()) return
      if (this.state === 'locked') {
        if (document.pointerLockElement === this.canvas) this.rotate(e.movementX || 0, e.movementY || 0)
      } else {
        // Some embedded views have no relative mode or movementX/Y.
        const previous = this.anchor
        this.anchor = [e.clientX, e.clientY]
        if (previous) this.rotate(e.clientX - previous[0], e.clientY - previous[1])
      }
    })
    const leave = () => this.release()
    window.addEventListener('blur', leave)
    window.addEventListener('pagehide', leave)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) leave()
    })
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'touch' && (this.busy || this.restore)) leave()
      },
      true,
    )
  }
  get active() {
    return this.state === 'locked' || this.state === 'local'
  }
  get busy() {
    return this.state !== 'free'
  }
  private display() {
    document.body.classList.toggle('mouse-look', this.active)
    const caption = document.getElementById('mouseMode')!
    caption.textContent = this.active ? '释放鼠标' : '锁定鼠标'
    caption.parentElement!.setAttribute('aria-pressed', String(this.active))
  }
  private local(n: number) {
    if (n !== this.serial || this.state !== 'request' || document.pointerLockElement) return
    if (!this.allowed() || document.hidden || !document.hasFocus()) {
      this.release()
      return
    }
    this.state = 'local'
    this.display()
    if (!this.quiet) this.feedback(true)
  }
  private sync() {
    if (document.pointerLockElement === this.canvas) {
      // The asynchronous result can arrive after opening a letter or
      // switching away. Never trap the pointer on a menu or a background tab.
      if (!this.busy || !this.allowed() || document.hidden || !document.hasFocus()) {
        this.stop()
        return
      }
      this.state = 'locked'
      this.display()
      if (!this.quiet) this.feedback(false)
    } else if (this.exiting) {
      this.exiting = false
      this.resume()
    } else if (this.state === 'locked') {
      // Escape may be handled by the browser before our own key handler.
      this.lostAt = performance.now()
      this.release()
    }
  }
  engage(from?: [number, number], quiet = false) {
    if (this.busy || !this.allowed() || document.hidden || !document.hasFocus()) return
    if (this.exiting) {
      this.restore = true
      return
    }
    this.restore = false
    this.quiet = quiet
    this.anchor = from
    this.canvas.focus({ preventScroll: true })
    const n = ++this.serial
    this.state = 'request'
    if (!this.canvas.requestPointerLock) {
      this.local(n)
      return
    }
    try {
      this.canvas.requestPointerLock()?.catch(() => this.local(n))
      // Some webviews silently drop the request without an event or a promise.
      window.setTimeout(() => this.local(n), 1100)
    } catch {
      this.local(n)
    }
  }
  afterInteraction() {
    this.restore = true
  }
  toggle() {
    if (this.busy || this.restore) this.release()
    else this.engage()
  }
  escape() {
    if (this.busy) {
      this.release()
      return true
    }
    return performance.now() - this.lostAt < 100
  }
  private stop() {
    this.serial++
    this.state = 'free'
    this.anchor = undefined
    if (document.pointerLockElement === this.canvas && !this.exiting) {
      this.exiting = true
      document.exitPointerLock()
    }
    this.display()
  }
  release() {
    this.restore = false
    if (this.busy) this.clear()
    this.stop()
  }
  suspend() {
    this.restore ||= this.busy
    this.stop()
  }
  resume() {
    if (!this.restore) return
    // A dialog may immediately open a different dialog, a flight, or the
    // fireworks. Wait for the action to complete before attempting a lock.
    queueMicrotask(() => {
      if (!this.restore || this.exiting || !this.allowed()) return
      this.restore = false
      if (!document.hidden && document.hasFocus()) this.engage(undefined, true)
    })
  }
}
