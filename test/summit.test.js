import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/drive.js'
import { STEP, angle, clamp } from '../src/sim.js'
import { grade, asphalt, shopfronts } from '../src/layout.js'
import { traffic } from '../src/traffic.js'
import { hillX, hillY, lip, pipe, summit, rampY, empire } from '../src/hill.js'
import { equip } from '../src/workshop.js'
import { isGallery } from '../src/gallery.js'
import { workshopProbe } from '../src/workshopProbe.js'
import { EquirectangularReflectionMapping, DataUtils } from 'three'

test('each paved street tree has an opening inside the kerb, clear of lamp bases', () => {
  const g = new Game()
  const wells = g.city.blocks.flatMap((b) => b.wells)
  const trees = g.city.solids.filter((o) => ['tree', 'trunk'].includes(o.kind) && o.base === 0.15)
  assert.equal(wells.length, trees.length)
  for (const t of trees) {
    const a = wells.find((o) => o.x === t.x && o.z === t.z)
    assert.ok(a.w > 1.18 && a.d > 1.18)
    assert.ok(
      !g.city.props.some(
        (o) =>
          o.kind === 'lamp' &&
          Math.abs(o.x - t.x) < a.w / 2 + 0.21 &&
          Math.abs(o.z - t.z) < a.d / 2 + 0.21,
      ),
    )
  }
})
test('Wits has a flat crown between an uphill approach and a continuous winding descent', () => {
  assert.equal(hillY(-114), 0)
  assert.equal(hillY(pipe.z), summit)
  assert.equal(hillY(empire), -20)
  assert.ok(grade(-175) < -0.3 && grade(-415) > 0.31)
  for (let z = -114; z > empire; z -= 0.25) {
    assert.equal(asphalt(hillX(z), z), hillY(z))
    assert.ok(Math.abs(hillX(z) - hillX(z + 0.25)) < 0.3)
  }
})
test('the full route can be driven through the old boundary to Empire Road', () => {
  const g = new Game()
  g.visit('hill')
  Object.assign(g.p, { x: -124.3, z: -96 })
  let maxSpeed = 0
  for (let i = 0; i < 4900 && g.p.z > -528; i++) {
    const p = g.p
    const aim = Math.atan2(hillX(p.z - 5) - 2.32 - p.x, 5)
    g.step({ x: clamp(2.5 * angle(aim - p.yaw), -1, 1), z: -0.91 })
    maxSpeed = Math.max(maxSpeed, p.speed)
    assert.ok(Math.abs(hillX(p.z) - p.x) < 8.6)
    assert.ok(Math.abs(hillY(p.z) - p.y) < 0.15)
  }
  assert.ok(g.p.z <= -528)
  assert.ok(maxSpeed > 19)
})
test('halfpipe conserves the launch lane, gains speed, scores one flip per landing and allows either exit', () => {
  for (const side of [-1, 1]) {
    const events = []
    const g = new Game((k) => events.push(k))
    g.visit('skate')
    let flight = false,
      lane,
      lipZ,
      flips = 0
    const launches = []
    for (let i = 0; i < 1800; i++) {
      const p = g.p
      g.step({ z: -1, jump: p.flight > 0.08, x: flips === 3 ? side : 0 })
      if (!p.skating && flips === 3) break
      if (!p.skating) continue
      if (p.flight) {
        if (!flight) {
          lane = p.x
          lipZ = p.z
          launches.push(p.launch)
        }
        assert.equal(p.x, lane)
        assert.equal(p.z, lipZ)
        assert.equal(Math.abs(p.z - pipe.z), lip)
        assert.ok(p.y >= summit + pipe.r)
      } else if (flight) {
        flips++
        assert.equal(p.flips, flips)
        assert.equal(p.spin, 0)
        assert.ok(Math.abs(p.y - rampY(p.z)) < 0.001)
      }
      flight = !!p.flight
    }
    assert.ok(launches.length >= 3 && launches[2] > launches[0])
    assert.equal(g.p.skating, false)
    assert.ok((g.p.x - pipe.x) * side > pipe.w / 2)
    assert.equal(g.p.y, summit)
    assert.ok(events.includes('coping') && events.includes('reentry') && events.includes('flip'))
  }
})
test('taxi heading and steering rate stay continuous across corners and route seams', () => {
  const g = new Game()
  for (const { path } of g.taxis)
    for (let s = 0; s < path.length; s += 0.1)
      assert.ok(Math.abs(angle(path.sample(s + 0.01).yaw - path.sample(s).yaw)) < 0.005)
  for (let i = 0; i < 3000; i++) {
    g.time += STEP
    const rates = g.taxis.map((t) => t.yawRate || 0)
    traffic(g, STEP)
    g.taxis.forEach((t, k) => {
      assert.ok(Math.abs(t.yawRate) <= 1.321)
      assert.ok(Math.abs(t.yawRate - rates[k]) <= 6.01 * STEP)
    })
  }
})
test('flag variants are selectable and cycle back to the original', () => {
  const p = { flag: 1 }
  for (const v of [2, 3, 0, 1]) {
    equip(p, 'flag')
    assert.equal(p.flag, v)
  }
})

test('the gallery pilot is confined to one bay and has a clear pavement approach', () => {
  const g = new Game()
  const bays = []
  for (const b of g.city.buildings)
    for (const a of shopfronts(b)) {
      const x = b.x + b.sign * (a.x - 0.55),
        z = b.z + b.sign * (b.d / 2 + 0.068)
      if (isGallery('BRAAM GALLERY', x, z)) bays.push({ x, z, w: a.ww - 1.12 })
    }
  assert.equal(bays.length, 1)
  const [{ x, z, w }] = bays
  assert.equal(isGallery('SUPERETTE', x, z), false)
  assert.ok(
    !g.city.solids.some(
      (s) => s.kind === 'trunk' && Math.abs(s.x - x) < w / 2 + s.radius && Math.abs(s.z - z) < 4,
    ),
  )
  g.visit('gallery')
  for (let i = 0; i < 120; i++) g.step({})
  assert.equal(g.p.floor.kind, 'walk')
  // The showcase view sits to one side, leaving the central sculpture visible.
  assert.ok(g.p.x > x + 1 && g.p.x < x + w / 2 && g.p.z > z + 1 && g.p.z < z + 3)
})

test('the garage reflection probe carries unclipped panel highlights and dark shelving', () => {
  const texture = workshopProbe()
  assert.equal(texture.mapping, EquirectangularReflectionMapping)
  const { width, height, data } = texture.image
  assert.equal(width, 2 * height)
  let min = Infinity,
    max = 0
  for (let i = 0; i < data.length; i += 4) {
    const r = DataUtils.fromHalfFloat(data[i])
    min = Math.min(min, r)
    max = Math.max(max, r)
  }
  assert.ok(min > 0 && min < 0.06 && max > 8)
  texture.dispose()
})
