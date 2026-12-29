import test from 'node:test'
import assert from 'node:assert/strict'
import { MeshBasicMaterial } from 'three'
import * as fc from 'fast-check'
import { village } from '../world/houses.ts'
import { plan, census } from '../atlas/plan.ts'
import type { Entry } from '../atlas/voyage.ts'

test('instancing survives all floor counts, empty frames and repeated scrubbing', () => {
  const material = new MeshBasicMaterial()
  return fc.assert(fc.property(fc.integer({ min:1, max:600 }), fc.integer({ min:0,max:64 }),
    fc.double({ min:0, max:1, noNaN:true }), (count,size,growth) => {
      const entries = Array.from({length:count},(_,i):Entry => [i%9+'/'+i+'.ts',size*4096])
      const frames = [{files:[]}, {files:entries}]
      const map = plan({name:'x',v:1,frames})
      const { meshes, update } = village(map,material,material)
      const full = census(map,frames[1],frames[0]), empty = census(map,frames[0],frames[1])
      for (const state of [full,empty,full]) {
        update(state,growth)
        for (const mesh of meshes) {
          assert.ok(mesh.count <= mesh.instanceMatrix.count)
          if (state===empty) assert.equal(mesh.count,0)
        }
        assert.equal(meshes[0].count,state===empty ? 0 : map.lots.length)
        assert.equal(meshes[4].count,state.houses.reduce((a,h)=>a+h.floors,0))
        assert.ok(meshes[1].instanceMatrix.array.every(Number.isFinite))
      }
    }),{numRuns:45})
})
