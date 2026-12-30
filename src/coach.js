import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// All three liveries share one coach silhouette. Share bounds as well so
// the side skins, roof and ends always enter and leave the view together.
export function coachShell() {
  const length = 22.78,
    half = length / 2,
    z = 1.473,
    sill = 0.789,
    eave = 3.399
  const sides = mergeGeometries([
    new T.PlaneGeometry(length, eave - sill).translate(0, 2.094, z),
    new T.PlaneGeometry(length, eave - sill).rotateY(Math.PI).translate(0, 2.094, -z),
  ])
  const roof = new T.PlaneGeometry(length, 1, 1, 6)
  const profile = [],
    pos = roof.attributes.position
  for (let j = 0; j <= 6; j++) {
    const u = (j - 3) / 3
    const y = eave + 0.631 * (1 - u * u)
    profile.push([y, u * z])
    for (let k = 0; k < 2; k++) pos.setXYZ(j * 2 + k, k ? half : -half, y, u * z)
  }
  roof.computeVertexNormals()
  const points = [],
    colors = []
  function face(a, b, c, color) {
    points.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) colors.push(...color)
  }
  const end = [0.36, 0.39, 0.42],
    base = [0.034, 0.036, 0.043]
  function prism(x0, x1, y0, y1, d, color) {
    const box = new T.BoxGeometry(x1 - x0, y1 - y0, 2 * d)
      .translate((x0 + x1) / 2, (y0 + y1) / 2, 0)
      .toNonIndexed()
    points.push(...box.attributes.position.array)
    for (let i = 0; i < box.attributes.position.count; i++) colors.push(...color)
  }
  for (const s of [-1, 1]) {
    const edge = profile.map(([y, d]) => [half * s, y, s * d])
    edge.push([half * s, sill, s * z], [half * s, sill, -s * z])
    for (let i = 1; i < edge.length - 1; i++) face(edge[0], edge[i], edge[i + 1], end)
    // One shadowed truck and one inter-car gangway at either end.
    prism(7.84 * s - 1.66, 7.84 * s + 1.66, 0, 0.72, 1.16, [0.016, 0.017, 0.021])
    prism(11.535 * s - 0.145, 11.535 * s + 0.145, 0.94, 3.21, 0.65, base)
  }
  prism(-half, half, 0.61, sill, 1.395, base)
  const chassis = new T.BufferGeometry()
  chassis.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  chassis.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  chassis.computeVertexNormals()
  for (const part of [chassis, roof, sides])
    part.boundingSphere = new T.Sphere(new T.Vector3(0, 2, 0), 12)
  return { chassis, roof, sides }
}
