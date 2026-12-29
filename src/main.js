import { asset } from './asset.js'
import './style.css'
import { Input, controls } from './input.js'
import { AudioEngine } from './audio.js'
import { icon } from './icons.js'
import { Game, STEP, levels, clamp } from './sim.js'
import { hud, $ } from './hud.js'
import { View } from './view.js'
import { preload } from './actors.js'
const get = (k) => {
  try {
    return JSON.parse(localStorage.getItem('quinn:' + k))
  } catch {
    return null
  }
}
const save = (k, v) => {
  try {
    localStorage.setItem('quinn:' + k, JSON.stringify(v))
  } catch {}
}
const settings = {
  volume: 75,
  sound: true,
  quality: 'Auto',
  sensitivity: 1,
  auto: true,
  ...get('settings'),
}
const sound = new AudioEngine(settings)
const page = $('#panel'),
  cover = $('#cover'),
  overlay = $('#hud'),
  tools = $('#tools')
let view,
  game,
  screen = 'title',
  returnTo = 'title',
  buttons = [],
  cursor = 0,
  tab = 'Keyboard',
  acc = 0,
  last = 0,
  message = 0
let progress = get('save')
const playing = () => screen === 'game'
const input = new Input({
  playing,
  wake: () => sound.enable(),
  orbit: (x, y) => view.orbit(x, y),
  center: () => view.center(),
  zoom: (y) => (view.zoom = clamp(view.zoom + y * 0.001, 0.73, 1.53)),
  nav: navigate,
  pause: () => show('pause'),
  mode: () => {
    updateMode()
    if (screen === 'title') prompts()
  },
})
function updateMode() {
  document.body.classList.toggle('touch', input.mode === 'Touch')
}
function prompts() {
  let el = $('#prompts')
  if (!el) return
  el.innerHTML =
    input.mode === 'Touch'
      ? ''
      : (input.mode === 'Gamepad' ? '<kbd>↑ ↓</kbd>' : '<kbd>↑</kbd><kbd>↓</kbd>') +
        '<span>Navigate</span><kbd>' +
        (input.mode === 'Gamepad' ? 'A' : 'Enter') +
        '</kbd><span>Select</span>'
}
function select(index, beep = false) {
  if (!buttons.length) return
  index = (index + buttons.length) % buttons.length
  if (beep && cursor !== index) sound.play('nav')
  cursor = index
  buttons.forEach((b, i) => b.classList.toggle('active', i === index))
}
function navigate(a) {
  if (screen === 'loading') return
  if (['pause', 'back', 'meow'].includes(a)) {
    if (screen === 'pause') resume()
    else if (['options', 'controls', 'levels'].includes(screen)) show(returnTo)
    return
  }
  if (['jump', 'accept', 'use'].includes(a)) buttons[cursor]?.click()
  if (a === 'left' || a === 'right') {
    if (screen === 'options' && buttons[cursor].dataset.set)
      change(buttons[cursor].dataset.set, a === 'right' ? 1 : -1)
    else select(cursor + (a === 'left' ? -1 : 1), true)
  }
  if (a === 'down' || a === 'up') select(cursor + (a === 'up' ? -1 : 1), true)
}
function toolbelt() {
  tools.hidden = !['title', 'game'].includes(screen)
  const round = (i, name, id) =>
    '<button class="round" data-btn="' +
    id +
    '" title="' +
    name +
    '" aria-label="' +
    name +
    '">' +
    icon(i) +
    '</button>'
  tools.innerHTML =
    round(settings.sound ? 'sound' : 'mute', settings.sound ? 'Mute' : 'Unmute', 'sound') +
    (playing()
      ? round('pause', 'Pause', 'pause')
      : document.documentElement.requestFullscreen
        ? round('expand', 'Fullscreen', 'expand')
        : '')
}
tools.onclick = (e) => {
  const a = e.target.closest('button')?.dataset.btn
  if (a === 'sound') {
    change('sound', 1)
    sound.play('click')
  }
  if (a === 'pause') show('pause')
  if (a === 'expand') {
    if (document.fullscreenElement) document.exitFullscreen?.()
    else if (document.documentElement.requestFullscreen)
      document.documentElement.requestFullscreen().catch(() => (tools.lastElementChild.hidden = true))
  }
}
function menu(items) {
  return (
    '<nav>' +
    items
      .map(
        ([label, key, i]) =>
          '<button class="plate" data-btn="' + key + '"><span>' + icon(i) + label + '</span></button>',
      )
      .join('') +
    '</nav>'
  )
}
function sheet(heading, html, back = true) {
  return (
    '<div class="sheet">' +
    (back
      ? '<button data-btn="back" class="round" aria-label="Go back">' + icon('back') + '</button>'
      : '') +
    '<h2>' +
    heading +
    '</h2>' +
    html +
    '</div>'
  )
}
const tabs = ['Keyboard', 'Gamepad', 'Touch']
function change(key, dir) {
  let opts = {
    volume: [0, 10, 20, 30, 40, 50, 60, 70, 75, 80, 90, 100],
    quality: ['Auto', 'High', 'Eco'],
    sensitivity: [0.5, 0.75, 1, 1.25, 1.5, 2],
  }
  if (opts[key]) {
    let a = opts[key],
      i = a.indexOf(settings[key])
    settings[key] = a[(i + dir + a.length) % a.length]
  } else settings[key] = !settings[key]
  sound.volume()
  save('settings', settings)
  if (key === 'quality') view?.resize()
  if (screen === 'options') show(screen, cursor)
  toolbelt()
}
function show(next, index = 0) {
  sound.wheels(null)
  screen = next
  input.clear()
  toolbelt()
  page.hidden = false
  overlay.hidden = true
  page.className = next === 'title' ? 'title' : 'modal'
  cover.hidden = !!game
  let html = ''
  switch (next) {
    case 'title':
      html =
        '<img id="logo" src="' +
        asset('/art/logo.webp') +
        '" alt="Quinn Psycho Killer" draggable="false">' +
        menu([
          [progress ? 'Continue' : 'Play Game', 'start', 'play'],
          ['Level Select', 'levels', 'map'],
          ['Controls', 'controls', 'controls'],
          ['Settings', 'options', 'settings'],
        ]) +
        '<div id="prompts"></div>'
      break
    case 'levels':
      html = sheet(
        'Level select',
        '<div class="levels">' +
          levels
            .map(
              (o, i) =>
                '<button data-btn="level' +
                i +
                '"><img alt="" src="' +
                asset('/art/' + o.sky + '.webp') +
                '"><div><small>0' +
                (i + 1) +
                ' &nbsp;·&nbsp; ' +
                o.year +
                '</small><span>' +
                o.title +
                '</span><small>' +
                o.place +
                '</small></div></button>',
            )
            .join('') +
          '</div>',
      )
      break
    case 'pause':
      html = sheet(
        'Paused',
        menu([
          ['Resume', 'resume', 'play'],
          ['Restart level', 'restart', 'back'],
          ['Controls', 'controls', 'controls'],
          ['Settings', 'options', 'settings'],
          ['Main menu', 'home', 'home'],
        ]),
        false,
      )
      break
    case 'options':
      html = sheet(
        'Settings',
        [
          ['Sound effects', 'sound'],
          ['Volume', 'volume'],
          ['Graphics', 'quality'],
          ['Camera speed', 'sensitivity'],
          ['Auto camera', 'auto'],
        ]
          .map(([name, k]) => {
            let v = settings[k]
            return (
              '<button class="row" data-set="' +
              k +
              '">' +
              name +
              '<strong>‹ &nbsp; ' +
              (typeof v === 'boolean'
                ? v
                  ? 'On'
                  : 'Off'
                : v + (k === 'volume' ? '%' : k === 'sensitivity' ? '×' : '')) +
              ' &nbsp; ›</strong></button>'
            )
          })
          .join(''),
      )
      break
    case 'controls':
      html = sheet(
        'Controls',
        '<div class="tabrow">' +
          tabs
            .map(
              (a) =>
                '<button class="' +
                (a === tab ? 'selected' : '') +
                '" data-tab="' +
                a +
                '">' +
                a +
                '</button>',
            )
            .join('') +
          '</div>' +
          controls
            .map(
              (r) =>
                '<div class="row">' + r[0] + '<strong>' + r[tabs.indexOf(tab) + 1] + '</strong></div>',
            )
            .join(''),
      )
      break
    case 'loading':
      html = sheet(
        'Time jump',
        '<p>Entering ' + levels[index].place + ' · ' + levels[index].year + '</p>',
        false,
      )
      break
    case 'complete':
      html = sheet(
        game.id ? 'Home at last' : 'Portal crossed',
        '<p>' +
          game.info.boss +
          ' defeated · ' +
          game.count +
          ' / ' +
          game.items.length +
          ' time fish<br>' +
          (game.id
            ? 'Quinn made it back to 1926.'
            : 'Six thousand years later, the city has changed.') +
          '</p>' +
          menu([
            [game.id ? 'Play again' : 'Next level', game.id ? 'level0' : 'level1', 'play'],
            ['Main menu', 'home', 'home'],
          ]),
        false,
      )
      break
    case 'error':
      html = sheet(
        'Cannot start',
        '<p>Quinn needs WebGL 2 and access to the game files. Check browser graphics acceleration and reload.</p>' +
          menu([['Main menu', 'home', 'home']]),
        false,
      )
  }
  page.innerHTML = html
  if (screen === 'title') prompts()
  buttons = [...page.querySelectorAll('button:not(.round)'), ...page.querySelectorAll('.round')]
  buttons.forEach(
    (b, i) =>
      (b.onpointerenter = (e) => {
        if (e.pointerType !== 'touch') select(i, true)
      }),
  )
  select(index)
}
page.onclick = (e) => {
  let button = e.target.closest('button')
  if (!button) return
  sound.play('click')
  let { btn, tab: device, set } = button.dataset
  if (set) return change(set, 1)
  if (device) {
    tab = device
    show('controls', tabs.indexOf(tab))
    return
  }
  if (['controls', 'options', 'levels'].includes(btn)) {
    returnTo = screen
    tab = input.mode
    show(btn, btn === 'controls' ? tabs.indexOf(tab) : 0)
  } else if (btn === 'back') show(returnTo)
  else if (btn === 'resume') resume()
  else if (btn === 'start') start(progress?.level || 0, progress)
  else if (btn === 'restart') start(game.id)
  else if (btn === 'home') {
    view?.clear()
    game = null
    show('title')
  } else if (btn.startsWith('level')) start(+btn.slice(-1))
}
function storeGame() {
  progress = game.save()
  save('save', progress)
}
function notify(text, secs = 2.6) {
  $('#notice').textContent = text
  message = game.time + secs
}
function flash(background) {
  $('#flash').animate(
    [
      { background, opacity: 0.58 },
      { background, opacity: 0 },
    ],
    { duration: 450 },
  )
}
function event(name, data) {
  sound.play(name, data)
  switch (name) {
    case 'fish':
      view.burst(data.x, data.y, data.z, '#ffc33a')
      storeGame()
      if (game.count === game.items.length) notify(game.info.hint, 3.3)
      break
    case 'checkpoint':
      storeGame()
      break
    case 'respawn':
      view.center()
      break
    case 'hurt':
      flash('radial-gradient(transparent,#e6241e)')
      break
    case 'park':
      notify('Hop out of the cart to launch.')
      break
    case 'missing':
      notify('Find all four fish on this side first.')
      break
    case 'hit':
    case 'defeated':
      view.burst(game.boss.x, 3, game.boss.z, '#ffec90')
      if (!game.boss.hp) {
        storeGame()
        notify('The portal is open!')
      }
      break
    case 'complete':
      progress = game.id ? null : { level: 1 }
      save('save', progress)
      flash('#98ffff')
      show('complete')
      break
    case 'arrive':
      flash('#82e2ff')
      break
  }
}
async function start(id, state) {
  show('loading', id)
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  try {
    view ??= new View($('#world'), settings)
    game = new Game(id, event, state || {})
    await view.start(game)
    storeGame()
    message = 0
    $('#notice').textContent = ''
    resume()
    flash('#ffedb0')
  } catch (e) {
    console.error(e)
    show('error')
  }
}
function resume() {
  input.clear()
  screen = 'game'
  page.hidden = cover.hidden = true
  overlay.hidden = false
  toolbelt()
  last = performance.now()
  acc = 0
}
function loop(now) {
  requestAnimationFrame(loop)
  const raw = (now - last) / 1000,
    dt = clamp(raw, 0, 0.09)
  last = now
  input.poll(dt)
  if (!playing()) return
  view.adaptive(raw)
  acc += dt
  while (acc >= STEP && playing()) {
    game.tick(input.sample(view.yaw))
    acc -= STEP
  }
  if (message && game.time > message) {
    $('#notice').textContent = ''
    message = 0
  }
  sound.wheels(playing() ? game.p : null)
  view.draw(dt)
  hud(game, view, input.mode)
}
window.addEventListener('resize', () => {
  view?.resize()
  if (game && view?.hero && screen === 'pause') view.draw(0)
})
window.addEventListener('blur', () => {
  input.clear()
  if (playing()) show('pause')
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing()) show('pause')
})
for (let i = 0; i < 46; i++) {
  let spark = document.createElement('i')
  spark.style.cssText =
    'left:' +
    Math.random() * 100 +
    '%;top:' +
    (30 + Math.random() * 95) +
    '%;width:' +
    (1 + Math.random() * 3) +
    'px;height:' +
    (2 + Math.random() * 4) +
    'px;animation-duration:' +
    (4 + Math.random() * 7) +
    's;animation-delay:-' +
    Math.random() * 9 +
    's'
  $('#embers').append(spark)
}
show('title')
updateMode()

preload().catch(() => {})
requestAnimationFrame(loop)
