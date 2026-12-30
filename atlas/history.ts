import { bytes, type Frame, type Voyage } from './voyage.ts'
import type { Plan } from './plan.ts'

// Frames belong to an immutable imported voyage. Only index visited frames.
// Dropping a voyage also makes its indexes collectible.
const cache = new WeakMap<Frame, ReadonlyMap<string,number>>()

function sizes(frame: Frame) {
  let rows = cache.get(frame)
  if (!rows) cache.set(frame,rows=new Map(frame.files))
  return rows
}

export function trend(data: Voyage, path: string) {
  return data.frames.map(f=>sizes(f).get(path))
}

export type Change = { path: string; from?: number; to?: number }
export type Difference = ReturnType<typeof difference>

export const signedBytes = (n: number) => (n<0?'−':n>0?'+':'')+bytes(Math.abs(n))

export function describeChange({from,to}: Change) {
  const a = from===undefined ? '—' : bytes(from)
  const b = to===undefined ? '—' : bytes(to)
  const delta = from!==undefined && to!==undefined && a===b ? ' ('+signedBytes(to-from)+')' : ''
  return a+' → '+b+delta
}

export function difference(map: Plan, frame: Frame, before?: Frame) {
  const old = before && sizes(before)
  const next = sizes(frame)
  const changes: Change[] = []
  let added = 0, removed = 0, resized = 0, net = 0
  for (const [path,to] of frame.files) {
    const from = old?.get(path)
    if (from===to || !map.address.has(path)) continue
    if (from===undefined) added++
    else resized++
    changes.push({path,from,to})
    net += to-(from??0)
  }
  if (before) for (const [path,from] of before.files) {
    if (next.has(path) || !map.address.has(path)) continue
    removed++
    changes.push({path,from})
    net -= from
  }
  return {changes,added,removed,resized,net}
}
