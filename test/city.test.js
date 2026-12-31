import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, defaults } from '../src/drive.js'
import { district } from '../src/layout.js'
import { light } from '../src/traffic.js'
import { STEP } from '../src/sim.js'
import { Pennant } from '../src/flag.js'
import { equip } from '../src/workshop.js'
import { exhaust } from '../src/basket.js'

test('no unrelated props or facades in the stairs or landings', () => {
  const { props, solids, buildings } = district()
  const steps = props.filter((o) => ['stairs', 'landing', 'roofdeck'].includes(o.kind))
  assert.equal(steps.length, 9)
  for (const a of steps)
    for (const b of solids) {
      if (a === b || ['walk', 'strut', 'rail', 'endstop'].includes(b.kind)) continue
      assert.ok(
        Math.abs(b.x - a.x) >= (b.w + a.w) / 2 - 1e-6 ||
          Math.abs(b.z - a.z) >= (b.d + a.d) / 2 - 1e-6,
        b.kind + ' intersects ' + a.kind,
      )
    }
  for (const b of buildings)
    for (const a of steps.filter((t) => t.kind === 'stairs'))
      assert.ok(Math.abs(b.z - a.z) - (b.d + a.d) / 2 >= 1.24)
  const row = buildings.filter((a) => Math.abs(a.z + 20.7) < 3).sort((a, b) => a.x - b.x)
  const gaps = row.slice(1).map((a, i) => a.x - row[i].x - (a.w + row[i].w) / 2)
  assert.ok(Math.min(...gaps) > 3 && gaps.filter((v) => v > 5 && v < 10).length >= 2)
  assert.ok(new Set(buildings.map((a) => a.top)).size >= 6)
})
for (const riding of [false, true])
  test(
    'climb all four flights ' + (riding ? 'by cart' : 'on foot') + ' and cross onto the roof',
    () => {
      const g = new Game(),
        p = g.p
      Object.assign(p, { x: -86, z: -7.42, y: 0.15, riding })
      let contact = new Set()
      for (let i = 0; i < 900 && p.x < -64.2; i++) {
        g.step({ z: -1, yaw: Math.PI / 2 })
        if (p.floor.kind === 'stairs') contact.add(p.floor)
        assert.equal(p.hit, 0)
      }
      assert.equal(contact.size, 4)
      for (let i = 0; i < 120; i++) g.step({ x: riding && p.yaw > 0 ? -1 : 0 })
      for (let i = 0; i < 78; i++) g.step({ z: -1 })
      assert.equal(p.floor.kind, 'house')
      assert.ok(Math.abs(p.y - 13.35) < 0.001)
      g.reset()
      g.rooftop()
      assert.ok(g.p.riding && g.p.grounded && g.p.y > 10)
    },
  )
test('a fast fall lands on the correct surface, including loose props and a moving roof', () => {
  const g = new Game(),
    p = g.p
  for (let k = 0; k < 6; k++) g.step()
  for (const kind of ['bin', 'barrier', 'awning', 'balcony', 'tyre', 'divider', 'taxi']) {
    const a = [...g.city.props, ...g.cargo.objects, ...g.taxis].find((a) => a.kind === kind)
    const top = a.top ?? a.body?.aabb.upperBound.y ?? 2.46
    Object.assign(p, {
      x: a.x,
      z: a.z,
      y: top + 0.71,
      vy: -29,
      grounded: false,
      riding: false,
      vx: 0,
      vz: 0,
    })
    for (let i = 0; i < 6 && !p.grounded; i++) g.step()
    assert.equal(p.grounded, true, kind)
    assert.equal(p.floor.kind, kind)
    assert.ok(Math.abs(p.y - top) < 0.035, kind)
    if (kind === 'taxi') {
      const x = p.x,
        d = p.x - a.x
      for (let i = 0; i < 30; i++) g.step()
      assert.ok(p.x - x > 1 && Math.abs(p.x - a.x - d) < 0.001)
    }
  }
})
test('nitro needs throttle, empty nitro keeps normal drive and release rearms it', () => {
  const g = new Game(),
    p = g.p
  for (let k = 0; k < 60; k++) g.step({ sprint: true })
  assert.equal(p.speed, 0)
  assert.equal(p.boost, 1)
  p.boost = 0.025
  for (let k = 0; k < 180; k++) g.step({ z: -1, sprint: true })
  assert.ok(!p.boosting && p.drive >= 16)
  g.step({ z: -1 })
  g.step({ z: -1, sprint: true })
  assert.ok(p.boosting)
  for (let d of [-1, 1]) {
    assert.deepEqual(exhaust(d, true), [d * 0.53, 0.581, 0.747])
    assert.deepEqual(exhaust(d, false), [d * 0.504, 0.426, 0.786])
  }
})
test('fabric stays pinned and the flexible mast recovers after a stop', () => {
  const f = new Pennant()
  function advance(vz, turn = 0) {
    for (let i = 0; i < 120; i++) {
      f.step({ vz, yaw: 0, turn }, STEP, i * STEP)
      for (let j = 1; j <= 8; j++)
        assert.ok(Math.abs(f.pole[j].distanceTo(f.pole[j - 1]) - (j <= 4 ? 0.185 : 0.118)) < 0.0001)
      for (let j = 0; j < 5; j++) assert.ok(f.fabric[11 * j].equals(f.pole[8 - j]))
      assert.ok(f.fabric.every((pt) => pt.length() < 2))
    }
    return f.pole[8].clone()
  }
  const idle = advance(0),
    fast = advance(-14),
    turn = advance(-14, 2.7)
  assert.ok(fast.z > idle.z + 0.09)
  assert.ok(turn.x < fast.x)
  assert.ok(advance(0).distanceTo(idle) < 0.03)
})
test('trial parts and purchased upgrades have independent levels', () => {
  const p = { ...defaults, fish: 7 }
  equip(p, 'boost')
  equip(p, 'boost')
  equip(p, 'free')
  assert.equal(p.boost, 0)
  assert.equal(p.fish, 7)
  assert.ok(equip(p, 'boost'))
  assert.equal(p.fish, 0)
  assert.equal(equip(p, 'boost'), false)
  equip(p, 'free')
  assert.equal(p.boost, 2)
  equip(p, 'free')
  assert.equal(p.boost, 1)
})
test('opposing traffic never shares green and each cycle includes amber and all red', () => {
  let states = new Set()
  for (let i = 0; i < 800; i++) {
    const x = light(i / 40, 0, 0, true),
      z = light(i / 40, 0, 0, false)
    states.add(x + ',' + z)
    assert.ok(x === 0 || z === 0)
  }
  assert.equal(states.size, 5)
})
