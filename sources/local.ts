import { MAX_FILES, MAX_INPUT, readVoyage, safePath, safeSize, type Entry, type Voyage } from '../atlas/voyage.ts'

export function snapshotFile(data: Voyage, limit = MAX_INPUT) {
  const file = new File([JSON.stringify(data)],'GitIsles.isles.json',{type:'application/json'})
  return file.size <= limit ? file : null
}

export async function openJSON(file: File) {
  if (file.size > MAX_INPUT) throw new Error('limit')
  return readVoyage(JSON.parse(await file.text()))
}

export function folder(files: FileList) {
  const list: Entry[] = []
  let name = ''
  for (const f of files) {
    const path = f.webkitRelativePath || f.name
    const slash = path.indexOf('/')
    if (slash > 0) name ||= path.slice(0,slash)
    const relative = path.slice(slash+1)
    if (safePath(relative) && safeSize(f.size)) list.push([relative,f.size])
    if (list.length > MAX_FILES) throw new Error('limit')
  }
  return readVoyage({ v: 1, name: name || 'Local', frames: [{ files: list }] })
}

export async function drop(data: DataTransfer, signal: AbortSignal) {
  const roots = Array.from(data.items, item => item.webkitGetAsEntry?.()).filter(e => !!e)
  if (!roots.length) return folder(data.files)
  const files: Entry[] = []
  const root = roots.length === 1 && roots[0].isDirectory ? roots[0] : undefined

  async function visit(item: FileSystemEntry, prefix: string): Promise<void> {
    if (signal.aborted) throw signal.reason
    const path = item === root ? '' : prefix + item.name
    if (path && !safePath(path)) return
    if (item.isFile) {
      const f = await new Promise<File>((ok,fail) => (item as FileSystemFileEntry).file(ok,fail))
      if (safeSize(f.size)) files.push([path,f.size])
      if (files.length > MAX_FILES) throw new Error('limit')
    } else if (item.isDirectory) {
      const reader = (item as FileSystemDirectoryEntry).createReader()
      for (;;) {
        const children = await new Promise<FileSystemEntry[]>((ok,fail) => reader.readEntries(ok,fail))
        if (!children.length) break
        for (const child of children) await visit(child,path ? path + '/' : '')
      }
    }
  }
  for (const entry of roots) await visit(entry,'')
  return readVoyage({ v: 1, name: root?.name ?? 'Local', frames: [{ files }] })
}
