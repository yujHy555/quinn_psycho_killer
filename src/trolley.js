import * as T from 'three'
import { group, put, mesh, ring, box, cyl, stick, bake, shadow, ball, V } from './art.js'
import { clamp, mix, damp, angle } from './sim.js'
// Polished nickel. A cheap analytic sky and ground reflection supplements
// direct specular lighting without sampling a new cube map on every turn.
function nickel() {
  const mat = new T.MeshStandardMaterial({ color: 0xb3c5ca, metalness: 0.78, roughness: 0.23 })
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    vec3 eye=normalize(vViewPosition);
    vec3 ref=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
    float h=ref.y;
    vec3 env=mix(vec3(.18,.125,.096),vec3(.7,.58,.39),smoothstep(-1.,-.21,h));
    env=mix(env,vec3(.033,.051,.081),smoothstep(-.29,-.09,h));
    env=mix(env,vec3(1.35,1.35,1.27),smoothstep(.025,.115,h));
    env=mix(env,vec3(.095,.183,.32),smoothstep(.12,.81,h));
    env+=vec3(.82,.78,.71)*pow(max(0.,dot(ref,normalize(vec3(.4,.6,-.65)))),18.);
    float rim=pow(1.-max(0.,dot(normal,eye)),3.);
    outgoingLight=outgoingLight*.76+env*(.71+rim*.18);
    outgoingLight*=smoothstep(-.08,.35,dot(normal,eye));
    #include <opaque_fragment>`,
    )
  }
  return mat
}
// Bent steel tubes keep straight runs straight, rounding just the corners.
function bent(g, mat, radius, coords, bend = 0.055, sides = 8) {
  const path = new T.CurvePath(),
    points = coords.map((p) => V(...p))
  let start = points[0]
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i]
    const a = p.clone().lerp(points[i - 1], Math.min(0.47, bend / p.distanceTo(points[i - 1])))
    const b = p.clone().lerp(points[i + 1], Math.min(0.47, bend / p.distanceTo(points[i + 1])))
    path.add(new T.LineCurve3(start, a))
    path.add(new T.QuadraticBezierCurve3(a, p, b))
    start = b
  }
  path.add(new T.LineCurve3(start, points.at(-1)))
  return mesh(
    g,
    new T.TubeGeometry(path, Math.max(10, Math.ceil(path.getLength() / 0.029)), radius, sides),
    mat,
    0,
    0,
    0,
  )
}
export function trolley(scene) {
  const frame = group(scene),
    g = group(frame),
    steel = nickel()
  const rubber = new T.MeshStandardMaterial({ color: '#27242a', roughness: 0.77 })
  const blue = new T.MeshStandardMaterial({ color: '#192d4f', roughness: 0.35 })
  const white = new T.MeshStandardMaterial({ color: '#f7eee0', roughness: 0.34 })
  const axle = (g, m, x, y, z, r, l, n = 16) => {
    const o = cyl(g, m, x, y, z, r, l, r, n)
    o.rotation.z = Math.PI / 2
    return o
  }
  const rod = (a, b, r = 0.007, n = 5) => stick(g, steel, V(...a), V(...b), r, r, n)
  const yWheel = 0.121,
    casters = []
  // Four separate forks, each with a bearing, offset axle, tyre, hub and locknut.
  for (let side of [-1, 1])
    for (let end of [-1, 1]) {
      const x = side * (end < 0 ? 0.386 : 0.548),
        z = end < 0 ? -0.636 : 0.693
      let pivot = group(frame, x, 0, z),
        fork = group(pivot)
      const wheel = group(pivot, 0, yWheel, 0.055)
      axle(wheel, rubber, 0, 0, 0, 0.116, 0.066, 24)
      for (let side of [-1, 1]) {
        let tyre = ring(wheel, rubber, side * 0.023, 0, 0, 0.104, 0.017, 24)
        tyre.rotation.y = Math.PI * 0.5
        axle(wheel, blue, side * 0.034, 0, 0, 0.071, 0.009, 20)
        axle(wheel, steel, side * 0.038, 0, 0, 0.059, 0.009)
        for (let i = 0; i < 5; i++) {
          const a = i * Math.PI * 0.4
          axle(wheel, rubber, side * 0.043, 0.039 * Math.cos(a), 0.039 * Math.sin(a), 0.008, 0.003, 7)
        }
        const piece = box(fork, steel, side * 0.052, 0.207, 0.027, 0.016, 0.184, 0.091)
        piece.rotation.x = -0.315
        axle(fork, steel, side * 0.052, yWheel, 0.055, 0.044, 0.016)
        axle(fork, blue, side * 0.063, yWheel, 0.055, 0.022, 0.011)
        axle(fork, steel, side * 0.071, yWheel, 0.055, 0.016, 0.013, 6)
      }
      cyl(fork, steel, 0, 0.298, 0, 0.088, 0.044)
      cyl(fork, rubber, 0, 0.327, 0, 0.078, 0.014)
      cyl(fork, steel, 0, 0.346, 0, 0.074, 0.026)
      bake(wheel)
      bake(fork)
      casters.push({ pivot, wheel, end })
      shadow(frame, x, 0.006, z, 0.38, 0.48)
    }
  // U-shaped lower rails, swept rear uprights and cantilevered braces.
  bent(
    g,
    steel,
    0.032,
    [
      [-0.548, 0.38, 0.72],
      [-0.37, 0.38, -0.776],
      [0.37, 0.38, -0.776],
      [0.548, 0.38, 0.72],
    ],
    0.14,
    10,
  )
  for (const s of [-1, 1]) {
    bent(
      g,
      steel,
      0.032,
      [
        [s * 0.548, 0.38, 0.72],
        [s * 0.52, 0.987, 0.664],
        [s * 0.448, 0.987, -0.356],
      ],
      0.145,
      10,
    )
    bent(
      g,
      steel,
      0.013,
      [
        [s * 0.418, 0.42, -0.389],
        [s * 0.441, 0.42, -0.212],
        [s * 0.48, 0.947, 0.234],
        [s * 0.502, 0.947, 0.404],
      ],
      0.051,
    )
    cyl(g, steel, s * 0.548, 0.375, 0.718, 0.042, 0.077)
    rod([s * 0.483, 0.994, -0.379], [s * 0.511, 0.994, 0.576], 0.016)
  }
  rod([-0.455, 0.989, -0.29], [0.455, 0.989, -0.29], 0.025)
  rod([-0.496, 0.989, 0.465], [0.496, 0.989, 0.465], 0.025)
  // Side walls narrow toward the nose and have a pronounced rake at the back.
  const sidePt = (s, u, t) => [
    s * (0.416 + 0.104 * u + 0.028 * t),
    1.039 + 0.056 * (1 - u) + t * (0.912 + 0.167 * u),
    mix(-0.952 - 0.023 * t, 0.588 + 0.297 * t, u),
  ]
  for (let layer of [0, 0.097, 0.395, 0.717, 0.972, 1]) {
    let a = sidePt(-1, 1, layer),
      b = sidePt(-1, 0, layer),
      c = sidePt(1, 0, layer),
      d = sidePt(1, 1, layer)
    bent(g, steel, layer === 1 ? 0.016 : 0.009, [a, b, c, d], 0.071, 6)
    if (layer !== 0.972) rod(a, d, 0.009)
  }
  for (let i = 0; i <= 20; i++) {
    const u = (i + 0.47) / 21.94
    let a = sidePt(-1, u, 0),
      b = sidePt(1, u, 0)
    rod(a, b, 0.006, 5)
    for (let s of [-1, 1]) rod(sidePt(s, u, 0), sidePt(s, u, 1), i % 5 === 0 ? 0.009 : 0.0065)
  }
  for (let i = 0; i < 13; i++) {
    const u = (i + 1) / 14
    for (let v of [0, 1]) {
      const pin = (t) => sidePt(-1, v, t).map((a, k) => mix(a, sidePt(1, v, t)[k], u))
      rod(pin(0), pin(1), 0.0065)
    }
    const a = sidePt(1, 0, 0),
      b = sidePt(1, 1, 0)
    rod([a[0] * (2 * u - 1), a[1] - 0.012, a[2]], [b[0] * (2 * u - 1), b[1] - 0.012, b[2]], 0.007)
  }
  for (let s of [-1, 1]) {
    rod(sidePt(s, 0, 0.08), sidePt(s, 0, 1), 0.014, 8)
    bent(
      g,
      steel,
      0.022,
      [
        [s * 0.52, 1.022, 0.578],
        [s * 0.553, 2.223, 0.905],
        [s * 0.558, 2.263, 1.08],
      ],
      0.092,
      9,
    )
    bent(g, steel, 0.011, [
      [s * 0.521, 1.149, 0.584],
      [s * 0.536, 1.98, 0.8],
      [s * 0.535, 2.117, 0.82],
      [s * 0.535, 2.125, 0.921],
    ])
    axle(g, steel, s * 0.558, 2.132, 0.885, 0.039, 0.052)
    axle(g, blue, s * 0.581, 2.132, 0.885, 0.021, 0.026)
    cyl(g, blue, s * 0.555, 2.256, 1.078, 0.062, 0.238, 0.062, 16).rotation.x = 1.42
    ball(g, blue, s * 0.555, 2.274, 1.19, 0.063, 0.061, 0.058, 2)
    axle(g, blue, s * 0.486, 2.262, 1.119, 0.058, 0.104)
    axle(g, steel, s * 0.43, 2.262, 1.119, 0.048, 0.017)
    axle(g, steel, s * 0.606, 2.256, 1.078, 0.026, 0.015, 6)
  }
  axle(g, white, 0, 2.262, 1.119, 0.045, 0.91, 24)
  bake(g)
  shadow(frame, 0, 0.002, 0, 1.78, 2.49)
  frame.name = 'Shopping cart'
  frame.traverse((o) => (o.userData.vehicle = true))
  let lastYaw = 0
  return (cart, p, dt) => {
    const { x, y, z, yaw } = cart
    frame.position.set(x, y, z)
    const turn = p.riding ? angle(yaw - lastYaw) : 0
    frame.rotation.y = -yaw
    frame.rotation.z = damp(frame.rotation.z, clamp(-turn * 0.57, -0.045, 0.045), 10, dt)
    for (let { wheel, pivot, end } of casters) {
      if (!p.riding) continue
      if (p.grounded) wheel.rotation.x -= (dt * p.speed * Math.sign(p.drive)) / 0.121
      let target = (p.drive < 0 ? Math.PI : 0) + (end < 0 ? clamp(-turn * 18, -0.57, 0.57) : 0)
      pivot.rotation.y += angle(target - pivot.rotation.y) * (1 - Math.exp(-12 * dt))
    }
    lastYaw = yaw
  }
}
