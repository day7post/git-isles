import test from 'node:test'
import assert from 'node:assert/strict'
import * as fc from 'fast-check'
import { Camera } from '../world/camera.ts'
import { pick } from '../world/input.ts'
import { census, plan } from '../atlas/plan.ts'
import { roofline } from '../world/houses.ts'

const pos = fc.double({ min: -540, max: 540, noNaN: true })
const size = fc.integer({ min: 280, max: 2400 })
const data = { v: 1 as const, name: 'test', frames: [{ files: [['readme',0] as [string,number]] }] }
const map = plan(data), state = census(map,data.frames[0])

test('zoom leaves the point at target height under the cursor', () => {
  return fc.assert(fc.property(size,size,pos,pos,pos,pos,fc.double({ min: 0.08, max: 3, noNaN: true }),
    (w,h,x,z,dx,dy,zoom) => {
      const cam = new Camera()
      cam.resize(w,h,map.islands)
      cam.orbit(dx,dy)
      cam.update(1)
      const before = cam.project(x/200,1,z/200)
      cam.zoom(zoom,before.x,before.y)
      cam.update(1)
      const after = cam.project(x/200,1,z/200)
      assert.ok(Math.hypot(after.x-before.x,after.y-before.y) < 1e-7)
    }))
})

test('spinning and zooming cannot invert the map or detach a roof from its hit area', () => {
  return fc.assert(fc.property(size,size,pos,pos,fc.integer({ min: -200, max: 200 }), (w,h,dx,dy,logZoom) => {
    const cam = new Camera()
    cam.resize(w,h,map.islands)
    cam.orbit(dx,dy)
    cam.zoom(2**logZoom)
    cam.update(1)
    const p = map.lots[0]
    const { x,y } = cam.project(p.x,map.islands[0].level+roofline(1),p.z)
    assert.ok(cam.view.pitch > 0 && cam.view.pitch < Math.PI/2 && cam.view.span >= 3.2)
    assert.equal(pick(cam,map,state,x,y)?.lot,0)
  }))
})
