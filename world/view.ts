import type { Census, Plan } from '../atlas/plan.ts'
import { climate, type Weather } from '../atlas/climate.ts'
import { Camera } from './camera.ts'
import { chart } from './chart.ts'
import { model } from './scene.ts'
import { navigation, pick, type Hit } from './input.ts'

type Hooks = {
  tap: (hit: Hit | null) => void
  hover: (hit: Hit | null, x: number, y: number) => void
  draw: (camera: Camera) => void
}

// One clock, one camera and one hit test. Switching renderers never re-imports a project.
export function createWorld(container: HTMLElement, hooks: Hooks) {
  const camera = new Camera()
  const options = { ...climate(location.search), motion:!matchMedia('(prefers-reduced-motion: reduce)').matches }
  let map: Plan, frame: Census, selected: Hit|null = null, over: Hit|null = null
  let dirty = true, elapsed = 0, last = 0, painted = 0, dark = 0, lost = false
  let globe: ReturnType<typeof model>, paper: ReturnType<typeof chart> | undefined
  let active: NonNullable<typeof globe> | ReturnType<typeof chart>

  function surface(name: string) {
    const canvas = document.createElement('canvas')
    canvas.dataset.view = name
    const locate = (x:number,y:number)=>pick(camera,map,frame,x,y)
    navigation(canvas,camera,(x,y)=>hooks.tap(locate(x,y)),(x,y)=>{
      over = x===undefined ? null : locate(x,y!)
      dirty = true
      canvas.style.cursor = over ? 'pointer' : ''
      hooks.hover(over,x??0,y??0)
    })
    return canvas
  }

  function switchTo(flat: boolean) {
    if (!flat && !globe) {
      const canvas = surface('3d')
      try { globe = model(canvas,camera) }
      catch { globe = null }
      canvas.addEventListener('webglcontextrestored',()=>{ lost = false })
      canvas.addEventListener('webglcontextlost',e=>{
        e.preventDefault()
        lost = true
        if (active === globe) switchTo(true)
      })
    }
    const next = !flat && globe && !lost ?
      globe : (paper ??= chart(surface('chart'),camera))
    if (active === next) return
    active = next
    container.replaceChildren(active.canvas)
    over = null
    dirty = true
    if (map) {
      active.setMap(map,frame)
      active.resize()
      hooks.hover(null,0,0)
    }
  }

  function resize() {
    const { clientWidth:w,clientHeight:h } = container
    if (!w || !h) return
    camera.resize(w,h,map.islands)
    active.resize()
    dirty = true
  }

  function draw(ms: number, force=false) {
    const dt = Math.min(0.1,Math.max(0,(ms-last)/1000))
    last = ms
    const k = options.motion ? 1-Math.exp(-10*dt) : 1
    if (options.motion) elapsed += dt
    const revision = camera.revision
    camera.update(k)
    hooks.draw(camera)
    const target = +options.night
    const live = options.motion && (active===globe || ms-painted>=1000/15)
    if (!force && !dirty && !live && revision===camera.revision && dark===target) return
    dark = Math.abs(target-dark)<0.001 ? target : dark+(target-dark)*k
    active.render(options.motion ? dt : 1,elapsed,dark,over??selected,!!over,options.weather)
    dirty = false
    painted = ms
  }

  function tick(ms:number) {
    if (map && !document.hidden && ms-last>1000/70) draw(ms)
    requestAnimationFrame(tick)
  }
  switchTo(new URLSearchParams(location.search).get('view')==='chart')
  requestAnimationFrame(tick)
  return {
    camera, options, resize,
    get flat() { return active===paper },
    toggle() { switchTo(active!==paper) },
    motion() { options.motion = !options.motion; dirty = true },
    weather(kind: Weather) { options.weather = kind; dirty = true },
    setMap(next: Plan, state: Census) {
      map = next
      frame = state
      selected = over = null
      active.setMap(map,frame)
      resize()
    },
    setFrame(next: Census) {
      frame = next
      selected = over = null
      active.setFrame(frame,options.motion)
      dirty = true
    },
    select(hit: Hit|null) { selected = hit; dirty = true },
    capture() { draw(performance.now(),true); return active.capture() },
  }
}
