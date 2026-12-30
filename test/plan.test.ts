import test from 'node:test'
import assert from 'node:assert/strict'
import * as fc from 'fast-check'
import { plan, census, MAX_ISLANDS, MAX_LOTS } from '../atlas/plan.ts'
import type { Voyage, Entry } from '../atlas/voyage.ts'
import { trend, difference, describeChange, signedBytes } from '../atlas/history.ts'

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

test('a one-byte resize stays visible even when both rounded sizes match', () =>
  fc.assert(fc.property(fc.integer({min:0,max:2**36-1}),from=>{
    const to = from+1
    for (const [a,b] of [[from,to],[to,from]]) {
      const text = describeChange({path:'a',from:a,to:b})
      const [old,next] = text.split(' → ')
      assert.notEqual(old,next)
      if (next.startsWith(old+' ')) assert.ok(text.endsWith('('+signedBytes(b-a)+')'))
    }
  })))

test('range swaps reverse every path, and byte deltas compose across arbitrary endpoints', () =>
  fc.assert(fc.property(files,files,files,fc.constantFrom('', 'src/', '海港/'), (a,b,c,prefix)=>{
    const data: Voyage = { v:1,name:'compare',frames:[a,b,c].map(files=>({files})) }
    const m=plan(data,prefix)
    const between=(i:number,j:number)=>difference(m,data.frames[j],data.frames[i])
    const ac=between(0,2), ca=between(2,0)
    assert.equal(ac.net,between(0,1).net+between(1,2).net)
    assert.equal(ac.net+ca.net,0)
    assert.equal(ac.added,ca.removed)
    assert.equal(ac.resized,ca.resized)
    assert.equal(ac.removed,ca.added)
    assert.deepEqual(new Map(ac.changes.map(p=>[p.path,[p.from,p.to]])),
      new Map(ca.changes.map(p=>[p.path,[p.to,p.from]])))
    assert.equal(between(0,0).changes.length,0)
    assert.equal(between(-1,2).net,census(m,data.frames[2]).size)
    for (const path of m.address.keys()) {
      const expected = [a,b,c].map(rows=>rows.find(([p])=>p===path)?.[1])
      assert.deepEqual(trend(data,path),expected)
    }
  })))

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
