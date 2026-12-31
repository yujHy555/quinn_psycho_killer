import { clamp, STEP } from './sim.js'

// The cart keeps its launch trajectory. Only the pose changes, and the
// rider must be seated again before the tyres meet the wood.
export const leapWindow = 0.48
export function launchSpeed(p, ramp) {
  const v = p.vx * ramp.dx + p.vz * ramp.dz
  return clamp(((v * ramp.rise) / ramp.len) * 1.63, 1, 12.5)
}

export function clearLeap(p) {
  p.leap = p.leapBuffer = p.leapDuration = 0
  p.rampAir = false
}

export function startLeap(game, remaining) {
  const p = game.p
  if (p.leapDuration || remaining < leapWindow) return
  p.leapDuration = Math.min(1.04, remaining - 0.08)
  p.leapBuffer = 0
  game.send('leap')
}
export function advanceLeap(game, dt) {
  const p = game.p
  if (!p.leapDuration || p.leap >= 1) return
  const before = p.leap
  p.leap = Math.min(1, p.leap + dt / p.leapDuration)
  if (before < 0.9 && p.leap >= 0.9) game.send('catch')
}
export function finishLeap(p) {
  if (p.leap === 1) {
    p.leaps++
    p.landedLeap = 0.83
  }
  clearLeap(p)
}

// On street ramps, X continues to drift on the road. A fresh press on
// the lip or after takeoff cues a trick. Free jumps keep their usual twist.
export function streetLeap(game, i) {
  const p = game.p
  if (!p.riding) return
  if (p.grounded) {
    if (p.rampAir) finishLeap(p)
    if (p.floor.kind === 'ramp' && i.attack) p.leapBuffer = 0.19
  } else if (p.rampAir) {
    // Conservative time until dropping back to the height of the lip.
    if (i.attack || p.leapBuffer > 0) startLeap(game, p.vy / 9)
    advanceLeap(game, STEP)
  }
}

function ease(x) {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}
export function stretch(t) {
  return ease((Math.min(t, 1 - t) - 0.16) / 0.21)
}
export function level(t) {
  return ease(Math.min(t, 1 - t) / 0.29)
}
export function height(t) {
  const u = clamp((t - 0.08) / 0.82, 0, 1)
  return 4 * u * (1 - u)
}
