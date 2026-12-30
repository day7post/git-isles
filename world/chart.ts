import { languages } from '../atlas/languages.ts'
import { random, type Census, type Island, type Plan, type Point } from '../atlas/plan.ts'
import { coast } from '../atlas/coast.ts'
import type { Weather } from '../atlas/climate.ts'
import { sailingLane } from '../atlas/lane.ts'
import type { Camera } from './camera.ts'
import type { Hit } from './input.ts'
import { roofline } from './houses.ts'

const tau = Math.PI*2
const ink = '#193e51', red = '#e94631', ivory = '#fff8df'
type Pen = CanvasRenderingContext2D

function art(isle: Island) {
  const {ring,facing} = coast(isle)
  const trace = (field: 'rad'|'top') => {
    const path = new Path2D()
    for (const v of ring) path.lineTo(v[field]*Math.sin(v.a),v[field]*Math.cos(v.a))
    path.closePath()
    return path
  }
  const rng = random('chart'+isle.key)
  const grove: (Point & {size:number})[] = []
  for (let i=0;i<32;i++) {
    const a = rng()*tau, r = (isle.radius-1.14)*Math.sqrt(rng())
    const x = isle.x+r*Math.sin(a), z = isle.z+r*Math.cos(a)
    if ((isle.index>1 || r>1.2) && Math.cos(a-facing)<0.95 &&
        isle.lots.every(p=>Math.hypot(p.x-x,p.z-z)>0.99) &&
        grove.every(p=>Math.hypot(p.x-x,p.z-z)>0.58)) grove.push({x,z,size:0.5+rng()*0.73})
  }
  return {isle,rim:trace('rad'),lawn:trace('top'),facing,grove}
}

function fill(c: Pen, color: string, ...pts: number[]) {
  c.fillStyle = color
  c.beginPath()
  for (let i=0;i<pts.length;i+=2) c.lineTo(pts[i],pts[i+1])
  c.closePath()
  c.fill()
}
function disc(c: Pen, color: string, r: number, y=0) {
  c.fillStyle = color
  c.beginPath()
  c.arc(0,y,r,0,tau)
  c.fill()
}

function landmark(c: Pen, lighthouse: boolean, time: number, lift: number, night: boolean) {
  const h = (lighthouse?4.12:2.45)*lift
  fill(c,ink,-.71,.15,-.48,-h,.48,-h,.71,.15)
  fill(c,ivory,-.6,.05,-.41,-h,.41,-h,.6,.05)
  if (lighthouse) {
    for (const i of [.22,.6]) fill(c,red,-.58,-i*h,-.51,-(i+.18)*h,.51,-(i+.18)*h,.58,-i*h)
    c.fillStyle=ink
    c.fillRect(-.7,-h-.16,1.4,.23)
    c.fillRect(-.47,-h-.84,.94,.74)
    c.fillStyle='#ffdb66'
    c.fillRect(-.31,-h-.75,.62,.49)
    fill(c,red,-.64,-h-.83,0,-h-1.36,.64,-h-.83)
    if (night) {
      c.translate(0,-h-.49)
      c.rotate(time*.44)
      const lamp=c.createLinearGradient(0,0,8,0)
      lamp.addColorStop(0,'#ffdc77aa')
      lamp.addColorStop(1,'#ffdb6600')
      c.fillStyle=lamp
      c.beginPath()
      c.moveTo(0,0)
      c.lineTo(8,-1.7)
      c.lineTo(8,1.7)
      c.fill()
    }
  } else {
    fill(c,red,-.66,-h,0,-h-.69,.66,-h)
    c.translate(0,-h*.8)
    c.rotate(time*.66)
    for (let i=0;i<4;i++) {
      c.rotate(tau/4)
      c.fillStyle=ink
      c.fillRect(0,-.08,1.48,.12)
      c.fillStyle=ivory
      c.fillRect(.38,-.37,1.1,.29)
    }
    disc(c,ink,.17)
  }
}

