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
  KeyE: 'use',
  KeyF: 'attack',
  KeyM: 'meow',
  KeyC: 'sneak',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
  Escape: 'pause',
  KeyP: 'pause',
  KeyQ: 'center',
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
  'attack',
  'sneak',
  'sprint',
  'back',
  'pause',
  null,
  'center',
  'up',
  'down',
  'left',
  'right',
]
const held = ['sprint', 'sneak', 'up', 'down', 'left', 'right']
export const controls = [
  ['Move / steer', 'WASD or arrows', 'Left stick', 'Left thumbstick'],
  ['Look around', 'Drag or I J K L', 'Right stick', 'Swipe the view'],
  ['Jump', 'Space', 'A / Cross', 'Up arrow'],
  ['Pounce', 'F', 'X / Square', 'Claws'],
  ['Ride / exit / launch', 'E', 'Y / Triangle', 'Play symbol'],
  ['Sprint / turbo', 'Shift', 'RT / R2', 'Bolt (toggle)'],
  ['Sneak', 'C', 'LT / L2', 'Paw (toggle)'],
  ['Meow', 'M', 'B / Circle', 'Cat'],
  ['Pause', 'Esc / P', 'Start / Options', 'Pause icon'],
]
export class Input {
  constructor(listeners) {
    this.ui = listeners
    this.mode = matchMedia('(pointer:coarse)').matches ? 'Touch' : 'Keyboard'
    this.pressed = {}
    this.keys = {}
    this.prev = {}
    this.stick = [0, 0]
    this.pad = [0, 0]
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
      if (e.repeat) return
      this.modeChange('Keyboard')
      this.ui.wake()
      this.keys[action] = true
      this.press(action)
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
      if (!this.ui.playing() || e.target.closest('#tools')) return
      let a = e.target.closest('[data-action]')?.dataset.action
      if (a) {
        if (['sprint', 'sneak'].includes(a)) {
          this.pressed[a] = !this.pressed[a]
          let other = a === 'sprint' ? 'sneak' : 'sprint'
          this.pressed[other] = false
          el.querySelector('[data-action=' + other + ']').classList.remove('down')
          e.target.closest('button').classList.toggle('down', this.pressed[a])
        } else this.press(a)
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
      this.clear()
      this.ui.mode(mode)
    }
  }
  joy(e, d) {
    let x = e.clientX - d.x,
      y = e.clientY - d.y,
      r = document.querySelector('#stick').clientWidth * 0.37
    let scale = Math.max(r, Math.hypot(x, y), 1)
    this.stick = [x / scale, y / scale]
    document.querySelector('#stick div').style.transform =
      'translate(' + (x * r) / scale + 'px,' + (y * r) / scale + 'px)'
  }
  zero() {
    this.stick = [0, 0]
    document.querySelector('#stick div').style.transform = 'none'
  }
  clear() {
    this.keys = {}
    this.events = {}
    this.pressed = {}
    this.pad = [0, 0]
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
    if (g) {
      let axis = (n) => {
        let v = g.axes[n] || 0
        return Math.sign(v) * clamp((Math.abs(v) - 0.17) / 0.83, 0, 1)
      }
      let x = axis(0),
        y = axis(1),
        rx = axis(2),
        ry = axis(3)
      let down = {}
      g.buttons.forEach((b, i) => {
        if (pad[i] && b.pressed) down[pad[i]] = true
      })
      if (Math.abs(x) + Math.abs(y) + Math.abs(rx) + Math.abs(ry) > 0.08 || Object.keys(down).length)
        this.modeChange('Gamepad')
      if (!this.ui.playing()) {
        if (y < -0.53) down.up = true
        if (y > 0.53) down.down = true
        if (x < -0.53) down.left = true
        if (x > 0.53) down.right = true
      } else if (rx || ry) this.ui.orbit(rx * dt * 3.1, ry * dt * 1.72)
      this.pad = [x, y]
      for (let k of Object.keys(down))
        if (!this.prev[k]) {
          this.ui.wake()
          this.press(k)
        }
      this.prev = down
    } else {
      this.prev = {}
      this.pad = [0, 0]
      if (this.mode === 'Gamepad') this.modeChange('Keyboard')
    }
    if (this.ui.playing()) {
      let x = +!!this.keys.lookRight - !!this.keys.lookLeft,
        y = +!!this.keys.lookDown - !!this.keys.lookUp
      if (x || y) this.ui.orbit(x * dt * 2.36, y * dt * 1.64)
    }
  }
  sample(yaw) {
    let d = this.keys,
      x = Number(!!d.right) - !!d.left + this.stick[0] + this.pad[0],
      z = Number(!!d.down) - !!d.up + this.stick[1] + this.pad[1]
    let result = { ...this.pressed, x: clamp(x, -1, 1), z: clamp(z, -1, 1), yaw }
    for (let a of ['sprint', 'sneak']) result[a] = !!(d[a] || this.prev[a] || this.pressed[a])
    for (let k of Object.keys(this.pressed)) if (!held.includes(k)) delete this.pressed[k]
    return result
  }
}
