import { readVoyage, safePath, safeSize, type Frame, type Entry, MAX_INPUT } from '../atlas/voyage.ts'

export function repoName(input: string) {
  const name = input.trim().replace(/^https:\/\/github\.com\//i,'').replace(/\/$/,'').replace(/\.git$/i,'')
  if (!/^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100}$/i.test(name) ||
      /^\.{1,2}$/.test(name.split('/')[1])) throw new Error('repo')
  return name
}

export function fileLink(ownerRepo: string, path: string, id?: string) {
  const rev = id && /^[0-9a-f]{40}$/.test(id) ? id : 'HEAD'
  return 'https://github.com/' + repoName(ownerRepo) + '/blob/' + rev + '/' + path.split('/').map(encodeURIComponent).join('/')
}

async function request(url: string, signal: AbortSignal) {
  const response = await fetch(url, {
    signal, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
    headers: { Accept: 'application/vnd.github+json' },
  })
  if (!response.ok) {
    if ([403,429].includes(response.status)) throw new Error('quota')
    if (response.status === 404) throw new Error('missing')
    if (response.status === 409) throw new Error('empty')
    throw new Error('network')
  }
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let text = '', size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > MAX_INPUT) {
      await reader.cancel()
      throw new Error('limit')
    }
    text += decoder.decode(value, { stream: true })
  }
  return JSON.parse(text + decoder.decode())
}

type Commit = { sha: string; parents: { sha: string }[]; commit: { committer: { date: string } } }

export function recent(commits: Commit[]) {
  const lookup = new Map(commits.map(c => [c.sha,c]))
  const chain: Pick<Frame,'id'|'at'>[] = []
  let c: Commit | undefined = commits[0]
  while (c && lookup.delete(c.sha)) {
    if (!/^[0-9a-f]{40}$/.test(c.sha)) throw new Error('schema')
    chain.push({ id: c.sha, at: Date.parse(c.commit.committer.date)/1000 })
    c = lookup.get(c.parents[0]?.sha)
  }
  if (!chain.length) throw new Error('empty')
  chain.reverse()
  if (chain.length <= 8) return chain
  return Array.from({ length: 8 }, (_,i) => chain[Math.round(i*(chain.length-1)/7)])
}

type Tree = { truncated: boolean; tree: { path: string; size: number; type: string }[] }
export function entries(tree: Tree) {
  if (tree.truncated) throw new Error('truncated')
  const files: Entry[] = []
  for (const { path, size, type } of tree.tree) {
    if (type === 'blob' && safePath(path) && safeSize(size)) files.push([path,size])
  }
  return files
}

export async function github(input: string, history: boolean, signal: AbortSignal, progress: (i: number, total: number) => void) {
  const name = repoName(input)
  const api = 'https://api.github.com/repos/' + name
  const get = (path: string) => request(api + path,AbortSignal.any([signal, AbortSignal.timeout(30_000)]))
  const revisions = history ? recent(await get('/commits?per_page=100')) : [{} as Pick<Frame,'id'>]
  const frames: Frame[] = []
  for (const ref of revisions) {
    progress(frames.length+1,revisions.length)
    const tree = await get('/git/trees/' + (ref.id ?? 'HEAD') + '?recursive=1')
    frames.push({ ...ref, files: entries(tree) })
  }
  return readVoyage({ v: 1, name, frames })
}