// A nautical chart drawn from the model, independent of the WebGL context.
export function chart(canvas: HTMLCanvasElement, camera: Camera) {
  let islands: ReturnType<typeof art>[], lane: ReturnType<typeof sailingLane>, state: Census
  let time = 0, night = false, mark: Hit|null = null, weather: Weather = 'clear'

  function paint(target: HTMLCanvasElement) {
    const c = target.getContext('2d')!
    const { width, height, scale, view } = camera
    const dpi = target.width/width
    const depth = Math.sin(view.pitch), lift = Math.cos(view.pitch)
    const order = (a:Point,b:Point)=>(a.z-b.z)*Math.cos(view.yaw)+(a.x-b.x)*Math.sin(view.yaw)
    const place = (p:Point,y=0)=>{
      const pos = camera.project(p.x,y,p.z)
      c.setTransform(dpi*scale,0,0,dpi*scale,dpi*pos.x,dpi*pos.y)
    }
    c.setTransform(dpi,0,0,dpi,0,0)
    const sea = c.createLinearGradient(0,0,0,height)
    const snow = weather==='snow', wet = weather==='rain'
    sea.addColorStop(0,night?'#123951':snow?'#addce7':wet?'#7bacba':'#84dbd8')
    sea.addColorStop(1,night?'#061d35':snow?'#437caa':wet?'#2c607d':'#2287b0')
    c.fillStyle=sea
    c.fillRect(0,0,width,height)
    c.lineJoin='round'
    c.lineCap='round'
    c.strokeStyle=night?'#90e2ee17':'#05638023'
    c.lineWidth=1
    c.beginPath()
    for(let i=width/2%84;i<width;i+=84) { c.moveTo(i,0); c.lineTo(i,height) }
    for(let i=height/2%84;i<height;i+=84) { c.moveTo(0,i); c.lineTo(width,i) }
    c.stroke()
    const rng = random('waves')
    c.strokeStyle='#e2fffa61'
    c.lineWidth=1.35
    c.beginPath()
    for (let i=0;i<width*height/1560;i++) {
      const x=rng()*width, y=rng()*height, d=2+rng()*5
      c.moveTo(x,y)
      c.quadraticCurveTo(x+d,y+2.6,x+d*2,y)
      c.quadraticCurveTo(x+d*3,y+2.6,x+d*4,y)
    }
    c.stroke()
    c.setLineDash([4,6])
    c.strokeStyle=night?'#f5dc97aa':'#fffdf5b0'
    c.beginPath()
    for (const {x,z} of lane.points) {
      const p=camera.project(x,0,z)
      c.lineTo(p.x,p.y)
    }
    c.stroke()
    c.setLineDash([])
    for (const boat of lane.sail(time)) {
      place(boat)
      c.scale(boat.scale*(Math.sin(boat.heading-view.yaw)>0?1:-1),boat.scale)
      fill(c,ink,-1,0,1,-.09,.58,.3,-.68,.3)
      fill(c,boat.accent,-.91,-.12,.97,-.19,1,-.03,-.94,.06)
      fill(c,ivory,-.12,-.26,-.12,-1.89,-1,-.26)
      fill(c,ivory,.04,-.26,.04,-1.47,.84,-.26)
      fill(c,red,.03,-1.96,-.54,-1.81,.03,-1.67)
    }
    for (const {isle,rim,lawn,facing,grove} of islands.sort((a,b)=>order(a.isle,b.isle))) {
      const {level,radius,index}=isle
      place(isle)
      c.scale(1,depth)
      c.rotate(view.yaw)
      for (const [w,color] of [[2.55,'#cfede42c'],[1.68,'#c9ffed55'],[.91,'#72fff48c'],[.31,'#fff9dfd1']] as const) {
        c.strokeStyle=color
        c.lineWidth=w
        c.stroke(rim)
      }
      c.fillStyle=night?'#806852':'#ffe3a2'
      c.fill(rim)
      c.rotate(-facing)
      for(let i=0;i<12;i++) {
        c.fillStyle=i%2?'#a4643b':'#cb8549'
        c.fillRect(-.33,radius-.63+i*.17,.66,.17)
      }
      place(isle)
      for(const [h,color] of [[0,night?'#3b4152':'#af7353'],[.5,night?'#545268':'#da9f65'],[1,night?'#246059':'#aed067']] as const) {
        c.save()
        c.translate(0,-level*h*lift)
        c.scale(1,depth)
        c.rotate(view.yaw)
        c.fillStyle=snow && h===1 ? (night?'#7c9cc4':'#edfafd') : color
        c.fill(lawn)
        c.lineWidth=.105
        c.strokeStyle=h===1 ? (night?'#3e8e73':'#729943') : color
        c.stroke(lawn)
        c.restore()
      }
      for (const tree of grove) {
        place(tree,level)
        c.scale(tree.size,tree.size)
        fill(c,night?'#0f403d':'#246548',-.36,0,0,-1,.36,0)
        fill(c,night?'#24705b':'#448f4d',-.37,-.1,0,-1.1,0,-.1)
        if (snow) fill(c,ivory,-.2,-.6,0,-1.11,.2,-.6)
      }
      let tower = index<2
      const center = ()=>{
        place(isle,level)
        landmark(c,index===0,time,lift,night)
        tower=false
      }
      for (const lot of isle.lots.slice().sort(order)) {
        if (tower && order(lot,isle)>0) center()
        const house=state.houses[lot.index]
        if (!house.floors) continue
        const h=roofline(house.floors)*lift
        place(lot,level)
        if (mark?.lot===lot.index) disc(c,'#ffdc48',.94,-h/2)
        fill(c,'#1d472e47',-.52,.08,.46,.08,1.1,-.26,.06,-.28)
        c.fillStyle=night?'#385369':ivory
        c.fillRect(-.52,-h,1.04,h+.09)
        c.fillStyle=night?'#243953':'#e3c28e'
        c.fillRect(.26,-h,.26,h+.09)
        c.fillStyle=night || wet ? '#ffd458' : ink
        for (let i=0;i<house.floors;i++) {
          const y=-h+(i+.38)*h/house.floors
          for (const x of [-.39,-.08,.32]) c.fillRect(x,y,.16,.18*lift)
        }
        const r=.32+depth*.68
        fill(c,languages[house.kind].color,-.66,-h+.14,-.39,-h-r,.43,-h-r,.67,-h+.14)
        c.strokeStyle=mark?.lot===lot.index?'#ffd454':ink
        c.lineWidth=Math.max(.048,1/scale)
        c.stroke()
        fill(c,'#0d274943',.43,-h-r,.67,-h+.14,.2,-h+.14)
        fill(c,'#ffffff63',-.6,-h+.08,-.37,-h-r,.43,-h-r,-.26,-h-r+.1)
        if(snow)fill(c,'#eaf9ff',-.47,-h-.71*r,-.39,-h-r,.43,-h-r,.51,-h-.71*r)
      }
      if(tower)center()
    }
    if (wet || snow) {
      c.setTransform(dpi,0,0,dpi,0,0)
      c.fillStyle='#f7fdffce'
      c.strokeStyle='#dbf5ff99'
      c.lineWidth=1.15
      c.beginPath()
      for(let i=0;i<width*height/1720;i++) {
        const f=.56+rng()*.77
        const x=((rng()*width-time*f*(wet?57:16))%width+width)%width
        const y=(rng()*height+time*f*(wet?212:26))%height
        if (wet) {
          c.moveTo(x,y)
          c.lineTo(x-2.3*f,y+8*f)
        } else {
          c.moveTo(x,y)
          c.arc(x,y,1.55*f,0,tau)
        }
      }
      if(wet)c.stroke()
      else c.fill()
    }
  }

  return { canvas,
    setMap(map:Plan,next:Census) {
      islands = map.islands.map(art)
      lane = sailingLane(map.islands)
      state = next
    },
    setFrame(next:Census) { state=next },
    resize() {
      const dpi = Math.min(devicePixelRatio,2)
      canvas.width=Math.round(camera.width*dpi)
      canvas.height=Math.round(camera.height*dpi)
      canvas.style.width=camera.width+'px'
      canvas.style.height=camera.height+'px'
    },
    render(_step:number,elapsed:number,light:number,hit:Hit|null,_hover:boolean,kind: Weather) {
      weather=kind
      time=elapsed
      night=light>=0.5
      mark=hit
      paint(canvas)
    },
    capture() {
      const hi=document.createElement('canvas')
      const scale=Math.min(3,3200/Math.max(camera.width,camera.height))
      hi.width=Math.round(camera.width*scale)
      hi.height=Math.round(camera.height*scale)
      paint(hi)
      return hi
    },
  }
}
