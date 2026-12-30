import { readVoyage, bytes, type Voyage } from '../atlas/voyage.ts'
import { plan, census, type Plan, type Census } from '../atlas/plan.ts'
import { difference, type Difference } from '../atlas/history.ts'
import { createWorld } from '../world/view.ts'
import type { Hit } from '../world/input.ts'
import { shell, legend, timeline, labelIslands, moveLabels } from './hud.ts'
import { $, esc, t, fileCount, islandName, changeLanguage, download } from './ui.ts'
import { panelHTML, results, type Panel } from './inspect.ts'
import { openDialog, menu, guide, errorText, alternatives, weatherName } from './dialogs.ts'
import { conditions, cycle } from '../atlas/climate.ts'
import { github, Quota } from '../sources/github.ts'
import { folder, drop, openJSON, snapshotFile } from '../sources/local.ts'
import { zip } from '../sources/zip.ts'
import { postcard } from './postcard.ts'

declare const __DEMO__: Voyage
const demo = readVoyage(__DEMO__)
const modal = $<HTMLDialogElement>('#modal'), panel = $('#panel')
const narrow = () => innerWidth/innerHeight < 0.83
let data = demo, remote = true, prefix = '', portrait = narrow()
let map: Plan, state: Census, index = data.frames.length-1
const frames = new Map<number, Census>()

function measure(i: number) {
  if (!frames.has(i)) frames.set(i,census(map,data.frames[i],data.frames[i-1]))
  return frames.get(i)!
}
let pane: Panel | null = null, playback = 0, toastTimer = 0
let comparison: Difference | undefined
const context = () => ({ data, map, state, index, remote, diff:comparison ?? state })
const view = createWorld($('#map'),{ tap,hover,draw: moveLabels })
const { camera, options } = view

function toast(message: string) {
  const node = $('#toast')
  node.textContent = message
  node.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(()=>node.classList.remove('show'),2500)
}

function showHUD() {
  document.body.classList.toggle('night',options.night)
  document.body.dataset.weather = options.weather
  shell(data.name,prefix,options.night)
  labelIslands(map,state)
  legend(state)
  timeline(data,state,index,!!playback)
}

function load(next = data, path = '', publicRepo = remote, frame = next.frames.length-1) {
  const chart = plan(next,path,narrow())
  if (!chart.islands.length) return
  pause()
  closePanel(false)
  map = chart
  prefix = path
  data = next
  remote = publicRepo
  index = frame
  frames.clear()
  state = measure(index)
  view.setMap(map,state)
  showHUD()
}

function travel(i: number, auto = false) {
  if (!auto) pause()
  index = Math.max(0,Math.min(data.frames.length-1,i))
  if (index === data.frames.length-1) pause()
  state = measure(index)
  view.setFrame(state)
  labelIslands(map,state)
  legend(state)
  timeline(data,state,index,!!playback)
  if (pane) drawPanel()
}

function pause() {
  if (!playback) return
  clearInterval(playback)
  playback = 0
  timeline(data,state,index,false)
}

function play() {
  if (playback) return pause()
  if (data.frames.length === 1) return
  if (index === data.frames.length-1) travel(0)
  playback = window.setInterval(()=>travel(index+1,true),1350)
  timeline(data,state,index,true)
}

function selection() {
  if (!pane) return null
  const lot = pane.file ? map.address.get(pane.file) : map.lots[pane.lot ?? -1]
  return lot ? { island:lot.island, lot:lot.index } : pane.island!==undefined ? { island:pane.island } : null
}

function drawPanel() {
  if (!pane) return
  const base = pane.base
  comparison = base===undefined || pane.file || (base>=0 && base===index-1) ?
    undefined : difference(map,data.frames[index],data.frames[base])
  panel.hidden = false
  panel.innerHTML = panelHTML(pane,context())
  document.body.classList.add('panel-open')
  view.select(selection())
}

function inspect(p: Partial<Panel>={}, focus = false) {
  pause()
  pane = { query:'', limit:60, ...p }
  drawPanel()
  if (focus) $('#filter')?.focus()
}

function closePanel(reset = true) {
  if (!pane) return
  pane = null
  comparison = undefined
  panel.hidden = true
  panel.replaceChildren()
  document.body.classList.remove('panel-open')
  view.select(null)
  if (reset) camera.reset()
}

