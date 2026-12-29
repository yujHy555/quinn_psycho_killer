import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, STEP, dist, Bridge } from '../src/sim.js'

function driver(id, save) {
  const events = []
  const g = new Game(id, (k, v) => events.push([k, v]), save),
    p = g.p
  function step(buttons = {}, n = 1) {
    for (let i = 0; i < n; i++) g.tick({ x: 0, z: 0, yaw: 0, ...buttons })
  }
  function go(x, z, jump = false) {
    for (let i = 0; i < 850; i++) {
      const d = Math.hypot(x - p.x, z - p.z)
      if (g.done || d < 0.18) {
        step({}, 42)
        return
      }
      step({ x: (x - p.x) / Math.max(0.9, d), z: (z - p.z) / Math.max(0.9, d), jump: jump && i === 0 })
    }
    assert.fail('Could not reach ' + [x, z] + ' from ' + [p.x, p.y, p.z])
  }
  function wait(fn) {
    for (let i = 0; i < 1000; i++) {
      if (fn()) return
      step()
    }
    assert.fail('Timed out ' + g.boss.phase)
  }
  return { events, g, p, step, go, wait }
}
test('A loaded bridge sags, keeps fixed ends and settles after unloading', () => {
  const b = new Bridge(),
    idle = b.at(-12)
  for (let i = 0; i < 150; i++) b.tick({ floor: b, z: -12, grounded: true })
  assert.ok(b.at(-12) < idle - 0.1)
  assert.equal(b.at(-6), 0)
  assert.equal(b.at(-18), 1)
  for (let i = 0; i < 500; i++) b.tick()
  assert.ok(Math.abs(b.at(-12) - idle) < 0.04)
})
for (let id of [0, 1])
  test('Play through ' + (id ? 'Sporefall' : 'Rooftop Rush') + ' using movement inputs', () => {
    const { events, g, p, step, go, wait } = driver(id)
    go(0, -20)
    assert.equal(g.checkpoint, 1)
    assert.equal(g.count, 2)
    assert.ok(events.some(([k, s]) => k === 'step' && s === 'wood'))
    if (!id) {
      go(-4.8, -22)
      go(-4.8, -25, true)
      assert.equal(g.count, 3)
      go(-4.8, -30)
      go(4, -30)
      go(4, -35.3, true)
      go(4, -36.24)
      go(4, -40.57, true)
      go(4, -43.6)
      assert.equal(g.interact, 'Launch')
      step({ use: true })
      assert.ok(p.tube)
      wait(() => !p.tube)
      assert.ok(p.grounded)
      step({}, 90)
      go(0, -67)
    } else {
      go(3.7, -22)
      go(3.7, -27)
      go(-4, -29)
      go(-4, -34)
      go(0, -35.25)
      for (let pad of g.pads) {
        step({ jump: true, z: -1 })
        for (let i = 0; i < 101; i++) {
          let t = pad === g.pads.at(-1) ? pad.z - 0.4 : pad.z
          let x = pad.x - p.x,
            z = t - p.z,
            d = Math.max(0.6, Math.hypot(x, z))
          step({ x: x / d, z: z / d })
        }
        assert.ok(p.grounded, 'Failed jump to ' + pad.z + ' from ' + [p.x, p.y, p.z])
      }
      go(0, -54, true)
    }
    assert.equal(g.count, 4)
    assert.equal(g.checkpoint, 2)
    if (id) {
      go(-3.8, -58)
      go(-3, -61)
      go(4.05, -65)
      go(4, -68)
      go(-2.48, -73)
      go(0, -76)
    } else {
      go(-4, -66.46)
      go(-4, -73.5)
      go(-4, -80.2)
      go(3.4, -80.2)
      go(3.4, -85, true)
      go(0, -89.6)
    }
    assert.equal(g.count, 7)
    go(0, g.boss.z + 2.2)
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j <= i; j++) {
        wait(() => g.boss.phase === 'warn' && g.boss.time > 1.39)
        if (id) {
          const side = j % 2 ? -1 : 1
          step({ x: side * Math.cos(g.boss.aim), z: -side * Math.sin(g.boss.aim) }, 48)
        } else {
          step({}, 23)
          step({ jump: true })
        }
        wait(() => g.boss.phase === 'strike')
        wait(() => g.boss.phase !== 'strike')
      }
      wait(() => g.boss.phase === 'open')
      if (dist(p, g.boss) > 4.6) go(0, g.boss.z + 2.3)
      step({ attack: true })
      step({}, 65)
      assert.equal(g.boss.hp, 2 - i)
    }
    go(0, g.portal.z + 1.5)
    assert.equal(g.done, true)
    assert.ok(events.some(([k]) => k === 'complete'))
    assert.ok(!events.some(([k]) => k === 'respawn'))
  })
