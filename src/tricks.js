import { clamp, TAU } from './sim.js'
import { advanceLeap, clearLeap, leapWindow, startLeap } from './leap.js'

// Reserve the last part of every air for spotting the landing. Time slots
// are assigned as the buttons are tapped so the HUD never promises a trick
// which the guide would need to interrupt at the coping.
export function resetAir(p) {
  p.line = []
  p.started = 0
  p.flipStart = null
  p.airFlips = 0
  p.landedLine = ''
}
export function timeLeft(p) {
  return p.duration - Math.max(p.flight, p.line.at(-1)?.end || 0)
}
function add(p, kind) {
  const start = Math.max(p.flight, p.line.at(-1)?.end || 0)
  const left = p.duration - start
  if (kind === 'flip' ? left <= 0.34 : left < leapWindow) return
  const duration =
    kind === 'flip'
      ? clamp(left * 0.56, 0.28, p.line.length ? 0.45 : 0.62)
      : Math.min(left - 0.08, p.line.length ? 0.65 : 0.79)
  p.line.push({ kind, start, end: start + duration, duration })
}

// A held button is a single request. Each new press can chain another
// move, even if the last one hasn't finished yet.
export function trickInput(p, i) {
  const tap = i.jump && !p.wasFlip ? 'flip' : i.attack && !p.wasLeap ? 'leap' : ''
  p.wasFlip = !!i.jump
  p.wasLeap = !!i.attack
  if (p.flight) {
    if (tap) add(p, tap)
  } else if (tap) {
    p.bufferedTrick = tap
    p.flipBuffer = 0.28
  }
}
export function playAir(game) {
  const p = game.p,
    t = p.flight
  if (p.flipBuffer > 0) {
    add(p, p.bufferedTrick)
    p.flipBuffer = 0
  }
  const next = p.line[p.started]
  if (next && t >= next.start) {
    p.started++
    clearLeap(p)
    if (next.kind === 'flip') {
      p.flipStart = next.start
      p.flipDuration = next.duration
      p.airFlips++
      game.send('flip')
    } else {
      startLeap(game, next.duration + 0.08)
    }
  }
  const current = p.line[p.started - 1]
  if (!current) return
  const elapsed = t - current.start
  if (current.kind === 'flip') {
    const u = clamp(elapsed / current.duration, 0, 1)
    p.spin = TAU * (p.airFlips - 1 + u * u * (3 - 2 * u))
  } else {
    p.spin = TAU * p.airFlips
    advanceLeap(game, Math.max(0, elapsed - p.leap * p.leapDuration))
  }
}
export function trickName(p, count = p.line.length) {
  if (!count) return ''
  if (count === 1) return p.line[0].kind === 'flip' ? 'Air flip' : 'Cat Leap'
  const names = []
  for (let i = 0; i < count;) {
    const move = p.line[i].kind
    let end = i + 1
    while (end < count && p.line[end].kind === move) end++
    const run = end - i
    names.push(
      (run === 1 ? '' : run === 2 ? 'Double ' : run === 3 ? 'Triple ' : run + '× ') +
        (move === 'flip' ? 'Flip' : 'Cat Leap'),
    )
    i = end
  }
  return names.join(' + ')
}
export function scoreAir(game) {
  const p = game.p
  clearLeap(p)
  p.flips += p.airFlips
  p.leaps += p.started - p.airFlips
  if (p.airFlips) p.landedFlip = 0.81
  if (p.started > p.airFlips) p.landedLeap = 0.83
  if (p.started > 1) {
    p.bestCombo = Math.max(p.bestCombo, p.started)
    p.landedLine = trickName(p, p.started)
    p.landedFlip = 1.18
    game.send('combo', p.started)
  }
}
