import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/drive.js'
import { Cargo } from '../src/cargo.js'
import { STEP } from '../src/sim.js'
import { traffic } from '../src/traffic.js'
import { stats } from '../src/meter.js'
import { viaduct } from '../src/layout.js'

test('route shortcuts land the trolley at ground height, with clear exits', () => {
  const g = new Game()
  for (const [key, kind] of [
    ['park', 'lawn'],
    ['rail', 'road'],
    ['plaza', 'plaza'],
  ]) {
    g.visit(key)
    const { x, z, y } = g.p
    if (key === 'rail') assert.equal(x, viaduct(z))
    for (let n = 0; n < 25; n++) g.step()
    assert.equal(g.p.floor.kind, kind)
    assert.ok(Math.hypot(x - g.p.x, z - g.p.z, y - g.p.y) < 0.04)
    g.exit()
    assert.equal(g.p.riding, false)
  }
})

test('street furniture and trees leave the stairs, lanes and ramps clear', () => {
  const { solids } = new Game().city
  for (const kind of [
    'median',
    'planter',
    'trunk',
    'ramp',
    'fence',
    'concrete',
    'backrest',
    'shelter',
    'stairs',
  ]) {
    for (const a of solids.filter((s) => s.kind === kind))
      for (const b of solids) {
        if (a === b || (a.kind === 'stairs' && b.kind === 'rail')) continue
        if (a.top <= b.base + 0.001 || a.base >= b.top - 0.001) continue
        const overlaps =
          Math.abs(a.x - b.x) < (a.w + b.w) * 0.5 - 0.001 &&
          Math.abs(a.z - b.z) < (a.d + b.d) * 0.5 - 0.001
        assert.ok(!overlaps, kind + ' at ' + a.x + ', ' + a.z + ' and ' + b.kind)
      }
  }
  assert.equal(solids.filter((s) => s.kind === 'median').length, 2)
  assert.equal(solids.filter((s) => s.kind === 'shelter').length, 2)
})
for (const riding of [false, true]) {
  test('five types of loose items move after a hit ' + (riding ? 'by cart' : 'on foot'), () => {
    for (const kind of ['bin', 'tyre', 'box', 'cone', 'divider']) {
      const a = { kind, x: 0, y: 0, z: 0 }
      const cargo = new Cargo({ solids: [], objects: [a] })
      const p = { x: 0.117, y: 0, z: 2, yaw: 0, riding, vx: 0, vy: 0, vz: -4.5 }
      let max = 0
      for (let j = 0; j < 240; j++) {
        p.z += p.vz * STEP
        cargo.update(p, [], STEP, () => {})
        max = Math.max(max, a.body.angularVelocity.length())
      }
      assert.ok(max > 0.1 && a.z < -0.5 && a.y > 0 && a.y < 2, kind)
    }
  })
  test(
    'traffic horns sound for a blocked route ' +
      (riding ? 'in cart' : 'on foot') +
      ' then cool down',
    () => {
      let horns = 0
      const g = new Game((k) => {
        if (k === 'taxiHorn') horns++
      })
      const car = g.taxis[0]
      g.taxis = [car]
      g.time = 2
      Object.assign(g.p, {
        riding,
        x: car.x + 5 * Math.sin(car.yaw),
        z: car.z - 5 * Math.cos(car.yaw),
      })
      traffic(g, STEP)
      traffic(g, STEP)
      assert.equal(horns, 1)
    },
  )
}

test('performance summary uses actual frame intervals and 95th percentile', () => {
  const a = stats([...Array(94).fill(10), ...Array(6).fill(30)])
  assert.equal(a.p95, 30)
  assert.equal(a.fps, 100000 / 1120)
})

import { Input } from '../src/input.js'

