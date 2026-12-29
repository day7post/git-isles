import test from 'node:test'
import assert from 'node:assert/strict'
import * as fc from 'fast-check'
import { samples } from '../tools/snapshot.mjs'

test('first-parent sample indices are strictly increasing and include the tip', () => {
  return fc.assert(fc.property(fc.integer({ min: 1, max: 10 ** 7 }), fc.integer({ min: 1, max: 64 }), (n, k) => {
    const ids = samples(n, k)
    assert.equal(ids.length, Math.min(n, k))
    assert.equal(ids.at(-1), n - 1)
    if (ids.length > 1) assert.equal(ids[0], 0)
    assert.ok(ids.every((i, j) => j === 0 || i > ids[j - 1]))
  }))
})