function locate(hit: Hit) {
  const mobile = innerWidth <= 700
  const island = map.islands[hit.island]
  const point = hit.lot == null ? island : map.lots[hit.lot]
  const width = innerWidth-(mobile ? 0 : panel.offsetWidth+40)
  const height = innerHeight-(mobile ? panel.offsetHeight : 0)
  const scale = Math.min(width,height)/innerHeight
  camera.focus(point,(hit.lot == null ? island.radius*2.56 : 7.6)/Math.max(0.25,scale),
    mobile ? 0 : panel.offsetWidth/2+14, mobile ? panel.offsetHeight/2-5 : 12)
}

function openFile(path: string) {
  const lot = map.address.get(path)
  if (!lot) return
  inspect({ ...pane, file: path })
  locate({ island: lot.island, lot: lot.index })
}

function tap(hit: Hit | null) {
  if (document.body.classList.contains('clean')) return
  if (!hit) return closePanel()
  if (hit.lot !== undefined) {
    const entries = state.houses[hit.lot].files
    if (entries.length === 1) return openFile(entries[0][0])
  }
  inspect(hit)
  locate(hit)
}

function hover(hit: Hit | null, x: number, y: number) {
  const tip = $('#tip')
  if (!tip) return
  tip.hidden = !hit
  if (!hit) return
  const town = state.towns[hit.island]
  const house = hit.lot != null ? state.houses[hit.lot] : null
  const label = house?.files.length === 1 ? house.files[0][0] : islandName(map.islands[hit.island])
  const hint = fileCount(house ? house.files.length : town.count)+' · '+bytes((house ?? town).size)
  tip.innerHTML = esc(label)+'<small>'+hint+'</small>'
  tip.style.left = Math.max(6,Math.min(innerWidth-tip.offsetWidth-10,x+14))+'px'
  tip.style.top = Math.max(6,Math.min(innerHeight-tip.offsetHeight-10,y+14))+'px'
}

let active: AbortController | null = null
let quota: Quota | undefined, retryTimer = 0
function retryButton() {
  clearTimeout(retryTimer)
  const button = $<HTMLButtonElement>('#github button')
  const remaining = (quota?.retryAt ?? 0)-Date.now()
  button.textContent = t('重试','Retry')
  button.disabled = remaining > 0
  if (button.disabled) retryTimer = window.setTimeout(()=>{
    if (button.isConnected) retryButton()
  },Math.min(remaining+20,2_147_483_647))
}
function cancelImport() {
  active?.abort()
  active = null
}

function dialog(content: string) {
  pause()
  cancelImport()
  modal.innerHTML = content
  modal.setAttribute('aria-labelledby','heading')
  if (!modal.open) modal.showModal()
  $('#name')?.focus()
  if ($('#github') && quota && Date.now() < quota.retryAt) {
    $('#message').textContent = errorText(quota)
    $('#message').className = 'error'
    retryButton()
  }
}

function dismiss() {
  cancelImport()
  modal.close()
}

async function importData(task: (signal: AbortSignal)=>Voyage | Promise<Voyage>, repo?: { name:string, recent:boolean }) {
  if (!modal.open || !$('#message')) dialog(openDialog())
  cancelImport()
  const job = active = new AbortController()
  const message = $('#message')
  $('#fallback').replaceChildren()
  if (repo) $<HTMLButtonElement>('#github button').disabled = true
  message.textContent = t('读取中…','Reading…')
  message.className = ''
  try {
    const next = await task(job.signal)
    if (job.signal.aborted) return
    load(next,'',!!repo)
    dismiss()
  } catch (err) {
    if (job.signal.aborted) return
    message.textContent = errorText(err)
    message.className = 'error'
    if (err instanceof Quota) quota = err
    if (repo || $<HTMLButtonElement>('#github button').disabled) retryButton()
    if (repo) $('#fallback').innerHTML = alternatives(repo.name,repo.recent)
  } finally {
    if (active === job) active = null
  }
}

const archive = (file: File) => file.name.toLowerCase().endsWith('.zip') ? zip(file) : openJSON(file)
modal.oncancel = cancelImport
modal.onsubmit = e => {
  e.preventDefault()
  const name = $<HTMLInputElement>('#name').value
  const recent = $<HTMLInputElement>('#recent').checked
  if (quota && Date.now() < quota.retryAt) return
  importData(signal => github(name,recent,signal,(i,total)=>{
    if (!signal.aborted) $('#message').textContent = t('正在绘制群岛 ','Charting islands ')+i+' / '+total
  }),{name,recent})
}

