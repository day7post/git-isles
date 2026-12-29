import { OrthographicCamera, Vector3 } from 'three'
import { BEARING, rotate, type Island, type Point } from '../atlas/plan.ts'

export const PITCH = 0.68
const point = new Vector3()
const axes = ['x','z','span','pitch','yaw'] as const

export function frameIslands(islands: Island[], aspect: number) {
  let left = Infinity, back = Infinity, right = -Infinity, front = -Infinity
  for (const island of islands) {
    const p = rotate(island.x,island.z,-BEARING)
    left = Math.min(left,p.x-island.radius)
    right = Math.max(right,p.x+island.radius)
    back = Math.min(back,p.z-island.radius)
    front = Math.max(front,p.z+island.radius)
  }
  const center = rotate((left+right)/2,(front+back)/2,BEARING)
  const span = Math.max((right-left)*1.14/aspect, ((front-back)*Math.sin(PITCH)+2.3)*1.32)
  return { ...center, yaw: BEARING, pitch: PITCH, span }
}

export class Camera {
  lens = new OrthographicCamera(-1,1,1,-1,0.1,400)
  width = 1
  height = 1
  scale = 1
  revision = 0
  target = { x: 0, z: 0, yaw: BEARING, pitch: PITCH, span: 20 }
  view = { ...this.target }
  home = { ...this.target }

  resize(width: number, height: number, islands: Island[]) {
    this.width = width
    this.height = height
    this.home = frameIslands(islands,width/height)
    if (height < 480) this.home.span *= 1.14
    this.target = { ...this.home }
    this.update(1,true)
  }

  focus(p: Point, span: number, offsetX = 0, offsetY = 0) {
    const t = this.target
    t.span = Math.max(4,Math.min(this.home.span,span))
    t.pitch = PITCH
    const offset = rotate(offsetX*t.span/this.height,offsetY*t.span/this.height/Math.sin(t.pitch),t.yaw)
    t.x = p.x+offset.x
    t.z = p.z+offset.z
  }

  orbit(dx: number, dy: number) {
    const t = this.target
    t.yaw -= dx*0.006
    t.pitch = Math.min(1.42,Math.max(0.26,t.pitch+dy*0.005))
  }

  pan(dx: number, dy: number) {
    const t = this.target, limit = Math.max(18,this.home.span*Math.max(1,this.width/this.height))
    const v = rotate(dx,dy/Math.sin(t.pitch),t.yaw)
    t.x = Math.min(limit,Math.max(-limit,t.x-v.x*t.span/this.height))
    t.z = Math.min(limit,Math.max(-limit,t.z-v.z*t.span/this.height))
  }

  zoom(factor: number, x = this.width/2, y = this.height/2) {
    const t = this.target
    const span = Math.max(3.2,Math.min(t.span*factor,this.home.span*1.68))
    const delta = span/t.span-1
    this.pan((x-this.width/2)*delta,(y-this.height/2)*delta)
    t.span = span
  }

  reset() {
    this.target = { ...this.home }
    this.target.yaw += Math.round((this.view.yaw-BEARING)/(2*Math.PI))*2*Math.PI
  }

  update(k: number, dirty = false) {
    const p = this.view
    for (const key of axes) {
      const delta = this.target[key]-p[key]
      if (delta) dirty = true
      p[key] = k >= 1 || Math.abs(delta) < 0.00001 ? this.target[key] : p[key]+delta*k
    }
    if (!dirty) return
    this.revision++
    const half = p.span/2
    this.scale = this.height/p.span
    const lens = this.lens
    lens.left = -half*this.width/this.height
    lens.right = -lens.left
    lens.top = half
    lens.bottom = -half
    // The lowest screen ray still has to start above the water at minimum pitch.
    const distance = Math.max(126, half/Math.tan(p.pitch)+32)
    lens.far = 2*distance+64
    lens.updateProjectionMatrix()
    const dx = distance*Math.cos(p.pitch)
    lens.position.set(p.x+dx*Math.sin(p.yaw),1+distance*Math.sin(p.pitch),p.z+dx*Math.cos(p.yaw))
    lens.lookAt(p.x,1,p.z)
    lens.updateMatrixWorld()
  }

  project(x: number, y: number, z: number) {
    point.set(x,y,z).project(this.lens)
    return { x: (point.x+1)*this.width/2, y: (1-point.y)*this.height/2 }
  }
}
