import { MAX_INPUT, readVoyage, safePath, type Entry } from '../atlas/voyage.ts'

// APPNOTE 4.3.12 & 4.3.16. Treat the central directory as an untrusted list.
// No payload is inflated and no entry is ever written to disk.
export async function zip(file: File) {
  function require(ok: boolean): asserts ok { if (!ok) throw new Error('zip') }
  const offset = Math.max(0,file.size-65557)
  const end = new DataView(await file.slice(offset).arrayBuffer())
  let e = end.byteLength-22
  for (; e>=0; e--) {
    if (end.getUint32(e,true) === 0x06054b50 && e+22+end.getUint16(e+20,true) === end.byteLength) break
  }
  require(e>=0 && end.getUint32(e+4,true) === 0)
  const count = end.getUint16(e+10,true)
  const size = end.getUint32(e+12,true), start = end.getUint32(e+16,true)
  require(count < 65535 && end.getUint16(e+8,true) === count && size <= MAX_INPUT &&
    start + size === offset + e)
  const data = await file.slice(start,start+size).arrayBuffer()
  const dir = new DataView(data), utf8 = new TextDecoder('utf-8',{ fatal: true })
  const entries: Entry[] = []
  let p = 0
  for (let i=0; i<count; i++) {
    require(p+46 <= size && dir.getUint32(p,true) === 0x02014b50 && !(dir.getUint16(p+8,true) & 1))
    const length = dir.getUint16(p+28,true), bytes = dir.getUint32(p+24,true)
    const next = p+46+length+dir.getUint16(p+30,true)+dir.getUint16(p+32,true)
    require(next <= size && bytes !== 0xffffffff && dir.getUint16(p+34,true) === 0)
    let name: string
    try { name = utf8.decode(new Uint8Array(data,p+46,length)) }
    catch { throw new Error('zip') }
    if (!name.endsWith('/') && !name.startsWith('__MACOSX/') && safePath(name)) entries.push([name,bytes])
    p = next
  }
  require(p === size)
  const root = entries[0]?.[0].split('/')[0] + '/'
  const strip = entries.every(([path]) => path.startsWith(root))
  const files = strip ? entries.map(([path,n]) => [path.slice(root.length),n]) : entries
  return readVoyage({ v: 1, name: file.name.replace(/\.zip$/i,'') || 'ZIP', frames: [{ files }] })
}
