import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
const assets = {}
const types = {
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.hdr': 'application/octet-stream',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
}
let html = readFileSync('dist/index.html', 'utf8')
for (let file of readdirSync('dist', { recursive: true })) {
  if (
    [
      'audio/casters.wav',
      'art/badge.webp',
      'art/surfaces/facade.webp',
      'art/surfaces/displays.webp',
      'art/surfaces/retail.webp',
    ].includes(file)
  )
    continue
  const mime = types[path.extname(file)]
  if (mime)
    assets['/' + file.split(path.sep).join('/')] =
      'data:' + mime + ';base64,' + readFileSync('dist/' + file).toString('base64')
}
html = html
  .replace(/<link rel="preload".*?>/g, '')
  .replace('/paw.svg', assets['/paw.svg'])
  .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/, (_, file) => {
    let css = readFileSync('dist' + file, 'utf8')
    css = css.replace(
      /url\(([^)]+)\)/g,
      (_, path) => 'url("' + assets[path.replace(/['"]/g, '')] + '")',
    )
    return '<style>' + css + '</style>'
  })
  .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, (_, file) => {
    let code = readFileSync('dist' + file, 'utf8').replace(/<\/script>/gi, '<\\/script>')
    return (
      '<script type="module">globalThis.quinnFiles=' +
      JSON.stringify(assets) +
      ';\n' +
      code +
      '</script>'
    )
  })
html = html.replace(
  '</body>',
  () =>
    '<template id="notices">' +
    readdirSync('dist/notices')
      .map(
        (file) =>
          '<pre>' +
          readFileSync('dist/notices/' + file, 'utf8')
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;') +
          '</pre>',
      )
      .join('') +
    '</template></body>',
)
writeFileSync('Quinn-Psycho-Killer.html', html)
