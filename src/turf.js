import * as T from 'three'
import { finish } from './materials.js'

// Ground and blades share the same world-space mower pass. Keeping the
// pattern independent of texture coordinates prevents seams between tiles.
const mow = `
float passTone(vec2 p) {
  float tracks = cos(1.142 * p.x + .04*sin(8.*p.y)+.021*sin(17.*p.y));
  float variation = sin(p.x*1.46+p.y*.72)*sin(p.y*1.33-p.x*.86);
  return (.795 + .355*smoothstep(-.23,.23,tracks)) * (1.+.048*variation);
}
`
export function lawnMaterial() {
  const m = finish.lawn.clone()
  m.color.setRGB(0.58, 0.72, 0.51)
  m.normalScale.setScalar(0.32)
  m.aoMapIntensity = 0.57
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 turfXZ;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    turfXZ=(modelMatrix*vec4(position,1.)).xz;
  `,
      )
    s.fragmentShader =
      mow +
      'varying vec2 turfXZ;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
    #include <map_fragment>
    vec2 edge=vec2(19.,12.)-abs(abs(turfXZ-vec2(58.5,45.))-vec2(26.,19.));
    float rim=smoothstep(.0,.13,min(edge.x,edge.y));
    diffuseColor.rgb*=passTone(turfXZ)*mix(vec3(.58,.47,.36),vec3(1.),rim);
  `,
      )
  }
  return m
}

// One stratified 2 m patch is reused for the visible foreground. Prefixes
// are distributed over the entire patch so lower settings stay even.
export function bladePatch() {
  let seed = 4597
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const pos = [],
    normals = [],
    colors = []
  for (let layer = 0; layer < 8; layer++) {
    for (let row = 0; row < 24; row++)
      for (let col = 0; col < 24; col++) {
        const x = (col + rand()) / 12 - 1,
          z = (row + rand()) / 12 - 1
        const h = 0.036 + rand() * 0.048
        const theta = rand() * Math.PI,
          dx = Math.sin(theta),
          dz = Math.cos(theta)
        const half = 0.0042 + 0.0062 * rand(),
          lean = (rand() - 0.5) * 0.057
        const warm = rand(),
          shade = 0.65 + rand() * 0.6
        pos.push(
          x - dx * half,
          0,
          z - dz * half,
          x + dx * half,
          0,
          z + dz * half,
          x + lean * dz,
          h,
          z - lean * dx,
        )
        for (const tip of [false, false, true]) {
          const f = (tip ? 1.06 : 0.48) * shade
          colors.push(
            (0.092 + 0.075 * warm) * f,
            (0.244 + 0.083 * warm) * f,
            (0.029 + 0.016 * warm) * f,
          )
          normals.push(0.2 * dx, 0.969, 0.2 * dz)
        }
      }
  }
  const geo = new T.BufferGeometry()
  for (const [key, data] of [
    ['position', pos],
    ['normal', normals],
    ['color', colors],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(data, 3))
  return geo
}

export function turf(beds, tiles, game, camera) {
  const geo = bladePatch()
  const mat = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
  const breeze = { value: 0 },
    range = { value: 6 }
  mat.onBeforeCompile = (s) => {
    s.uniforms.breeze = breeze
    s.uniforms.reach = range
    s.vertexShader =
      mow +
      'uniform float breeze,reach;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    vec2 xz=(modelMatrix*instanceMatrix*vec4(position,1.)).xz;
    float w=distance(xz,cameraPosition.xz)/reach;
    float fade=1.-smoothstep(.52,1.,w);
    transformed.y*=fade;
    transformed.x+=transformed.y*(.17*sin(xz.x*2.+xz.y*3.1+breeze)+.14);
    vColor.rgb*=passTone(xz);
   `,
      )
    // The bright side of every blade faces up, regardless of winding.
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      `
    #include <normal_fragment_begin>
    normal*=faceDirection;
   `,
    )
  }
  const blades = new T.InstancedMesh(geo, mat, 112)
  blades.instanceMatrix.setUsage(T.DynamicDrawUsage)
  blades.receiveShadow = true
  blades.castShadow = false
  blades.frustumCulled = false
  beds.add(blades)
  const matrix = new T.Matrix4(),
    direction = new T.Vector3()
  let last = ''
  return () => {
    if (!beds.visible) return
    const fast = game.quality === 'Fast',
      high = game.quality === 'High'
    const r = (range.value = fast ? 4.9 : high ? 8.1 : 6.4)
    const cam = camera.position
    const x = cam.x - beds.position.x,
      z = cam.z - beds.position.z
    // All four lawns are coplanar. At rooftop height the texture alone
    // resolves the cut. No per-blade simulation or per-frame buffer rebuild.
    blades.visible = game.p.y < 6 && Math.abs(x) < 54 && Math.abs(z) < 40
    if (!blades.visible) return
    breeze.value = game.time * 1.94
    camera.getWorldDirection(direction)
    const key =
      Math.round(x * 4) +
      '/' +
      Math.round(z * 4) +
      '/' +
      Math.round(direction.x * 8) +
      '/' +
      Math.round(direction.z * 8) +
      '/' +
      r
    if (last === key) return
    last = key
    geo.setDrawRange(0, 3 * 24 * 24 * (fast ? 2 : high ? 6 : 4))
    let count = 0
    for (const [tx, tz] of tiles) {
      const dx = tx - x,
        dz = tz - z
      const dot = dx * direction.x + dz * direction.z
      if (dx * dx + dz * dz > (r + 1.73) ** 2 || dot < -2.1) continue
      const width = 3.3 + Math.max(0, dot) * camera.aspect * 0.79
      if (Math.abs(dx * direction.z - dz * direction.x) > width) continue
      matrix.makeRotationY(Math.PI * 0.5 * (Math.floor(tx * 23 + tz * 31) % 4))
      matrix.setPosition(tx, 0.194, tz)
      blades.setMatrixAt(count++, matrix)
    }
    blades.count = count
    blades.instanceMatrix.needsUpdate = true
  }
}
