import { timeLeft, trickName } from './tricks.js'
import './style.css'
import { leapWindow, launchSpeed } from './leap.js'
import { coffeeCue, ra } from './coffeeStop.js'
import { hillX, pipe, bounds, atMouth, yaleStop } from './hill.js'
import { FrameMeter, LiveFPS } from './meter.js'
import { asset } from './asset.js'
import { parts, extras, equip, cost } from './workshop.js'
import { Input, controls } from './input.js'
import { AudioEngine } from './audio.js'
import { icon } from './icons.js'
import { View } from './view.js'
import { STEP, clamp, angle, dist } from './sim.js'
import { Game, defaults } from './drive.js'
import { X, Z, atRamp, street, columns, rows, viaduct } from './layout.js'
const $ = (s) => document.querySelector(s),
  panel = $('#panel'),
  tools = $('#tools'),
  hud = $('#hud')
const load = (k) => {
  try {
    return JSON.parse(localStorage.getItem('braam4:' + k))
  } catch {}
}
const save = (k, v) => {
  try {
    localStorage.setItem('braam4:' + k, JSON.stringify(v))
  } catch {}
}
const meter = new FrameMeter($('#bench'))
const liveFPS = new LiveFPS(document.querySelector('#fps b'))
document.addEventListener('visibilitychange', () => {
  meter.last = 0
  liveFPS.reset()
})
document.addEventListener('keydown', (e) => {
  if (e.code !== 'F3' || page !== 'drive' || e.repeat) return
  e.preventDefault()
  if (meter.el.hidden) meter.start()
  else meter.stop()
})
const settings = {
  sound: true,
  volume: 50,
  ambience: 75,
  lights: 'Auto',
  quality: 'High',
  steering: 'Sport',
  zoom: 2,
  ...load('settings'),
}
// Upgrade old defaults once. Subsequent explicit choices remain sticky.
if (!settings.summitDefaults)
  Object.assign(settings, { quality: 'High', zoom: 2, summitDefaults: true })
let page = 'loading',
  view,
  dirty = true,
  last = performance.now(),
  carry = 0,
  mark = null
const sound = new AudioEngine(settings)
const game = new Game((k, v) => {
  if (k === 'sparks' || (k === 'crash' && game.p.riding))
    view?.fx?.burst(k === 'sparks' ? Math.ceil(45 + 117 * v) : 52, false)
  if (k === 'fish') save('parts', game.profile)
  if (k === 'mount') view.yaw = game.p.yaw
  sound.play(k, v)
}, load('parts'))
const input = new Input({
  wake: () => sound.enable(),
  mode: (m) => {
    document.body.classList.toggle('touch', m === 'Touch')
    dirty = true
  },
  playing: () => page === 'drive',
  pause: () => open('pause'),
  center: () => {
    view.yaw = game.p.yaw
    view.pitch = 0.259
  },
  orbit: (a, b) => view.orbit(a, b),
  zoom: (d) => {
    view.zoom = clamp(view.zoom + Math.sign(d), 0, 2)
  },
  nav: (k) => {
    if (page === 'loading') return
    if (k === 'map') return open(page === 'map' ? origin : 'map')
    if (['pause', 'back'].includes(k))
      return open(page === 'pause' || page === 'title' ? 'drive' : origin)
    if (k === 'shop') return open(page === 'shop' ? origin : 'shop')
    const buttons = [...panel.querySelectorAll('button:not(:disabled)')]
    let n = buttons.indexOf(document.activeElement)
    if (k === 'jump' || k === 'accept') return (buttons[n] || buttons[0])?.click()
    if (['left', 'right', 'up', 'down'].includes(k))
      buttons[
        n < 0 ? 0 : (n + (['left', 'up'].includes(k) ? -1 : 1) + buttons.length) % buttons.length
      ]?.focus()
  },
})
document.body.classList.toggle('touch', input.mode === 'Touch')
const btn = (action, t) => '<button data-do="' + action + '">' + t + '</button>'
const tool = (action, n) =>
  '<button class="round" aria-label="' +
  action +
  '" data-do="' +
  action +
  '">' +
  icon(n) +
  '</button>'
function toolbar() {
  tools.innerHTML =
    tool('view', 'expand') +
    tool('map', 'map') +
    tool('sound', settings.sound ? 'sound' : 'mute') +
    tool('pause', 'pause')
}
let origin = 'title',
  fitting = false,
  menuFrame = 0,
  rotatePointer
