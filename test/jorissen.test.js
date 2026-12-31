import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/drive.js'
import { hillX, hillY, yaleLift } from '../src/hill.js'
import { asphalt, within } from '../src/layout.js'
import { ra, coffeeCue } from '../src/coffeeStop.js'
import { clamp, angle } from '../src/sim.js'
import { pawSample } from '../src/paws.js'

function place(g, x, z, yaw = 0) {
  const { floor, h } = g.floorAt(x, z, asphalt(x, z) + 0.25)
  Object.assign(g.p, { x, y: h, z, yaw, floor, vx: 0, vz: 0, speed: 0, grounded: true })
}
test('both axles ring the covers on streets and in all three clear plaza aisles', () => {
  const rings = []
  const g = new Game((key, v) => {
    if (key === 'cover') rings.push(v.rear)
  })
  g.taxis = []
  const covers = g.city.props.filter((s) => s.kind === 'cover')
  assert.equal(covers.length, 12)
  for (const block of g.city.solids.filter((s) => s.kind === 'plaza')) {
    const inside = covers.filter((c) => within(block, c.x, c.z))
    assert.equal(inside.length, 2)
    for (const c of inside) {
      assert.ok(Math.abs(c.z - block.z) > 1.69 + c.radius)
      assert.equal(c.top, 0.19)
      assert.ok(
        !g.city.solids.some((b) => b.top > 0.2 && b.base < 0.19 && within(b, c.x, c.z, c.radius)),
      )
    }
  }
  for (const c of covers) {
    g.reset()
    rings.length = 0
    place(g, c.x - 2.8, c.z, Math.PI / 2)
    for (let k = 0; k < 105; k++) g.step({ z: -1 })
    assert.deepEqual(rings, [false, true], 'at ' + c.x + ' / ' + c.z)
    assert.ok(g.p.grounded)
  }
  rings.length = 0
  place(g, covers[0].x, covers[0].z)
  for (let k = 0; k < 60; k++) g.step()
  assert.deepEqual(rings, [])
})

test('all eight park benches block at the ends, leave the path open and support paws on the seat', () => {
  const g = new Game()
  const benches = g.city.solids.filter((b) => b.kind === 'bench')
  assert.equal(benches.length, 8)
  for (const b of benches) {
    const rx = b.v * b.side,
      rz = -b.u * b.side
    assert.equal(g.floorAt(b.x, b.z, 1.3).h, 0.609)
    assert.equal(g.floorAt(b.x + 0.34 * rx, b.z + 0.34 * rz, 1.3).h, 1.065)
    for (const riding of [true, false]) {
      for (const end of [-1, 1]) {
        const x = b.x + b.u * end * 1.17,
          z = b.z + b.v * end * 1.17
        const yaw = Math.atan2(rx, -rz)
        place(g, x - rx * 0.53, z - rz * 0.53, yaw)
        g.p.riding = riding
        g.walls()
        const clearance = (x - g.p.x) * rx + (z - g.p.z) * rz
        assert.ok(clearance > (riding ? 0.91 : 0.69))
        place(g, x - rx * 1.18, z - rz * 1.18, yaw)
        const { x: ox, z: oz } = g.p
        g.walls()
        assert.equal(g.p.x, ox)
        assert.equal(g.p.z, oz)
      }
      Object.assign(g.p, { x: b.x, z: b.z, y: 0.627, vy: -4, grounded: false })
      g.vertical({})
      assert.equal(g.p.floor, b)
      assert.equal(g.p.y, 0.609)
    }
  }
})

