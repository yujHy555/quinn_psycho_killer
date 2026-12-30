// Sample delivered animation frames. Use the browser's timestamps, never
// the capped physics dt. A settings change starts a separate measurement.
export function stats(samples) {
  const sorted = samples.slice().sort((a, b) => a - b)
  const duration = sorted.reduce((a, b) => a + b, 0)
  return {
    fps: (1000 * samples.length) / duration,
    p95: sorted[Math.ceil(0.95 * sorted.length) - 1],
  }
}
export class FrameMeter {
  constructor(el) {
    this.el = el
    this.result = ''
    this.stop()
  }
  stop() {
    this.running = false
    this.el.hidden = true
  }
  start() {
    this.last = 0
    this.ms = 0
    this.report = 0
    this.draws = 0
    this.tris = 0
    this.samples = []
    this.running = true
    this.el.hidden = false
    this.el.textContent = 'Warming up…'
  }
  sample(t, view) {
    if (!this.running) return
    if (!this.last || document.hidden) {
      this.last = t
      this.warm = t + 1200
      return
    }
    const dt = t - this.last
    this.last = t
    if (t < this.warm || dt <= 0) return
    this.samples.push(dt)
    const info = view.renderer.info.render
    this.draws += info.calls
    this.tris += info.triangles
    this.ms += dt
    if (this.ms < this.report && this.ms < 10000) return
    this.report = this.ms + 400
    const n = this.samples.length,
      { fps, p95 } = stats(this.samples)
    const canvas = view.renderer.domElement
    const line =
      view.settings.quality + '  ·  ' + fps.toFixed(1) + ' FPS  ·  p95 ' + p95.toFixed(1) + ' ms'
    const extra =
      canvas.width +
      ' × ' +
      canvas.height +
      '  ·  ' +
      Math.round(this.draws / n) +
      ' calls  ·  ' +
      Math.round(this.tris / n / 1000) +
      'k triangles'
    this.el.textContent =
      line + '\n' + extra + '  ·  ' + Math.max(0, 10 - this.ms / 1000).toFixed(1) + ' s'
    if (this.ms >= 10000) {
      this.running = false
      this.result = line + '\n' + extra
      this.el.textContent = this.result
    }
  }
}

// Count delivered frames in half-second windows. Never use capped physics
// deltas, count the time spent in menus or sort the benchmark's samples.
export class LiveFPS {
  constructor(el) {
    this.el = el
    this.reset()
  }
  reset() {
    this.start = null
    this.frames = 0
    this.el.textContent = '–'
  }
  sample(now) {
    if (this.start === null) {
      this.start = now
      return
    }
    this.frames++
    const ms = now - this.start
    if (ms < 500) return
    const fps = (1000 * this.frames) / ms
    const value = fps < 10 ? fps.toFixed(1) : String(Math.round(fps))
    if (this.el.textContent !== value) this.el.textContent = value
    this.frames = 0
    this.start = now
  }
}
