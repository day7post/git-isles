import test from 'node:test'
import assert from 'node:assert/strict'
import * as fc from 'fast-check'
import { label, type Rect } from '../atlas/labels.ts'

test('labels cannot cover a toolbar or another label, including on short screens', () => {
  const dim = fc.integer({min:260,max:2048})
  return fc.assert(fc.property(dim,dim,fc.array(fc.tuple(fc.nat(2200),fc.nat(2200),fc.nat(200)),{minLength:15}), (w,h,pins) => {
    const taken: Rect[] = [
      { left:w/2-250,right:w/2+250,top:h-105,bottom:h-12 },
      { left:12,right:360,top:12,bottom:66 },
    ]
    for (const [x,y,width] of pins) {
      const r = label(x,y,width+20,32,{left:6,top:8,right:w-6,bottom:h-8},taken)
      if (!r) continue
      assert.ok(r.left>=6 && r.right<=w-6 && r.top>=8 && r.bottom<=h-8)
      for (const a of taken) {
        assert.ok(Math.min(r.right,a.right)<Math.max(r.left,a.left) || Math.min(r.bottom,a.bottom)<Math.max(r.top,a.top))
      }
      taken.push(r)
    }
    const bottom = label(w/2,h-96,92,33,{left:0,right:w,top:0,bottom:h},taken.slice(0,2))
    assert.ok(bottom && bottom.bottom<h-105)
  }))
})
