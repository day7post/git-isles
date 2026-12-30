import test from 'node:test'
import assert from 'node:assert/strict'
import * as fc from 'fast-check'
import { plan, census, MAX_ISLANDS, MAX_LOTS } from '../atlas/plan.ts'
import type { Voyage, Entry } from '../atlas/voyage.ts'

const path = fc.tuple(fc.constantFrom('', 'src/', 'src/test/', '海港/', 'constructor/', '__proto__/'),
  fc.nat(16), fc.constantFrom('.md', '.ts', '.py')).map(([dir, n, ext]) => dir + n + ext)
const files = fc.uniqueArray(fc.tuple(path, fc.integer({ min: 0, max: 2 ** 36 })),
  { selector: e => e[0], maxLength: 100 })
const voyage = (a: Entry[], b: Entry[]): Voyage => ({ v: 1, name: 'isles', frames: [{ files: a }, { files: b }] })

test('a path never moves between frames or with a change in input order', () => {
  return fc.assert(fc.property(files, files, fc.constantFrom('', 'src/', 'src/test/', '海港/'), (a, b, scope) => {
    const map = plan(voyage(a, b), scope)
    assert.deepEqual(map, plan(voyage(b.slice().reverse(), a.slice().reverse()), scope))
    const rotated = plan(voyage(a,b),scope,true)
    const paths = new Set([...a, ...b].map(([p]) => p).filter(p => p.startsWith(scope)))
    assert.deepEqual(new Set(map.address.keys()), paths)
    for (const [path, lot] of map.address) {
      const dest = rotated.address.get(path)!
      assert.equal(lot.index,dest.index)
      assert.equal(lot.island,dest.island)
      const key = map.islands[lot.island].key
      assert.ok(key === null || key === (path.slice(scope.length).split('/').length > 1
        ? path.slice(scope.length).split('/')[0] + '/' : ''))
    }
  }))
})

test('the census conserves paths, languages and bytes including zero-length additions', () => {
  return fc.assert(fc.property(files, files, fc.constantFrom('', 'src/', '海港/'), (a, b, scope) => {
    const v = voyage(a, b)
    const c = census(plan(v, scope), v.frames[1], v.frames[0])
    const subset = b.filter(([p]) => p.startsWith(scope))
    const prev = new Map(a.filter(([p]) => p.startsWith(scope)))
    assert.equal(c.count, subset.length)
    assert.equal(c.size, subset.reduce((s, [, n]) => s + n, 0))
    assert.equal(c.size, c.towns.reduce((s, town) => s + town.size, 0))
    assert.equal(c.count, c.kinds.reduce((a, b) => a + b, 0))
    assert.equal(c.count - prev.size, c.added - c.removed)
    const rebuilt = new Map(prev)
    for (const { path, from, to } of c.changes) {
      assert.equal(rebuilt.get(path),from)
      assert.notEqual(from,to)
      if (to === undefined) rebuilt.delete(path)
      else rebuilt.set(path,to)
    }
    assert.deepEqual(rebuilt,new Map(subset))
    assert.equal(c.changes.length,c.removed+c.added+c.resized)
    assert.equal(c.resized, subset.filter(([p, n]) => prev.has(p) && prev.get(p) !== n).length)
    assert.deepEqual(new Map(c.houses.flatMap(h => h.files)), new Map(subset))
    assert.ok(c.houses.every(h => h.files.length ? h.floors > 0 && h.floors <= 7 : h.floors === 0))
  }))
})

test('crowded trees remain bounded, every street fits its shore, no two shores meet', () => {
  return fc.assert(fc.property(fc.array(fc.integer({ min: 1, max: 120 }), { minLength: 1, maxLength: 30 }), fc.boolean(), (counts, portrait) => {
    const files = counts.flatMap((n, i) => Array.from({ length: n }, (_, j): Entry => [i + '/' + j, j]))
    const map = plan(voyage(files, []), '', portrait)
    assert.equal(map.address.size, files.length)
    assert.ok(map.islands.length <= MAX_ISLANDS)
    assert.equal(new Set(map.address.values()).size, map.lots.length)
    for (const a of map.islands) {
      assert.ok(a.lots.length <= MAX_LOTS)
      for (const p of a.lots) assert.ok(Math.hypot(a.x - p.x, a.z - p.z) < a.radius - 1.95)
      for (const b of map.islands) if (a !== b) {
        assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.radius + b.radius + 1.59)
      }
    }
  }))
})
