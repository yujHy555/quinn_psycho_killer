import * as C from 'cannon-es'
const vec = (...p) => new C.Vec3(...p)
// Movable props only interact with other props, nearby static geometry
// and the six moving proxies. Do not sort or compare scenery with itself.
class StreetGrid extends C.Broadphase {
  constructor() {
    super()
    this.useBoundingBoxes = true
    this.cells = new Map()
    this.loose = []
    this.vehicles = []
    this.generation = 0
  }
  register(body) {
    if (body.type === C.Body.DYNAMIC) this.loose.push(body)
    else if (body.type === C.Body.KINEMATIC) this.vehicles.push(body)
    else {
      body.updateAABB()
      const { lowerBound: a, upperBound: b } = body.aabb
      for (let i = Math.floor(a.x / 6); i <= Math.floor(b.x / 6); i++)
        for (let j = Math.floor(a.z / 6); j <= Math.floor(b.z / 6); j++) {
          const id = i + j * 512
          if (!this.cells.has(id)) this.cells.set(id, [])
          this.cells.get(id).push(body)
        }
    }
  }
  collisionPairs(world, left, right) {
    for (let i = 0; i < this.loose.length; i++) {
      const body = this.loose[i]
      if (body.aabbNeedsUpdate) body.updateAABB()
      for (const car of this.vehicles) this.intersectionTest(body, car, left, right)
      if (body.sleepState === C.Body.SLEEPING) continue
      for (let j = 0; j < this.loose.length; j++) {
        const other = this.loose[j]
        if (j < i || other.sleepState === C.Body.SLEEPING)
          this.intersectionTest(body, other, left, right)
      }
      const id = ++this.generation
      const { lowerBound: a, upperBound: b } = body.aabb
      for (let x = Math.floor(a.x / 6); x <= Math.floor(b.x / 6); x++)
        for (let z = Math.floor(a.z / 6); z <= Math.floor(b.z / 6); z++) {
          const block = this.cells.get(x + 512 * z)
          if (!block) continue
          for (const solid of block) {
            if (solid.checked === id) continue
            solid.checked = id
            this.intersectionTest(body, solid, left, right)
          }
        }
    }
  }
}

