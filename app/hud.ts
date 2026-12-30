import { type Plan, type Census } from '../atlas/plan.ts'
import { bytes, type Voyage } from '../atlas/voyage.ts'
import { languages } from '../atlas/languages.ts'
import type { Camera } from '../world/camera.ts'
import { label, type Rect } from '../atlas/labels.ts'
import { $, LOGO, btn, t, icon, esc, islandName, fileCount, islandCount } from './ui.ts'

export function shell(name: string, prefix: string, night: boolean) {
  document.documentElement.lang = t('zh-CN','en')
  document.title = 'GitIsles · ' + name
  const parts = name.split('/')
  const repo = esc(parts.pop()!)
  const owner = parts.length ? '<span class="owner">'+esc(parts.join('/'))+' / </span>' : ''
  const moon = night ? btn('night','sun',t('切换到白天','Switch to day')) :
    btn('night','moon',t('切换到夜晚','Switch to night'))
  $('#hud').innerHTML = `
    <header>
      <div id="brand" class="paper">
        <button data-action="home" class="wordmark" title="${t('回到全景','Reset view')}">${LOGO}GitIsles</button>
        <i></i>
        <button id="repo" data-action="open" aria-haspopup="dialog" title="${t('打开项目','Open repository')}">
          <b dir="auto">${owner}${repo}</b>${icon('down')}
        </button>
      </div>
      <nav class="paper">
        ${btn('search','search',t('查找文件','Find file'),true,'find')}
        <kbd>/</kbd><i></i>
        ${moon}
        ${btn('camera','camera',t('导出明信片','Save postcard'))}
        ${btn('menu','more',t('更多选项','More options'))}
      </nav>
      ${btn('open','plus',t('打开项目','Open repo'),true,'primary open')}
    </header>
    ${prefix ? `<button class="paper" id="crumb" data-action="up">${icon('back')} <b>${esc(prefix)}</b></button>` : ''}
    <div id="pins"></div>
    <section id="key" class="paper"></section>
    <section id="timeline" class="paper"></section>
    <div id="controls">
      <button class="paper bearing" data-action="reset" title="${t('重置视角','Reset view')}">
        <svg viewBox="0 0 48 48" aria-hidden="true"><g id="needle">
          <path fill="#ed5635" d="M24 8 17 25 24 22 31 25Z"/>
          <path fill="#1c4057" d="M24 40 17 23 24 26 31 23Z"/>
        </g></svg>
      </button>
      <div class="paper">
        ${btn('in','plus',t('放大','Zoom in'))}<i></i>${btn('out','minus',t('缩小','Zoom out'))}
      </div>
      <div class="paper">${btn('fit','expand',t('沉浸模式','Hide controls'))}</div>
    </div>
    <div id="tip" hidden></div>
    ${btn('fit','expand',t('显示工具栏','Show controls'),false,'paper reveal')}
  `
  $('.bearing').setAttribute('aria-label',t('重置视角','Reset view'))
  $('#map').setAttribute('aria-label',t('代码群岛。按斜杠键搜索文件。','Repository map. Press slash to find a file.'))
  $('#dropzone').textContent = t('松开以生成群岛','Drop to chart your islands')
}

let pins: { node: HTMLElement; x: number; z: number; distance: number }[] = []

export function labelIslands(map: Plan, state: Census) {
  const root = $('#pins')
  root.replaceChildren()
  pins = []
  revision = -1
  for (const island of map.islands) {
    const { x,z,radius,index } = island
    const { count } = state.towns[index]
    if (!count) continue
    const node = document.createElement('button')
    node.className = 'pin'
    node.dataset.action = 'island'
    node.dataset.index = String(index)
    const label = islandName(island)
    node.title = label + ' · ' + fileCount(count)
    node.innerHTML = '<span dir="auto">'+esc(label)+'</span><small>'+count.toLocaleString()+'</small>'
    root.append(node)
    pins.push({ node,x,z,distance: radius })
  }
}

