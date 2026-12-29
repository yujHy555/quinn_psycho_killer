import { crossbarLength } from './layout.js'
import {
  World,
  Body,
  Vec3,
  Quaternion,
  Box,
  Sphere,
  Cylinder,
  SAPBroadphase,
  RaycastResult,
} from 'cannon-es'

const v = (x, y, z) => new Vec3(x, y, z)
const block = (w, h, d) => new Box(v(w * 0.5, h * 0.5, d * 0.5))
const Z = v(0, 0, 1),
  X = v(1, 0, 0)
const DYNAMIC = 2
export class RigidProps {
  constructor(game) {
    this.game = game
    const world = (this.world = new World({ gravity: v(0, -9.81, 0), allowSleep: true }))
    world.broadphase = new SAPBroadphase(world)
    world.solver.iterations = 10
    world.defaultContactMaterial.friction = 0.58
    world.defaultContactMaterial.restitution = 0.12
    function solid(shape, x, y, z, pitch = 0) {
      let b = new Body({ mass: 0, shape, position: v(x, y, z), collisionFilterMask: DYNAMIC })
      b.quaternion.setFromAxisAngle(X, pitch)
      world.addBody(b)
      return b
    }
    for (const roof of game.roofs) solid(block(roof.w, 1, roof.d), roof.x, roof.y - 0.5, roof.z)
    for (let r of game.decks) {
      const h = r.north - r.south
      solid(
        block(r.w, 0.16, Math.hypot(r.d, h)),
        r.x,
        (r.north + r.south) * 0.5 - 0.08,
        r.z,
        Math.atan2(h, r.d),
      )
    }
    for (const f of game.fixtures) {
      if (f.y <= f.base) continue
      solid(block(f.w, f.y - f.base, f.d), f.x, (f.y + f.base) / 2, f.z)
    }
    // Moving contacts for cargo on the suspension bridge.
    this.span = Array.from({ length: game.bridge.n }, () => solid(block(2.91, 0.16, 0.49), 0, 0, -12))
    this.moving = []
    this.bars = []
    for (const r of game.props) {
      const height = r.y - r.base
      const tyre = r.kind === 'tyre',
        bar = r.kind === 'hurdle'
      if (!tyre && !bar && r.kind !== 'crate') {
        solid(block(r.w, height, r.d), r.x, r.base + height * 0.5, r.z)
        continue
      }
      const mass = tyre ? 4.35 : bar ? 1.18 : 1.3 + 0.43 * r.w * r.d * height
      const b = (r.body = new Body({
        mass,
        position: v(r.x, tyre ? 0.646 : bar ? r.y - 0.085 : r.base + height * 0.5 + 0.002, r.z),
        linearDamping: bar ? 0.36 : 0.1,
        angularDamping: tyre ? 0.21 : bar ? 0.52 : 0.41,
        sleepSpeedLimit: 0.11,
        sleepTimeLimit: 0.5,
        collisionFilterGroup: DYNAMIC,
      }))
      if (bar) {
        const half = crossbarLength(r.w) / 2
        b.addShape(
          new Cylinder(0.083, 0.083, 2 * half, 12),
          v(0, 0, 0),
          new Quaternion().setFromAxisAngle(Z, Math.PI / 2),
        )
        // A latched crossbar is held between sockets until a body hits it.
        b.type = Body.STATIC
        r.latched = true
        this.bars.push(r)
      } else if (tyre) {
        // Annulus, not a solid cylinder. Each tread segment can contact a ramp
        // or neighbouring tyre at its own point, creating angular impulse.
        const segments = 16
        for (let i = 0; i < segments; i++) {
          const a = (i * Math.PI * 2) / segments
          b.addShape(
            block(0.244, 0.266, 0.377),
            v(-0.503 * Math.sin(a), 0.503 * Math.cos(a), 0),
            new Quaternion().setFromAxisAngle(Z, a),
          )
        }
      } else b.addShape(block(r.w, height, r.d))
      r.home = b.position.clone()
      let audible = -1
      b.addEventListener('collide', ({ contact, body }) => {
        if (bar && r.latched && body.item) {
          this.release(r, body.position.x, body.velocity.z, body.velocity.y)
        }
        if (
          this.game.time - audible > 0.19 &&
          Math.abs(contact.getImpactVelocityAlongNormal()) > 1.21
        ) {
          audible = this.game.time
          this.game.send(bar ? 'bar' : tyre ? 'impact' : 'cardboard', r.type)
        }
      })
      b.item = r
      this.moving.push(r)
      world.addBody(b)
      b.sleep()
    }
    this.player = new Body({
      type: Body.KINEMATIC,
      shape: new Sphere(0.31),
      collisionFilterMask: DYNAMIC,
    })
    this.player.addShape(new Sphere(0.259), v(0, 0.01, 0.246))
    this.player.addShape(new Sphere(0.259), v(0, 0.079, -0.344))
    this.player.addShape(new Sphere(0.24), v(0, 0.398, -0.337))
    this.cart = new Body({
      type: Body.KINEMATIC,
      shape: block(1.06, 1.23, 1.81),
      collisionFilterMask: DYNAMIC,
    })
    this.cart.addShape(block(1.07, 0.3, 1.61), v(0, -1.01, 0))
    world.addBody(this.player)
    world.addBody(this.cart)
    this.cast = new RaycastResult()
  }
  release(r, x, vz, vy) {
    if (!r.latched) return
    const b = r.body
    r.latched = false
    b.type = Body.DYNAMIC
    b.updateMassProperties()
    b.wakeUp()
    const hitX = Math.min(r.w * 0.44, Math.max(-r.w * 0.44, x - b.position.x))
    const strike = Math.max(-7, Math.min(7, vz * 0.84))
    // Impact at the actual contact point spins a glancing blow. Gravity,
    // friction and the supports take over after the initial impulse.
    b.applyImpulse(v(0, Math.max(-3, vy * 0.28) + 0.55, strike), v(hitX, 0.046, 0))
    this.game.send('bar')
  }
  under(x, y, z) {
    if (!Number.isFinite(y)) return
    if (!this.moving.some((r) => Math.abs(x - r.x) < 1.35 && Math.abs(z - r.z) < 1.35)) return
    this.cast.reset()
    this.world.raycastClosest(
      v(x, y + 0.184, z),
      v(x, -2, z),
      { collisionFilterMask: DYNAMIC, skipBackfaces: true },
      this.cast,
    )
    if (this.cast.hasHit && this.cast.body.item.kind !== 'hurdle' && this.cast.hitNormalWorld.y > 0.5)
      return { floor: this.cast.body.item, h: this.cast.hitPointWorld.y }
  }
  step(dt) {
    const { p, cart } = this.game
    const bridge = this.game.bridge
    let active = false,
      overGap = false
    for (const r of this.moving) {
      const b = r.body,
        d = Math.hypot(p.x - r.x, p.z - r.z)
      if (r.latched) {
        const pointX = p.x + Math.sin(p.yaw) * (p.riding ? 0.55 : 0.342)
        const pointZ = p.z - Math.cos(p.yaw) * (p.riding ? 0.55 : 0.342)
        const top = p.y + (p.riding ? 2.28 : p.sneak ? 0.66 : 1.04)
        if (
          Math.abs(pointX - r.x) < r.w * 0.5 - 0.12 &&
          Math.abs(pointZ - r.z) < (p.riding ? 0.64 : 0.356) &&
          top > r.y - 0.17 &&
          p.y < r.y &&
          Math.hypot(p.vz, p.vy, p.vx) > 0.18
        ) {
          this.release(r, pointX, p.vz, p.vy)
          p.bump = 0.111
          p.vz *= p.riding ? 0.94 : 0.79
        } else continue
      }
      if (b.sleepState === Body.SLEEPING && d < (p.riding ? 2.48 : r.kind === 'hurdle' ? 3.1 : 1.88))
        b.wakeUp()
      if (b.sleepState !== Body.SLEEPING) active = true
      if (r.z < -4 && r.z > -20 && Math.abs(r.x) < 3) overGap = true
    }
    if (!active) return
    if (overGap)
      for (const [i, plank] of this.span.entries()) {
        const a = bridge.points[i],
          b = bridge.points[i + 1]
        plank.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 - 0.081, (a.z + b.z) / 2)
        plank.quaternion.setFromAxisAngle(X, Math.atan2(b.y - a.y, a.z - b.z))
        plank.aabbNeedsUpdate = true
      }
    const hero = this.player
    hero.quaternion.setFromEuler(0, -p.yaw, 0)
    hero.shapeOffsets[3].y = p.sneak ? 0.095 : 0.398
    hero.collisionFilterMask = p.riding || p.tube ? 0 : DYNAMIC
    hero.position.set(p.x, p.y + 0.32, p.z)
    hero.velocity.set(p.vx, p.vy, p.vz)
    this.cart.position.set(cart.x, cart.y + 1.45, cart.z)
    this.cart.quaternion.setFromEuler(0, -cart.yaw, 0)
    this.cart.velocity.set(p.riding ? p.vx : 0, p.riding ? p.vy : 0, p.riding ? p.vz : 0)
    hero.aabbNeedsUpdate = this.cart.aabbNeedsUpdate = true
    this.world.step(dt)
    for (let r of this.moving) {
      let b = r.body
      if (b.position.y < -6) {
        if (r.kind === 'hurdle') {
          r.latched = true
          b.type = Body.STATIC
        }
        b.position.copy(r.home)
        b.quaternion.set(0, 0, 0, 1)
        b.sleep()
        b.aabbNeedsUpdate = true
      }
      if (b.velocity.length() > 12) b.velocity.scale(12 / b.velocity.length(), b.velocity)
      if (b.angularVelocity.length() > 19)
        b.angularVelocity.scale(19 / b.angularVelocity.length(), b.angularVelocity)
      r.x = b.position.x
      r.z = b.position.z
    }
    if (p.grounded && p.floor?.body) {
      const body = p.floor.body
      p.x += body.velocity.x * dt
      p.z += body.velocity.z * dt
    }
    // Transfer some of a horizontal collision back to the character controller.
    for (let contact of this.world.contacts) {
      const proxy = p.riding ? this.cart : hero
      if (contact.bi !== proxy && contact.bj !== proxy) continue
      const dir = contact.bi === proxy ? 1 : -1,
        n = contact.ni
      if (Math.abs(n.y) > 0.55) continue
      const other = contact.bi === proxy ? contact.bj : contact.bi
      if (other.item?.kind === 'hurdle') continue
      // Reject penetration when pushing a box against a wall or a second box.
      const gap =
        (contact.bj.position.x + contact.rj.x - contact.bi.position.x - contact.ri.x) * n.x +
        (contact.bj.position.z + contact.rj.z - contact.bi.position.z - contact.ri.z) * n.z +
        (contact.bj.position.y + contact.rj.y - contact.bi.position.y - contact.ri.y) * n.y
      if (gap < -0.032) {
        const back = dir * Math.min(0.035, (-gap - 0.032) * 0.51)
        p.x -= n.x * back
        p.z -= n.z * back
      }
      const rel = dir * (n.x * p.vx + n.z * p.vz)
      if (rel > 0) {
        const resist = rel * (p.riding ? 0.06 : p.attack ? 0.09 : 0.29) * dir
        p.vx -= n.x * resist
        p.vz -= n.z * resist
        if (p.riding) p.drive *= 0.987
      }
    }
  }
}
