import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/drive.js'
import { STEP, TAU, angle, clamp } from '../src/sim.js'
import { grade, asphalt, shopfronts } from '../src/layout.js'
import { traffic } from '../src/traffic.js'
import { hillX, hillY, lip, pipe, summit, rampY, empire } from '../src/hill.js'
import { equip } from '../src/workshop.js'
import { isGallery } from '../src/gallery.js'
import { workshopProbe } from '../src/workshopProbe.js'
import { chassis } from '../src/basket.js'
import { rooms, roomOpening } from '../src/interiors.js'
import { tenants } from '../src/tenants.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  guideSigns,
  guidePosts,
  ridgeGrid,
  ridgeY,
  ridgeVertex,
  summitGardens,
} from '../src/hill.js'
import {
  EquirectangularReflectionMapping,
  DataUtils,
  Object3D,
  Vector3,
  PlaneGeometry,
  Mesh,
  Raycaster,
} from 'three'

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
      g.step({
        z: -1,
        jump: p.flight > 0.08,
        x: flips === 3 ? side * p.travel : 0,
        use: flips === 3 && !p.exitSide,
      })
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

test('the Juta Street sculpture is confined to one bay and has a clear pavement approach', () => {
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

test('Quinn and the cart face down each wall after normal airs, flips and lower kickturns', () => {
  const g = new Game()
  g.visit('skate')
  const p = g.p,
    frame = new Object3D(),
    front = new Vector3(),
    velocity = new Vector3()
  let drops = 0,
    turns = 0,
    last,
    kicked = false
  for (let n = 0; n < 2200; n++) {
    const wasFlying = !!p.flight,
      dir = p.travel
    g.step({ z: drops >= 2 && turns < 2 ? 1 : -1, jump: drops === 1 && p.flight > 0.08 })
    if (!p.skating) continue
    chassis(frame, g.active, p)
    if (last) assert.ok(last.angleTo(frame.quaternion) < 0.19, 'steady rotation')
    last = frame.quaternion.clone()
    if (!p.grounded) continue
    if (p.kick) kicked = true
    if (wasFlying) {
      drops++
      assert.equal(p.travel, -dir)
      assert.equal(p.flips, drops >= 2 ? 1 : 0)
    } else if (kicked && !p.kick) {
      turns++
      assert.equal(p.travel, -dir)
      kicked = false
    }
    front.set(0, 0, -1).applyQuaternion(frame.quaternion)
    velocity.set(p.vx, p.vy, p.vz).normalize()
    assert.ok(front.dot(velocity) > 0.9999)
    assert.ok(p.drive > 0)
    if (drops === 3) break
  }
  assert.ok(turns >= 2)
  assert.equal(drops, 3)
})

test('pumped runs keep their height and finish a quick flip before each landing', () => {
  const g = new Game()
  g.visit('skate')
  const p = g.p
  let start,
    complete,
    previousLaunch,
    peak = 0
  for (let n = 0; n < 1800 && (p.flips ?? 0) < 4; n++) {
    const airborne = !!p.flight
    const flip = p.flight > 0.08 && p.flipStart === null
    g.step({ z: -1, jump: flip })
    if (p.flight && !airborne) {
      if (previousLaunch) assert.ok((n - previousLaunch) * STEP < 3.4)
      previousLaunch = n
      complete = undefined
      peak = 0
    }
    if (flip) start = n
    if (p.flight) {
      peak = Math.max(peak, p.y - summit - pipe.r)
      if (p.spin === TAU) complete ??= n
    } else if (airborne) {
      const spinTime = (complete - start) * STEP
      assert.ok(spinTime >= 0.6 && spinTime <= 0.64)
      assert.ok((n - complete) * STEP > 0.55)
      if (p.flips === 4) assert.ok(peak > 7.4 && peak < 7.6)
    }
  }
  assert.equal(p.flips, 4)
})

test('a late flip stays smooth and the landing cutoff rejects last-instant taps', () => {
  const g = new Game()
  g.visit('skate')
  const p = g.p
  for (const remaining of [0.36, 0.3]) {
    for (let n = 0; n < 480 && (!p.flight || p.duration - p.flight > remaining); n++)
      g.step({ z: -1 })
    assert.ok(p.flight)
    g.step({ z: -1, jump: true })
    const accepted = remaining > 0.34
    assert.equal(p.flipStart !== null, accepted)
    let spin = 0
    for (let n = 0; n < 60 && p.flight; n++) {
      assert.ok(p.spin >= spin && p.spin - spin < 0.29)
      spin = p.spin
      g.step({ z: -1 })
    }
    assert.equal(spin, accepted ? TAU : 0)
    assert.equal(p.flips, 1)
    assert.equal(p.spin, 0)
  }
})

test('steering on the wood changes lanes relative to the rider and does not break a guided landing', () => {
  for (const direction of [-1, 1]) {
    const g = new Game()
    g.visit('skate')
    const p = g.p
    let start, lane, returning
    for (let n = 0; n < 528; n++) {
      if (n === 139) start = p.x
      if (n === 497) returning = p.x
      g.step({ z: -1, x: (n >= 139 && n < 167) || n >= 497 ? 0.52 * direction : 0 })
      if (p.flight) {
        lane ??= p.x
        assert.equal(p.x, lane)
      }
    }
    assert.ok((lane - start) * direction > 1.2)
    assert.ok((p.x - returning) * direction < -1.2)
    assert.ok(p.skating && !p.exitSide)
  }
})

test('either mouth accepts a moving cart, supports cancelling an exit and lets you steer off the flat', () => {
  const g = new Game()
  for (const side of [-1, 1]) {
    g.visit('skate')
    const p = g.p
    Object.assign(p, { x: pipe.x + side * 14.85, z: pipe.z, y: summit, yaw: (-side * Math.PI) / 2 })
    g.step({})
    assert.ok(!p.skating)
    Object.assign(p, { vx: -side * 8, speed: 8 })
    for (let n = 0; n < 350 && !p.flight; n++) g.step({ z: -1 })
    assert.ok(p.flight)
    g.step({ use: true })
    assert.equal(p.exitSide, side)
    g.step({ use: true })
    assert.equal(p.exitSide, 0)
    for (let n = 0; n < 660 && p.skating; n++)
      g.step({ x: side * (p.flight ? -p.travel : p.travel), z: -1 })
    assert.equal(p.skating, false)
    assert.ok((p.x - pipe.x) * side > pipe.w * 0.5 && Math.abs(p.z - pipe.z) < pipe.flat)
    assert.equal(p.riding, true)
    g.step()
    assert.ok(!p.skating)
  }
})

test('Summit Park side gardens have separate trunks in grass beyond both walls', () => {
  const garden = summitGardens().filter((t) => t.z > -315)
  for (const s of [-1, 1]) {
    const row = garden.filter((t) => Math.sign(t.x + 110) === s)
    assert.ok(row.length >= 8 && row.some((t) => t.bloom) && row.some((t) => !t.bloom))
    for (const t of row) {
      assert.ok(t.z > -315 && t.z < -236)
      assert.ok((t.x - (s < 0 ? -180 : -39)) * s > 4)
      assert.equal(t.base, summit - 0.053)
      assert.ok(row.every((a) => a === t || Math.hypot(t.x - a.x, t.z - a.z) > 4))
    }
  }
})

test('wayfinding posts meet their cabinet underside and collision centres on both rotated signs and Empire Road', () => {
  const g = new Game()
  for (const sign of Object.values(guideSigns)) {
    const posts = guidePosts(sign)
    assert.equal(posts.length, 2)
    for (const { x, z, local } of posts) {
      const post = g.city.solids.find((a) => a.kind === 'signpost' && a.x === x && a.z === z)
      assert.ok(post)
      assert.equal(post.top, sign.ground + sign.clearance)
      assert.ok(Math.abs(local) + 0.16 < sign.w / 2)
      const depth = (x - sign.x) * Math.sin(sign.yaw) + (z - sign.z) * Math.cos(sign.yaw)
      assert.ok(Math.abs(depth) + post.radius <= 0.090001)
    }
  }
})
test('Empire tree base heights match the triangles under them, including sloping ground', () => {
  const { width, depth, rows, cols, x, z } = ridgeGrid
  const ground = new PlaneGeometry(width, depth, cols, rows)
    .rotateX(-Math.PI / 2)
    .translate(x, 0, z)
  const pos = ground.attributes.position
  for (let j = 0; j < pos.count; j++) pos.setY(j, ridgeVertex(pos.getX(j), pos.getZ(j)))
  const mesh = new Mesh(ground)
  for (let j = 0; j < 54; j++) {
    const x = -200 + j * 3.7,
      z = -554 - ((j * 11.21) % 44)
    const [hit] = new Raycaster(new Vector3(x, 50, z), new Vector3(0, -1, 0)).intersectObject(mesh)
    assert.ok(Math.abs(hit.point.y - ridgeY(x, z)) < 0.0001)
  }
})
test('all tenant windows retain distinct room dimensions and local framing through batching', () => {
  assert.equal(rooms.length, tenants.length)
  const panes = rooms.map((_, id) =>
    roomOpening(id, id % 2 ? 2 : 5.6, 1.85, 1.44)
      .rotateY((Math.PI * (id % 4)) / 2)
      .toNonIndexed(),
  )
  const merged = mergeGeometries(panes)
  const { shop, wallRect, roomScale, normal } = merged.attributes
  assert.equal(shop.count, 6 * tenants.length)
  for (let j = 0; j < shop.count; j++) {
    assert.equal(shop.getW(j), Math.floor(j / 6))
    assert.ok(Math.abs(Math.hypot(normal.getX(j), normal.getZ(j)) - 1) < 0.00001)
    assert.ok(roomScale.getY(j) > 1)
    assert.ok(wallRect.getX(j) < wallRect.getZ(j) && wallRect.getY(j) < wallRect.getW(j))
  }
})
test('recoil cannot invert the intended steering direction or carry over a previous turn', () => {
  const g = new Game(),
    p = g.p
  for (const sign of [-1, 1]) {
    g.mount(g.active)
    Object.assign(p, { vx: 0, vz: 1.1, yaw: 0, speed: 1.1, steer: -sign, grounded: true })
    g.moveCart({ x: sign, z: 0 })
    assert.ok(sign * p.turn > 0)
    for (let i = 0; i < 10; i++) g.moveCart({ x: sign, z: 1 })
    assert.ok(sign * p.turn < 0)
    g.moveCart({ x: sign, z: -1 })
    assert.ok(sign * p.turn > 0)
  }
})