for (const id of ['folder','snapshot']) {
  const input = $<HTMLInputElement>('#pick-'+id)
  input.onchange = () => {
    if (input.files?.length) importData(()=>id==='folder' ? folder(input.files!) : archive(input.files![0]))
    input.value = ''
  }
}
window.addEventListener('dragover',e=>{
  e.preventDefault()
  if (e.dataTransfer?.types.includes('Files')) $('#dropzone').hidden = false
})
window.addEventListener('dragleave',e=>{ if (!e.relatedTarget) $('#dropzone').hidden = true })
window.addEventListener('drop',e=>{
  e.preventDefault()
  $('#dropzone').hidden = true
  const dt = e.dataTransfer
  if (!dt?.files.length) return
  const file = dt.files[0]
  importData(signal=>dt.files.length === 1 && /\.(zip|isles\.json)$/i.test(file.name)
    && !dt.items[0]?.webkitGetAsEntry?.()?.isDirectory ? archive(file) : drop(dt,signal))
})

function toggleView() {
  closePanel(false)
  document.body.classList.toggle('clean')
}

function settings() {
  dialog(menu(options.night,options.motion,!document.body.classList.contains('no-pins'),view.flat,options.weather))
}

async function action(a: string, n = 0, path = '') {
  if (a === 'more' && pane) {
    pane.limit += 100
    const list = $('#results')
    const top = list.scrollTop
    list.innerHTML = results(pane,context())
    list.scrollTop = top
    return
  }
  if (a === 'open') return dialog(openDialog())
  if (a === 'help') return dialog(guide())
  if (a === 'menu') return settings()
  if (a === 'folder' || a === 'import') return $('#pick-'+(a==='folder'?'folder':'snapshot')).click()
  if (modal.open) dismiss()
  switch (a) {
    case 'demo': load(demo,'',true); break
    case 'language': changeLanguage(); showHUD(); drawPanel(); break
    case 'labels': document.body.classList.toggle('no-pins'); break
    case 'motion': view.motion(); break
    case 'weather': case 'cycle':
      view.weather(a==='cycle' ? cycle(options.weather) : conditions[n])
      document.body.dataset.weather = options.weather
      toast(weatherName(options.weather))
      break
    case 'engine': {
      const before = view.flat
      view.toggle()
      toast(view.flat===before ? t('WebGL 暂不可用，继续使用海图','WebGL unavailable. Staying on the chart.') :
        view.flat ? t('二维海图','Nautical chart') : t('三维群岛','3D islands'))
      break
    }
    case 'night': options.night = !options.night; showHUD(); break
    case 'prev': travel(index-1); break
    case 'next': travel(index+1); break
    case 'play': play(); break
    case 'frame': travel(n); break
    case 'search': case 'all': inspect({},true); break
    case 'types': inspect({ types:true }); break
    case 'changes': inspect({base:index-1}); break
    case 'swap':
      if (pane?.base!==undefined && pane.base>=0) {
        const target = pane.base
        pane.base = index
        travel(target)
        $('[data-action=swap]')?.focus()
      }
      break
    case 'kind': inspect({ kind:n }); break
    case 'island': tap({ island:n }); break
    case 'file': openFile(path); break
    case 'locate': if (pane?.file) openFile(pane.file); break
    case 'drill': if (pane?.island !== undefined) load(data,prefix+map.islands[pane.island].key,remote,index); break
    case 'parent': if (pane?.file) load(data,pane.file.slice(0,pane.file.lastIndexOf('/')+1),remote,index); break
    case 'back': if (pane?.file) { inspect({ ...pane,file:undefined }); camera.reset() } else inspect({ types:true }); break
    case 'up': load(data,prefix.slice(0,prefix.lastIndexOf('/',prefix.length-2)+1),remote,index); break
    case 'home': prefix ? load(data,'',remote,index) : action('reset'); break
    case 'reset': closePanel(false); camera.reset(); break
    case 'close': closePanel(); break
    case 'in': camera.zoom(0.72); break
    case 'out': camera.zoom(1.39); break
    case 'fit': toggleView(); break
    case 'copy':
      try { await navigator.clipboard.writeText(pane!.file!); toast(t('已复制路径','Path copied')) }
      catch { window.getSelection()?.selectAllChildren($('.path bdi')); toast(t('请复制选中的路径','Copy the selected path')) }
      break
    case 'snapshot': {
      const file = snapshotFile(data)
      if (!file) return toast(t('快照超过 32 MiB，请打开更小的目录后导出。','Snapshot exceeds 32 MiB. Open a smaller folder to export.'))
      download(file,file.name)
      toast(t('快照包含文件路径，分享前请检查。','Review the file paths before sharing.'))
      break
    }
    case 'camera':
      try {
        const image = await postcard(view.capture(),context())
        download(image,'GitIsles-'+(options.night?'Night':'Day')+'.png')
        toast(t('明信片已生成','Postcard ready'))
      } catch { toast(t('导出失败，请重试','Export failed. Try again.')) }
      break
  }
}

