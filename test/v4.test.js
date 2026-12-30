import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, taxiRoof, onRoof } from '../src/drive.js'
import { within, viaduct, shopfronts, elevation, deckY, grade } from '../src/layout.js'
import { lanes } from '../src/lanes.js'
import { coachShell } from '../src/coach.js'
import { Cargo } from '../src/cargo.js'
import { STEP } from '../src/sim.js'

for (const riding of [false, true]) {
  const mode = riding ? 'in the cart' : 'on foot'
  test('jump from the road, land, then launch with taxi velocity ' + mode, () => {
    const events = [],
      g = new Game((k, v) => events.push([k, v])),
      p = g.p,
      t = g.taxis[0]
    g.taxis = [t]
    Object.assign(p, { x: t.x + 4.2, z: t.z, y: 0, yaw: Math.PI / 2, riding })
    for (let i = 0; i < 131; i++) g.step({ jump: i === 0 })
    assert.equal(p.floor, t)
    assert.ok(p.grounded && p.y === taxiRoof)
    const landings = events.filter(([k]) => k === 'taxiLand')
    assert.equal(landings.length, 1)
    assert.equal(landings[0][1].riding, riding)
    assert.ok(landings[0][1].impact > 0)
    assert.ok(!events.some(([k]) => k === 'crash'))
    g.step({ jump: true })
    assert.ok(p.y > taxiRoof && p.inheritX > 0)
  })
  test('taxi shortcut holds the rider through a corner ' + mode, () => {
    const g = new Game(),
      t = g.taxis[0]
    g.taxis = [t]
    const before = t.yaw
    // Put the taxi on the approach to its next ninety-degree bend.
    t.s = t.path.stops[2].s - 10
    Object.assign(t, t.path.sample(t.s))
    t.path = { ...t.path, stops: [] }
    g.p.riding = riding
    g.taxiRide()
    for (let i = 0; i < 510; i++) g.step()
    assert.ok(Math.abs(t.yaw - before) > 1.2)
    assert.equal(g.p.riding, riding)
    assert.ok(g.p.grounded && g.p.floor === t && onRoof(t, g.p.x, g.p.z))
  })
}

test('second jump gives the cart a small reversible twist without steering it', () => {
  const g = new Game(),
    p = g.p,
    yaw = p.yaw
  for (let i = 0; i < 50; i++) g.step({ jump: i === 0 })
  assert.equal(p.twist, 0)
  for (let i = 0; i < 40; i++) g.step({ jump: i === 0 })
  assert.ok(p.twist > 0.1 && p.twist < 0.12)
  for (let i = 0; i < 45; i++) g.step()
  assert.ok(!p.grounded)
  assert.equal(p.twist, 0)
  for (let i = 0; i < 180; i++) g.step()
  assert.ok(p.grounded && p.yaw === yaw && p.twist === 0)
})

test('each road stud is centred on its dash, including the S-bend', () => {
  const city = new Game().city,
    dashes = lanes(city)
  assert.ok(dashes.length > 200)
  let last = null
  for (const d of dashes) {
    if (d.bridge) {
      assert.ok(Math.abs(d.x - viaduct(d.z)) < 1e-6)
      assert.ok(Math.abs(d.y - deckY(d.z) - 0.03) < 1e-6)
      if (last)
        assert.ok(Math.abs(Math.hypot(d.x - last.x, d.y - last.y, d.z - last.z) - 5) < 0.035)
      last = d
    } else {
      assert.equal(d.ew ? d.x : d.z, d.station)
      assert.equal(d.ew ? d.z : d.x, d.lane)
      for (const r of [...city.medians, ...city.ramps]) if (!r.base) assert.ok(!within(r, d.x, d.z))
    }
  }
})

