import { clamp } from './sim.js'
import { icon } from './icons.js'
const axes = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
}
const codes = {
  ...axes,
  Enter: 'accept',
  Space: 'jump',
  KeyB: 'lights',
  KeyE: 'use',
  KeyF: 'attack',
  KeyM: 'meow',
  KeyC: 'sneak',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
  Escape: 'pause',
  KeyP: 'pause',
  KeyQ: 'center',
  KeyV: 'view',
  KeyG: 'shop',
  Tab: 'map',
  KeyR: 'reset',
  KeyH: 'meow',
  KeyJ: 'lookLeft',
  KeyL: 'lookRight',
  KeyI: 'lookUp',
  KeyK: 'lookDown',
}
const pad = [
  'jump',
  'meow',
  'attack',
  'use',
  'sneak',
  'sprint',
  'brake',
  'accelerate',
  'back',
  'pause',
  'view',
  'center',
  'up',
  'down',
  'left',
  'right',
]
const held = ['sprint', 'sneak', 'up', 'down', 'left', 'right']
export const controls = [
  ['Move / steer', 'WASD or arrows', 'Left stick', 'Left thumbstick'],
  ['Drive / brake', 'W / S', 'RT / LT', 'Stick ↑ / ↓'],
  ['Look around', 'Drag or I J K L', 'Right stick', 'Swipe the view'],
  ['Recenter', 'Q', 'RS / R3', 'Auto'],
  ['Jump ×2', 'Space', 'A / Cross', 'Up arrow'],
  ['Halfpipe carve', 'A / D or ← / →', 'Left stick or D-pad', 'Stick ← / →'],
  ['Pump / slow turn', 'W / S or ↑ / ↓', 'RT / LT or ↑ / ↓', 'Stick ↑ / ↓'],
  ['Cat Leap off ramp', 'F', 'X / Square', 'Leap / Claws'],
  ['Air flip / ride out', 'Space / E', 'A / Y', 'Jump / ▶'],
  ['Drift / pounce', 'F', 'X / Square', 'Claws'],
  ['Ride / exit', 'E', 'Y / Triangle', 'Play symbol'],
  ['Nitro / sprint', 'Shift', 'RB / R1', 'Bolt (toggle)'],
  ['Sneak', 'C', 'LB / L1', 'Paw (toggle)'],
  ['Hooter / meow', 'M', 'B / Circle', 'Cat'],
  ['Camera distance', 'V / scroll', 'Left stick press', 'Expand'],
  ['Cart lights', 'B', 'Settings', 'Settings'],
  ['Workshop', 'G', 'Pause menu', 'Pause menu'],
  ['Map', 'Tab', 'Pause menu', 'Map icon'],
  ['Respawn', 'R', 'Pause menu', 'Pause menu'],
  ['Pause', 'Esc / P', 'Start / Options', 'Pause icon'],
]
export class Input {
  constructor(listeners) {
    this.ui = listeners
    this.mode = matchMedia('(pointer:coarse)').matches ? 'Touch' : 'Keyboard'
    this.pressed = {}
    this.keys = {}
    this.heldAttack = null
    this.gas = 0
    this.brake = 0
    this.prev = {}
    this.stick = [0, 0]
    this.pad = [0, 0]
    this.steerStick = 0
    this.events = {}
    const el = document.querySelector('#act')
    el.innerHTML = ['jump', 'attack', 'sprint', 'sneak', 'meow', 'use']
      .map(
        (a, i) =>
          '<button aria-label="' +
          a +
          '" data-action="' +
          a +
          '">' +
          icon(['jump', 'attack', 'bolt', 'paw', 'meow', 'play'][i]) +
          '</button>',
      )
      .join('')
    window.addEventListener('keydown', (e) => {
      const action = codes[e.code]
      if (!action || e.metaKey || e.ctrlKey || e.altKey) return
      e.preventDefault()
      if (e.repeat) {
        if (held.includes(action) && this.ui.playing()) this.keys[action] = true
        return
      }
      this.modeChange('Keyboard')
      this.ui.wake()
      this.keys[action] = true
      this.press(action)
    })
    window.addEventListener('blur', () => {
      this.clear()
      if (this.ui.playing()) this.ui.pause()
    })
    window.addEventListener('keyup', (e) => {
      delete this.keys[codes[e.code]]
    })
    window.addEventListener('pointerdown', (e) => {
      this.ui.wake()
      const touch =
        e.pointerType === 'touch' ||
        (e.pointerType === 'mouse' && matchMedia('(pointer:coarse)').matches)
      this.modeChange(touch ? 'Touch' : 'Keyboard')
      if (!this.ui.playing() || e.target.closest('#tools,#map')) return
      let a = e.target.closest('[data-action]')?.dataset.action
      if (a) {
        if (['sprint', 'sneak'].includes(a)) {
          this.pressed[a] = !this.pressed[a]
          let other = a === 'sprint' ? 'sneak' : 'sprint'
          this.pressed[other] = false
          el.querySelector('[data-action=' + other + ']').classList.remove('down')
          e.target.closest('button').classList.toggle('down', this.pressed[a])
        } else {
          this.press(a)
          if (a === 'attack') {
            this.heldAttack = e.pointerId
          }
        }
        return
      }
      let joystick = touch && e.clientX < innerWidth * 0.43 && e.clientY > innerHeight * 0.4
      let data = (this.events[e.pointerId] = { x: e.clientX, y: e.clientY, joystick })
      if (joystick && e.target.closest('#stick')) {
        const b = document.querySelector('#stick').getBoundingClientRect()
        data.x = b.left + b.width / 2
        data.y = b.top + b.height / 2
        this.joy(e, data)
      }
      if (e.target.setPointerCapture) e.target.setPointerCapture(e.pointerId)
    })
    window.addEventListener('pointermove', (e) => {
      let data = this.events[e.pointerId]
      if (!data || !this.ui.playing()) return
      if (data.joystick) this.joy(e, data)
      else {
        this.ui.orbit((data.x - e.clientX) * 0.006, (e.clientY - data.y) * 0.005)
        data.x = e.clientX
        data.y = e.clientY
      }
    })
    const end = (e) => {
      if (this.heldAttack === e.pointerId) this.heldAttack = null
      let data = this.events[e.pointerId]
      if (data?.joystick) this.zero()
      delete this.events[e.pointerId]
    }
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    window.addEventListener('wheel', (e) => {
      if (this.ui.playing()) this.ui.zoom(e.deltaY)
    })
  }
  modeChange(mode) {
    if (mode !== this.mode) {
      this.mode = mode
      this.ui.mode(mode)
    }
  }
  joy(e, d) {
    let x = e.clientX - d.x,
      y = e.clientY - d.y,
      r = document.querySelector('#stick').clientWidth * 0.37
    let scale = Math.max(r, Math.hypot(x, y), 1)
    this.stick = [x / scale, y / scale].map(
      (v) => Math.sign(v) * Math.max(0, (Math.abs(v) - 0.07) / 0.93),
    )
    document.querySelector('#stick div').style.transform =
      'translate(' + (x * r) / scale + 'px,' + (y * r) / scale + 'px)'
  }
  zero() {
    this.stick = [0, 0]
    document.querySelector('#stick div').style.transform = 'none'
  }
  clear() {
    this.keys = {}
    this.heldAttack = null
    this.gas = 0
    this.brake = 0
    this.events = {}
    this.pressed = {}
    this.pad = [0, 0]
    this.steerStick = 0
    this.zero()
    document.querySelectorAll('#act .down').forEach((o) => o.classList.remove('down'))
  }
  press(a) {
    if (this.ui.playing()) {
      if (a === 'pause' || a === 'back') this.ui.pause()
      else if (a === 'center') this.ui.center()
      else if (!held.includes(a)) this.pressed[a] = true
    } else this.ui.nav(a)
  }
  poll(dt) {
    const g = Array.from(navigator.getGamepads?.() || []).find(Boolean)
    this.gas = this.brake = 0
    if (g) {
      let axis = (n) => {
        let v = g.axes[n] || 0
        return Math.sign(v) * clamp((Math.abs(v) - 0.12) / 0.88, 0, 1)
      }
      let x = axis(0),
        y = axis(1),
        rx = axis(2),
        ry = axis(3)
      // A softer, earlier pickup and a little headroom at full lock for
      // sticks that don't reach the mechanical end of their travel.
      const raw = g.axes[0] || 0
      const u = clamp((Math.abs(raw) - 0.09) / 0.89, 0, 1)
      this.steerStick = Math.sign(raw) * u * (1 + 0.18 * (1 - u))
      const pedal = (n) => clamp(((g.buttons[n]?.value || 0) - 0.035) / 0.882, 0, 1)
      this.gas = pedal(7)
      this.brake = pedal(6)
      let down = {}
      g.buttons.forEach((b, i) => {
        if (pad[i] && b.pressed && ((i !== 6 && i !== 7) || b.value > 0.1)) down[pad[i]] = true
      })
      if (
        Math.abs(x) + Math.abs(y) + Math.abs(rx) + Math.abs(ry) + this.gas + this.brake > 0.08 ||
        Object.keys(down).length
      )
        this.modeChange('Gamepad')
      if (!this.ui.playing()) {
        if (y < -0.53) down.up = true
        if (y > 0.53) down.down = true
        if (x < -0.53) down.left = true
        if (x > 0.53) down.right = true
      } else if (rx || ry) this.ui.orbit(rx * dt * 3.1, ry * dt * 1.72)
      this.pad =
        this.mode === 'Gamepad'
          ? [
              down.left || down.right ? Number(!!down.right) - Number(!!down.left) : x,
              down.up || down.down ? Number(!!down.down) - Number(!!down.up) : y,
            ]
          : [0, 0]
      for (let k of Object.keys(down))
        if (!this.prev[k]) {
          this.ui.wake()
          this.press(k)
        }
      this.prev = down
    } else {
      this.prev = {}
      this.pad = [0, 0]
      this.steerStick = 0
      if (this.mode === 'Gamepad') this.modeChange('Keyboard')
    }
    if (this.ui.playing()) {
      let x = +!!this.keys.lookRight - !!this.keys.lookLeft,
        y = +!!this.keys.lookDown - !!this.keys.lookUp
      if (x || y) this.ui.orbit(x * dt * 2.36, y * dt * 1.64)
    }
  }
  sample(yaw, riding, skating = false) {
    let d = this.keys,
      x = Number(!!d.right) - !!d.left + this.stick[0] + this.pad[0],
      z = Number(!!d.down) - !!d.up + this.stick[1] + this.pad[1]
    const cartStick =
      riding &&
      !skating &&
      this.mode === 'Gamepad' &&
      !this.prev.left &&
      !this.prev.right &&
      !d.left &&
      !d.right &&
      !this.stick[0]
    if (cartStick) x = this.steerStick
    if (riding) {
      // Allow for a slightly diagonal thumb when pushing hard left/right.
      if (
        this.mode === 'Gamepad' &&
        Math.abs(this.pad[0]) > 0.4 &&
        Math.abs(this.pad[1]) < 0.24 * Math.abs(this.pad[0])
      )
        z = 0
      if (d.up || this.gas > 0.04) z = -Math.max(+!!d.up, this.gas)
      if (d.down || this.brake > 0.04) z = Math.max(+!!d.down, this.brake)
    }
    let result = {
      ...this.pressed,
      cartStick,
      hold: !!(d.attack || this.prev.attack || this.heldAttack != null),
      x: clamp(x, -1, 1),
      z: clamp(z, -1, 1),
      yaw,
    }
    for (let a of ['sprint', 'sneak']) result[a] = !!(d[a] || this.prev[a] || this.pressed[a])

    if (!riding && this.brake > 0.14) result.sneak = true
    for (let k of Object.keys(this.pressed)) if (!held.includes(k)) delete this.pressed[k]
    return result
  }
}
