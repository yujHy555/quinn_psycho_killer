import { asset } from './asset.js'
// Per-contact synthesis keeps every paw strike short and slightly different.
export class AudioEngine {
  constructor(settings) {
    this.settings = settings
  }
  enable() {
    const Device = window.AudioContext || window.webkitAudioContext
    if (!Device) return
    if (!this.ctx) {
      const c = (this.ctx = new Device())
      this.bus = c.createGain()
      this.bus.connect(c.destination)
      this.ambience=c.createGain();this.ambience.connect(this.bus)
      fetch(asset("/audio/street.mp3")).then(r=>r.arrayBuffer()).then(b=>c.decodeAudioData(b)).then(b=>{const s=c.createBufferSource();s.buffer=b;s.loop=true;s.connect(this.ambience);s.start()}).catch(()=>{})
      this.volume()
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate)
      let a = this.noise.getChannelData(0)
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
      fetch(asset('/audio/casters.wav'))
        .then((r) => r.arrayBuffer())
        .then((b) => c.decodeAudioData(b))
        .then((b) => (this.casters = b))
        .catch(() => {})
      fetch(asset('/audio/meow.wav'))
        .then((r) => r.arrayBuffer())
        .then((b) => c.decodeAudioData(b))
        .then((b) => (this.cat = b))
        .catch(() => {})
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }
  volume() {
    if (this.ambience)this.ambience.gain.value=this.settings.ambience/215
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
  wheels(p) {
    const c = this.ctx,
      speed = p?.riding && p.grounded ? Math.min(19, p.speed) : 0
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
    voice.playbackRate.setTargetAtTime(0.52 + speedRatio * 0.94, c.currentTime, 0.075)
    filter.frequency.setTargetAtTime(
      (wood ? 900 : 1750) + speedRatio * (wood ? 2400 : 5450),
      c.currentTime,
      0.07,
    )
    amp.gain.setTargetAtTime((.055+.165*(p.rattle??1)) * speedRatio, c.currentTime, 0.19)
  }
  play(key, value) {
    if (!this.ctx || !this.settings.sound) return
    let pitch = 0.87 + Math.random() * 0.26
    switch (key) {
      case "horn": this.tone(480,440,.36,.08,0,"sawtooth");this.tone(602,570,.29,.11,.012,"triangle");break
      case "sparks": this.rustle(4100,.39,.35*value,.48);this.tone(150,48,.32,.28*value);this.tone(920,1220,.115,.09,.036);break
      case "crash":this.rustle(620,.29,.42);this.tone(240,36,.28,.29);break
      case "drift":this.rustle(1750,.18,.23,2);this.tone(814*pitch,628,.14,.044);break
      case "boost":this.rustle(510,.22,.075,.45);break
      case "ramp":this.rustle(845,.54,.27,.53);break
      case 'wheelJoint': {
        const v = Math.min(1, value.speed * 0.102)*.46
        this.rustle(value.wood ? 409 : 1645, 0.079, v * 0.14, 0.72)
        this.tone(value.wood ? 126 : 261, 81, 0.085, v * 0.075)
        this.tone(1138 * pitch, 833, 0.045, v * 0.021, 0.011)
        break
      }
      case 'signal':this.tone(1160,1030,.061,.025);break
      case 'bar':
        this.rustle(1730, 0.19, 0.276)
        this.tone(725, 451, 0.14, 0.079)
        this.tone(1485, 1184, 0.202, 0.046, 0.032)
        break
      case 'cardboard':
        this.rustle(490 * pitch, 0.23, 0.38, 0.5)
        this.tone(126 * pitch, 42, 0.22, 0.113)
        break
      case 'impact':
      case 'land':
      case 'step': {
        const [hz, noise, len, q] = {
          rubber: [98, 413, 0.11, 1.6],
          wood: [175, 516, 0.146, 2],
          asphalt: [92, 2150, 0.2, 0.22],
          tile: [277, 1090, 0.089, 1],
          metal: [780, 3722, 0.14, 3],
          crystal: [995, 2700, 0.195, 4],
        }[value] || [120, 500, 0.15, 2]
        let v = key === 'land' ? 2.05 : key === 'impact' ? 2.6 : 1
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
      case 'fish':
        this.tone(865, 1172, 0.19, 0.128)
        this.tone(1510, 1680, 0.47, 0.115, 0.075)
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
