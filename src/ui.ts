export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
export const esc = (v: unknown) =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  )
export function set(id: string, html: string) {
  const e = $(id)
  if (e.innerHTML !== html) e.innerHTML = html
}
export function visible(id: string, yes = true) {
  $(id).hidden = !yes
}
export function label(id: string, s: string) {
  const el = $(id)
  if (el.textContent !== s) el.textContent = s
}
export const gridIcon: Record<string, string> = {
  leaf: 'M12 22v-8M12 14C12 6 8 4 2 4c0 7 4 10 10 10ZM12 14C12 6 17 2 22 2c0 8-3 12-10 12Z',
  post: 'M3 7h18v14H3z M3 8l9 7 9-7 M7 4h4 M14 4h3 M12 1v2',
  right: 'M4 12h16M14 6l6 6-6 6',
  up: 'M5 12l7-8 7 8M12 5v15M5 21h14',
  next: 'M4 5l10 7-10 7z M18 5v14',
  pause: 'M8 5h1.4v14H8z M15 5h1.4v14H15z',
  moon: 'M20.7 14.4A9 9 0 0 1 9.6 3.3 9 9 0 1 0 20.7 14.4z M17 2v6 M14 5h6 M21 9v3 M19.5 10.5h3',
  sound: 'M3 9v6h4l5 4V5L7 9z M16 8q4 4 0 8 M19 5q7 7 0 14',
  mute: 'M3 9v6h4l5 4V5L7 9z M16 9l6 6 M16 15l6-6',
  gear: 'M9 3h6l1 3 3-1 3 5-2 2 2 3-3 5-3-1-1 3H9l-1-3-3 1-3-5 2-3-2-2 3-5 3 1z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  full: 'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',
  map: 'M2 5l6-3 8 3 6-3v17l-6 3-8-3-6 3z M8 2v17 M16 5v17',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  ear: 'M5 10a7 7 0 1 1 12 5c-2 2-1 7-6 7a4 4 0 0 1-4-4 M9 10a3 3 0 1 1 5 2l-2 2',
  cross: 'M5 5l14 14M19 5L5 19',
  wing: 'M12 15L2 6q0 14 10 9z M12 15l10-9q0 14-10 9z M12 15l-4 6 M12 15l4 6',
  pin: 'M12 21l-6-7a8 8 0 1 1 12 0z M15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  undo: 'M8 4l-6 6 6 6 M2 10h13a6 6 0 0 1 0 12h-3',
  drop: 'M12 2Q5 10 5 14a7 7 0 0 0 14 0Q19 10 12 2Z M9 14q0 3 3 3',
  roots: 'M12 3v9l-7 7M12 12l7 7M12 12v10M12 9L4 5 M12 9l8-4 M4 19h3 M17 19h3',
  star: 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z',
  stamp: 'M3 3h4v1h3V3h4v1h3V3h4v18h-4v-1h-3v1h-4v-1H7v1H3z M7 8h10v8H7z',
  check: 'M4 12l5 5L20 6',
  hint: 'M9 18c0-6-4-5-4-10a7 7 0 1 1 14 0c0 5-4 4-4 10z M10 21h4',
}
export const icon = (id: string) =>
  `<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="${gridIcon[id]}"/></svg>`
export function initIcons() {
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach((o) => (o.outerHTML = icon(o.dataset.icon!)))
}
export const button = (act: string, text: string, cl = '', ic = '') =>
  `<button data-act="${act}" class="${cl}">${ic ? icon(ic) : ''}${text}</button>`
export const xbtn = `<button data-act="close" class="xbtn" title="返回" aria-label="返回">${icon('cross')}</button>`
export function dialog(overline: string, title: string, html: string, cls = '', cross = true) {
  return `<article class="window ${cls}">${cross ? xbtn : ''}<div class="sup">${overline}</div><h2>${title}</h2>${html}</article>`
}
export function download(url: string, name: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
}
