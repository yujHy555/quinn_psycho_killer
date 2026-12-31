import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/drive.js'
import { coffeeEdges } from '../src/coffeeStop.js'
import { roadGain } from '../src/audio.js'
import { hillX, hillY, lots, residentialTrees, yaleStop } from '../src/hill.js'
import { asphalt, deckY, viaduct, within } from '../src/layout.js'

test('both Ra Coffee entrances keep the paint apart and off the refuge and kerbs', () => {
  const g = new Game()
  const kerbs = g.city.solids.filter((a) => a.kind === 'footway')
  for (const s of [-1, 1]) {
    const [outer, inner] = coffeeEdges(s)
    for (const p of outer) for (const q of inner) assert.ok(p.distanceTo(q) > 2.59)
    for (const p of [...outer, ...inner]) assert.ok(!kerbs.some((k) => within(k, p.x, p.y, 0.06)))
  }
})

test('poles, signal heads, trees and benches have support at their base', () => {
  const g = new Game()
  for (const r of g.city.solids) {
    if (
      ![
        'robot',
        'signpost',
        'buntingPole',
        'benchSeat',
        'lamp',
        'refugePost',
        'yaleLamp',
        'stopPost',
        'trunk',
        'tree',
      ].includes(r.kind)
    )
      continue
    const seat = g.floorAt(r.x, r.z, r.base + 0.003)
    assert.ok(Math.abs(r.base - seat.h) < 0.035, JSON.stringify(r))
    if (r.kind === 'benchSeat') {
      assert.equal(seat.h + 0.5115, r.top)
      assert.equal(g.floorAt(r.x, r.z - r.sign * 0.24, r.base + 1).floor.kind, 'backrest')
    }
  }
  for (const z of [108, 183, 254, 397, 465]) {
    for (const s of [-1, 1]) assert.equal(g.floorAt(viaduct(z) + s * 7, z).h, deckY(z) + 0.135)
    assert.equal(g.floorAt(viaduct(z), z).h, deckY(z))
  }
})

test('residential trees clear the gates, boundary walls, driveway and Jorissen shops', () => {
  const trees = residentialTrees().filter((t) => t.z < -122)
  assert.equal(trees.length, 6 * lots.length)
  for (const t of trees) {
    const lot = lots.find((q) => q.a < t.z && t.z < q.b)
    assert.ok(lot && Math.min(t.z - lot.a, lot.b - t.z) > 4)
    assert.equal(t.base, hillY(t.z) - 0.045)
    const offset = Math.abs(t.x - hillX(t.z))
    assert.ok(offset > 12 && offset < 33)
    assert.ok(offset > 18 || Math.abs(lot.mid - t.z) > 3)
  }
  assert.ok(lots[0].a - yaleStop.z > 3)
})

test('Yale stop line has braking room and both turns into Empire clear the kerbs and sign', () => {
  const g = new Game(),
    p = g.p
  const { z, lane, x } = yaleStop
  assert.equal(asphalt(x, z), yaleStop.ground)
  assert.ok(x < hillX(z) - 7)
  // Wide right turn into the left eastbound lane, shorter left turn into the near lane.
  for (const side of [-1, 1]) {
    const r = side === 1 ? 12.36 : 5.71
    for (let i = 0; i <= 100; i++) {
      const a = (i * Math.PI) / 200
      const atX = lane + side * r * (1 - Math.cos(a)),
        atZ = z - r * Math.sin(a)
      const h = asphalt(atX, atZ)
      assert.equal(h, -20)
      const { floor } = g.floorAt(atX, atZ, h + 0.2)
      Object.assign(p, { x: atX, z: atZ, y: h, yaw: side * a, floor })
      g.walls()
      assert.ok(Math.abs(p.x - atX) + Math.abs(p.z - atZ) < 0.001)
    }
  }
  Object.assign(p, {
    x: lane,
    z: z + 5,
    y: -20,
    yaw: 0,
    vx: 0,
    vz: -16.7,
    speed: 16.7,
    drive: 16.7,
  })
  for (let j = 0; j < 50; j++) g.step({ z: 1, cartStick: true })
  assert.ok(p.speed < 0.01 && p.z > z && p.z < z + 2)
})

test('spring motion changes sign when braking, settles, and extra rumble stays on asphalt', () => {
  const g = new Game(),
    p = g.p
  for (let i = 0; i < 44; i++) g.step({ z: -1 })
  assert.ok(p.weightPitch > 0.01 && p.weightPitch < 0.05)
  for (let i = 0; i < 19; i++) g.step({ z: 1 })
  assert.ok(p.weightPitch < -0.015 && p.weightPitch > -0.08)
  for (let i = 0; i < 110; i++) g.step()
  assert.ok(Math.abs(p.weightPitch) < 0.001)
  assert.ok(roadGain({ floor: { type: 'asphalt' }, rattle: 1 }) > 0.25)
  assert.equal(roadGain({ floor: { type: 'wood' }, rattle: 1 }), 0.22)
})

test('rooftop travel during a flip leaves the ramp and clears the queue', () => {
  const g = new Game()
  g.visit('skate')
  for (let i = 0; i < 500 && !g.p.flight; i++) g.step({ z: -1 })
  g.step({ z: -1, jump: true })
  assert.equal(g.p.line.length, 1)
  g.rooftop()
  g.step()
  assert.equal(g.p.skating, false)
  assert.equal(g.p.line.length, 0)
  assert.equal(g.p.spin, 0)
})
