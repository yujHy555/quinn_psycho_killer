import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/drive.js'
import { TAU } from '../src/sim.js'
import { timeLeft, trickName } from '../src/tricks.js'

test('fresh taps chain on either wall, and counters only change when the tyres touch down', () => {
  const sounds = []
  const g = new Game((k) => sounds.push(k))
  g.visit('skate')
  const p = g.p
  let flips = 0,
    leaps = 0
  for (const [keys, label] of [
    ['AA', 'Double Flip'],
    ['AAA', 'Triple Flip'],
    ['AX', 'Flip + Cat Leap'],
    ['XA', 'Cat Leap + Flip'],
    ['AAX', 'Double Flip + Cat Leap'],
    ['XX', 'Double Cat Leap'],
  ]) {
    for (let i = 0; i < 500 && !p.flight; i++) g.step({ z: -1 })
    assert.ok(p.flight)
    const { x, z } = p
    let last = 0
    for (let k = 0; k < 260 && p.flight; k++) {
      assert.equal(p.x, x)
      assert.equal(p.z, z)
      assert.equal(p.flips, flips)
      assert.equal(p.leaps, leaps)
      const key = keys[(k - 6) / 14]
      g.step({ z: -1, jump: key === 'A', attack: key === 'X' })
      if (p.flight) {
        assert.ok(Math.abs(p.spin - last) < 0.292)
        if (p.leap > 0 && p.leap < 1) assert.ok(Math.abs(Math.sin(p.spin / 2)) < 1e-8)
        last = p.spin
        assert.ok(timeLeft(p) >= 0)
        if (p.duration - p.flight < 0.036) assert.ok(!p.leap || p.leap === 1)
      }
    }
    assert.equal(trickName(p), label)
    flips += keys.split('A').length - 1
    leaps += keys.split('X').length - 1
    assert.ok(p.grounded && !p.flight && !p.spin && !p.leap)
    assert.equal(p.flips, flips)
    assert.equal(p.leaps, leaps)
    assert.equal(last, TAU * (keys.split('A').length - 1))
  }
  assert.equal(p.bestCombo, 3)
  assert.equal(sounds.filter((k) => k === 'combo').length, 6)
  assert.equal(sounds.filter((k) => k === 'catch').length, leaps)
})
test('holds do not auto-repeat, a late tap cannot leak to the opposite wall', () => {
  const g = new Game()
  g.visit('skate')
  const p = g.p
  for (let i = 0; i < 500 && !p.flight; i++) g.step({ z: -1 })
  while (p.flight) g.step({ z: -1, jump: p.flight < 0.8, attack: p.duration - p.flight < 0.25 })
  assert.equal(p.flips, 1)
  for (let i = 0; i < 500 && !p.flight; i++) g.step({ z: -1 })
  assert.ok(p.flight)
  while (p.flight) g.step({ z: -1 })
  assert.equal(p.flips, 1)
  assert.equal(p.leaps, 0)
})