test('drive-through is open from both ends, tops up once per stop and ignores through traffic', () => {
  const events = []
  const g = new Game((k) => events.push(k))
  g.visit('coffee')
  const p = g.p
  assert.equal(p.yaw, 0)
  for (let x = -15; x <= 15; x += 0.25) {
    const turn = Math.max(0, Math.abs(x) - 8.5)
    const z = ra.lane + turn * turn * 0.106
    place(g, x, z, Math.PI / 2)
    g.walls()
    assert.equal(p.x, x)
    assert.equal(p.z, z)
  }
  place(g, -8, ra.lane, Math.PI / 2)
  p.boost = 0.2
  for (let k = 0; k < 155; k++) g.step({ z: -1 })
  assert.ok(p.x > 4)
  assert.ok(!p.served)
  place(g, 0.21, ra.lane)
  p.boost = 0.03
  for (let k = 0; k < 90; k++) g.step()
  assert.equal(p.boost, 1)
  assert.match(coffeeCue(p), /refilled/)
  assert.equal(events.filter((k) => k === 'coffee').length, 1)
  place(g, 8, ra.lane)
  g.step()
  place(g, 0, ra.lane)
  p.riding = false
  for (let k = 0; k < 65; k++) g.step()
  assert.equal(events.filter((k) => k === 'coffee').length, 1)
})

test('Bertha cycle line stays rideable and clear of signposts and racks through De Korte', () => {
  const g = new Game()
  place(g, -129.94, 83)
  for (let i = 0; i < 1480 && g.p.z > -81; i++) {
    g.step({ z: -1 })
    assert.ok(Math.abs(g.p.x + 129.94) < 0.01)
    assert.equal(g.p.floor.kind, 'cycleBed')
  }
  assert.ok(g.p.z <= -81)
  assert.equal(g.floorAt(-133, 62, 0.23).h, 0.15)
})

test('Yale stays under the wheels in both directions at speed and through jumps', () => {
  const g = new Game()
  for (const sign of [-1, 1]) {
    g.reset()
    const start = sign < 0 ? -124 : -232
    place(g, hillX(start), start, sign < 0 ? 0 : Math.PI)
    const p = g.p
    let ground = 0,
      speed = 0
    for (let i = 0; i < 1000 && Math.abs(start - p.z) < 104; i++) {
      const aim = Math.atan2(hillX(p.z + sign * 6) - p.x, -sign * 6)
      g.step({
        z: -1,
        x: clamp(angle(aim - p.yaw) * 2, -1, 1),
        cartStick: true,
        sprint: true,
        jump: i === 202,
      })
      speed = Math.max(speed, p.speed)
      const road = asphalt(p.x, p.z)
      assert.ok(p.y >= road - 0.001)
      if (p.grounded) {
        ground++
        assert.ok(p.heave >= -0.036)
        assert.ok(Math.abs(p.y - road) < 0.001)
      }
    }
    assert.ok(
      speed > 21 && ground > 250 && Math.abs(start - p.z) >= 104,
      JSON.stringify({ speed, ground, z: p.z, x: p.x, sign }),
    )
  }
  for (const z of [-173, -402])
    for (const side of [-1, 1]) {
      assert.equal(yaleLift(hillX(z) + side * 8, z), 0.104)
      assert.ok(Math.abs(asphalt(hillX(z) + side * 7.05, z) - hillY(z) - 0.114) < 1e-6)
    }
})

test('sprint is faster than normal running and soft input still permits walking', () => {
  const g = new Game()
  for (const [z, sprint, target] of [
    [-0.1, false, 0.535],
    [-1, false, 5.35],
    [-1, true, 9.6],
  ]) {
    for (let i = 0; i < 140; i++) g.walk({ yaw: 0, x: 0, z, sprint })
    assert.ok(Math.abs(g.p.vz + target) < 0.01)
  }
})
test('each sampled paw contact has a finite, short envelope with a quiet tail', () => {
  const ctx = {
    createBuffer: (_, n, rate) => {
      const a = new Float32Array(n)
      return { getChannelData: () => a, duration: n / rate }
    },
  }
  for (const s of ['tile', 'metal', 'grass', 'wood', 'asphalt', 'rubber'])
    for (const front of [true, false]) {
      const b = pawSample(ctx, s, front),
        a = b.getChannelData(0)
      assert.ok(b.duration < 0.2 && a.every(Number.isFinite))
      assert.ok(Math.max(...a) > 0.05 && Math.abs(a.at(-1)) < 0.002)
    }
})
