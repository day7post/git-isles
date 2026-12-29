import { t, esc, btn, icon, islandName, fileCount } from './ui.ts'
import { language, languages } from '../atlas/languages.ts'
import { bytes, type Voyage, type Entry } from '../atlas/voyage.ts'
import type { Plan, Census } from '../atlas/plan.ts'
import { fileLink } from '../sources/github.ts'

export type Panel = {
  file?: string; island?: number; lot?: number; kind?: number; types?: boolean
  query: string; limit: number; changes?: boolean
}
export type Context = { data: Voyage; map: Plan; state: Census; index: number; remote: boolean }
const dot = (i: number) => `<u style="background:${languages[i].color}"></u>`
const title = (label: string, back = false) => `<div class="panel-title">
  ${back ? btn('back','left',t('返回','Back')) : ''}
  <h2 dir="auto">${esc(label)}</h2>${btn('close','close',t('关闭','Close'))}</div>`

function detail(path: string, { data, map, index, remote, state }: Context) {
  const lot = map.address.get(path)!
  const house = state.houses[lot.index]
  const parent = path.slice(0,path.lastIndexOf('/')+1)
  const kind = language(path)
  const sizes = data.frames.map(f => f.files.find(([p]) => p === path)?.[1])
  const largest = Math.max(1,...sizes.map(n=>n??0))
  const absent = t('此时还没有这个文件，或已移除','File absent at this commit')
  const size = sizes[index]
  return `${title(path.slice(parent.length),true)}
    <div class="scroll details">
      <button class="path" data-action="copy" title="${t('复制路径','Copy path')}"><bdi>${esc(path)}</bdi>${icon('copy')}</button>
      <div class="metrics">${dot(kind)}${languages[kind].name}<b>${size===undefined ? '—' : bytes(size)}</b></div>
      ${sizes.length > 1 ? `<section class="history">
        <h3>${t('文件大小变化','File size over time')}</h3>
        <div class="chart">${sizes.map((n,i) => {
          const label = (i+1)+' · '+(n === undefined ? absent : bytes(n))
          return `<button data-action="frame" data-index="${i}" aria-label="${label}" title="${label}"
            aria-current="${i===index}"><i style="height:${n===undefined ? 2 : 6+94*n/largest}%"></i></button>`
        }).join('')}</div>
        <div><small>1</small><small>${t('提交','Commit')} ${index+1}</small><small>${sizes.length}</small></div>
      </section>` : ''}
      ${size === undefined ? `<p>${absent}</p>` : ''}
      ${house.files.length > 1 ? `<p>${t('同一栋建筑包含','This building groups ')}${fileCount(house.files.length)}${t('。','.')}</p>` : ''}
      <div class="actions">
        ${remote && size!==undefined ? `<a href="${esc(fileLink(data.name,path,data.frames[index].id))}" target="_blank" rel="noopener noreferrer">${icon('external')}${t('在 GitHub 查看','View on GitHub')}</a>` : ''}
        ${parent && parent !== map.prefix ? btn('parent','folder',t('进入所在目录','Explore folder'),true) : ''}
        ${btn('locate','compass',t('定位到建筑','Locate building'),true)}
      </div>
    </div>`
}

export function panelHTML(p: Panel, ctx: Context) {
  const { map, state } = ctx
  if (p.file) return detail(p.file,ctx)
  if (p.types) return title(t('文件类型','File types'))+
    `<div class="scroll kinds">${state.kinds.map((n,i)=>({n,i})).filter(k=>k.n).sort((a,b)=>b.n-a.n)
      .map(({i,n})=>`<button data-action="kind" data-index="${i}">${dot(i)}${languages[i].name}<small>${n}</small></button>`).join('')}</div>`
  const island = p.island === undefined ? null : map.islands[p.island]
  const heading = p.changes ? t('快照变化','Snapshot changes') : p.kind !== undefined ? languages[p.kind].name :
    island ? islandName(island) : t('查找文件','Find file')
  return `${title(heading,p.kind!==undefined)}
    ${island?.key ? btn('drill','folder',t('单独查看这个目录','Explore this folder'),true,'drill') : ''}
    ${p.changes ? `<p>${ctx.index ? t('与上一个快照相比，新增、移除或大小变化的文件。','Paths added, removed or resized since the previous snapshot.') : t('第一个快照中的文件。','Files in the first snapshot.')}</p>` : ''}
    <div class="searchbox">${icon('search')}
      <input type="search" id="filter" placeholder="${t('搜索名称或路径','Search by name or path')}" aria-label="${t('搜索名称或路径','Search by name or path')}" value="${esc(p.query)}" autocomplete="off" spellcheck="false">
    </div>
    <div id="results" class="scroll">${results(p,ctx)}</div>`
}

export function results(p: Panel, { map, state, data, index }: Context) {
  const query = p.query.trim().toLowerCase()
  if (p.changes && index) {
    const changes = state.changes.filter(item=>!query || item.path.toLowerCase().includes(query))
    if (!changes.length) return `<p>${t('没有匹配的变化。','No matching changes.')}</p>`
    return `<small class="count">${fileCount(changes.length)}</small>` +
      changes.slice(0,p.limit).map(({path,from,to})=>{
        const sign = from === undefined ? '+' : to === undefined ? '−' : 'Δ'
        const label = [from,to].map(n=>n===undefined?'—':bytes(n)).join(' → ')
        return `<button class="result" data-action="file" data-path="${esc(path)}">
          <strong>${sign}</strong><span><bdi>${esc(path)}</bdi><small>${label}</small></span>${icon('right')}</button>`
      }).join('')+(changes.length>p.limit ? btn('more','plus',t('显示更多','Show more'),true,'drill') : '')
  }
  const files: Entry[] = []
  let size = 0, count = 0
  const source = p.lot === undefined ? data.frames[index].files : state.houses[p.lot].files
  for (const entry of source) {
    const [path,n] = entry
    const lot = map.address.get(path)
    if (!lot || (p.island!==undefined && lot.island!==p.island) ||
      (p.kind!==undefined && language(path)!==p.kind) || (query && !path.toLowerCase().includes(query))) continue
    count++
    size += n
    if (files.length < p.limit) files.push(entry)
  }
  if (!count) return `<p>${t('当前快照中没有匹配的文件。','No matching files in this snapshot.')}</p>`
  return `<small class="count">${fileCount(count)} · ${bytes(size)}</small>` +
    files.map(([path,n]) => {
      const parts = path.split('/'), file = parts.pop()!
      return `<button class="result" data-action="file" data-path="${esc(path)}">
        ${dot(language(path))}<span><bdi>${esc(file)}</bdi><small dir="auto">${esc(parts.join('/') || '/')}</small></span>
        <small>${bytes(n)}</small></button>`
    }).join('') + (count > p.limit ? btn('more','plus',t('显示更多','Show more'),true,'drill') : '')
}
