import * as T from 'three'

// Reuse the active skin, bones and fitted headgear. One small asynchronous
// readback per outfit, never a second continuously rendered scene.
export function portrait({ renderer, scene, game }, actor) {
  const badge = document.querySelector('#badge')
  const portrait = document.createElement('canvas')
  portrait.width = portrait.height = 160
  portrait.style.cssText = 'width:100%;height:100%;border-radius:50%;transform:scaleY(-1)'
  badge.replaceChildren(portrait)
  const studio = new T.Scene(),
    key = new T.DirectionalLight(0xffe0af, 2.65)
  studio.add(new T.HemisphereLight(0xe3f6ff, 0xffd1a1, 1.96), key)
  studio.environment = scene.environment
  studio.environmentIntensity = 0.87
  studio.background = new T.Color('#287f94')
  const camera = new T.PerspectiveCamera(32, 1, 0.05, 4)
  const target = new T.WebGLRenderTarget(160, 160, { colorSpace: T.SRGBColorSpace })
  const head = actor.getObjectByName('head')
  let version = 0,
    last = ''
  return () => {
    const { p, profile: q } = game
    const code = q.coat + 8 * q.scarf + 64 * (p.riding ? q.helmet : q.cap + 8)
    if (last === code || p.skating) return
    last = code
    const idx = ++version,
      parent = actor.parent
    studio.add(actor)
    const focus = head.localToWorld(new T.Vector3(0, 0.024, -0.16))
    const aim = p.yaw + 0.28
    camera.position.set(1.14 * Math.sin(aim), 0.092, -1.14 * Math.cos(aim)).add(focus)
    camera.lookAt(focus)
    key.position.set(Math.sin(aim + 1), 1, -Math.cos(aim + 1))
    const previous = renderer.getRenderTarget(),
      shadow = renderer.shadowMap.needsUpdate
    renderer.shadowMap.needsUpdate = false
    renderer.setRenderTarget(target)
    renderer.render(studio, camera)
    renderer.setRenderTarget(previous)
    renderer.shadowMap.needsUpdate = shadow
    parent.add(actor)
    const bytes = new Uint8Array(160 * 160 * 4)
    return renderer.readRenderTargetPixelsAsync(target, 0, 0, 160, 160, bytes).then(() => {
      if (idx === version)
        portrait
          .getContext('2d')
          .putImageData(new ImageData(new Uint8ClampedArray(bytes.buffer), 160), 0, 0)
    })
  }
}