let revision = -1
let mode = ''
export function moveLabels(camera: Camera) {
  if (revision === camera.revision && mode === document.body.className) return
  revision = camera.revision
  mode = document.body.className
  const { view,scale,width,height } = camera
  $('#needle').style.transform = 'rotate('+(-view.yaw)+'rad)'
  if (!$('#pins').offsetWidth) return
  const viewport = { left:6, top:6, right:width-6, bottom:height-6 }
  const taken: Rect[] = Array.from(document.querySelectorAll('header>*,#timeline,#key,#controls,#crumb,#panel'),
    node=>node.getBoundingClientRect()).filter(rect=>rect.width>0)
  const boxes = pins.map(p=>{
    const pos = camera.project(p.x,0.18,p.z)
    const y = pos.y+p.distance*Math.sin(view.pitch)*scale-4
    const box = label(pos.x,y,p.node.offsetWidth,p.node.offsetHeight,viewport,taken)
    if (box) taken.push(box)
    return box
  })
  pins.forEach(({node},i)=>{
    const box = boxes[i]
    node.style.visibility = box ? '' : 'hidden'
    if (box) node.style.transform = `translate3d(${box.left}px,${box.top}px,0)`
  })
}

export function legend(state: Census) {
  const active = state.towns.filter(t => t.count).length
  const kinds = state.kinds.map((n,i) => ({ n,i,...languages[i] })).filter(k=>k.n).sort((a,b)=>b.n-a.n)
  $('#key').innerHTML = `
    <button data-action="all" class="totals">${fileCount(state.count)}<em>·</em>${islandCount(active)}${icon('right')}</button>
    <div class="strata">${kinds.map(k => `<i style="background:${k.color};flex:${k.n}"></i>`).join('')}</div>
    <div class="kinds">${kinds.slice(0,3).map(k=>`<button data-action="kind" data-index="${k.i}">
      <u style="background:${k.color}"></u>${k.name}<small>${k.n}</small></button>`).join('')}
      ${kinds.length > 3 ? `<button data-action="types">+${kinds.length-3} ${t('种类型','more')}</button>` : ''}
    </div>`
}

export function timeline(data: Voyage, state: Census, index: number, playing: boolean) {
  const bar = $('#timeline'), last = data.frames.length-1
  bar.classList.toggle('single',!last)
  if (!last) {
    bar.innerHTML = `<button data-action="all">${icon('list')}${fileCount(state.count)}<em>·</em>${bytes(state.size)}${icon('right')}</button>`
    return
  }
  if (!bar.querySelector('#scrub')) {
    bar.innerHTML = `
      <div id="play"></div>
      <div class="track">
        <button class="date" data-action="changes"><strong></strong><small></small><b></b><span></span></button>
        <input id="scrub" type="range" aria-label="${t('浏览提交记录','Browse commits')}" min="0" step="1">
      </div>
      <div class="skip">
        ${btn('prev','left',t('上一次提交','Previous commit'))}
        ${btn('next','right',t('下一次提交','Next commit'))}
      </div>`
  }
  const frame = data.frames[index]
  const at = frame.at === undefined ? '' : new Date(frame.at*1000).toISOString().slice(0,10)
  $('.date strong').textContent = t('提交 ','Commit ')+(index+1)+' / '+(last+1)
  $('.date small').innerHTML = (frame.id ? icon('commit')+frame.id.slice(0,7) : '')
  $('.date span').textContent = at
  const counts = [state.added,state.resized,state.removed].map((n,i)=>n ? ['+','Δ','−'][i]+n : '').filter(Boolean)
  $('.date b').textContent = index ? counts.join('  ') : ''
  $('.date').title = t('查看快照变化','See snapshot changes')
  $('#play').innerHTML = playing ? btn('play','pause',t('暂停','Pause')) : btn('play','play',t('播放历史','Play history'))
  const input = $<HTMLInputElement>('#scrub')
  input.max = String(last)
  input.value = String(index)
  input.style.setProperty('--progress', 100*index/last+'%')
  input.style.setProperty('--unit', 100/last+'%')
  input.setAttribute('aria-valuetext', $('.date strong').textContent + ' ' + at)
  $<HTMLButtonElement>('[data-action="prev"]').disabled = index === 0
  $<HTMLButtonElement>('[data-action="next"]').disabled = index === last
}
