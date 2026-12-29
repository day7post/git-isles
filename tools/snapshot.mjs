#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { basename, resolve } from 'node:path'
import { writeFileSync } from 'node:fs'
import { MAX_INPUT, MAX_RECORDS, readVoyage, safePath, safeSize } from '../atlas/voyage.ts'

// Round to the nearest equally spaced first-parent commit, always retaining HEAD.
export function samples(length, requested) {
  if (!Number.isInteger(requested) || requested < 1 || requested > 64) throw new Error('Choose 1–64 frames')
  const n = Math.min(length, requested)
  return Array.from({ length: n }, (_, i) =>
    n === 1 ? length - 1 : Math.round(i * (length - 1) / (n - 1)))
}

export function snapshot(path, requested = 32, name = basename(resolve(path))) {
  const git = (...args) => execFileSync('git', ['-C', path, ...args], {
    windowsHide: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
  })
  const log = git('log', '--no-show-signature', '--first-parent', '--format=%H %ct', 'HEAD')
    .trim().split('\n').reverse()
  const cache = new Map()
  function tree(index) {
    if (cache.has(index)) return cache.get(index)
    const [id, seconds] = log[index].split(' ')
    if (!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(id)) throw new Error('Invalid commit')
    const files = []
    for (const record of git('ls-tree', '-rlz', '--full-tree', id).split('\0')) {
      if (!record) continue
      const tab = record.indexOf('\t')
      const [, type, , bytes] = record.slice(0, tab).split(/ +/)
      const path = record.slice(tab + 1)
      if (type === 'blob' && safePath(path) && safeSize(+bytes)) files.push([path, +bytes])
    }
    const frame = { id, at: Number(seconds), files }
    cache.set(index, frame)
    return frame
  }
  const tip = tree(log.length - 1)
  samples(log.length, requested)
  let n = Math.min(requested, Math.max(1, Math.floor(MAX_RECORDS / Math.max(1, tip.files.length))))
  while (n >= 1) {
    const frames = samples(log.length, n).map(tree)
    const data = { v: 1, name, frames }
    if (frames.reduce((sum, f) => sum + f.files.length, 0) <= MAX_RECORDS &&
        Buffer.byteLength(JSON.stringify(data)) <= MAX_INPUT) return readVoyage(data)
    n = Math.floor(n / 2)
  }
  throw new Error('Tree too large. Try a smaller repository.')
}

if (import.meta.main) {
  const [, , path = '.', output, count = '32'] = process.argv
  const json = JSON.stringify(snapshot(path, Number(count)))
  if (output && output !== '-') writeFileSync(output, json, { flag: 'wx' })
  else process.stdout.write(json)
}