test('Cart accelerates, turns, stops, and can be left behind', () => {
  let { g, p, step, go } = driver(0)
  go(2.1, 1.75)
  step({ use: true })
  assert.ok(p.riding)
  step({ z: -1, x: 1 }, 25)
  assert.ok(p.speed > 1)
  assert.ok(p.yaw > -0.53)
  step({}, 120)
  assert.ok(p.speed < 0.25)
  step({ use: true })
  assert.ok(!p.riding)
  go(0, 4)
  assert.ok(dist(g.cart, p) > 1.4)
})
test('Fall recovery and reload keep the collected fish', () => {
  let { g, p, go, step } = driver(0)
  go(0, -20)
  go(-8.38, -20.86)
  step({ jump: true, z: 1 })
  step({ z: 1 }, 192)
  assert.equal(p.hp, 2)
  const h = driver(0, g.save()).g
  assert.equal(h.count, 2)
  assert.equal(h.p.z, -20.98)
})
test('Pushing a loose tyre imparts spin and moves it across the tile', () => {
  const { g, step } = driver(0)
  step({ x: -1 }, 100)
  const r = g.rigid.moving[2]
  assert.ok(r.x < -4 && r.body.angularVelocity.length() > 1)
})
test('The Sporefall ridgeline has elevation, fall edges and flush bridge sockets', () => {
  const { g } = driver(1)
  assert.ok(g.floorAt(3.7, -22).h > 1.9)
  assert.ok(!g.floorAt(6, -19).floor)
  assert.equal(g.floorAt(0, -6).h, 0)
  assert.equal(g.floorAt(0, -18).h, 1)
  assert.ok(g.floorAt(-4, -34).floor)
})
for (const style of ['walk', 'sprint', 'jump'])
  test('Entering the tube by ' + style + ' reaches the far roof without a gap', () => {
    const { g, p, step, wait, events } = driver(0, { items: [true, true, true, true] })
    Object.assign(p, { x: 4, z: -39.53, y: 1, floor: g.roofs[1] })
    const move = { z: -1, sprint: style === 'sprint' }
    for (let i = 0; i < 180 && !p.tube; i++) {
      step({ ...move, jump: style === 'jump' && i === 74 })
    }
    assert.ok(p.tube > 0)
    wait(() => !p.tube)
    assert.ok(p.z < -65 && p.grounded && p.floor === g.roofs[2])
    assert.equal(g.checkpoint, 2)
    assert.equal(p.hp, 3)
    step({ z: 1 }, 120)
    assert.ok(p.z < -65 && !events.some(([e]) => e === 'respawn'))
  })
