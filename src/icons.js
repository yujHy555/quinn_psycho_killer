const paths = {
  play: '<path d="M5 4Q5 1 8 2.7L21 10Q24 12 21 14L8 21.3Q5 23 5 20Z"/>',
  map: '<path fill-rule="evenodd" d="M1 5l7-3 8 3 7-3v17l-7 3-8-3-7 3zm6.3-.6v13L9 18V4.1zm7.7 2v13l1.7.3V6.1z"/>',
  controls:
    '<path fill-rule="evenodd" d="M2 8C3 4 6 3 9 4.5Q12 6 15 4.5C18 3 21 4 22 8L24 17Q23 23 19 20L15 16H9L5 20Q1 23 0 17ZM6 8v2H4v2h2v2h2v-2h2v-2H8V8zm11 1a1.3 1.3 0 1 0 2.6 0 1.3 1.3 0 1 0-2.6 0m-3 3a1.3 1.3 0 1 0 2.6 0 1.3 1.3 0 1 0-2.6 0"/>',
  settings:
    '<path fill-rule="evenodd" d="M10 1h4l.84 2.96 2.1.9 2.76-1.5 2.4 3.3-1.81 2.48.72 2.2 2.4 1.33-.94 3.85-3.24.17-1.47 1.91.24 2.9-3.9 1.42-1.7-2.3h-2.2l-2.12 2.1-3.72-1.75.51-3.19L3.55 16l-2.73-.62-.27-4.1 2.74-1.1.77-2.1L2.6 5.45 5.5 2.6l2.6 1.3 1.46-.61zm-2.2 11a4.2 4.2 0 1 0 8.4 0 4.2 4.2 0 1 0-8.4 0"/>',
  sound:
    '<path d="M2 9v6h4l6 5V4L6 9z"/><path d="M15 8q4 4 0 8m3-11q7 7 0 14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  mute: '<path d="M1 9v6h4l6 5V4L5 9z"/><path stroke="currentColor" stroke-width="2.3" stroke-linecap="round" d="M15 9l6 6m0-6-6 6"/>',
  expand:
    '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5" fill="none" stroke="currentColor" stroke-width="2.55" stroke-linecap="round"/>',
  back: '<path fill="none" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round" d="M11 5l-7 7 7 7M5 12h15"/>',
  pause:
    '<rect x="5" y="3" width="5" height="18" rx="1.4"/><rect x="14" y="3" width="5" height="18" rx="1.4"/>',
  home: '<path d="M1 11l11-9 11 9-2 2v9h-6v-8H9v8H3v-9Z"/>',
  heart: '<path d="M12 22C7 18 1 14 1 8 1 1 9 0 12 6 15 0 23 1 23 8 23 14 17 18 12 22Z"/>',
  fish: '<path fill-rule="evenodd" d="M6 10L0 6Q2 12 0 18l6-4Q18 23 24 12 18 1 6 10m10 1a1.55 1.55 0 1 0 3.1 0 1.55 1.55 0 1 0-3.1 0"/>',
  bolt: '<path d="M12 1h7l-6 9h6L7 24l3-11H4Z"/>',
  paw: '<ellipse cx="4" cy="9" rx="2.6" ry="3.4"/><ellipse cx="9" cy="5" rx="2.6" ry="3.4"/><ellipse cx="15" cy="5" rx="2.6" ry="3.4"/><ellipse cx="20" cy="9" rx="2.6" ry="3.4"/><path d="M5 16Q12 5 19 16Q23 24 14 21L12 20L10 21Q1 24 5 16"/>',
  jump: '<path d="M2 11L12 1l10 10h-6v11H8V11Z"/>',
  attack: '<path d="M1 20Q3 10 14 2L5 19ZM6 21Q11 10 20 3L10 20ZM11 22L23 8L15 21Z"/>',
  meow: '<path fill-rule="evenodd" d="M3 1L9 6H15L21 1 22 14Q22 22 12 22 2 22 2 14ZM6 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0m8 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0m-5 4 3 3 3-3Z"/>',
}
export const icon = (name) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">' + paths[name] + '</svg>'