document.addEventListener('click',e=>{
  const button = (e.target as Element).closest<HTMLElement>('[data-action]')
  if (button) action(button.dataset.action!, Number(button.dataset.index), button.dataset.path)
  else if (e.target===modal) {
    const rect = modal.getBoundingClientRect()
    if (e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom) dismiss()
  }
})
document.addEventListener('change',e=>{
  const field = e.target
  if (!(field instanceof HTMLSelectElement) || pane?.base===undefined) return
  pause()
  pane.limit = 60
  if (field.id==='from') {
    pane.base = Number(field.value)
    drawPanel()
  } else if (field.id==='to') travel(Number(field.value))
  $('#'+field.id)?.focus()
})
document.addEventListener('input',e=>{
  const el = e.target as HTMLInputElement
  if (el.id === 'name' || el.id === 'recent') {
    if (active) { cancelImport(); retryButton() }
    $('#message').textContent = ''
    const limited = quota && Date.now()<quota.retryAt
    if (limited) $('#message').textContent = errorText(quota)
    $('#fallback').innerHTML = limited ? alternatives($<HTMLInputElement>('#name').value,$<HTMLInputElement>('#recent').checked) : ''
  }
  if (el.id === 'scrub') travel(el.valueAsNumber)
  if (el.id === 'filter' && pane) {
    pane.query = el.value
    pane.limit = 60
    $('#results').innerHTML = results(pane,context())
    $('#results').scrollTop = 0
  }
})

const shortcuts: Record<string,string> = { '/':'search', ' ':'play', 'n':'night', 'r':'reset', '+':'in',
  '=':'in', '-':'out', 'h':'fit', 'm':'engine', 'w':'cycle', '?':'help', '[':'prev', ']':'next' }
window.addEventListener('keydown',e=>{
  if (modal.open || e.metaKey || e.altKey || e.ctrlKey || e.isComposing) return
  if (e.key === 'Escape') {
    if (document.body.classList.contains('clean')) toggleView()
    else if (pane) closePanel()
    else if (prefix) action('up')
    else camera.reset()
    return
  }
  // A dragged timeline keeps focus. Preserve its native arrow controls and let shortcuts through.
  if (e.target instanceof HTMLSelectElement ||
    e.target instanceof HTMLInputElement && (e.target.id!=='scrub' || e.key.startsWith('Arrow'))) return
  if (e.target instanceof HTMLButtonElement && e.key===' ') return
  if (e.key.startsWith('Arrow')) {
    camera.orbit(e.key==='ArrowRight' ? -22 : e.key==='ArrowLeft' ? 22 : 0,
      e.key==='ArrowUp' ? 16 : e.key==='ArrowDown' ? -16 : 0)
    e.preventDefault()
  } else if (shortcuts[e.key.toLowerCase()]) {
    e.preventDefault()
    action(shortcuts[e.key.toLowerCase()])
  }
})
window.addEventListener('resize',()=>{
  if (portrait !== narrow()) {
    portrait = narrow()
    map = plan(data,prefix,portrait)
    frames.clear()
    state = measure(index)
    view.setMap(map,state)
    labelIslands(map,state)
  } else view.resize()
  const hit = selection()
  if (hit) {
    view.select(hit)
    locate(hit)
  }
})
load()