const prof = game.profile
function workshop(avatar) {
  const cycle = (id) =>
    btn('set-' + id, '<span>' + extras[id][0] + '</span><b>' + extras[id][1 + prof[id]] + ' ›</b>')
  const partsHTML = parts
    .map(([id, title, detail]) => {
      const n = prof[id],
        value = prof.free
          ? n === 5
            ? 'Stock'
            : '＋'
          : n === 5
            ? 'Max'
            : icon('fish') + ' ' + cost(prof, id)
      return (
        '<button data-do="set-' +
        id +
        '" ' +
        (!prof.free && (n === 5 || prof.fish < cost(prof, id)) ? 'disabled' : '') +
        '><div><strong>' +
        title +
        '</strong> <small>' +
        n +
        '/5</small><span>' +
        detail +
        '</span></div><b>' +
        value +
        '</b></button>'
      )
    })
    .join('')
  const meters = [
    ['Top speed', 60 + 4.86 * prof.wheels, 'km/h', 85],
    ['Steering', 100 + 4.7 * prof.steering, '%', 125],
    ['Boost', ((1 / 0.34) * 34) / (34 - 2.1 * prof.boost), 's', 4.36],
    ['Fish range', 1.17 + 0.54 * prof.magnet, 'm', 4],
  ]
  return (
    '<header class="rack">' +
    btn('back', icon('back') + ' Back') +
    '<nav>' +
    btn('shop', 'Cart workshop') +
    btn('cat', 'Customise Quinn') +
    '</nav><strong>' +
    icon('fish') +
    ' ' +
    prof.fish +
    '</strong></header>' +
    '<div class="fitting">' +
    (avatar
      ? '<section class="tray"><h2>Quinn’s gear</h2><div class="choices">' +
        ['coat', 'scarf', 'watch', 'helmet', 'cap'].map(cycle).join('') +
        '</div>' +
        btn('fit', fitting ? 'Show on foot' : 'Show in cart') +
        '</section>'
      : '<section class="tray parts"><h2>Upgrade parts</h2>' +
        partsHTML +
        btn('set-free', 'Free testing <b>' + (prof.free ? 'On' : 'Off') + '</b>') +
        '</section><section class="tray spec"><h2>Performance</h2>' +
        meters
          .map(
            ([label, n, unit, max]) =>
              '<div class="meter">' +
              label +
              '<span>' +
              Number(n.toFixed(2)) +
              ' ' +
              unit +
              '</span><i style="--percent:' +
              (100 * n) / max +
              '%"></i></div>',
          )
          .join('') +
        '<h2>Style</h2><div class="choices">' +
        cycle('grip') +
        cycle('paint') +
        cycle('glow') +
        cycle('flag') +
        '</div></section>') +
    '</div><footer class="dock">' +
    btn('restore', avatar ? 'Original look' : prof.free ? 'Stock cart' : 'Stock style') +
    btn('rotate', 'Rotate ↻') +
    btn(
      'drive',
      game.p.riding ? 'Equip & drive ' + icon('play') : 'Equip & resume ' + icon('play'),
    ) +
    '</footer>'
  )
}
function open(k) {
  const starting = page === 'title' && k === 'drive'
  if (k !== 'drive') meter.stop()
  liveFPS.reset()
  if (k === 'title' || k === 'pause' || k === 'drive') origin = k
  page = k
  hud.hidden = tools.hidden = k !== 'drive' || starting
  panel.hidden = k === 'drive' && !starting
  if (!starting) panel.className = k
  panel.inert = starting
  input.clear()
  dirty = true
  sound.wheels()
  sound.world()
  last = performance.now()
  carry = 0
  toolbar()
  if (!starting) panel.innerHTML = ''
  if (k === 'drive') {
    game.previous = null
    view.frameCost = view.frames = 0
    if (view.first && game.p.riding) view.yaw = game.p.yaw
    return
  }
  if (k === 'shop' || k === 'cat') {
    panel.innerHTML = workshop(k === 'cat')
    menuFrame = -1000
    return
  }
  const play = btn('drive', icon('play') + (k === 'pause' ? ' Resume' : ' Drive'))
  const options =
    btn('shop', icon('settings') + ' Cart workshop') + btn('cat', icon('paw') + ' Customise Quinn')
  const links =
    btn('map', icon('map') + ' City map') +
    btn('options', icon('controls') + ' Controls & settings')
  if (k === 'title') {
    if (game.time > 0) view.first = true
    panel.innerHTML =
      '<div class="home"><img src="' +
      asset('/art/logo.webp') +
      '" alt="Quinn Psycho Killer"><div class="location">Braamfontein　 /　 Joburg</div><nav>' +
      play +
      options +
      '</nav><div class="links">' +
      links +
      '</div></div>'
    return
  }
  if (k === 'pause') {
    panel.innerHTML =
      '<section class="board"><h1>Paused</h1>' +
      play +
      options +
      links +
      '<div class="buttons">' +
      btn('park', 'Park') +
      btn('downhill', 'Downhill') +
      btn('rail', 'Bridge') +
      btn('plaza', 'Square') +
      '</div><div class="buttons">' +
      btn('rooftop', 'Rooftop Run') +
      btn('taxi', 'Taxi roof') +
      btn('coffee', 'Ra Coffee') +
      btn('reset', 'De Korte') +
      '</div>' +
      '<div class="buttons">' +
      btn('hill', 'Wits Hill') +
      btn('skate', 'Skate park') +
      btn('empire', 'Empire descent') +
      btn('gallery', 'Braam Gallery') +
      '</div>' +
      btn('title', 'Main menu') +
      '</section>'
    return
  }
  if (k === 'options') {
    const legend = controls
      .map((row) => '<tr>' + row.map((x) => '<td>' + x + '</td>').join('') + '</tr>')
      .join('')
    panel.innerHTML =
      '<section class="board prefs"><h1>Controls & settings</h1>' +
      '<div class="buttons">' +
      btn('toggle-sound', 'Sound · ' + (settings.sound ? 'On' : 'Off')) +
      btn('volume', 'Volume · ' + settings.volume + '%') +
      btn('ambience', 'City · ' + settings.ambience + '%') +
      btn('quality', 'Graphics · ' + settings.quality) +
      '</div>' +
      '<div class="buttons">' +
      btn('look', 'Camera · ' + ['Near', 'Chase', 'Wide'][view.zoom]) +
      btn(
        'time',
        'Clock · ' +
          [Math.floor(game.clock / 60), Math.floor(game.clock % 60)]
            .map((v) => String(v).padStart(2, '0'))
            .join(':'),
      ) +
      btn('sensitivity', 'Steering · ' + settings.steering) +
      btn('lights', 'Lights · ' + settings.lights) +
      '</div>' +
      btn('benchmark', 'Run 10-second benchmark') +
      (meter.result ? '<div class="summary">' + meter.result + '</div>' : '') +
      '<table><thead><tr><th>Action</th><th>Keyboard</th><th>Gamepad</th><th>Touch</th></tr></thead><tbody>' +
      legend +
      '</tbody></table>' +
      btn('back', icon('back') + ' Back') +
      '</section>'
    return
  }
  if (k === 'map') {
    northMap = game.p.z < -106
    panel.innerHTML =
      '<section class="board atlas"><h1>Braamfontein</h1><canvas id="atlas" width="1320" height="1020"></canvas><div>Tap a street to set a waypoint　·　Gold fish　·　Blue carts</div><div class="buttons">' +
      btn('back', icon('back') + ' Back') +
      btn('clear', 'Clear pin') +
      btn('bridge', 'Mark bridge') +
      btn('northMap', northMap ? 'City centre' : 'Wits & Empire') +
      '</div><a target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></section>'
    const el = $('#atlas')
    map(el, true)
    panel.querySelector('[data-do=northMap]').onclick = (e) => {
      e.stopPropagation()
      northMap = !northMap
      e.currentTarget.textContent = northMap ? 'City centre' : 'Wits & Empire'
      map(el, true)
    }
    el.onclick = (e) => {
      const box = el.getBoundingClientRect()
      if (northMap) {
        const z = clamp(
          (((e.clientY - box.top) / box.height - 0.5) * 636 * el.height) / el.width - 315,
          -542,
          -101,
        )
        mark = { z, x: clamp(((e.clientX - box.left) / box.width - 0.5) * 636 - 107, ...bounds(z)) }
        map(el, true)
        return
      }
      mark = {
        x: clamp(((e.clientX - box.left) / box.width - 0.5) * 310, -134, 129),
        z: clamp(
          (((e.clientY - box.top) / box.height - 0.5) * 310 * el.height) / el.width,
          -99,
          103,
        ),
      }
      map(el, true)
    }
  }
}
function refresh(k) {
  const scroller = panel.querySelector('.fitting,.prefs')
  const y = scroller?.scrollTop || 0
  open(page)
  const el = panel.querySelector('[data-do="' + k + '"]')
  el?.focus({ preventScroll: true })
  const next = panel.querySelector('.fitting,.prefs')
  if (next) next.scrollTop = y
}
function applySettings() {
  game.quality = settings.quality
  game.lights = settings.lights
  game.sensitivity = { Gentle: 0.82, Sport: 1, Quick: 1.17 }[settings.steering]
  view.shadowDue = 0
  view.frameCost = view.frames = 0
  view.scale = { High: 1, Balanced: 0.82, Fast: 0.63 }[settings.quality]
  view.autoScale = 1
  view.zoom = settings.zoom
  view.resize()
  sound.volume()
  save('settings', settings)
}
function action(k) {
  if (k === 'benchmark') {
    open('drive')
    meter.start()
    return
  }
  if (k === 'back') return open(origin)
  if (
    ['park', 'rail', 'plaza', 'downhill', 'hill', 'skate', 'empire', 'gallery', 'coffee'].includes(
      k,
    )
  ) {
    game.visit(k)
    mark = null
    view.first = true
    view.since = 0
    if (k === 'coffee') view.yaw = game.p.yaw
    if (k === 'gallery') game.clock = 1275
    view.pitch = k === 'coffee' ? 0.04 : k === 'gallery' ? 0.092 : k === 'downhill' ? 0.227 : 0.234
    return open('drive')
  }
  if (k === 'taxi') {
    game.taxiRide()
    mark = null
    view.first = true
    view.pitch = 0.29
    view.since = 1.25
    view.yaw = game.p.yaw + 0.67
    open('drive')
    view.yaw = game.p.yaw + 0.67
    return
  }
  if (k === 'rooftop') {
    game.rooftop()
    mark = null
    view.first = true
    view.since = 0
    view.pitch = 0.25
    return open('drive')
  }
  if (k === 'lights') {
    settings.lights = game.lights = { Auto: 'On', On: 'Off', Off: 'Auto' }[settings.lights]
    save('settings', settings)
    if (page === 'options') refresh(k)
    return
  }
  if (k === 'reset') {
    game.reset()
    mark = null
    view.first = true
    view.since = 0
    view.pitch = 0.181
    return open('drive')
  }
  if (k === 'view' || k === 'look') {
    view.zoom = settings.zoom = (view.zoom + 1) % 3
    save('settings', settings)
    if (k === 'look') refresh(k)
    return
  }
  if (k === 'sound' || k === 'toggle-sound') {
    settings.sound = !settings.sound
    sound.volume()
    save('settings', settings)
    if (k === 'sound') return toolbar()
    return refresh(k)
  }
  if (k === 'clear' || k === 'bridge') {
    mark = k === 'clear' ? null : { x: viaduct(236.5), z: 236.5 }
    return k === 'clear' ? refresh(k) : open('drive')
  }
  if (k === 'fit') {
    fitting = !fitting
    return refresh(k)
  }
  if (k === 'rotate') {
    view.rotation += Math.PI * 0.5
    return
  }
  if (k === 'cat') fitting = false
  if (k === 'restore' || k.startsWith('set-')) {
    if (k === 'restore') {
      let keys =
        page === 'cat'
          ? ['cap', 'helmet', 'watch', 'scarf', 'coat']
          : ['flag', 'grip', 'paint', 'glow', ...(prof.free ? parts.map((p) => p[0]) : [])]
      for (let id of keys) prof[id] = defaults[id]
    } else {
      let id = k.slice(4)
      equip(prof, id)
      if (id === 'helmet' || id === 'cap') fitting = id === 'helmet'
    }
    save('parts', prof)
    return refresh(k)
  }
  const cycle = (a, v) => a[(a.indexOf(v) + 1) % a.length]
  if (['time', 'volume', 'ambience', 'quality', 'sensitivity'].includes(k)) {
    if (k === 'time')
      game.clock = cycle(
        [435, 740, 1045, 1275],
        game.clock < 540 ? 435 : game.clock < 900 ? 740 : game.clock < 1140 ? 1045 : 1275,
      )
    if (k === 'quality') settings.quality = cycle(['High', 'Balanced', 'Fast'], settings.quality)
    if (k === 'sensitivity')
      settings.steering = cycle(['Sport', 'Quick', 'Gentle'], settings.steering)
    if (k === 'volume' || k === 'ambience')
      settings[k] = cycle([0, 25, 50, 75, 100], Math.round(settings[k] / 25) * 25)
    applySettings()
    return refresh(k)
  }
  open(k)
}
panel.addEventListener('pointerdown', (e) => {
  if (!['shop', 'cat'].includes(page) || e.target.closest('button,.tray')) return
  rotatePointer = e.clientX
  panel.setPointerCapture(e.pointerId)
})
panel.addEventListener('pointermove', (e) => {
  if (rotatePointer == null || !panel.hasPointerCapture(e.pointerId)) return
  view.rotation += (e.clientX - rotatePointer) * 0.012
  rotatePointer = e.clientX
})
panel.addEventListener('lostpointercapture', () => (rotatePointer = null))

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]')
  if (b) {
    sound.play('click')
    action(b.dataset.do)
  }
})
$('#map').onclick = () => open('map')
$('#hearts').innerHTML = icon('heart').repeat(3)
let northMap = false
function map(canvas, big = false) {
  const c = canvas.getContext('2d'),
    w = canvas.width,
    h = canvas.height,
    p = game.p,
    s = big ? w / (northMap ? 636 : 310) : w / 128
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.fillStyle = '#f8ddb2'
  c.fillRect(0, 0, w, h)
  c.translate(w / 2, h / 2)
  c.scale(s, s)
  if (!big) c.translate(-p.x, -p.z)
  else if (northMap) c.translate(107, 315)
  if (!big || northMap) {
    c.fillStyle = '#afbd7f'
    c.fillRect(-114, -315, 75, 79)
    c.fillStyle = '#a1735d'
    c.fillRect(-169, -298, 26, 46)
    c.fillStyle = '#b67639'
    c.fillRect(pipe.x - 15, pipe.z - 18, 30, 36)
    c.save()
    c.beginPath()
    for (let z = -92; z >= -536; z -= 2) c.lineTo(hillX(z), z)
    c.moveTo(-173, -536)
    c.lineTo(-23, -536)
    c.strokeStyle = '#b28a72'
    c.lineWidth = 19
    c.stroke()
    c.strokeStyle = '#fff0d0'
    c.lineWidth = 15
    c.stroke()
    c.restore()
  }
  c.lineWidth = 1
  c.fillStyle = '#12635c'
  c.fillRect(-ra.halfWidth, ra.front - 7, ra.halfWidth * 2, 7)
  for (let r of game.city.blocks) {
    c.strokeStyle = '#694231'
    c.fillStyle = r.park ? '#afbd7f' : '#c69a76'
    c.fillRect(r.x - r.w / 2, r.z - r.d / 2, r.w, r.d)
    c.strokeRect(r.x - r.w / 2, r.z - r.d / 2, r.w, r.d)
  }
  c.fillStyle = '#b48466'
  for (let r of game.city.buildings) c.fillRect(r.x - r.w / 2, r.z - r.d / 2, r.w, r.d)
  for (let r of game.city.ramps) {
    c.fillStyle = '#875445'
    c.fillRect(r.x - r.w / 2, r.z - r.d / 2, r.w, r.d)
  }
  if (!big && p.z > 44) {
    c.save()
    c.strokeStyle = '#aa795b'
    c.lineWidth = 17
    c.beginPath()
    c.moveTo(-122, 100)
    for (let z = 102; z < 236.5; z += 2) c.lineTo(viaduct(z), z)
    c.lineTo(-114.49, 236.5)
    c.lineTo(-87.94, 469)
    c.stroke()
    c.strokeStyle = '#f9e2bb'
    c.lineWidth = 15
    c.stroke()
    c.restore()
  }
  for (let f of game.items)
    if (!f.taken) {
      c.fillStyle = '#ffc62f'
      c.beginPath()
      c.arc(f.x, f.z, 1.74, 0, 7)
      c.fill()
      c.stroke()
    }
  c.fillStyle = '#83c3d8'
  c.strokeStyle = '#336074'
  c.lineWidth = 0.61
  c.beginPath()
  c.arc(58.5, 45, 5.4, 0, 7)
  c.fill()
  c.stroke()
  for (let cart of game.city.carts)
    if (cart !== game.active || !p.riding) {
      c.fillStyle = '#2780a8'
      c.fillRect(cart.x - 2, cart.z - 2, 4, 4)
    }
  for (let t of game.taxis) {
    c.fillStyle = '#faf9ea'
    c.fillRect(t.x - 1.45, t.z - 1.45, 2.9, 2.9)
  }
  if (big) {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '900 5px "Nunito Sans"'
    const text = (t, x, z, rot = 0) => {
      c.save()
      c.translate(x, z)
      c.rotate(rot)
      c.lineWidth = 2
      c.strokeStyle = '#fff3cf'
      c.strokeText(t, 0, 0)
      c.fillStyle = '#452c2c'
      c.fillText(t, 0, 0)
      c.restore()
    }
    if (northMap) {
      c.font = '900 11px "Nunito Sans"'
      text('Wits University', -222, -275)
      text('Summit Skate Park', 32, -275)
      text('Yale Rd', -170, -173)
      text('Empire Rd', -98, -552)
      text('↓ Braamfontein', -124, -88)
      text('N ↑', 149, -510)
    } else {
      X.forEach((x, i) => text(columns[i], x, 35, -Math.PI / 2))
      Z.forEach((z, i) => text(rows[i], 56, z))
      text('Roof stairs ↑', -79, -14)
      text('Ra Coffee', 0, -108)
      text('Fountain Square', 58.5, 68)
      text('↓  Nelson Mandela Bridge', -106, 111)
      text('N ↑', 142, -109)
      text('↑ Wits & Empire', -121, -107)
    }
  }
  function pin(o, col) {
    if (o.z > 103 && big) o = { x: -122, z: 103 }
    c.fillStyle = col
    c.strokeStyle = '#fff6d5'
    c.lineWidth = 1.6
    c.beginPath()
    c.arc(o.x, o.z, 3.34, 0, 7)
    c.fill()
    c.stroke()
  }
  if (mark) pin(mark, '#ce3621')
  if (p.z > 103 && big) {
    pin(p, '#252735')
    return
  }
  c.translate(p.x, p.z)
  c.rotate(p.yaw)
  c.fillStyle = '#fff'
  c.strokeStyle = '#241626'
  c.lineWidth = 1.57
  c.beginPath()
  c.moveTo(0, -7)
  c.lineTo(5.3, 5)
  c.lineTo(0, 3)
  c.lineTo(-5.3, 5)
  c.closePath()
  c.fill()
  c.stroke()
}
let prev,
  hudTime = -1
