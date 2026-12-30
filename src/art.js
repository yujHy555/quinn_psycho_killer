import { panorama } from './lighting.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { TAU } from './sim.js'

export const V = (...p) => new T.Vector3(...p)
export function put(root, obj, x = 0, y = 0, z = 0) {
  obj.position.set(x, y, z)
  root.add(obj)
  return obj
}
export const group = (root, ...p) => put(root, new T.Group(), ...p)
let seed = 41
export const rng = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
export const pick = (a) => a[Math.floor(rng() * a.length)]
export const tex = (w, h, paint) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  paint(ctx, w, h)
  const m = new T.CanvasTexture(c)
  m.colorSpace = T.SRGBColorSpace
  m.anisotropy = 2
  return m
}
const lit = new Map(),
  geos = new Map()
export function material(c) {
  if (c?.isMaterial) return c
  if (!lit.has(c)) lit.set(c, new T.MeshLambertMaterial({ color: c }))
  return lit.get(c)
}
export const basic = (c, extra) => new T.MeshBasicMaterial({ color: c, ...extra })
function cache(id, make) {
  if (!geos.has(id)) geos.set(id, make())
  return geos.get(id)
}
export function mesh(root, g, c, x, y, z) {
  let m = put(root, new T.Mesh(g, material(c)), x, y, z)
  m.castShadow = m.receiveShadow = !m.material.transparent
  return m
}
export function box(root, c, x, y, z, w, h, d) {
  const size = c.userData?.meters
  if (size) {
    const geometry = new T.BoxGeometry(w, h, d)
    const uv = geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      const face = Math.floor(i / 8)
      uv.setXY(
        i,
        (uv.getX(i) * (face === 0 ? d : w)) / size,
        (uv.getY(i) * (face === 1 ? d : h)) / size,
      )
    }
    return mesh(root, geometry, c, x, y, z)
  }
  let m = mesh(
    root,
    cache('box', () => new T.BoxGeometry()),
    c,
    x,
    y,
    z,
  )
  m.scale.set(w, h, d)
  return m
}
export function ball(root, c, x, y, z, w, h = w, d = w, detail = 1) {
  const m = mesh(
    root,
    cache('s' + detail, () => new T.IcosahedronGeometry(1, detail)),
    c,
    x,
    y,
    z,
  )
  m.scale.set(w, h, d)
  return m
}
export function cyl(root, c, x, y, z, r, h, rt = r, n = 12) {
  const k = rt / r
  let m = mesh(
    root,
    cache('c' + n + ':' + k, () => new T.CylinderGeometry(k, 1, 1, n)),
    c,
    x,
    y,
    z,
  )
  m.scale.set(r, h, r)
  return m
}
const up = V(0, 1, 0)
export function stick(root, c, a, b, r, rt = r, n = 8) {
  let v = V().subVectors(b, a),
    o = cyl(root, c, (b.x + a.x) / 2, (b.y + a.y) / 2, (b.z + a.z) / 2, r, v.length(), rt, n)
  o.quaternion.setFromUnitVectors(up, v.normalize())
  return o
}
export function ring(root, c, x, y, z, r, d, n = 40) {
  const m = mesh(
    root,
    cache('r' + r + ':' + d + ':' + n, () => new T.TorusGeometry(r, d, 5, n)),
    c,
    x,
    y,
    z,
  )
  return m
}
export function pipe(root, c, pts, r, n = 22) {
  return mesh(root, new T.TubeGeometry(new T.CatmullRomCurve3(pts), n, r, 7), c, 0, 0, 0)
}
// Bake transforms and flat colours into geometry in local space. All solid
// static props in a district share a draw call (plus a batch per texture).
export function bake(root, shadows = true) {
  const sets = new Map(),
    list = []
  root.updateWorldMatrix(true, true)
  const inv = root.matrixWorld.clone().invert()
  root.traverse((o) => {
    if (!o.isMesh || o.material.transparent) return
    let mat = o.material,
      key = mat.isMeshLambertMaterial && !mat.map ? 'flat' : mat
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    if (!g.attributes.normal) g.computeVertexNormals()
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
    if (key === 'flat') {
      const a = new Float32Array(g.attributes.position.count * 3)
      for (let i = 0; i < a.length; i += 3) mat.color.toArray(a, i)
      g.setAttribute('color', new T.BufferAttribute(a, 3))
      g.deleteAttribute('uv')
    }
    if (!sets.has(key)) sets.set(key, [])
    sets.get(key).push(g)
    list.push(o)
  })
  for (let o of list) o.removeFromParent()
  for (let [key, arr] of sets) {
    let g = mergeGeometries(arr),
      m = mesh(
        root,
        g,
        key === 'flat' ? new T.MeshStandardMaterial({ vertexColors: true,roughness:.73 }) : key,
        0,
        0,
        0,
      )
    m.castShadow = m.receiveShadow = shadows && !m.material.userData.unshadowed
  }
  return root
}
export function dispose(root) {
  const geometry = new Set(),
    materials = new Set()
  root.traverse((o) => {
    if (o.isInstancedMesh) o.dispose()
    if (o.geometry) geometry.add(o.geometry)
    if (o.material) materials.add(o.material)
  })
  for (let g of geometry) g.dispose()
  for (let m of materials) {
    m.map?.dispose()
    m.bumpMap?.dispose()
    m.aoMap?.dispose()
    m.uniforms?.sky?.value.dispose()
    m.dispose()
  }
}
export function plane(root, map, x, y, z, w, d, rx = -Math.PI / 2, lit = true) {
  const mat = map.isMaterial
    ? map
    : lit
      ? new T.MeshLambertMaterial({ map })
      : basic('white', { map, transparent: true })
  let o = mesh(
    root,
    cache('plane', () => new T.PlaneGeometry(1, 1)),
    mat,
    x,
    y,
    z,
  )
  o.rotation.x = rx
  o.scale.set(w, d, 1)
  o.castShadow = false
  return o
}
export function repeat(tex, x, y) {
  let m = tex.clone()
  m.wrapS = m.wrapT = T.RepeatWrapping
  m.repeat.set(x, y)
  m.needsUpdate = true
  return m
}
const radial = tex(128, 128, (c) => {
  let g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'white')
  g.addColorStop(0.26, '#ffffff99')
  g.addColorStop(0.6, '#ffffff30')
  g.addColorStop(1, '#fff0')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
})
export function glow(root, c, x, y, z, w, alpha = 0.7) {
  const m = new T.SpriteMaterial({
    map: radial,
    blending: T.AdditiveBlending,
    transparent: true,
    color: c,
    opacity: alpha,
    depthWrite: false,
  })
  let s = put(root, new T.Sprite(m), x, y, z)
  s.scale.setScalar(w)
  return s
}
const shade = basic('#36112b', { map: radial, transparent: true, opacity: 0.63, depthWrite: false })
export const shadow = (root, x, y, z, w, d) => plane(root, shade, x, y + 0.018, z, w, d)
export function sky(root, tex) {
  tex.colorSpace = T.SRGBColorSpace
  const m = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { sky: { value: tex } },
    vertexShader:
      'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `${panorama}
 uniform sampler2D sky;
 varying vec3 d;
 void main(){
  vec3 v=normalize(d);
  vec3 col=panorama(sky,v,vec3(.342,.42,.615));
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
 }`,
  })
  const b = mesh(root, new T.SphereGeometry(190, 32, 24), m, 0, 0, 0)
  b.castShadow = b.receiveShadow = false
  b.renderOrder = -20
  b.frustumCulled = false
  return b
}
