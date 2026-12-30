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

export class Quota extends Error {
  retryAt: number

  constructor(headers: Headers, now = Date.now()) {
    super('quota')
    const delay = Number(headers.get('retry-after')) * 1000
    const reset = headers.get('x-ratelimit-remaining') === '0' ? Number(headers.get('x-ratelimit-reset')) * 1000 : 0
    const deadline = Math.max(...[now+delay,reset].filter(t=>t>now && t<=8.64e15))
    this.retryAt = deadline > now ? deadline : now+60_000
  }
}

async function request(url: string, signal: AbortSignal) {
  const response = await fetch(url, {
    signal, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
    headers: { Accept: 'application/vnd.github+json' },
  })
  if (!response.ok) {
    if (response.status === 429 || response.headers.has('retry-after') ||
        response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0') throw new Quota(response.headers)
    if (response.status === 403) throw new Error('denied')
    if ([502,503,504].includes(response.status)) throw new Error('transient')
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
  if (tree?.truncated !== false || !Array.isArray(tree.tree)) throw new Error('truncated')
  const files: Entry[] = []
  for (const { path, size, type } of tree.tree) {
    if (type === 'blob' && safePath(path) && safeSize(size)) files.push([path,size])
  }
  return files
}

type Progress = (i: number, total: number) => void

export async function publicVoyage(input: string, history: boolean,
  read: (endpoint: string)=>Promise<unknown>, progress: Progress = ()=>{}) {
  const name = repoName(input)
  const get = (path: string) => read('repos/' + name + path)
  const revisions = history ? recent(await get('/commits?per_page=100') as Commit[]) : [{} as Pick<Frame,'id'>]
  const frames: Frame[] = []
  for (const ref of revisions) {
    progress(frames.length+1,revisions.length)
    const tree = await get('/git/trees/' + (ref.id ?? 'HEAD') + '?recursive=1')
    frames.push({ ...ref, files: entries(tree as Tree) })
  }
  return readVoyage({ v: 1, name, frames })
}

// Only replay the interrupted GET, never the full chain. Limits and explicit cancellation are final.
export async function retry<T>(get: ()=>Promise<T>, signal: AbortSignal, wait: ()=>Promise<void>) {
  signal.throwIfAborted()
  try { return await get() }
  catch (error) {
    signal.throwIfAborted()
    if (!(error instanceof TypeError || error instanceof Error &&
      (error.name === 'TimeoutError' || error.message === 'transient'))) throw error
    await wait()
    signal.throwIfAborted()
    return get()
  }
}

export function github(input: string, history: boolean, signal: AbortSignal, progress: Progress) {
  return publicVoyage(input,history,endpoint=>retry(
    ()=>request('https://api.github.com/'+endpoint,AbortSignal.any([signal,AbortSignal.timeout(20_000)])),
    signal,()=>new Promise<void>(resolve=>setTimeout(resolve,800))
  ),progress)
}
