import { languages } from '../atlas/languages.ts'
import { random, type Census, type Plan } from '../atlas/plan.ts'
import { Camera } from './camera.ts'
import { navigation, pick, type Hit } from './input.ts'
import type { Hooks } from './scene.ts'
import { roofline } from './houses.ts'

// A Canvas 2D nautical chart for browsers without WebGL2. Same addresses and controls.
export function chart(container: HTMLElement, hooks: Hooks) {
  const camera = new Camera()
  const options = { night:false, motion:!matchMedia('(prefers-reduced-motion: reduce)').matches }
  const canvas = document.createElement('canvas')
  canvas.dataset.engine = 'chart'
  container.append(canvas)
  let map: Plan, state: Census, dirty = true, night = false, selected: Hit|null = null, over: Hit|null = null

  function paint(target: HTMLCanvasElement) {
    const ctx = target.getContext('2d')!
    const { width, height, scale, view } = camera
    const dpi = target.width/width
    ctx.setTransform(dpi,0,0,dpi,0,0)
    const sea = ctx.createLinearGradient(0,0,0,height)
    sea.addColorStop(0,night?'#13506b':'#4fc4d0')
    sea.addColorStop(1,night?'#082442':'#157fae')
    ctx.fillStyle = sea
    ctx.fillRect(0,0,width,height)
    const rng = random('coast')
    ctx.strokeStyle = '#e2fffa58'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    for (let i=0;i<width*height/1300;i++) {
      const x = rng()*width, y = rng()*height
      ctx.moveTo(x,y)
      ctx.lineTo(x+4+rng()*15,y)
    }
    ctx.stroke()
    const depth = Math.sin(view.pitch)
    const order = (a:{x:number;z:number},b:{x:number;z:number}) =>
      (a.z-b.z)*Math.cos(view.yaw)+(a.x-b.x)*Math.sin(view.yaw)
    for (const isle of map.islands.slice().sort(order)) {
      const { x,z,level,radius } = isle
      for (const [h,r,color] of [
        [0,0.76,'#ffffff29'],[0,0.41,'#dbffff83'],[0,0.29,night?'#287896':'#6de1d7'],
        [0,0,night?'#917460':'#ffdc91'],[0,-0.48,night?'#605952':'#ca885c'],
        [level,-0.74,night?'#306e5d':'#93c967'],
      ] as const) {
        const p = camera.project(x,h,z)
        ctx.beginPath()
        for (let i=0;i<36;i++) {
          const a = i*Math.PI/18
          const d = scale*(radius+r+0.13*Math.cos(5*a+view.yaw*5))
          ctx.lineTo(p.x+d*Math.cos(a),p.y+d*depth*Math.sin(a))
        }
        ctx.closePath()
        ctx.fillStyle = color
        ctx.fill()
      }
      for (const lot of isle.lots.slice().sort(order)) {
        const house = state.houses[lot.index]
        if (!house.floors) continue
        const base = camera.project(lot.x,level,lot.z)
        const top = camera.project(lot.x,level+roofline(house.floors),lot.z)
        const r = scale*0.54
        ctx.fillStyle = night?'#354563':'#fff4d8'
        ctx.fillRect(base.x-r,top.y,r*2,base.y-top.y)
        ctx.fillStyle = night?'#ffc055':'#29516a'
        for (let i=0;i<house.floors;i++) {
          const y = top.y+(base.y-top.y)*(i+0.5)/house.floors
          for (const k of [-0.6,0.25]) ctx.fillRect(base.x+r*k,y,0.31*r,0.21*r)
        }
        ctx.fillStyle = languages[house.kind].color
        ctx.strokeStyle = (over??selected)?.lot === lot.index ? '#ffe573' : '#234454'
        ctx.lineWidth = Math.max(1,scale*0.047)
        ctx.beginPath()
        ctx.roundRect(top.x-r*1.1,top.y-depth*r*1.68,2.2*r,depth*r*1.92,2)
        ctx.fill()
        ctx.stroke()
      }
    }
  }

  function resize() {
    const { clientWidth:w,clientHeight:h } = container
    if (!w || !h) return
    camera.resize(w,h,map.islands)
    const dpi = Math.min(devicePixelRatio,2)
    canvas.width = Math.round(w*dpi)
    canvas.height = Math.round(h*dpi)
    canvas.style.width = w+'px'
    canvas.style.height = h+'px'
    dirty = true
  }
  function frame() {
    const before = camera.revision
    camera.update(options.motion ? 0.19 : 1)
    if (dirty || before!==camera.revision || night!==options.night) {
      night = options.night
      paint(canvas)
      dirty = false
    }
    hooks.draw(camera)
    requestAnimationFrame(frame)
  }
  const locate = (x:number,y:number) => pick(camera,map,state,x,y)
  navigation(canvas,camera,(x,y)=>hooks.tap(locate(x,y)),(x=0,y=0)=>{
    over = x || y ? locate(x,y) : null
    hooks.hover(over,x,y)
    dirty = true
  })
  requestAnimationFrame(frame)
  function setFrame(next: Census) { state=next; over=selected=null; dirty=true }
  return { camera,options,resize,setFrame,
    setMap(plan: Plan, next: Census) { map=plan; setFrame(next); resize() },
    select(hit: Hit|null) { selected=hit; dirty=true },
    capture() {
      const hi = document.createElement('canvas')
      const scale = Math.min(3,3200/Math.max(camera.width,camera.height))
      hi.width = Math.round(camera.width*scale)
      hi.height = Math.round(camera.height*scale)
      paint(hi)
      return hi
    },
  }
}
