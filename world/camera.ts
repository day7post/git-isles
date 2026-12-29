import { OrthographicCamera, Vector3 } from 'three'
import { BEARING, rotate, type Island } from '../atlas/plan.ts'

export const PITCH = 0.68
const point = new Vector3()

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
  target = { x: 0, z: 0, yaw: BEARING, pitch: PITCH, span: 20 }
  view = { ...this.target }
  home = { ...this.target }

  resize(width: number, height: number, islands: Island[]) {
    this.width = width
    this.height = height
    this.home = frameIslands(islands,width/height)
    this.target = { ...this.home }
    this.update(1)
  }

  update(k: number) {
    const p = this.view
    for (const key of Object.keys(p) as (keyof typeof p)[]) p[key] += (this.target[key]-p[key])*k
    const half = p.span/2
    this.scale = this.height/p.span
    const lens = this.lens
    lens.left = -half*this.width/this.height
    lens.right = -lens.left
    lens.top = half
    lens.bottom = -half
    lens.updateProjectionMatrix()
    const dx = 126*Math.cos(p.pitch)
    lens.position.set(p.x+dx*Math.sin(p.yaw),1+126*Math.sin(p.pitch),p.z+dx*Math.cos(p.yaw))
    lens.lookAt(p.x,1,p.z)
    lens.updateMatrixWorld()
  }

  project(x: number, y: number, z: number) {
    point.set(x,y,z).project(this.lens)
    return { x: (point.x+1)*this.width/2, y: (1-point.y)*this.height/2 }
  }
}
