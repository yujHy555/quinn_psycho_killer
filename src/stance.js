import * as T from 'three'
import { clamp, damp } from './sim.js'

// Estimate a support plane across the whole stance. Ignore cliffs and tall
// obstacles, but include both surfaces when straddling a ramp transition.
export function stance(game, normal) {
  const p = game.p
  if (!p.grounded || p.riding || p.tube) return normal.set(0, 1, 0)
  const x = Math.sin(p.yaw),
    z = -Math.cos(p.yaw)
  function sample(fwd, right) {
    const { h } = game.floorAt(p.x + x * fwd - z * right, p.z + z * fwd + x * right, p.y + 0.21)
    return Math.abs(h - p.y) < 0.34 ? h : p.y
  }
  const fl = sample(0.35, -0.109),
    fr = sample(0.35, 0.109)
  const bl = sample(-0.35, -0.109),
    br = sample(-0.35, 0.109)
  const along = clamp((fl + fr - bl - br) / 1.4, -0.64, 0.64)
  const across = clamp((fr + br - fl - bl) / 0.436, -0.52, 0.52)
  return normal.set(-along * x + across * z, 1, -along * z - across * x).normalize()
}

export function footing(game, g, model, blob) {
  const up = new T.Vector3(0, 1, 0),
    target = new T.Vector3(),
    normal = up.clone()
  const matrix = new T.Matrix4(),
    turn = new T.Quaternion(),
    inverse = new T.Quaternion(),
    world = new T.Vector3(),
    offset = new T.Vector3()
  const paws = ['front_leg_foot_l', 'front_leg_foot_r', 'back_leg_toe_l', 'back_leg_toe_r'].map(
    (name) => {
      const foot = model.getObjectByName(name),
        ankle = foot.parent
      return { foot, ankle, shift: new T.Vector3(), lift: 0 }
    },
  )
  let init = true
  return {
    align(dt) {
      for (const a of paws) a.ankle.position.sub(a.shift)
      const p = game.p
      stance(game, target)
      normal.lerp(target, init || !dt ? 1 : 1 - Math.exp(-(p.grounded ? 32 : 12) * dt)).normalize()
      init = false
      g.quaternion.setFromUnitVectors(up, normal).multiply(turn.setFromAxisAngle(up, Math.PI - p.yaw))
      blob.quaternion.setFromUnitVectors(up, normal)
      blob.rotateY(-p.yaw)
      blob.rotateX(-Math.PI / 2)
      // Clip cadence follows distance along the slope, not horizontal distance.
      const rise = -(p.vx * normal.x + p.vz * normal.z) / normal.y
      return Math.min(14, Math.hypot(p.speed, rise))
    },
    plant(dt) {
      const p = game.p
      if (!p.grounded || p.riding || p.tube) {
        for (const a of paws) {
          a.shift.setScalar(0)
          a.lift = 0
        }
        return
      }
      model.updateWorldMatrix(true, true)
      for (const a of paws) {
        world.setFromMatrixPosition(a.foot.matrixWorld)
        const floor = game.floorAt(world.x, world.z, p.y + 0.17)
        const height =
          (world.x - p.x) * normal.x + (world.y - p.y) * normal.y + (world.z - p.z) * normal.z
        const delta = floor.h - world.y + height / normal.y
        const planted = clamp((0.136 - height) * 14, 0, 1)
        // Correct the last centimetres over uneven boards. Preserve the lifted
        // portion of each stride and the full authored jump pose.
        const lift = Math.abs(delta) < 0.18 ? clamp(delta, -0.047, 0.063) * planted : 0
        a.lift = damp(a.lift, lift, 49, dt)
        const parent = a.ankle.parent
        inverse.setFromRotationMatrix(matrix.extractRotation(parent.matrixWorld)).invert()
        const scale = offset.setFromMatrixColumn(parent.matrixWorld, 1).length()
        a.shift.set(0, a.lift / scale, 0).applyQuaternion(inverse)
        a.ankle.position.add(a.shift)
      }
    },
  }
}

// In Three r180 the shadow pass can cache the bone texture under the next
// frame's ID. If that next frame reuses the shadow map, the body can lag the
// helmet by one frame. At draw time the graded world matrices are final.
// Only rebuild a palette the renderer skipped, keeping normal uploads intact.
export function syncSkin(mesh) {
  const { skeleton } = mesh
  let lastVersion = -1
  mesh.onBeforeRender = () => {
    const palette = skeleton.boneTexture
    if (!palette) return
    if (palette.version === lastVersion) skeleton.update()
    lastVersion = palette.version
  }
}
