import assert from 'node:assert/strict'
import test from 'node:test'
import * as fc from 'fast-check'
import { plan, type Point } from '../atlas/plan.ts'
import { CLEARANCE, sailingLane } from '../atlas/lane.ts'
import type { Entry } from '../atlas/voyage.ts'

const sizes = fc.array(fc.integer({min:1,max:32}),{minLength:1,maxLength:16})
function ports(counts:number[],portrait:boolean) {
  const files = counts.flatMap((n,i)=>Array.from({length:n},(_,j):Entry=>[i+'/'+j,8]))
  return plan({v:1,name:'sea',frames:[{files}]},'',portrait).islands
}

const dist = (a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
test('the entire lane clears each shore and dock, including the closest point inside an edge', () =>
  fc.assert(fc.property(sizes,fc.boolean(),(counts,portrait)=>{
    const islands = ports(counts,portrait)
    const {points} = sailingLane(islands)
    assert.deepEqual(points[0],points.at(-1))
    for(let i=1;i<points.length;i++) {
      const a = points[i-1], b = points[i]
      const x = b.x-a.x, z = b.z-a.z
      assert.ok(dist(a,b)>0)
      for (const s of islands) {
        const u = ((s.x-a.x)*x+(s.z-a.z)*z)/(x*x+z*z)
        const k = Math.min(1,Math.max(0,u))
        assert.ok(Math.hypot(s.x-a.x-x*k,s.z-a.z-z*k)>=s.radius+CLEARANCE-1e-8)
      }
    }
  })))

test('ships wrap continuously, have finite headings and advance by no more than the arc travelled', () =>
  fc.assert(fc.property(sizes,fc.boolean(),fc.integer({min:-50000,max:50000}),fc.nat(100),(counts,p,t,ms)=>{
    const lane = sailingLane(ports(counts,p))
    const last = lane.sail(t).map(s=>({...s}))
    lane.sail(t+lane.length/0.68).forEach((s,i)=>{
      assert.ok(dist(s,last[i])<1e-8)
      assert.ok(Number.isFinite(s.heading))
    })
    const ships = lane.sail(t+ms/1000)
    for (const [i,s] of ships.entries()) {
      assert.ok(dist(s,last[i])<=0.68*ms/1000+1e-8)
      for(const other of ships.slice(0,i)) assert.ok(dist(s,other)>2.4)
    }
  }),{numRuns:400}))
