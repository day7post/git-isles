import { Box3, Raycaster, Vector2, Vector3 } from 'three'
import type { Plan, Census } from '../atlas/plan.ts'
import { roofline } from './houses.ts'
import type { Camera } from './camera.ts'

export type Hit = { island: number; lot?: number }
const raycaster = new Raycaster(), screen = new Vector2(), bounds = new Box3(), hit = new Vector3()

export function pick(camera: Camera, plan: Plan, state: Census, x: number, y: number) {
  screen.set(2*x/camera.width-1,1-2*y/camera.height)
  raycaster.setFromCamera(screen,camera.lens)
  const ray = raycaster.ray
  let nearest = Infinity, target: Hit | null = null
  for (const island of plan.islands) {
    const { level, radius, index } = island
    if (!state.towns[index].count) continue
    for (const lot of island.lots) {
      const { floors } = state.houses[lot.index]
      if (!floors) continue
      bounds.min.set(lot.x-0.54,level,lot.z-0.51)
      bounds.max.set(lot.x+0.54,level+roofline(floors)+0.29,lot.z+0.51)
      if (ray.intersectBox(bounds,hit)) {
        const dist = ray.origin.distanceTo(hit)
        if (dist < nearest) {
          nearest = dist
          target = { island: index, lot: lot.index }
        }
      }
    }
    for (const h of [level,0]) {
      const dist = (h-ray.origin.y)/ray.direction.y
      ray.at(dist,hit)
      if (dist < nearest && Math.hypot(hit.x-island.x,hit.z-island.z) < radius-(h ? 0.71 : 0)) {
        target = { island: index }
        nearest = dist
      }
    }
  }
  return target
}

export function navigation(canvas: HTMLCanvasElement, camera: Camera,
  tap: (x: number, y: number) => void, hover: (x?: number, y?: number) => void) {
  const touches = new Map<number, PointerEvent>()
  let down: PointerEvent | null = null, dragged = false
  canvas.oncontextmenu = e => e.preventDefault()
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId,e)
    down = e
    dragged = touches.size > 1
    hover()
  }
  canvas.onpointermove = e => {
    const prev = touches.get(e.pointerId)
    const { clientX: x, clientY: y } = e
    if (!down || !prev) {
      if (!touches.size && e.pointerType !== 'touch') hover(x,y)
      return
    }
    if (!dragged && Math.hypot(x-down.clientX,y-down.clientY) < 5) return
    dragged = true
    canvas.style.cursor = 'grabbing'
    const dx = x-prev.clientX, dy = y-prev.clientY
    if (touches.size > 1) {
      const other = [...touches.values()].find(v => v.pointerId !== e.pointerId)!
      const ox = other.clientX, oy = other.clientY
      const before = Math.hypot(prev.clientX-ox,prev.clientY-oy), now = Math.hypot(x-ox,y-oy)
      if (Math.min(before,now) > 6) camera.zoom(before/now,(x+ox)/2,(y+oy)/2)
      camera.pan(dx/2,dy/2)
    } else if (e.shiftKey || e.buttons === 2 || e.buttons === 4) camera.pan(dx,dy)
    else camera.orbit(dx,dy)
    touches.set(e.pointerId,e)
  }
  function stop(e: PointerEvent) {
    if (!touches.delete(e.pointerId)) return
    if (!touches.size) {
      if (!dragged && e.type === 'pointerup' && e.button === 0) tap(e.clientX,e.clientY)
      down = null
      canvas.style.cursor = ''
    }
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = stop
  canvas.onpointerleave = () => hover()
  canvas.addEventListener('wheel',e => {
    e.preventDefault()
    hover()
    const delta = e.deltaY*(e.deltaMode === 1 ? 16 : 1)
    camera.zoom(Math.exp(Math.max(-0.7,Math.min(0.7,delta*0.0016))),e.clientX,e.clientY)
  },{ passive:false })
}
