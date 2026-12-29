import { Group, type Material } from 'three'
import { Batch, type V } from './batch.ts'
import { BEARING, rotate, type Plan } from '../atlas/plan.ts'
import { balloon } from './balloon.ts'

const sail = '#fff8e1', oak = '#7f4730', red = '#ff4a21'
function sloop(material: Material, accent: string) {
  const b = new Batch()
  const hull: V[] = [[0,0.21,1.12],[0.28,0.18,0.55],[0.35,0.18,-0.25],
    [0.23,0.21,-0.91],[-0.23,0.21,-0.91],[-0.35,0.18,-0.25],[-0.28,0.18,0.55]]
  const keel = ([x,,z]: V): V => [x*0.63,-0.1,z*0.82]
  for (let i=0; i<hull.length; i++) {
    const p = hull[i], q = hull[(i+1)%hull.length]
    b.face(oak,keel(p),keel(q),q,p)
    b.face('#ebb674',p,q,[0,0.17,0])
  }
  b.box(sail,0,0.18,-0.39,0.44,0.17,0.47)
  b.box(accent,0,0.34,-0.39,0.48,0.048,0.52)
  b.taper(oak,0,0.18,0.12,0.036,0.019,1.98,6)
  const panel = (color: string,a: V,c: V,d: V) => {
    b.face(color,a,c,d)
    b.face(color,d,c,a)
  }
  // Two set sails, each cut around a raised centre seam.
  for (const side of [-1,1]) {
    const top: V = [0,side === 1 ? 1.71 : 2.01,0.12]
    const a: V = [0,0.52,0.12+side*0.045]
    const c: V = [0.25,0.49,0.12+side*0.5]
    const end: V = [0.15,0.53,0.12+side*0.91]
    panel(sail,a,top,c)
    panel(sail,c,top,end)
    panel(accent,c,end,[0.21,0.46,0.12+side*0.92])
  }
  panel(red,[0,2.14,0.12],[0,1.95,0.12],[0.12,2.01,-0.35])
  return b.mesh(material,false)
}

export function traffic(plan: Plan, material: Material, reach: number) {
  const group = new Group()
  const boats = [red,'#027e9a','#fda930'].map(c => sloop(material,c))
  const pivot = plan.islands[0]
  const routes = [-1.52,1.31,-0.51].map((angle,i) => {
    const boat = boats[i]
    group.add(boat)
    const dir = rotate(Math.sin(angle),Math.cos(angle),BEARING)
    let d = pivot.radius+2.26
    for (const island of plan.islands) {
      const q = island.x*dir.z-island.z*dir.x
      const clear = island.radius+2.35
      if (Math.abs(q)<clear) d = Math.max(d, island.x*dir.x+island.z*dir.z+Math.sqrt(clear**2-q**2))
    }
    boat.position.set(dir.x*d,0,dir.z*d)
    boat.scale.setScalar(i === 2 ? 0.74 : 1.02)
    return (t: number) => {
      boat.position.y = Math.sin(t*1.5+i)*0.035
      boat.rotation.set(0.035*Math.sin(t+i),BEARING+(i%2 ? -1.12 : 1.22)+0.18*Math.sin(t*0.36),0.05*Math.cos(t*2+i))
    }
  })

  const wing = new Batch()
  for (const k of [1,-1]) {
    const base: V = [0,0,0], tip: V = [k*0.43,0.04,-0.13], joint: V = [k*0.22,0.12,0]
    wing.face(sail,base,joint,[0,0,-0.14])
    wing.face(sail,base,[0,0,-0.14],joint)
    wing.face(sail,[0,0,-0.14],joint,tip)
    wing.face(sail,[0,0,-0.14],tip,joint)
  }
  const gull = wing.mesh(material,false)
  const flock = Array.from({length:5},(_,i) => {
    const bird = gull.clone()
    bird.scale.setScalar(i%2 ? 0.68 : 0.89)
    group.add(bird)
    return bird
  })
  const globe = balloon(material)
  const left = Math.min(...plan.islands.map(i=>rotate(i.x,i.z,-BEARING).x-i.radius))
  const position = rotate(left-1.12,-2.75,BEARING)
  group.add(globe)
  function animate(t: number, aspect: number) {
    globe.visible = aspect > 1.23 && plan.islands.length > 2
    const s = Math.min(1.52,reach*0.087)
    globe.scale.setScalar(s)
    globe.rotation.set(0.041*Math.sin(t*0.4),0.12*t,0.045*Math.cos(t*0.52))
    globe.position.set(position.x+0.72*Math.sin(t*0.22),3.42+0.35*Math.cos(t*0.47),position.z)
    for (const sway of routes) sway(t)
    for (let i=0; i<flock.length; i++) {
      const a = 2.57+t*0.128-i*0.137
      const r = reach*(0.68+0.047*(i%3))
      const bird = flock[i]
      bird.position.set(r*Math.sin(a),3.3+0.62*Math.sin(1.67*t+2*i),r*Math.cos(a))
      bird.rotation.set(0.05,a+Math.PI/2,0.15+0.27*Math.sin(1.6*t+i))
      bird.scale.y = 0.58+0.55*Math.cos(t*5+i)
    }
  }
  return { group, animate }
}
