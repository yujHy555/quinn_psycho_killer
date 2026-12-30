import * as T from 'three'
import { elevation } from './layout.js'

// Most fixtures are batched right across a block. Cull individual instances
// inside those batches without adding more draw calls. Keep buffers allocated
// and only repack them when the camera moves or turns appreciably.
export function visibility(camera, game) {
  const clip = new T.Frustum(),
    matrix = new T.Matrix4(),
    point = new T.Vector3()
  const groups = []
  let lastX = Infinity,
    lastY = 0,
    lastZ = 0,
    fov = 0,
    aspect = 0,
    quality = ''
  const facing = new T.Quaternion()
  function register(mesh, yOffset = 0) {
    mesh.matrixAutoUpdate = false
    if (!mesh.isInstancedMesh || mesh.count < 16) return
    const { geometry, instanceMatrix, instanceColor } = mesh
    if (!geometry.boundingSphere) geometry.computeBoundingSphere()
    mesh.computeBoundingSphere()
    const bound = geometry.boundingSphere,
      data = new Float32Array(4 * mesh.count)
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      point.copy(bound.center).applyMatrix4(matrix)
      const j = i * 4
      data[j] = point.x
      data[j + 1] = point.y + yOffset + elevation(point.x, point.z)
      data[j + 2] = point.z
      data[j + 3] = bound.radius * matrix.getMaxScaleOnAxis()
    }
    instanceMatrix.setUsage(T.DynamicDrawUsage)
    if (instanceColor) instanceColor.setUsage(T.DynamicDrawUsage)
    groups.push({
      mesh,
      data,
      transforms: instanceMatrix.array.slice(),
      colors: instanceColor?.array.slice(),
    })
  }
  function update() {
    const { x, y, z } = camera.position,
      q = camera.quaternion
    if (
      Math.abs(x - lastX) + Math.abs(y - lastY) + Math.abs(z - lastZ) < 1.4 &&
      Math.abs(q.dot(facing)) > 0.99952 &&
      Math.abs(fov - camera.fov) < 1.5 &&
      aspect === camera.aspect &&
      quality === game.quality
    )
      return
    lastX = x
    lastY = y
    lastZ = z
    aspect = camera.aspect
    quality = game.quality
    facing.copy(q)
    fov = camera.fov
    clip.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const fast = quality === 'Fast',
      high = quality === 'High'
    const limit = fast ? 118 : high ? 224 : 165,
      small = fast ? 0.0038 : high ? 0.0012 : 0.0021
    for (const { mesh, data, transforms, colors } of groups) {
      const dst = mesh.instanceMatrix,
        dc = mesh.instanceColor
      const reach = mesh.userData.distance || limit
      let count = 0
      for (let j = 0; j < data.length; j += 4) {
        const a = data[j],
          b = data[j + 1],
          c = data[j + 2],
          r = data[j + 3]
        const d = (a - x) ** 2 + (b - y) ** 2 + (c - z) ** 2
        if (d > 361) {
          if (d > (reach + r) ** 2 || r * r < small * small * d) continue
          const padding = r + 2.6 + Math.sqrt(d) * 0.116
          let seen = true
          for (let k = 0; k < 6; k++) {
            const { normal: n, constant } = clip.planes[k]
            if (n.x * a + n.y * b + n.z * c + constant < -padding) {
              seen = false
              break
            }
          }
          if (!seen) continue
        }
        const offset = count * 16
        for (let i = 0; i < 16; i++) dst.array[offset + i] = transforms[j * 4 + i]
        if (colors) for (let i = 0; i < 3; i++) dc.array[count * 3 + i] = colors[(j >> 2) * 3 + i]
        count++
      }
      mesh.count = count
      mesh.visible = count > 0
      if (count) {
        dst.clearUpdateRanges()
        dst.addUpdateRange(0, count * 16)
        dst.needsUpdate = true
        if (dc) {
          dc.clearUpdateRanges()
          dc.addUpdateRange(0, count * 3)
          dc.needsUpdate = true
        }
      }
    }
  }
  return { register, update }
}
