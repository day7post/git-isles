import type { Voyage, Entry, Frame } from './voyage.ts'
import { language, languages } from './languages.ts'

export type Point = { x: number; z: number }
export type Lot = Point & { index: number; island: number; angle: number }
export type Island = Point & {
  key: string | null; index: number; radius: number; level: number; lots: Lot[]
}
export type Plan = {
  islands: Island[]; lots: Lot[]; address: Map<string, Lot>; prefix: string
}
export const BEARING = 0.49
export const MAX_ISLANDS = 12
export const MAX_LOTS = 28

export function rotate(x: number, z: number, angle: number): Point {
  const c = Math.cos(angle), s = Math.sin(angle)
  return { x: c * x + s * z, z: c * z - s * x }
}

export function random(key: string) {
  let n = 1
  for (let i = 0; i < key.length; i++) n = Math.imul(n ^ key.charCodeAt(i), 16777619)
  return () => ((n = Math.imul(n, 1664525) + 1013904223 | 0) >>> 0) / 4294967296
}

// A compact street grid with a plaza reserved for the lighthouse or windmill.
function streets(count: number, plaza: boolean) {
  const seats: Point[] = []
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
    const x = i * 1.52, z = j * 1.48
    if (!plaza || i || j) seats.push({ x, z })
  }
  return seats.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).slice(0, count)
}

// Lay out in the camera's ground plane. Advance along a ray past each forbidden disk.
function anchor(index: number, radius: number, n: number, placed: Island[], portrait: boolean) {
  if (!index) return { x: 0, z: 0 }
  if (portrait) {
    const side = index % 2 === 1 ? -1 : 1
    const offset = n >= 9 ? (radius+0.83)*1.02 : n < 4 ? 1.6 : 3.25
    const x = side * (index % 4 < 2 ? -1 : 1) * offset
    let z = 0
    for (const island of placed) {
      const p = rotate(island.x,island.z,-BEARING)
      const square = (radius + island.radius + 1.6) ** 2 - (p.x-x) ** 2
      if (square > 0) z = Math.max(z, side * p.z + Math.sqrt(square))
    }
    return rotate(x,side*z,BEARING)
  }
  const k = n - 1
  const phase = k % 4 === 0 ? -Math.PI/k+0.035 : k%2 ? -0.23 : -0.09
  const angle = 2 * Math.PI * (index - 1) / k + phase
  const { x, z } = rotate(Math.cos(angle), Math.sin(angle), BEARING)
  let d = 0
  for (const other of placed) {
    const clearance = radius + other.radius + 1.6
    const across = x * other.z - z * other.x
    if (Math.abs(across) < clearance) {
      d = Math.max(d, x * other.x + z * other.z + Math.sqrt(clearance ** 2 - across ** 2))
    }
  }
  return { x: d * x, z: d * z }
}

export function plan(voyage: Voyage, prefix = '', portrait = false): Plan {
  const address = new Map<string, Lot>()
  const islands: Island[] = [], lots: Lot[] = []
  const unique = new Set<string>()
  for (const frame of voyage.frames) for (const [path] of frame.files) {
    if (path.startsWith(prefix)) unique.add(path)
  }
  const groups = new Map<string, string[]>()
  for (const path of [...unique].sort()) {
    const key = path.slice(prefix.length, path.indexOf('/', prefix.length) + 1)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(path)
  }
  const ranked: [string | null, string[]][] = [...groups].sort((a, b) => b[1].length - a[1].length)
  if (ranked.length > MAX_ISLANDS) {
    const rest = ranked.splice(MAX_ISLANDS - 1).flatMap(([, files]) => files)
    ranked.push([null, rest])
  }
  ranked.forEach(([key, files], index) => {
    const rng = random(prefix + (key ?? '*'))
    const count = Math.min(MAX_LOTS, files.length)
    const seats = streets(count, index < 2)
    const radius = Math.max(index ? 3 : 4.6, ...seats.map(p => Math.hypot(p.x, p.z) + (index ? 2 : 2.47)))
    const level = index === 0 ? 1.35 : 0.65 + rng() * 0.72
    const p = anchor(index, radius, ranked.length, islands, portrait)
    const angle = (rng() - 0.5) * 0.65
    const island: Island = { ...p, key, radius, level, index, lots: [] }
    islands.push(island)
    for (const seat of seats) {
      const q = rotate(seat.x, seat.z, angle)
      const lot = { x: p.x + q.x, z: p.z + q.z, angle, island: index, index: lots.length }
      lots.push(lot)
      island.lots.push(lot)
    }
    files.forEach((path, i) => address.set(path, island.lots[Math.floor(i * count / files.length)]))
  })
  return { islands, lots, address, prefix }
}

export type Parcel = { files: Entry[]; size: number; kind: number; floors: number; changed: boolean }
export type Census = ReturnType<typeof census>
export type Change = { path: string; from?: number; to?: number }

export function census(plan: Plan, frame: Frame, before?: Frame) {
  const houses: Parcel[] = plan.lots.map(() => ({ files: [], kind: 0, size: 0, floors: 0, changed: false }))
  const towns = plan.islands.map(() => ({ count: 0, size: 0 }))
  const weights = new Float64Array(languages.length)
  const kinds = languages.map(() => 0)
  const old = new Map(before?.files)
  const changes: Change[] = []
  let size = 0, count = 0, added = 0, resized = 0, removed = 0
  for (const entry of frame.files) {
    const [path, bytes] = entry
    const lot = plan.address.get(path)
    if (!lot) continue
    const house = houses[lot.index], town = towns[lot.island]
    house.files.push(entry)
    house.size += bytes
    town.size += bytes
    town.count++
    count++
    size += bytes
    if (before && old.get(path) !== bytes) {
      if (old.has(path)) resized++
      else added++
      changes.push({path,from:old.get(path),to:bytes})
      house.changed = true
    }
    old.delete(path)
  }
  for (const [path,from] of old) if (plan.address.has(path)) {
    removed++
    changes.push({path,from})
  }
  for (const house of houses) {
    if (!house.files.length) continue
    weights.fill(0)
    for (const [path, bytes] of house.files) {
      const kind = language(path)
      kinds[kind]++
      weights[kind] += bytes || 1
    }
    house.kind = weights.indexOf(Math.max(...weights))
    house.floors = Math.min(7, 1 + Math.floor(Math.log2(1 + house.size / 950)))
  }
  return { houses, towns, size, count, kinds, added, removed, resized, changes }
}
