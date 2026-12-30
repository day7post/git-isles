import { t, btn, icon, esc, LOGO } from './ui.ts'
import { Quota, repoName } from '../sources/github.ts'
import { conditions, type Weather } from '../atlas/climate.ts'

const close = () => btn('dismiss','close',t('关闭','Close'))
const heading = (label: string) => `<div class="panel-title">${LOGO}<h2 id="heading">${label}</h2>${close()}</div>`

export function openDialog(name = '') {
  return `${heading(t('打开项目','Open repository'))}
    <form id="github">
      <label for="name">GitHub · ${t('公开仓库','Public repository')}</label>
      <div class="entry">
        <input id="name" name="repo" type="text" placeholder="owner/repo" spellcheck="false" autocomplete="off" value="${esc(name)}" required maxlength="190">
        <button class="primary" type="submit">${t('生成群岛','Explore')}${icon('arrow')}</button>
      </div>
      <label class="check"><input type="checkbox" id="recent">${t('附带近期历史，最多 8 个快照','Include recent history, up to 8 snapshots')}</label>
    </form>
    <div id="message" role="status"></div><div id="fallback"></div>
    <div class="choices">
      ${btn('folder','folder',t('选择文件夹','Choose folder'),true)}
      ${btn('import','zip',t('导入 ZIP 或 JSON','Open ZIP or JSON'),true)}
    </div>
    <p>${t('本地项目不会上传。也可以拖入文件夹、ZIP 或 GitIsles 快照，查看路径和大小。','Local projects stay on this device. Drop a folder, ZIP or GitIsles snapshot to chart paths and sizes.')}</p>
    <footer>${btn('demo','home',t('回到 GitIsles 示例','Load GitIsles demo'),true)}
      ${btn('help','info',t('使用说明','Guide'),true)}</footer>`
}

export const weatherName = (kind: Weather) => kind==='clear' ? t('晴朗','Clear') :
  kind==='rain' ? t('海雨','Rain') : t('初雪','Snow')

export function menu(night: boolean, motion: boolean, labels: boolean, flat: boolean, weather: Weather) {
  return `${heading(t('地图选项','Map options'))}<div class="actions">
    ${btn('open','folder',t('打开项目','Open repository'),true)}
    ${btn('camera','camera',t('保存明信片','Save postcard'),true)}
    ${btn('snapshot','download',t('导出项目快照','Export project data'),true)}
    ${location.protocol === 'https:' ? `<a href="./" download="GitIsles.html">${icon('download')}${t('下载离线版','Download offline app')}</a>` : ''}
    ${btn('types','list',t('按文件类型浏览','Browse by file type'),true)}
    <hr>
    <div class="weather" role="group" aria-label="${t('天气','Weather')}">
      ${conditions.map((kind,i)=>`<button type="button" data-action="weather" data-index="${i}" aria-pressed="${kind===weather}">
        ${icon(kind==='clear'?'sun':kind)}${weatherName(kind)}</button>`).join('')}
    </div>
    ${btn('night',night?'sun':'moon',night?t('切换到白天','Switch to day'):t('切换到夜晚','Switch to night'),true)}
    ${btn('engine',flat?'cube':'compass',flat?t('切换到三维群岛','Switch to 3D islands'):t('切换到二维海图','Switch to nautical chart'),true)}
    ${btn('labels','label',labels?t('隐藏岛名','Hide labels'):t('显示岛名','Show labels'),true)}
    ${btn('motion',motion?'pause':'play',motion?t('关闭环境动画','Pause ambient motion'):t('开启环境动画','Resume ambient motion'),true)}
    ${btn('fit','expand',t('沉浸模式','Hide controls'),true)}
    <hr>
    ${btn('language','globe',t('English','简体中文'),true)}
    ${btn('help','info',t('使用说明和快捷键','Guide and shortcuts'),true)}
    <a target="_blank" rel="noopener noreferrer" href="https://github.com/day7post/git-isles">${icon('code')}GitIsles · GitHub</a>
  </div>`
}