test('Bertha descent follows the road with all seven pickups reachable', () => {
  const g = new Game()
  g.visit('downhill')
  const p = g.p,
    start = p.y + elevation(p.x, p.z)
  let peak = 0
  for (let i = 0; i < 1050 && p.z < 237; i++) {
    const aim = Math.atan2(viaduct(p.z + 4) + 2 - p.x, -4)
    const delta = Math.atan2(Math.sin(aim - p.yaw), Math.cos(aim - p.yaw))
    g.step({ z: -1, x: Math.max(-1, Math.min(1, delta * 4.2)) })
    assert.ok(p.grounded && !p.hit && Math.abs(p.x - viaduct(p.z) - 2) < 0.25)
    if (p.z > 114) assert.ok(Math.abs(p.y - deckY(p.z)) < 0.001)
    peak = Math.max(peak, p.speed)
  }
  assert.ok(p.z >= 237 && peak > 20 && p.speed < 17)
  assert.ok(start - p.y - elevation(p.x, p.z) > 14)
  assert.ok(grade(114) === 0 && grade(236.5) === 0)
  assert.equal(g.profile.fish, 7)
})

test('entrances, installation clearances, and loose prop starting positions', () => {
  const { solids, objects, buildings } = new Game().city
  const props = objects.map((a) => {
    const { lowerBound: l, upperBound: h } = a.body.aabb
    return { kind: a.kind, x: a.x, z: a.z, base: l.y, top: h.y, w: h.x - l.x, d: h.z - l.z }
  })
  const all = [...solids, ...props]
  const overlaps = (a, b) =>
    a.base < b.top - 0.001 &&
    b.base < a.top - 0.001 &&
    Math.abs(a.x - b.x) < 0.5 * (a.w + b.w) - 0.001 &&
    Math.abs(a.z - b.z) < 0.5 * (a.d + b.d) - 0.001
  let count = 0
  for (const b of buildings)
    for (const { entry } of shopfronts(b)) {
      const door = {
        x: b.x + b.sign * entry,
        z: b.z + b.sign * (b.d / 2 + 0.85),
        base: 0.16,
        top: 2.2,
        w: 1,
        d: 1.48,
      }
      for (const a of all) assert.ok(!overlaps(door, a), a.kind + ' blocks entrance at ' + door.x)
      count++
    }
  assert.equal(count, 112)
  for (const a of [
    ...props,
    ...solids.filter((r) => ['balcony', 'barrier', 'endstop'].includes(r.kind)),
  ]) {
    for (const b of all) if (a !== b) assert.ok(!overlaps(a, b), a.kind + ' overlaps ' + b.kind)
  }
})

test('low polygon rolling stock has shared culling volumes and closed ends', () => {
  const parts = coachShell()
  const count = Object.values(parts).reduce(
    (n, g) => n + (g.index || g.attributes.position).count / 3,
    0,
  )
  assert.ok(count <= 90)
  for (const g of Object.values(parts)) {
    assert.ok(g.boundingSphere.equals(parts.roof.boundingSphere))
    for (const v of g.attributes.normal.array) assert.ok(Number.isFinite(v))
  }
  assert.ok(parts.roof.attributes.normal.getY(5) > 0.8)
  assert.ok(parts.chassis.attributes.normal.getX(0) < -0.99)
})

test('impact audio events distinguish loose objects', () => {
  for (const kind of ['cone', 'divider', 'bin', 'tyre', 'box']) {
    const prop = { kind, x: 0, y: 0, z: 0 },
      cargo = new Cargo({ solids: [], objects: [prop] })
    const p = { x: 0.117, y: 0, z: 2, yaw: 0, riding: true, vx: 0, vy: 0, vz: -5.5 }
    const sounds = []
    for (let i = 0; i < 120; i++) {
      p.z += p.vz * STEP
      cargo.update(p, [], STEP, (key, e) => {
        if (key === 'prop') sounds.push(e)
      })
    }
    assert.ok(
      sounds.some((s) => s.kind === kind && s.strength > 0),
      kind,
    )
  }
})