// Static scenery is shared by the avatar and the loose props. A pair of
// kinematic spheres sweeps out the basket and applies off-centre impulses.
export class Cargo {
  constructor(city) {
    const world = (this.world = new C.World({ gravity: vec(0, -13, 0), allowSleep: true }))
    world.defaultContactMaterial.friction = 0.38
    world.defaultContactMaterial.restitution = 0.19
    const grid = (world.broadphase = new StreetGrid())
    world.collisionMatrix = new C.ObjectCollisionMatrix()
    world.collisionMatrixPrevious = new C.ObjectCollisionMatrix()
    world.addEventListener('addBody', (e) => grid.register(e.body))
    world.solver.iterations = 9
    const slab = (x, z, y, w, d, h, rot = 0, dx = 0, dz = 0) => {
      const b = new C.Body({
        mass: 0,
        shape: new C.Box(vec(w / 2, h / 2, d / 2)),
        position: vec(x, y, z),
      })
      b.quaternion.setFromEuler(-dz * rot, 0, dx * rot)
      b.collisionFilterMask = 2
      world.addBody(b)
    }
    slab(0, 0, -1, 330, 260, 2)
    for (let r of city.solids) {
      const { x, z, w, d, base, top } = r
      if (r.kind === 'bridge') continue
      if (r.kind === 'stairs') {
        slab(
          x,
          z,
          (base + top) / 2 - 0.09,
          Math.hypot(w, top - base),
          d,
          0.16,
          Math.atan2(top - base, w),
          1,
        )
        continue
      }
      if (r.kind === 'ramp') {
        for (let n = 0; n < 4; n++) {
          let f = (n + 0.5) / 4,
            h = r.rise * (0.37 * f + 0.63 * f * f),
            a = Math.atan((r.rise / r.len) * (0.37 + 1.26 * f))
          slab(
            x + (f - 0.5) * r.dx * r.len,
            z + (f - 0.5) * r.dz * r.len,
            base + h - 0.078,
            r.dx ? (w * 0.25) / Math.cos(a) : w,
            r.dz ? (d * 0.25) / Math.cos(a) : d,
            0.15,
            a,
            r.dx,
            r.dz,
          )
        }
      } else slab(x, z, (base + top) * 0.5, w, d, top - base)
    }
    this.objects = city.objects
    for (let a of this.objects) {
      let divider = a.kind === 'divider',
        tyre = a.kind === 'tyre',
        cone = a.kind === 'cone'
      const body = (a.body = new C.Body({
        mass: divider ? 9.2 : tyre ? 3.8 : cone ? 1.1 : a.kind === 'bin' ? 6.3 : 2.5,
        position: vec(
          a.x,
          a.y + (divider ? 0.56 : tyre ? 0.17 : cone ? 0.36 : a.kind === 'bin' ? 0.58 : 0.4) + 0.01,
          a.z,
        ),
        angularDamping: tyre ? 0.08 : 0.22,
        linearDamping: 0.27,
        sleepTimeLimit: 0.5,
        sleepSpeedLimit: 0.14,
      }))
      body.collisionFilterGroup = 2
      a.type = tyre ? 'rubber' : a.kind === 'box' ? 'cardboard' : 'plastic'
      // Read relative normal speed before the solver applies its impulse.
      // One event per rigid body stops multiple pieces of a hollow prop
      // triggering the same impact at once.
      a.strike = 0
      a.nextImpact = 0
      body.addEventListener('collide', ({ contact }) => {
        a.strike = Math.max(a.strike, Math.abs(contact.getImpactVelocityAlongNormal()))
      })
      if (a.sign < 0) body.quaternion.setFromEuler(0, Math.PI, 0)
      if (a.kind === 'bin') {
        body.addShape(new C.Box(vec(0.286, 0.44, 0.312)), vec(0, -0.14, 0))
        body.addShape(new C.Box(vec(0.354, 0.137, 0.374)), vec(0, 0.445, 0))
      } else if (divider) {
        body.addShape(new C.Box(vec(0.98, 0.18, 0.36)), vec(0, -0.38, 0))
        body.addShape(new C.Box(vec(0.98, 0.38, 0.175)), vec(0, 0.18, 0))
      } else if (tyre) {
        for (let i = 0; i < 12; i++) {
          let t = (i * Math.PI) / 6
          body.addShape(
            new C.Box(vec(0.09, 0.167, 0.094)),
            vec(0.303 * Math.cos(t), 0, 0.303 * Math.sin(t)),
            new C.Quaternion().setFromEuler(0, -t, 0),
          )
        }
      } else if (cone) {
        body.addShape(new C.Box(vec(0.235, 0.035, 0.235)), vec(0, -0.312, 0))
        body.addShape(new C.Cylinder(0.038, 0.183, 0.66, 9))
      } else body.addShape(new C.Box(vec(0.39, 0.39, 0.39)))
      a.speed = 0
      body.updateAABB()
      a.start = body.position.clone()
      world.addBody(body)
      body.sleep()
    }
    this.proxies = Array.from({ length: 2 }, () => {
      let b = new C.Body({ type: C.Body.KINEMATIC, shape: new C.Sphere(0.29) })
      b.collisionFilterGroup = 4
      b.collisionFilterMask = 2
      world.addBody(b)
      return b
    })
    this.buses = Array.from({ length: 4 }, () => {
      let b = new C.Body({ type: C.Body.KINEMATIC, shape: new C.Box(vec(0.98, 1.16, 2.65)) })
      b.collisionFilterGroup = 4
      b.collisionFilterMask = 2
      world.addBody(b)
      return b
    })
  }
  update(p, taxis, dt, send) {
    // Sleeping props need no solver pass until a nearby actor or another
    // moving rigid body can make contact. Test the swept neighbourhood first.
    let busy = false
    for (const a of this.objects) {
      const b = a.body,
        pos = b.position
      if (b.sleepState !== C.Body.SLEEPING) {
        busy = true
        continue
      }
      if (
        Math.abs(pos.x - p.x) < 1.82 &&
        Math.abs(pos.z - p.z) < 1.82 &&
        Math.abs(pos.y - p.y) < 1.52
      ) {
        busy = true
        if (
          Math.abs(p.vx) + Math.abs(p.vz) > 0.02 &&
          Math.abs(pos.x - p.x) < 1.24 &&
          Math.abs(pos.z - p.z) < 1.24
        )
          b.wakeUp()
      } else if (pos.y < 3)
        for (const car of taxis) {
          if (Math.abs(car.x - pos.x) < 4.3 && Math.abs(car.z - pos.z) < 4.3) {
            busy = true
            break
          }
        }
    }
    if (!busy) return
    for (let [i, b] of this.proxies.entries()) {
      let r = p.riding ? 0.341 : 0.217,
        offset = (i - 0.5) * (p.riding ? 0.54 : 0.285)
      if (b.shapes[0].radius !== r) {
        b.shapes[0].radius = r
        b.shapes[0].updateBoundingSphereRadius()
        b.updateBoundingRadius()
      }
      b.position.set(
        p.x + Math.sin(p.yaw) * offset,
        p.y + r + 0.008,
        p.z - Math.cos(p.yaw) * offset,
      )
      b.velocity.set(p.vx, p.vy, p.vz)
      b.aabbNeedsUpdate = true
    }
    for (let i = taxis.length; i < this.buses.length; i++) {
      this.buses[i].position.y = -100
      this.buses[i].aabbNeedsUpdate = true
    }
    taxis.forEach((a, i) => {
      let b = this.buses[i]
      b.position.set(a.x, 1.3, a.z)
      b.quaternion.setFromEuler(0, -a.yaw, 0)
      b.velocity.set(Math.sin(a.yaw) * a.speed, 0, -Math.cos(a.yaw) * a.speed)
      b.aabbNeedsUpdate = true
    })
    this.world.step(dt)
    for (let a of this.objects) {
      const b = a.body
      if (b.position.y < -8) {
        b.position.copy(a.start)
        b.velocity.setZero()
        b.angularVelocity.setZero()
        b.quaternion.set(0, 0, 0, 1)
        b.wakeUp()
      }
      if (b.aabbNeedsUpdate) b.updateAABB()
      const v = b.velocity.length()
      if (v > 18) b.velocity.scale(18 / v, b.velocity)
      if (a.strike > 0.72 && this.world.time >= a.nextImpact) {
        const distance = Math.hypot(a.x - p.x, a.z - p.z, a.y - p.y)
        if (distance < 10) {
          send('prop', {
            kind: a.kind,
            strength: Math.min(1, a.strike / 11) * Math.max(0, 1 - distance / 10),
          })
          a.nextImpact = this.world.time + 0.185
        }
      }
      a.strike = 0
      a.speed = v
      a.x = b.position.x
      a.z = b.position.z
      a.y = b.position.y
    }
  }
}
