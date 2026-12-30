import type { Island } from '../atlas/plan.ts'

const paths = {
  rain: 'M6 15a4.5 4.5 0 0 1 .1-9 6.5 6.5 0 0 1 12.6 2.4A3.5 3.5 0 0 1 19 15M9 14l-2 5m6-4-2 6m6-7-2 5',
  snow: 'M12 2v20M9 4l3 3 3-3M9 20l3-3 3 3M3 7l18 10M3 17 21 7M3 10l4-1-1-4m12 14-1-4 4-1M3 14l4 1-1 4m12-14-1 4 4 1',
  swap: 'M4 8h16l-4-4M20 16H4l4 4',
  search: 'M20.6 20.6 16 16 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
  plus: 'M5 12h14 M12 5v14', minus: 'M5 12h14', close: 'm6 6 12 12M18 6 6 18',
  down: 'm6 9 6 6 6-6', right: 'm9 6 6 6-6 6', left: 'm15 6-6 6 6 6',
  back: 'M20 12H4m7-7-7 7 7 7',
  camera: 'M4 7h3l2-3h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 2-2 M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  moon: 'M20.6 14.3A9 9 0 0 1 9.7 3.4 9 9 0 1 0 20.6 14.3Z',
  sun: 'M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  folder: 'M3 6q0-2 2-2h5l2.6 3H19q2 0 2 2v9q0 2-2 2H5q-2 0-2-2ZM3 10h18',
  zip: 'M3 4h18v4H3zM5 8v12h14V8m-9 4h4',
  cube: 'm12 2 9 5v10l-9 5-9-5V7l9-5 M3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
  history: 'M3 4v6h6M3.3 10a9 9 0 1 1 1.2 7M12 7v5l3 2',
  commit: 'M2 12h5m10 0h5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  globe: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M2.5 12h19M12 2.5c-5 4-5 15 0 19 5-4 5-15 0-19',
  info: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 11v5M12 7.6v.1',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  external: 'M14 3h7v7M21 3 10 14M10 5H5q-2 0-2 2v12q0 2 2 2h12q2 0 2-2v-5',
  copy: 'M9 9h12v12H9z M6 15H3V3h12v3',
  play: 'M7 4.5Q7 3 8.4 4L20 11.2q1 .8 0 1.6L8.4 20Q7 21 7 19.5Z',
  pause: 'M6 5h3v14H6z M15 5h3v14h-3z',
  expand: 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
  label: 'M21 13 13 21 3 11V3h8ZM8 8h.1',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  home: 'm2.5 11 9.5-8 9.5 8M5 9v11h5v-6h4v6h5V9',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  compass: 'm6 18 4-8 8-4-4 8-8 4M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  file: 'M6 2h8l5 5v15H5V2z M14 2v6h5M9 13h6m-6 4h4',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1',
}
export type Icon = keyof typeof paths
export function icon(id: Icon) {
  const fill = id === 'play' || id === 'pause' ? 'currentColor' : 'none'
  return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="'+fill+'" stroke="currentColor" stroke-width="' +
    (id === 'more' ? 4 : 2) + '" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[id]+'"/></svg>'
}

export const LOGO = '<svg class="logo" viewBox="0 0 48 48" aria-hidden="true" fill="none">' +
  '<path d="M7 14 17 12v5L7 15m34-1-10-2v5l10-2" fill="#f99a26"/>' +
  '<path d="M17 18h14l3 20H14z" fill="#fff1cd"/>' +
  '<path d="M17 18h14l1 6-16 5zm-2 16 17.5-5.5 1.5 9L14 39zM15 11l9-7 9 7z" fill="#f45232"/>' +
  '<path d="M18 11h12v7H18z" fill="#13374d"/><path d="M21 12h6v5h-6z" fill="#ffcf54"/>' +
  '<path d="M15 18h18M24 3v2M4 37q5-3 10 0t10 0 10 0 10 0M8 43q3-2 7 0t9 0 9 0 7 0" stroke="#123d59" stroke-width="3" stroke-linecap="round"/></svg>'

export const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
export const esc = (s: string) => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'",'&#39;')
let zh = (new URLSearchParams(location.search).get('lang') ?? navigator.language).toLowerCase().startsWith('zh')
export const t = (cn: string, en: string) => zh ? cn : en
export function changeLanguage() { zh = !zh }
export const fileCount = (n: number) => t(n.toLocaleString() + ' 个文件',n.toLocaleString() + (n === 1 ? ' file' : ' files'))
export const islandCount = (n: number) => t(n + ' 座岛',n + (n === 1 ? ' island' : ' islands'))
export const islandName = (isle: Island) => isle.key === null ? t('其他目录','Other folders') :
  isle.key ? isle.key.slice(0,-1) : t('本级文件','Root files')

export function btn(action: string, name: Icon, label: string, show = false, cls = '') {
  return '<button type="button" data-action="'+action+'" aria-label="'+esc(label)+'" title="'+esc(label)+
    '" class="'+cls+'">'+icon(name)+(show ? '<span>'+esc(label)+'</span>' : '')+'</button>'
}
export function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href),30_000)
}