function leapCue(p, mode) {
  if (p.leapDuration) return p.leap >= 0.9 ? 'Back in the basket!' : 'Cat Leap'
  if (p.landedLeap > 0) return 'Cat Leap landed!'
  if (!p.riding) return ''
  const r = p.floor
  const nearingLip =
    p.grounded &&
    r.kind === 'ramp' &&
    launchSpeed(p, r) > leapWindow * 9 + 0.15 &&
    (1 - atRamp(r, p.x, p.z)) * r.len < 0.18 * (p.vx * r.dx + p.vz * r.dz)
  if (!nearingLip && (!p.rampAir || p.vy / 9 < leapWindow)) return ''
  return (mode === 'Gamepad' ? 'X' : mode === 'Touch' ? 'Claws' : 'F') + '  ·  Cat Leap'
}
function skateCue(p, mode) {
  const pad = mode === 'Gamepad',
    touch = mode === 'Touch'
  const leave = pad ? 'Y' : touch ? 'Exit' : 'E'
  const trick = pad ? 'A' : touch ? 'Flip' : 'Space'
  if (p.exiting) return 'Riding out'
  if (p.exitSide) return 'Exit queued  ·  ' + leave + ' to cancel'
  if (p.flight) {
    const left = timeLeft(p)
    const leapKey = pad ? 'X' : touch ? 'Leap' : 'F'
    if (p.line.length) {
      const label = trickName(p)
      if (left >= leapWindow) return label + '   ·   + ' + trick + ' / ' + leapKey
      return left > 0.34 ? label + '   ·   + ' + trick : label
    }
    if (left >= leapWindow) return trick + '  Flip    /    ' + leapKey + '  Cat Leap'
    return left > 0.34 ? trick + '  ·  Flip' : ''
  }
  if (p.landedFlip > 0 && p.landedLine) return p.started + '×  ' + p.landedLine + ' landed!'
  if (p.landedFlip > 0) return 'Flip landed!'
  if (p.landedLeap > 0) return leapCue(p, mode)
  if (p.kick) return 'Carve turn'
  if (p.entryTime < 1.52)
    return touch
      ? 'Steer with the stick  ·  Push up to pump'
      : 'Carve with ' + (pad ? 'the left stick' : '← → or A D')
  if (p.braking) return 'Low turn'
  if (p.bestCombo < 2 && p.entryTime < 7) return 'Tap ' + trick + ' twice for a double flip'
  return ''
}
function update() {
  const mode = game.p.skating ? 'pipe' : game.p.riding
  if (!dirty && prev === mode && game.time - hudTime < 0.032) return
  hudTime = game.time
  let p = game.p
  $('#energy div').style.transform = 'scaleX(' + p.boost + ')'
  $('#objective').textContent = p.skating
    ? 'Summit · ' +
      p.flips +
      (p.flips === 1 ? ' flip' : ' flips') +
      (p.leaps ? ' · ' + p.leaps + (p.leaps === 1 ? ' leap' : ' leaps') : '')
    : p.z < -103
      ? p.z < -315
        ? 'Empire Run'
        : 'Wits Hill'
      : p.y > 8
        ? 'Rooftop Run'
        : !p.riding
          ? 'On Foot'
          : p.z > 103 && p.z < 236.5
            ? 'Bertha Descent'
            : 'Street Cruise'
  $('#counter').innerHTML =
    icon('fish') +
    ' ' +
    game.profile.fish +
    '　' +
    (p.skating && p.bestCombo > 1 ? 'Best combo ×' + p.bestCombo : street(p.x, p.z))
  $('#speed').style.setProperty('--velocity', Math.min(100, p.speed * 3.6) + '%')
  $('#speed').innerHTML =
    '<strong>' +
    Math.round(p.speed * 3.6) +
    '</strong> km/h <span> ' +
    (p.boosting ? 'NITRO · ' : '') +
    [Math.floor(game.clock / 60), Math.floor(game.clock % 60)]
      .map((x) => String(x).padStart(2, '0'))
      .join(':') +
    '</span>'
  $('#bearing').innerHTML =
    '<span>' +
    ['N', 'E', 'S', 'W'][((Math.round((view.yaw / Math.PI) * 2) % 4) + 4) % 4] +
    '</span>'
  if (mark && dist(mark, p) < 3) mark = null
  let dest = mark
  if (!dest) {
    let nearest = Infinity
    for (const item of game.items) {
      if (item.taken) continue
      const d = (item.x - p.x) ** 2 + (item.z - p.z) ** 2
      if (d < nearest) {
        nearest = d
        dest = item
      }
    }
  }
  $('#waypoint').hidden = !dest || !!p.skating
  if (dest) {
    let yaw = angle(Math.atan2(dest.x - p.x, p.z - dest.z) - view.yaw)
    $('#waypoint').style.left = 50 + clamp(yaw * 37, -50, 50) + '%'
    $('#waypoint label').textContent = Math.ceil(dist(dest, p)) + ' m'
  }
  if (dirty || prev !== mode) {
    hud.classList.toggle('skating', !!p.skating)
    $('#act [data-action=use]').setAttribute(
      'aria-label',
      p.skating ? 'Ride out' : 'Ride or exit cart',
    )
    $('#act [data-action=attack]').setAttribute(
      'aria-label',
      p.skating ? 'Cat Leap' : p.riding ? 'Drift or Cat Leap off a ramp' : 'Pounce',
    )
    $('#act [data-action=jump]').setAttribute('aria-label', p.skating ? 'Air flip' : 'Jump')
  }
  $('#context').textContent =
    (!p.skating && leapCue(p, input.mode)) ||
    coffeeCue(p) ||
    (p.riding &&
      p.vz < -3 &&
      p.z > yaleStop.z &&
      p.z < yaleStop.z + 22 &&
      'Stop ahead  ·  Empire Rd') ||
    (p.skating
      ? skateCue(p, input.mode)
      : atMouth(p) && !(p.exitLock > 0) && (p.x - pipe.x) * p.vx <= 0
        ? 'Drive onto the flat to skate'
        : p.y < 0.6 && p.x > -95 && p.x < -84 && p.z > -6 && p.z < -0.2
          ? 'Roof stairs on the left  ·  Walk or drive up'
          : p.floor?.kind === 'stairs'
            ? 'Follow the steps, then turn left'
            : !p.riding && game.closest
              ? 'Jump in or press ' +
                (input.mode === 'Gamepad' ? 'Y' : input.mode === 'Touch' ? '▶' : 'E')
              : '')
  if (p.skating) {
    if (!dirty && prev === 'pipe') {
      map($('#map canvas'))
      return
    }
    $('#moves').innerHTML = (
      input.mode === 'Gamepad'
        ? [
            ['Carve', 'L ← →'],
            ['Pump / slow', 'RT / LT'],
            ['Air flip', 'A'],
            ['Cat Leap', 'X'],
            ['Ride out', 'Y'],
          ]
        : input.mode === 'Touch'
          ? []
          : [
              ['Carve', 'A D / ← →'],
              ['Pump / slow', 'W S / ↑ ↓'],
              ['Air flip', 'SPACE'],
              ['Cat Leap', 'F'],
              ['Ride out', 'E'],
            ]
    )
      .map(([a, b]) => '<div>' + a + '<kbd>' + b + '</kbd></div>')
      .join('')
    prev = 'pipe'
    dirty = false
  } else if (prev !== p.riding || dirty) {
    const keys =
      input.mode === 'Gamepad'
        ? [p.riding ? 'RT / LT + L' : 'L', 'A', 'X', 'RB', 'B', 'Y']
        : [p.riding ? 'W' : 'WASD', 'SPACE', 'F', 'SHIFT', 'M', 'E']
    $('#moves').innerHTML = [
      p.riding ? 'Accelerate' : 'Walk',
      'Jump ×2',
      p.riding ? 'Drift' : 'Pounce',
      p.riding ? 'Nitro + gas' : 'Sprint',
      p.riding ? 'Hooter' : 'Meow',
      p.riding ? 'Exit cart' : 'Ride',
    ]
      .map((s, i) => '<div>' + s + '<kbd>' + keys[i] + '</kbd></div>')
      .join('')
    if (p.riding && input.mode === 'Keyboard')
      $('#moves').insertAdjacentHTML(
        'afterbegin',
        '<div>Steer<kbd>A D</kbd></div><div>Brake<kbd>S</kbd></div>',
      )
    prev = p.riding
    dirty = false
  }
  map($('#map canvas'))
}
function loop(t) {
  requestAnimationFrame(loop)
  const dt = Math.min(0.09, Math.max(0.001, (t - last) / 1000))
  last = t
  input.poll(dt)
  if (page === 'shop' || page === 'cat') {
    if (t - menuFrame > 33) {
      view.shop(page === 'cat' && !fitting ? 'cat' : 'shop', Math.min(0.07, (t - menuFrame) / 1000))
      menuFrame = t
    }
    return
  }
  if (page !== 'drive') return
  carry += dt
  while (carry >= STEP) {
    let i = input.sample(view.yaw, game.p.riding, game.p.skating)
    for (let key of ['view', 'reset', 'map', 'shop', 'lights'])
      if (i[key]) {
        action(key)
        if (page !== 'drive') return
      }
    game.step(i)
    carry -= STEP
  }
  sound.wheels(game.p)
  sound.world(game, view.yaw)
  update()
  view.draw(dt, carry / STEP)
  // Release the title and HUD in the same paint as the first driving frame.
  if (panel.inert) {
    panel.hidden = true
    panel.inert = false
    panel.replaceChildren()
    panel.className = 'drive'
    hud.hidden = tools.hidden = false
  }
  meter.sample(t, view)
  if (!document.hidden) liveFPS.sample(t)
}
async function boot() {
  hud.hidden = tools.hidden = panel.hidden = true
  view = new View($('#world'), settings, game)
  window.addEventListener('resize', () => view.resize())
  const audio = sound.prepare()
  let stamp = 0,
    stage = 0
  const progress = async (text) => {
    if (text) {
      $('#loader small').textContent = text
      $('#loader').style.setProperty('--stage', Math.min(1, ++stage / 14))
    } else if (performance.now() - stamp < 24) return
    stamp = performance.now()
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
  }
  await view.init(progress)
  applySettings()
  await progress('Warming up lighting and shaders…')
  await view.draw(STEP, 1, true)
  await progress('Checking the starting line…')
  view.draw(STEP)
  // Finish the actual display-size draw and any pending audio decodes
  // before enabling Drive. An unavailable audio file must never block play.
  await Promise.all([
    view.waitForGPU(),
    Promise.race([audio, new Promise((r) => setTimeout(r, 1300))]),
  ])
  open('title')
  $('#loader').hidden = true
  requestAnimationFrame(loop)
}
boot().catch((e) => {
  console.error(e)
  $('#loader').textContent = 'Could not load the city. ' + e.message
})
