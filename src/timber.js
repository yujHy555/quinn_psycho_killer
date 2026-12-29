import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { finish as m } from './materials.js'
import { mesh } from './art.js'
// Sample each separate board from the atlas, selecting the cut, direction
// and grain scale independently. Keep UVs inset from neighbouring planks.
export function cut(i) {
  const h = (n) => Math.abs(Math.sin(n * 467.13 + 8.537) * 7689.11) % 1
  const row = [2, 6, 3, 7, 1, 5, 4, 0, 5, 2, 0, 6, 7, 3, 5, 1, 2, 6, 4, 0, 7, 3, 2, 4, 6, 0, 1][i % 27]
  const span = 0.584 + 0.382 * h(i),
    u = 0.01 + (0.975 - span) * h(i + 18)
  const flip = h(i + 417) > 0.5,
    reverse = h(i + 91) > 0.5
  return [
    flip ? u + span : u,
    (row + (reverse ? 0.928 : 0.072)) / 8,
    flip ? -span : span,
    reverse ? -0.107 : 0.107,
  ]
}
export function plank(g, x, y, z, w, h, d, i, vertical = false) {
  const [a, b, c, e] = cut(i)
  const geometry = new RoundedBoxGeometry(w, h, d, 1, 0.012)
  const uv = geometry.attributes.uv
  for (let k = 0; k < uv.count; k++) {
    const u = uv.getX(k),
      v = uv.getY(k)
    uv.setXY(k, a + (vertical ? v : u) * c, b + (vertical ? u : v) * e)
  }
  return mesh(g, geometry, m.timber, x, y, z)
}
export function bridgeBoards(count) {
  const geometry = new RoundedBoxGeometry(3.06, 0.166, 0.44, 2, 0.021)
  const rect = new T.InstancedBufferAttribute(new Float32Array(4 * count), 4)
  for (let i = 0; i < count; i++) rect.setXYZW(i, ...cut(i))
  geometry.setAttribute('woodCut', rect)
  const mat = m.timber.clone()
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec4 woodCut;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `
    #include <uv_vertex>
    vMapUv=woodCut.xy+vMapUv*woodCut.zw;
    vBumpMapUv=vMapUv;
    vRoughnessMapUv=vMapUv;`,
      )
  }
  return new T.InstancedMesh(geometry, mat, count)
}

export function post(g, x, y, z, r, h, i) {
  const [a, b, c, e] = cut(i),
    geo = new T.CylinderGeometry(r * 0.95, r, h, 16)
  const uv = geo.attributes.uv
  for (let k = 0; k < uv.count; k++) {
    const u = uv.getX(k),
      v = uv.getY(k)
    uv.setXY(k, a + v * c, b + u * e)
  }
  return mesh(g, geo, m.timber, x, y, z)
}
