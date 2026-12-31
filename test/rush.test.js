import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera } from 'three'
import { rush } from '../src/rush.js'

test('nitro streaks accelerate, bend with steering, fade out and respect reduced motion', (t) => {
  const preference = { matches: false }
  const previous = globalThis.window
  t.after(() => {
    if (previous === undefined) delete globalThis.window
    else globalThis.window = previous
  })
  globalThis.window = { matchMedia: () => preference }
  const scene = new Group()
  const cam = new PerspectiveCamera(60, 16 / 9)
  const tick = rush(scene)
  const [ribbons] = scene.children
  const { flow, centre } = ribbons.material.uniforms
  const p = { riding: true, boosting: false, speed: 6, vx: 0, vz: -6, turn: 0 }
  function advance(frames) {
    for (let n = 0; n < frames; n++) tick(p, 1 / 120, cam)
  }
  advance(1)
  assert.equal(ribbons.visible, false)
  p.boosting = true
  advance(40)
  assert.ok(ribbons.visible && ribbons.geometry.isInstancedBufferGeometry)
  const slow = flow.value.clone()
  Object.assign(p, { speed: 24, vz: -24, turn: 1 })
  advance(40)
  assert.ok(flow.value.x - slow.x > slow.x && flow.value.y > slow.y)
  assert.ok(centre.value.x > 0 && centre.value.x <= 0.27)
  p.turn = -1
  advance(40)
  assert.ok(centre.value.x < 0 && centre.value.x >= -0.27)
  p.boosting = false
  advance(1)
  assert.ok(ribbons.visible && flow.value.y < 0.99)
  advance(40)
  assert.ok(!ribbons.visible)
  p.boosting = true
  preference.matches = true
  advance(40)
  assert.ok(!ribbons.visible)
})
