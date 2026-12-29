import { trail } from './trail.js'
import { tubePoint } from './layout.js'
import { icon } from './icons.js'
import { dist, angle, TAU, clamp } from './sim.js'
export const $ = (selector) => document.querySelector(selector)
const set = (s, v) => {
  let el = $(s)
  if (el._last !== v) {
    el._last = v
    el.innerHTML = v
  }
}
const map = $('#map canvas').getContext('2d')
function minimap(game) {
  const p = game.p,
    c = map
  c.fillStyle = game.id ? '#456387' : '#c3a37f'
  c.fillRect(0, 0, 320, 320)
  c.save()
  c.translate(160 - p.x * 9, 160 - p.z * 9)
  function box(r, fill, stroke = '#68514a') {
    let { x, z, w, d } = r
    c.fillStyle = fill
    c.strokeStyle = stroke
    c.lineWidth = 3
    c.fillRect((x - w / 2) * 9, (z - d / 2) * 9, w * 9, d * 9)
    c.strokeRect((x - w / 2) * 9, (z - d / 2) * 9, w * 9, d * 9)
  }
  function dot(r, s, col) {
    c.fillStyle = col
    c.beginPath()
    c.arc(r.x * 9, r.z * 9, s, 0, TAU)
    c.fill()
    c.strokeStyle = '#302238'
    c.lineWidth = 3
    c.stroke()
  }
  if (!game.id) {
    c.beginPath()
    for (let t = 0; t <= 1.001; t += 0.025) {
      const q = tubePoint(t)
      c.lineTo(q.x * 9, q.z * 9)
    }
    c.strokeStyle = '#67ccdc'
    c.lineWidth = 17
    c.stroke()
  }
  for (let r of game.roofs) {
    if (!game.id) {
      box(r, '#edd6a4')
      continue
    }
    const rows = (r.rows ??= Array.from({ length: r.d * 3 + 1 }, (_, i) => {
      const z = r.z + r.d / 2 - i / 3
      return { ...trail(r, z), z }
    }))
    c.beginPath()
    for (let row of rows) c.lineTo(row.left * 9, row.z * 9)
    for (let j = rows.length - 1; j >= 0; j--) c.lineTo(rows[j].right * 9, rows[j].z * 9)
    c.closePath()
    c.fillStyle = '#92be83'
    c.fill()
    c.lineWidth = 3
    c.strokeStyle = '#40424d'
    c.stroke()
    c.beginPath()
    for (let row of rows) c.lineTo(row.center * 9, row.z * 9)
    c.strokeStyle = '#f2d6a5'
    c.lineWidth = 18
    c.stroke()
  }
  for (let r of game.decks) box(r, '#c2915b')
  for (let r of game.pads) dot(r, r.w * 4.5, '#81d5d6')
  for (let r of game.props) box(r, game.id ? '#6c6992' : '#bc895f')
  box({ x: 0, z: -12, w: 3, d: 12 }, '#c38b5d')
  for (let j = 0; j < 13; j++) {
    c.fillStyle = '#765941'
    c.fillRect(-13, -157 + j * 8, 26, 2)
  }
  for (let f of game.items) if (!f.taken) dot(f, 8, '#ffae00')
  if (game.boss.hp) dot(game.boss, 11, '#ce3342')
  dot(game.portal, 10, '#47e4ff')
  c.restore()
  c.save()
  c.translate(160, 160)
  c.rotate(p.yaw)
  c.fillStyle = '#fffbed'
  c.strokeStyle = '#271b2b'
  c.lineWidth = 4
  c.beginPath()
  c.moveTo(0, -19)
  c.lineTo(14, 14)
  c.lineTo(0, 9)
  c.lineTo(-14, 14)
  c.closePath()
  c.fill()
  c.stroke()
  c.restore()
}
const bearings = Array.from({ length: 24 }, (_, i) => {
  const el = document.createElement('span')
  el.innerText = i % 6 ? '' : 'NESW'[i / 6]
  $('#bearing').append(el)
  return el
})
export function hud(game, view, mode) {
  const { p, boss: b, info } = game,
    target = game.target
  set(
    '#hearts',
    Array.from({ length: 3 }, (_, i) =>
      i < p.hp ? icon('heart') : '<span style="color:#3b3041">' + icon('heart') + '</span>',
    ).join(''),
  )
  $('#energy div').style.transform = 'scaleX(' + p.stamina + ')'
  set('#objective', info.title)
  let task =
    game.count === game.items.length
      ? b.hp
        ? 'Defeat ' + info.boss
        : 'Enter the portal'
      : icon('fish') + 'Collect time fish &nbsp; ' + game.count + ' / ' + game.items.length
  if (!game.id && game.count === 4 && p.z > -63) task = 'Ride the launch tube'
  if (game.id && game.count === 4 && p.z > -52) task = 'Jump across the crystals'
  set('#counter', task)
  for (let i = 0; i < 24; i++) bearings[i].style.left = 50 + angle((i * TAU) / 24 - view.yaw) * 46 + '%'
  let a = angle(Math.atan2(target.x - p.x, p.z - target.z) - view.yaw)
  $('#waypoint').style.left = clamp(50 + a * 46, 3, 97) + '%'
  set(
    '#waypoint label',
    (a < -1 ? '◂ ' : '') + Math.round(dist(p, target)) + ' m' + (a > 1 ? ' ▸' : ''),
  )
  let moves = p.riding
    ? ['Drive', 'Jump', 'Turbo', 'Exit cart']
    : ['Move', 'Jump', 'Pounce', 'Sprint', 'Meow']
  const keys = mode === 'Gamepad' ? ['L', 'A', 'X', 'RT', 'B'] : ['WASD', 'Space', 'F', 'Shift', 'M']
  if (p.riding) keys[2] = mode === 'Gamepad' ? 'RT' : 'Shift'
  if (p.riding) keys[3] = mode === 'Gamepad' ? 'Y' : 'E'
  set('#moves', moves.map((n, i) => '<div>' + n + ' <kbd>' + keys[i] + '</kbd></div>').join(''))
  $('#act [data-action=use]').hidden = !game.interact
  $('#act [data-action=attack]').hidden = p.riding
  set(
    '#context',
    game.interact && !p.riding
      ? '<kbd>' + (mode === 'Gamepad' ? 'Y' : mode === 'Touch' ? '▶' : 'E') + '</kbd>' + game.interact
      : '',
  )
  let text =
    b.phase === 'open'
      ? 'Pounce now!'
      : b.phase === 'strike'
        ? 'Dodge!'
        : game.id
          ? 'Move out of the beam'
          : 'Jump the shockwave'
  if (b.phase === 'warn' && b.chain > 1) text += ' × ' + b.chain
  if (b.phase === 'open' && dist(p, b) > 5) text = 'Close in!'
  set(
    '#boss',
    b.hp && game.count === game.items.length && b.phase !== 'wait'
      ? '<b>' + info.boss + ' </b>' + icon('heart').repeat(b.hp) + '<br>' + text
      : '',
  )
  if (mode !== 'Touch') minimap(game)
}