export function guide() {
  return `${heading(t('如何读懂码屿','Reading GitIsles'))}
    <h3>${t('岛屿和建筑','Islands and buildings')}</h3>
    <p>${t('一座岛对应一个目录。点岛名看文件列表，点房子看文件。屋顶颜色表示类型，楼层随文件大小按对数增加。','Each island represents a folder. Select a label for its files or a building for details. Roofs indicate file type. Floors increase logarithmically with bytes.')}</p>
    <p>${t('超过 12 个分组时小目录共用一座岛。每座岛最多 28 栋建筑，大项目中多个文件会共用一栋。进入子目录可看更多细节。','Smaller folders share an island above 12 groups. Each island has up to 28 buildings. Larger projects group files. Open a subfolder for more detail.')}</p>
    <h3>${t('浏览历史','Time travel')}</h3>
    <p>${t('拖动时间轴回看历史。点提交编号，对比任意两个快照。点文件详情中的柱状图，跳到对应提交。文件夹和 ZIP 只有一帧，命令行工具可提取本地 Git 历史。','Scrub the timeline or pick a bar in a file’s size chart to revisit a snapshot. Select the commit number to compare two snapshots. Folders and ZIP files have one frame. The CLI samples local Git history.')}</p>
    <h3>${t('操作','Controls')}</h3>
    <dl>
      <dt>${t('旋转 / 缩放','Orbit / zoom')}</dt><dd>${t('拖动 / 滚轮或双指捏合','Drag / wheel or pinch')}</dd>
      <dt>${t('平移','Pan')}</dt><dd>${t('双指拖动或 Shift 拖动','Two fingers or Shift + drag')}</dd>
      <dt>${t('方向 / 缩放 / 重置','Orbit / zoom / reset')}</dt><dd>← ↑ ↓ →　 ±　 R</dd>
      <dt>${t('搜索 / 播放 / 昼夜','Search / play / night')}</dt><dd>/　 Space　 N</dd>
      <dt>${t('天气 / 切换海图','Weather / map style')}</dt><dd>W　 M</dd>
      <dt>${t('沉浸模式 / 返回','Hide controls / back')}</dt><dd>H　 Esc</dd>
    </dl>
    <p>${t('只在主动打开公开仓库时连接 GitHub API。快照包括文件路径和大小，分享前请检查。','Only opening a public repo contacts the GitHub API. Snapshots include paths and sizes. Review them before sharing.')}</p>
    <footer>${btn('open','folder',t('打开项目','Open repository'),true)}${btn('dismiss','right',t('回到地图','Back to map'),true)}</footer>`
}

export function alternatives(input: string, recent: boolean) {
  let slug: string
  try { slug = repoName(input) } catch { return '' }
  return `<a href="https://github.com/${slug}/archive/HEAD.zip" target="_blank" rel="noopener noreferrer">
      ${icon('download')}${t('从 GitHub 下载 ZIP 后拖入','Get ZIP from GitHub, then drop it here')}</a>
    <details><summary>${t('通过本机 GitHub CLI 获取快照','Create a snapshot via GitHub CLI')}</summary>
      <p>${t('在码屿源码目录运行下方命令，完成后拖入生成的文件。需要 Node 24+ 和已登录的 gh。','Run this in a GitIsles checkout with Node 24+ and a signed-in gh CLI, then drop the file here.')}</p>
      <code>node tools/public.mjs ${slug} voyage.isles.json${recent?' --recent':''}</code>
    </details>`
}

export function errorText(err: unknown) {
  if (err instanceof Quota) {
    const time = new Date(err.retryAt).toLocaleTimeString(t('zh-CN','en'))
    return t('GitHub 匿名请求已限流。请在本地时间 '+time+' 后重试，或直接导入 ZIP。',
      'GitHub’s public API is rate-limited. Retry after '+time+' local time or use a ZIP.')
  }
  const messages: Record<string,string> = {
    repo:t('请填写 owner/repo 或完整 GitHub 仓库链接。','Use owner/repo or a GitHub repository URL.'),
    missing:t('未找到公开仓库。请核对名称，私有项目可用本地目录打开。','Public repository not found. Check the name or use a local folder for a private repo.'),
    empty:t('没有可展示的文件。试试另一个项目。','No eligible files. Try another project.'),
    denied:t('GitHub 拒绝了请求，可能是访问限制或匿名限流。请稍后重试，或导入 ZIP。','GitHub refused this request. Check access or rate limits, retry later or import a ZIP.'),
    truncated:t('GitHub 返回的目录不完整，请使用本地快照。','GitHub returned a partial tree. Use a local snapshot.'),
    limit:t('超出导入限制。请缩小到一个子目录，或减少快照数量。','Import limit reached. Choose a subfolder or fewer snapshots.'),
    schema:t('快照中有无效或重复的记录。请重新生成。','Invalid or duplicate records. Regenerate your snapshot.'),
    zip:t('请用标准的 UTF-8 ZIP 文件，或直接打开文件夹。','Use a standard UTF-8 ZIP file or open the folder directly.'),
  }
  if (err instanceof SyntaxError) return messages.schema
  return (err instanceof Error && messages[err.message]) || t('打开失败，请检查网络或选择其他文件。','Could not open this project. Check the connection or choose a different file.')
}
