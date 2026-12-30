import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bridgePullback, taxiClearance, taxiPose } from '../src/sightline.js'
import { fleet } from '../src/traffic.js'

test('bridge pullback is smooth, never exceeds 10 percent and respects manual distance', () => {
  let last = 0
  for (let z = 70; z < 485; z += 0.2) {
    for (const zoom of [0, 1]) assert.equal(bridgePullback(zoom, z), 0)
    const d = bridgePullback(2, z)
    assert.ok(d >= last && d <= 0.1 && d - last < 0.00051)
    last = d
  }
  assert.equal(last, 0.1)
  assert.equal(bridgePullback(2, 155), 0.05)
})

test('a taxi crossing a camera boom has a continuous fade and never hides the supporting roof', () => {
  const focus = { x: 0, y: 1.2, z: 0 },
    camera = { x: 0, y: 2.05, z: 5 }
  for (const yaw of [0, 0.27, 1.2, Math.PI / 2, Math.PI, 4.43]) {
    let last = 1
    for (let i = -500; i <= 500; i++) {
      const van = { x: i / 100, z: 2.5, yaw }
      const factor = taxiClearance(van, focus, camera)
      assert.ok(Math.abs(factor - last) < 0.018)
      if (i === 0) assert.ok(factor < 0.01)
      last = factor
      assert.equal(taxiClearance(van, { ...focus, y: 3.1 }, { ...camera, y: 4 }), 1)
    }
    assert.equal(last, 1)
    assert.equal(taxiClearance({ x: 0, z: -5, yaw }, focus, camera), 1)
  }
})
test('taxi wheels, roll, heading and position interpolate together without changing simulation state', () => {
  const car = fleet()[0]
  assert.equal(taxiPose(car, 0.1, {}).x, car.x)
  Object.assign(car, {
    prevX: 0,
    x: 2,
    prevZ: 2,
    z: 4,
    prevYaw: 3.14,
    yaw: 3.16,
    prevWheel: 1,
    wheel: 2,
    prevRoll: 0,
    roll: 0.02,
  })
  const pose = taxiPose(car, 0.5, {})
  assert.deepEqual([pose.x, pose.z, pose.wheel, pose.roll], [1, 3, 1.5, 0.01])
  assert.ok(Math.abs(pose.yaw - 3.15) < 1e-5)
  assert.equal(car.x, 2)
})

import { LiveFPS } from '../src/meter.js'
test('the live counter measures presented intervals and ignores menu time', () => {
  const label = { textContent: '' }
  const fps = new LiveFPS(label)
  for (let t = 0; t <= 500; t += 5) fps.sample(t)
  assert.equal(label.textContent, '200')
  fps.sample(1000)
  assert.equal(label.textContent, '2.0')
  fps.reset()
  for (let t = 4000; t <= 4500; t += 10) fps.sample(t)
  assert.equal(label.textContent, '100')
})

import { directory, tenants } from '../src/tenants.js'
test('the two neighbouring Melle blocks do not repeat business names or window displays', () => {
  const lease = directory()
  const row = [0, 1, 2, 30, 7, 8, 10, 9, 25, 11, 16]
  assert.deepEqual(
    row.map((id, j) => lease(132, j * 6, id)),
    row,
  )
  const next = lease(132, 66, 16)
  assert.ok(!row.slice(-7).includes(next))
  assert.ok(!row.slice(-3).some((id) => tenants[id][1] === tenants[next][1]))
})
