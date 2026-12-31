import test from 'node:test'
import assert from 'node:assert/strict'
import { Object3D, Vector3 } from 'three'
import { Game } from '../src/drive.js'
import { chassis } from '../src/basket.js'
import { height, level, stretch } from '../src/leap.js'
import { arc, pipe, lip } from '../src/hill.js'

test('Cat Leap clears the rim and returns to the seat before both guided landings', () => {
  const log = []
  const g = new Game((k) => log.push(k))
  g.visit('skate')
  const p = g.p
  const frame = new Object3D()
  const sides = new Set()
  let catches = 0,
    top = 0,
    wallX,
    wallZ
  for (let k = 0; k < 1100 && p.leaps < 2; k++) {
    const airborne = p.flight > 0
    const early = !p.flight && Math.abs(p.s) > arc - 0.38 && p.run * p.s > 0
    g.step({ z: -1, attack: p.leaps === 0 ? early : p.flight > 0.12, jump: p.leap > 0.05 })
    if (p.flight) {
      if (!airborne) {
        wallX = p.x
        wallZ = p.z
      }
      assert.equal(p.x, wallX)
      assert.equal(p.z, wallZ)
      assert.equal(Math.abs(p.z - pipe.z), lip)
      assert.equal(p.spin, 0)
      if (stretch(p.leap) > 0.6) assert.ok(height(p.leap) * 1.17 > 0.65)
      if (p.leap > 0.46 && p.leap < 0.54) {
        sides.add(Math.sign(p.s))
        top = Math.max(top, height(p.leap))
        chassis(frame, p, p)
        const up = new Vector3(0, 1, 0).applyQuaternion(frame.quaternion)
        assert.ok(up.y > 0.999)
      }
      if (p.duration - p.flight < 0.055) {
        assert.equal(p.leap, 1)
        assert.equal(height(p.leap), 0)
        assert.equal(level(p.leap), 0)
        assert.equal(stretch(p.leap), 0)
      }
    } else if (airborne) {
      catches++
      assert.equal(p.leaps, catches)
      assert.equal(p.leap, 0)
      assert.equal(p.flips, 0)
      assert.ok(p.grounded && p.landedLeap > 0)
    }
  }
  assert.equal(sides.size, 2)
  assert.ok(top > 0.999)
  assert.equal(catches, 2)
  assert.deepEqual(
    log.filter((k) => ['leap', 'catch', 'reentry'].includes(k)),
    ['leap', 'catch', 'reentry', 'leap', 'catch', 'reentry'],
  )
})
test('a flip takes priority, late taps do not start a leap and the exit remains available', () => {
  const g = new Game()
  g.visit('skate')
  const p = g.p
  let passes = 0
  for (let j = 0; j < 1500; j++) {
    const flying = p.flight > 0
    g.step({
      z: -1,
      attack: flying && (passes === 0 || p.duration - p.flight < 0.38),
      jump: flying && passes === 0,
      use: passes === 2 && !p.exitSide,
    })
    if (flying && !p.flight) passes++
    if (passes === 2 && !p.skating) break
  }
  assert.equal(passes, 2)
  assert.equal(p.flips, 1)
  assert.equal(p.leaps, 0)
  assert.ok(!p.skating && !p.leap)
})
test('street ramp supports Cat Leap once per launch without changing the trajectory', () => {
  const events = []
  const g = new Game((k) => events.push(k)),
    ref = new Game()
  const p = g.p
  let peak = 0
  for (let i = 0; i < 500; i++) {
    g.step({ z: -1, attack: p.rampAir })
    ref.step({ z: -1 })
    peak = Math.max(peak, p.leap)
    assert.equal(p.x, ref.p.x)
    assert.equal(p.y, ref.p.y)
    assert.equal(p.z, ref.p.z)
  }
  assert.equal(peak, 1)
  assert.equal(events.filter((k) => k === 'leap').length, 1)
  assert.equal(p.leaps, 1)
  assert.ok(p.grounded && !p.leap && !p.rampAir)
  g.step({ jump: true })
  g.step({ attack: true })
  assert.ok(!p.leap)
})