test('standard pad uses RT only for throttle and RB only for nitro', () => {
  const buttons = Array.from({ length: 17 }, () => ({ value: 0, pressed: false }))
  let centered = 0
  const axes = [0, 0, 0, 0]
  const nav = globalThis.navigator
  const original = Object.getOwnPropertyDescriptor(nav, 'getGamepads')
  const input = Object.assign(Object.create(Input.prototype), {
    keys: {},
    stick: [0, 0],
    pressed: {},
    prev: {},
    mode: 'Gamepad',
    ui: { center: () => centered++, playing: () => true, wake: () => {}, mode: () => {} },
  })
  Object.defineProperty(nav, 'getGamepads', {
    configurable: true,
    value: () => [{ axes, buttons }],
  })
  try {
    buttons[7] = { value: 1, pressed: true }
    input.poll(0.016)
    const throttle = input.sample(0, true)
    assert.equal(throttle.z, -1)
    assert.equal(throttle.sprint, false)
    axes[0] = 0.08
    input.poll(1 / 120)
    assert.equal(input.sample(0, true).x, 0)
    for (const sign of [-1, 1]) {
      axes[0] = sign * 0.5
      input.poll(1 / 120)
      const turn = input.sample(0, true)
      assert.ok(turn.cartStick && turn.x * sign > 0.5 && turn.x * sign < 0.52)
      const skate = input.sample(0, true, true)
      assert.ok(!skate.cartStick && skate.x * sign < 0.45)
      assert.equal(input.sample(0, false).x, skate.x)
    }
    axes[0] = 0
    buttons[11] = { value: 1, pressed: true }
    input.poll(0.016)
    assert.equal(input.sample(0, true).sprint, false)
    assert.equal(centered, 1)
    buttons[11] = { value: 0, pressed: false }
    buttons[5] = { value: 1, pressed: true }
    input.poll(0.016)
    assert.equal(input.sample(0, true).sprint, true)
    buttons[5] = { value: 0, pressed: false }
    input.poll(0.016)
    assert.equal(input.sample(0, true).sprint, false)
    buttons[7] = { value: 0, pressed: false }
    for (const key of [12, 14, 3]) buttons[key] = { value: 1, pressed: true }
    input.poll(0.016)
    const first = input.sample(0, true)
    assert.equal(first.x, -1)
    assert.equal(first.z, -1)
    assert.equal(first.use, true)
    input.poll(0.016)
    assert.ok(!input.sample(0, true).use)
    for (const key of [12, 14, 3]) buttons[key] = { value: 0, pressed: false }
    for (const dir of [-1, 1]) {
      axes[0] = dir
      axes[1] = 0.27
      input.poll(0.016)
      const steer = input.sample(0, true)
      assert.equal(steer.x, dir)
      assert.equal(steer.z, 0)
      buttons[6] = { value: 1, pressed: true }
      input.poll(0.016)
      assert.equal(input.sample(0, true).z, 1)
      buttons[6] = { value: 0, pressed: false }
    }
  } finally {
    if (original) Object.defineProperty(nav, 'getGamepads', original)
    else delete nav.getGamepads
  }
})

test('taxis stay left of both island noses, including the approach to the Bertha ramp', () => {
  const g = new Game(),
    passed = new Set()
  for (let j = 0; j < 90 * 30; j++) {
    g.time += 1 / 30
    traffic(g, 1 / 30)
    for (const taxi of g.taxis)
      for (const island of g.city.medians) {
        const dz = taxi.z - island.z,
          dx = taxi.x - island.x
        if (Math.abs(dz) > island.d / 2 + 2.7 || Math.abs(dx) > 6) continue
        passed.add(island)
        const side = dx * Math.cos(taxi.yaw)
        assert.ok(side < 0, 'traffic must keep left')
        const clearance =
          Math.abs(dx) -
          2.65 * Math.abs(Math.sin(taxi.yaw)) -
          0.98 * Math.abs(Math.cos(taxi.yaw)) -
          island.w / 2
        assert.ok(clearance > 0.32)
      }
  }
  assert.equal(passed.size, 2)
})