test('Locked tube keeps Quinn on the launch deck', () => {
  const { p, step, g, events } = driver(0)
  Object.assign(p, { x: 4, z: -39.53, y: 1, floor: g.roofs[1] })
  step({ z: -1, sprint: true }, 240)
  assert.ok(p.z > -44.8 && p.grounded && p.y > 2 && !p.tube)
  assert.ok(events.some(([ev]) => ev === 'missing'))
})
test('Running into each hurdle knocks off the bar and leaves the feet fixed', () => {
  for (let i = 0; i < 3; i++) {
    for (const side of [0, 1, -1]) {
      const { p, step, g } = driver(0)
      const r = g.rigid.bars[i],
        x = r.x + side * r.w * 0.5,
        z = r.z
      Object.assign(p, { x, z: z + 2, y: r.base, yaw: 0, floor: g.roofs[i === 2 ? 2 : 1] })
      step({ z: -1, sprint: true }, 80)
      if (side) {
        assert.ok(p.z - z > 0.65 && p.z - z < 0.8)
        assert.ok(r.latched)
      } else {
        assert.ok(!r.latched && p.z < z - 1.3)
        step({}, 250)
        const floor = g.floorAt(r.x, r.z).h
        assert.ok(r.body.position.y < floor + 0.18 && r.body.position.y > floor)
      }
    }
  }
})
test('Glancing strikes spin the rail and a clean leap leaves it in place', () => {
  for (const jump of [false, true]) {
    const { p, step, g } = driver(0)
    const r = g.rigid.bars[0]
    Object.assign(p, { x: 5.33, z: r.z + 2.12, y: 1, yaw: 0, floor: g.roofs[1] })
    step({ z: -1, jump })
    step({ z: -1 }, 50)
    assert.equal(r.latched, jump)
    if (!jump) assert.ok(Math.abs(r.body.angularVelocity.y) > 0.25)
  }
})
test('Every cardboard box responds to Quinn and remains supported on its roof', () => {
  const count = driver(0).g.props.filter((r) => r.kind === 'crate').length
  assert.equal(count, 7)
  for (let i = 0; i < count; i++) {
    const { g, p, step } = driver(0)
    const r = g.props.filter((r) => r.kind === 'crate')[i]
    assert.ok(r.body)
    const x = r.x,
      z = r.z,
      dir = i === 3 ? 1 : -1
    Object.assign(p, {
      x,
      z: z - dir * 1.8,
      y: r.base,
      yaw: dir === 1 ? Math.PI : 0,
      floor: g.roofs.find((t) => t.y === r.base),
    })
    step({ z: dir }, 80)
    step({}, 270)
    assert.ok(Math.hypot(x - r.x, z - r.z) > 0.16, 'Box ' + i + ' failed to move')
    assert.ok(r.body.position.y > r.base)
  }
})
test('The high bridge can substitute for the rope route', () => {
  const { p, step, g, go } = driver(0)
  go(0, 10.23)
  go(8.68, 10.23)
  go(8.68, -25.16)
  assert.ok(g.items[1].taken)
  assert.equal(p.y, 1)
  assert.equal(p.hp, 3)
})
for (const side of [-1, 1])
  test('Handrail keeps Quinn on deck under sustained lateral pressure ' + side, () => {
    const { p, step, g, go } = driver(0)
    go(0, -12)
    step({ x: side, sprint: true }, 180)
    assert.ok(p.floor === g.bridge && p.grounded && Math.abs(p.x - g.bridge.at(p.z, 'x')) < 1.1)
    assert.ok(side * g.bridge.at(p.z, 'x') > 0.024)
    assert.equal(g.bridge.points.at(-1).x, 0)
    assert.equal(g.bridge.points[0].x, 0)
  })
test('Both rails of the upper walkway support a sprinting player', () => {
  const { p, step, g } = driver(0)
  Object.assign(p, { x: 8.68, z: -12, y: 3.63, floor: g.decks[5] })
  for (const x of [-1, 1]) {
    step({ x, sprint: true }, 170)
    assert.ok(p.grounded && Math.abs(p.x - 8.68) < 0.87)
    assert.ok(p.hp === 3 && p.y > 3)
  }
})

import { Vector3 } from 'three'
import { stance } from '../src/stance.js'
test('Quinn leans with both ramp directions, then levels out in the air', () => {
  const { p, g } = driver(0)
  for (const floor of g.decks.filter((f) => f.south !== f.north)) {
    Object.assign(p, { x: floor.x, z: floor.z, y: 0.5 * (floor.south + floor.north), floor })
    for (let yaw of [0, 0.63, Math.PI]) {
      p.yaw = yaw
      const n = stance(g, new Vector3())
      assert.ok(Math.abs(n.z / n.y - (floor.north - floor.south) / floor.d) < 0.002)
      assert.ok(Math.abs(n.x) < 0.001)
    }
  }
  p.grounded = false
  assert.deepEqual(stance(g, new Vector3()).toArray(), [0, 1, 0])
})
test('A moving cart emits axle hits instead of footsteps and falls silent on a jump', () => {
  const { p, g, events, step } = driver(0)
  Object.assign(p, { x: 2, z: 1.65 })
  step({ use: true })
  p.yaw = Math.PI
  step({ z: -1 }, 92)
  assert.ok(events.some(([k]) => k === 'wheelJoint'))
  assert.ok(!events.some(([k]) => k === 'step'))
  events.length = 0
  step({ jump: true, z: -1 })
  step({ z: -1 }, 35)
  assert.ok(!p.grounded && !events.some(([k]) => k === 'wheelJoint'))
})
