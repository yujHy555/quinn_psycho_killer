import { pawSample } from './paws.js'
import { asset } from './asset.js'
// A small extra rumble when the cart loads up under acceleration or braking.
export function roadGain(p) {
  const rattle = p.rattle ?? 1
  if (p.floor?.type !== 'asphalt') return 0.055 + 0.165 * rattle
  return 0.075 + 0.191 * rattle + 0.012 * Math.min(1, Math.abs(p.axleForce || 0) / 22)
}
export class AudioEngine {
  constructor(settings) {
    this.settings = settings
    this.buffers = new Map()
  }
  // Stage decoding during city setup. Audio output is still created by a
  // gesture. Never start a burst of data-URL fetches on the first driving frame.
  prepare() {
    if (!window.OfflineAudioContext || !this.settings.sound) return
    let decoder
    try {
      decoder = new OfflineAudioContext(2, 1, 44100)
    } catch {
      return
    }
    const names = [
      'street',
      'boost',
      'skid',
      'motor',
      'casters',
      'meow',
      'paw',
      'wheels',
      'cone',
      'divider',
      'bin',
      'water',
      'dogs',
    ]
    const tasks = []
    for (const key of names) {
      if (this.ctx) break
      const task = this.decode(key, decoder)
      this.buffers.set(key, task)
      task.catch(() => this.buffers.delete(key))
      tasks.push(task)
    }
    return Promise.allSettled(tasks)
  }
  decode(key, ctx) {
    const ext = key === 'meow' ? '.wav' : '.mp3'
    return (
      this.buffers.get(key) ??
      fetch(asset('/audio/' + key + ext))
        .then((r) => r.arrayBuffer())
        .then((b) => ctx.decodeAudioData(b))
    )
  }
  enable() {
    const Device = window.AudioContext || window.webkitAudioContext
    if (!Device) return
    if (!this.ctx) {
      const c = (this.ctx = new Device())
      this.bus = c.createGain()
      this.bus.connect(c.destination)
      this.ambience = c.createGain()
      this.ambience.connect(this.bus)
      this.decode('street', c)
        .then((b) => {
          const s = c.createBufferSource()
          s.buffer = b
          s.loop = true
          s.connect(this.ambience)
          s.start()
        })
        .catch(() => {})
      this.layers = {}
      this.samples = {}
      this.pads = new Map()
      for (const key of [
        'water',
        'motor',
        'dogs',
        'boost',
        'skid',
        'cone',
        'bin',
        'divider',
        'paw',
        'wheels',
      ]) {
        this.decode(key, c)
          .then((buffer) => {
            if (['cone', 'bin', 'divider', 'paw', 'wheels'].includes(key)) {
              this.samples[key] = buffer
              return
            }
            if (key === 'dogs') {
              this.dogs = buffer
              this.nextBark = c.currentTime + 6
              return
            }
            const voice = c.createBufferSource(),
              volume = c.createGain(),
              pan = c.createStereoPanner()
            voice.buffer = buffer
            voice.loop = true
            if (key === 'boost') {
              voice.loopStart = 0.39
              voice.loopEnd = buffer.duration - 0.38
            }
            volume.gain.value = 0
            voice
              .connect(volume)
              .connect(pan)
              .connect(key === 'boost' || key === 'skid' ? this.bus : this.ambience)
            voice.start()
            this.layers[key] = { voice, volume, pan }
          })
          .catch(() => {})
      }
      this.volume()
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate)
      let a = this.noise.getChannelData(0)
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
      this.decode('casters', c)
        .then((b) => (this.casters = b))
        .catch(() => {})
      this.decode('meow', c)
        .then((b) => (this.cat = b))
        .catch(() => {})
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }
  volume() {
    if (this.ambience) this.ambience.gain.value = this.settings.ambience / 110
    if (this.bus) this.bus.gain.value = this.settings.sound ? this.settings.volume / 100 : 0
  }
  tone(start, end, duration, volume, offset = 0, type = 'sine') {
    if (!this.ctx) return
    let c = this.ctx,
      t = c.currentTime + offset,
      o = c.createOscillator(),
      v = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(start, t)
    o.frequency.exponentialRampToValueAtTime(end, t + duration)
    o.connect(v).connect(this.bus)
    v.gain.setValueAtTime(0.0001, t)
    v.gain.linearRampToValueAtTime(volume, t + 0.007)
    v.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    o.start(t)
    o.stop(t + duration + 0.01)
  }
  rustle(freq, dur, amount, resonance = 1) {
    let c = this.ctx,
      t = c.currentTime,
      o = c.createBufferSource(),
      v = c.createGain(),
      f = c.createBiquadFilter()
    o.buffer = this.noise
    f.type = 'bandpass'
    f.frequency.value = freq
    f.Q.value = resonance
    v.gain.setValueAtTime(0.0001, t)
    v.gain.linearRampToValueAtTime(amount, t + 0.008)
    v.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(f).connect(v).connect(this.bus)
    o.start(t, Math.random() * 0.24)
    o.stop(t + dur)
  }
  world(game, yaw) {
    const c = this.ctx
    if (!c) return
    const t = c.currentTime
    if (!game) {
      for (const a of Object.values(this.layers)) a.volume.gain.setTargetAtTime(0, t, 0.035)
      this.jet = false
      return
    }
    const p = game.p
    if (p.boosting && !this.jet) {
      this.rustle(2150, 0.47, 0.27, 0.58)
      this.tone(86, 299, 0.47, 0.105)
    }
    this.jet = !!p.boosting
    const set = (key, amp, x = 0, z = 0, rate = 1) => {
      const a = this.layers[key]
      if (!a) return
      a.volume.gain.setTargetAtTime(amp, t, 0.066)
      a.pan.pan.setTargetAtTime(
        (x * Math.cos(yaw) + z * Math.sin(yaw)) / (Math.hypot(x, z) + 1),
        t,
        0.09,
      )
      a.voice.playbackRate.setTargetAtTime(rate, t, 0.12)
    }
    let bush = false
    if (p.speed > 0.32 && p.y < 1.07 && p.x > 7 && p.x < 111 && p.z > 7 && p.z < 84) {
      bush = game.bushes?.some((b) => Math.abs(b.x - p.x) < 1.41 && Math.abs(b.z - p.z) < 0.82)
    }
    if (bush && (!this.leaves || t > this.nextLeaf)) {
      this.rustle(3100 + 420 * Math.random(), 0.245, 0.104 + 0.006 * p.speed, 0.64)
      this.rustle(820, 0.31, 0.108, 1.3)
      this.nextLeaf = t + 0.21
    }
    this.leaves = bush
    const slip = Math.min(1, Math.abs(p.slip || 0) / 6.6)
    const skid =
      p.grounded && p.riding
        ? Math.min(1, p.speed / 10) *
          Math.max(p.drift * (0.42 + 0.58 * slip), p.braking && p.speed > 5 ? 0.58 : 0)
        : 0
    set('skid', 0.46 * skid, 0, 0, 0.76 + slip * 0.13 + Math.min(24, p.speed) * 0.012)
    set('boost', this.jet ? 0.52 : 0, 0, 0, 0.92 + p.speed * 0.012)
    const dist = (x, z) => Math.hypot(x - p.x, z - p.z, p.y)
    set('water', 0.83 * Math.max(0, 1 - dist(58.5, 45) / 33) ** 1.5, 58.5 - p.x, 45 - p.z)
    let taxi,
      d = Infinity
    for (const a of game.taxis) {
      const v = dist(a.x, a.z)
      if (v < d) {
        d = v
        taxi = a
      }
    }
    if (taxi)
      set(
        'motor',
        0.6 * Math.max(0, 1 - d / 33) ** 2,
        taxi.x - p.x,
        taxi.z - p.z,
        0.63 + taxi.speed * 0.053,
      )
    if (this.dogs && t >= this.nextBark) {
      const s = c.createBufferSource(),
        pan = c.createStereoPanner(),
        gain = c.createGain(),
        low = c.createBiquadFilter()
      s.buffer = this.dogs
      s.playbackRate.value = 0.87 + Math.random() * 0.22
      pan.pan.value = Math.random() * 1.6 - 0.8
      gain.gain.value = 0.14
      low.frequency.value = 2400
      s.connect(low).connect(gain).connect(pan).connect(this.ambience)
      s.start()
      this.nextBark = t + 24 + Math.random() * 33
    }
  }
  wheels(p) {
    const c = this.ctx,
      flying = p?.riding && !p.grounded,
      speed = p?.riding ? Math.min(19, flying ? Math.max(8, p.speed) : p.speed) : 0
    if (!c) return
    if (!this.casters || speed < 0.12 || !this.settings.sound) {
      if (this.roll) {
        this.roll.amp.gain.setTargetAtTime(0, c.currentTime, 0.022)
        this.roll.voice.stop(c.currentTime + 0.143)
        this.roll = null
      }
      return
    }
    if (!this.roll) {
      const voice = c.createBufferSource(),
        filter = c.createBiquadFilter(),
        amp = c.createGain()
      voice.buffer = this.casters
      voice.loop = true
      filter.type = 'lowpass'
      amp.gain.value = 0
      voice.connect(filter).connect(amp).connect(this.bus)
      voice.start(0, Math.random() * voice.buffer.duration)
      this.roll = { voice, filter, amp }
    }
    const { voice, filter, amp } = this.roll
    const wood = p.floor?.type === 'wood'
    const speedRatio = Math.sqrt(speed / 19)
    const load = Math.min(3, p.load || 0)
    voice.playbackRate.setTargetAtTime(
      (flying ? 1.39 : 0.52) + speedRatio * 0.94 + load * 0.083,
      c.currentTime,
      0.048,
    )
    if (flying || p.skating) {
      filter.frequency.setTargetAtTime(flying ? 6800 : 1850 + load * 580, c.currentTime, 0.04)
      amp.gain.setTargetAtTime(
        (flying ? 0.35 + 0.07 * Math.min(2, p.jumps || 1) : 0.13 + 0.075 * load) * speedRatio,
        c.currentTime,
        0.041,
      )
      return
    }
    filter.frequency.setTargetAtTime(
      (wood ? 900 : 1750) + speedRatio * (wood ? 2400 : 5450),
      c.currentTime,
      0.07,
    )
    // Keep the rolling bed present even on smooth tarmac. The sample
    // itself responds to load, while the joints still follow wheel travel.
    const gain = roadGain(p)
    amp.gain.setTargetAtTime(gain * speedRatio, c.currentTime, 0.108)
  }
  oneShot(name, amp, rate, offset = 0) {
    const buf = this.samples?.[name]
    if (!buf) return false
    const c = this.ctx,
      voice = c.createBufferSource(),
      gain = c.createGain()
    voice.buffer = buf
    voice.playbackRate.value = rate
    gain.gain.value = amp
    voice.connect(gain).connect(this.bus)
    voice.start(c.currentTime + offset)
    return true
  }
  play(key, value) {
    if (!this.ctx || !this.settings.sound) return
    let pitch = 0.87 + Math.random() * 0.26
    switch (key) {
      case 'cover': {
        // Damped cast iron ring and the shorter rim tick from each axle.
        const k = value.rear ? 0.91 : 1
        const amp = 0.4 + Math.min(0.65, value.speed / 19)
        this.rustle(1440, 0.078, 0.22 * amp, 1.9)
        this.tone(174 * k, 112 * k, 0.15, 0.16 * amp)
        this.tone(506 * k, 487 * k, 0.19, 0.082 * amp, 0.004)
        this.tone(1280 * k, 1265 * k, 0.12, 0.042 * amp, 0.009)
        break
      }
      case 'coffee':
        this.rustle(2600, 0.46, 0.13, 0.64)
        this.tone(1680, 1620, 0.22, 0.067, 0.19)
        this.tone(2740, 2710, 0.125, 0.027, 0.2)
        break
      case 'horn':
        this.tone(480, 440, 0.36, 0.08, 0, 'sawtooth')
        this.tone(602, 570, 0.29, 0.11, 0.012, 'triangle')
        break
      case 'sparks':
        this.rustle(4100, 0.39, 0.35 * value, 0.48)
        this.tone(150, 48, 0.32, 0.28 * value)
        this.tone(920, 1220, 0.115, 0.09, 0.036)
        break
      case 'crash':
        this.rustle(620, 0.29, 0.42)
        this.tone(240, 36, 0.28, 0.29)
        break
      case 'prop': {
        const { kind, strength } = value
        const power = 0.24 + 0.63 * strength
        if (this.oneShot(kind, power, pitch * (1.05 - 0.13 * strength))) break
        if (kind === 'box') {
          this.rustle(523 * pitch, 0.32, 0.43 * power, 0.43)
          this.rustle(2680, 0.15, 0.17 * power, 0.68)
          this.tone(114 * pitch, 43, 0.19, 0.14 * power)
        } else if (kind === 'tyre') {
          this.tone(116 * pitch, 49, 0.26, 0.31 * power)
          this.rustle(374, 0.21, 0.4 * power, 0.53)
          this.rustle(1700, 0.092, 0.15 * power)
        } else this.rustle(kind === 'cone' ? 1220 : 411, 0.23, 0.35 * power, 0.62)
        break
      }
      case 'taxiLand': {
        const { riding, impact } = value
        const volume = 0.29 + 0.52 * impact
        this.oneShot(riding ? 'wheels' : 'paw', volume, 0.96 * pitch)
        this.tone(riding ? 157 : 202, 82, 0.29, (riding ? 0.14 : 0.063) * volume)
        if (riding) this.oneShot('paw', volume * 0.35, 1.23, 0.055)
        break
      }
      case 'taxiStep':
        this.oneShot('paw', 0.115, 1.32 * pitch)
        break
      case 'taxiRoll':
        this.oneShot('wheels', 0.077 + 0.045 * value, 1.47 * pitch)
        break
      case 'boost':
        this.rustle(510, 0.22, 0.075, 0.45)
        break
      case 'coping':
        this.oneShot('wheels', 0.23, 1.85)
        this.tone(1050, 502, 0.14, 0.074)
        this.rustle(3350, 0.18, 0.13, 0.65)
        break
      case 'leap':
        this.rustle(1450, 0.32, 0.14, 0.65)
        this.rustle(3800, 0.41, 0.05, 0.76)
        this.oneShot('paw', 0.102, 1.31)
        break
      case 'catch':
        this.oneShot('paw', 0.113, 1.09)
        this.oneShot('wheels', 0.115, 1.42, 0.032)
        this.tone(162, 79, 0.112, 0.095)
        break
      case 'flip':
        this.rustle(650, 0.46, 0.275, 0.85)
        this.rustle(2420, 0.38, 0.11, 1.1)
        break
      case 'combo':
        this.tone(475, 845 + value * 83, 0.16, 0.045, 0.055)
        this.rustle(2800, 0.21, 0.064, 0.87)
        break
      case 'reentry':
        this.oneShot('wheels', 0.29, 1.25)
        this.tone(184, 61, 0.26, 0.115)
        this.rustle(780, 0.2, 0.186, 0.63)
        break
      case 'ramp':
        this.oneShot('wheels', 0.25, 1.36)
        this.tone(182, 87, 0.19, 0.13)
        this.tone(645, 423, 0.106, 0.045, 0.038)
        this.rustle(845, 0.54, 0.27, 0.53)
        break
      case 'wheelJoint': {
        const v = Math.min(1, value.speed * 0.102) * 0.46
        this.rustle(value.wood ? 409 : 1645, 0.079, v * 0.14, 0.72)
        this.tone(value.wood ? 126 : 261, 81, 0.085, v * 0.075)
        this.tone(1138 * pitch, 833, 0.045, v * 0.021, 0.011)
        break
      }
      case 'signal':
        this.tone(1160, 1030, 0.061, 0.025)
        break
      case 'bar':
        this.rustle(1730, 0.19, 0.276)
        this.tone(725, 451, 0.14, 0.079)
        this.tone(1485, 1184, 0.202, 0.046, 0.032)
        break
      case 'cardboard':
        this.rustle(490 * pitch, 0.23, 0.38, 0.5)
        this.tone(126 * pitch, 42, 0.22, 0.113)
        break
      case 'step': {
        const { surface, speed, front, sneak } = value
        const run = Math.min(1, speed / 9.6)
        const id = surface + (front ? 'F' : 'H') + (Math.random() < 0.5 ? 0 : 1)
        if (!this.pads.has(id)) this.pads.set(id, pawSample(this.ctx, surface, front))
        const voice = this.ctx.createBufferSource()
        const gain = this.ctx.createGain()
        voice.buffer = this.pads.get(id)
        gain.gain.value = (sneak ? 0.033 : 0.066 + run * 0.05) * (front ? 1 : 0.81)
        voice.playbackRate.value = 0.89 + pitch * 0.14 + run * 0.11 + Math.random() * 0.09
        voice.connect(gain).connect(this.bus)
        voice.start()
        break
      }
      case 'impact':
      case 'land': {
        const [hz, noise, len, q] = {
          rubber: [98, 413, 0.11, 1.6],
          wood: [175, 516, 0.146, 2],
          asphalt: [92, 2150, 0.2, 0.22],
          tile: [277, 1090, 0.089, 1],
          metal: [780, 3722, 0.14, 3],
          crystal: [995, 2700, 0.195, 4],
        }[value] || [120, 500, 0.15, 2]
        const v = key === 'land' ? 2.05 : 2.6
        this.rustle(noise * pitch, len, 0.123 * v, q)
        this.tone(hz * pitch, hz * (q > 2 ? 0.94 : 0.52) * pitch, len, 0.064 * v)
        if (value === 'wood') this.tone(88 * pitch, 63, 0.17, 0.08 * v)
        if (value === 'metal') this.tone(1705 * pitch, 1498, 0.079, 0.043, 0.022)
        break
      }
      case 'jump':
        this.tone(225, 570, 0.21, 0.069)
        this.rustle(660, 0.19, 0.12)
        break
      case 'meow':
        if (this.cat) {
          let o = this.ctx.createBufferSource()
          o.buffer = this.cat
          o.playbackRate.value = pitch
          o.connect(this.bus)
          o.start()
        }
        break
      case 'click':
        this.tone(804, 510, 0.113, 0.113)
        break
      case 'nav':
        this.tone(367, 240, 0.078, 0.065)
        break
      case 'taxiHorn':
        this.tone(359, 348, 0.39, 0.093 * value, 0, 'sawtooth')
        this.tone(433, 425, 0.41, 0.12 * value, 0.014, 'triangle')
        this.tone(430, 422, 0.27, 0.104 * value, 0.32, 'triangle')
        break
      case 'fish':
        this.tone(527, 521, 0.63, 0.093)
        this.tone(1054, 1040, 0.34, 0.022)
        this.tone(758, 779, 0.72, 0.065, 0.052)
        break
      case 'hurt':
        this.tone(245, 52, 0.37, 0.25, 0, 'triangle')
        this.rustle(362, 0.39, 0.36)
        break
      case 'hit':
        this.tone(321, 48, 0.31, 0.42)
        this.rustle(1230, 0.48, 0.34)
        break
      case 'attack':
        this.rustle(1800, 0.275, 0.31, 0.65)
        break
      case 'blast':
        this.rustle(546, 0.71, 0.55, 0.85)
        this.tone(640, 48, 0.69, 0.26)
        break
      case 'launch':
      case 'complete':
        this.rustle(1450, 0.75, 0.34)
        this.tone(110, 1850, 1.8, 0.168)
        break
      case 'arrive':
        this.tone(1132, 165, 0.453, 0.18)
        break
    }
  }
}
