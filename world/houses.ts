import { type Material } from 'three'
import { languages } from '../atlas/languages.ts'
import { random, type Plan, type Census } from '../atlas/plan.ts'
import { Batch, type V } from './batch.ts'

const plaster = ['#ffe0ad','#ffedce','#fff8e0','#fbb58e','#ffd374','#d6e8df']
const wood = '#6a4430', chalk = '#fff2d5', stone = '#bd9975'
export const roofline = (floors: number) => 0.22 + floors * 0.49

export function village(plan: Plan, state: Census, surface: Material, windows: Material) {
  const b = new Batch(), glass = new Batch()
  const simple = plan.lots.length > 120
  for (const lot of plan.lots) {
    const house = state.houses[lot.index]
    if (!house.floors) continue
    const land = plan.islands[lot.island]
    const from = b.count, windowStart = glass.count
    const rand = random(land.key + ':' + lot.index)
    const angle = lot.angle + (rand() < 0.46 ? Math.PI / 2 : 0)
    const paint = plaster[Math.floor(rand() * plaster.length)]
    const roof = languages[house.kind].color
    const h = roofline(house.floors)
    const w = 0.82 + 0.24 * rand(), d = 0.76 + 0.13 * rand(), x = w / 2, z = d / 2
    b.at(lot.x, land.level, lot.z, angle)
    glass.at(lot.x, land.level, lot.z, angle)
    b.box('#c6b999', 0,0.012,0,w+0.19,0.045,d+0.19)
    b.box(stone, 0,0.056,0,w+0.05,0.115,d+0.05)
    b.box(paint, 0,0.17,0,w,h-0.17,d)
    b.box(chalk, 0,h-0.09,0,w+0.06,0.08,d+0.06)
    b.box(wood, 0,h-0.01,0,w+0.14,0.055,d+0.14)

    // Gable ends, overhanging clay tiles, ridge cap and chimney.
    const peak = h + 0.31 + rand() * 0.14
    for (const side of [1, -1]) {
      const a = side * x
      b.face(paint, [a,h,z*side], [a,h,-z*side], [a,peak,0])
      const p: V = [-side*(x+0.09),h+0.04,side*(z+0.09)]
      const q: V = [side*(x+0.09),h+0.04,side*(z+0.09)]
      b.face(roof,p,q,[q[0],peak,0],[p[0],peak,0])
      b.face(roof,q,p,[p[0],peak,0],[q[0],peak,0])
      if (!simple) {
        for (let i = 1; i < 4; i++) {
          const k = i / 4
          const y = peak - k*(peak-h-0.04)
          b.box(roof,0,y-0.011,k*p[2],w+0.17,0.024,0.037)
        }
      }
    }
    b.box(roof,0,peak-0.03,0,w+0.22,0.064,0.075)
    b.box(stone,-x*0.54,h+0.07,-0.13,0.155,0.42,0.15)
    if (!simple) b.box(wood,-x*0.54,h+0.48,-0.13,0.185,0.05,0.18)
    const shutters = rand() > 0.5 ? '#227478' : '#a14c37'
    for (let wall = 0; wall < 4; wall++) {
      const yaw = angle + wall * Math.PI / 2
      const depth = (wall % 2 ? x : z)
      const dx = (wall % 2 ? z : x) * 0.48
      b.at(lot.x,land.level,lot.z,yaw)
      glass.at(lot.x,land.level,lot.z,yaw)
      for (let j = 0; j < house.floors; j++) {
        const y = 0.25 + j * 0.49
        for (const px of [-dx, dx]) {
          if (j === 0 && wall === 0 && px < 0) {
            b.box(wood,px,0.075,depth,0.214,0.42,0.032)
            b.box(chalk,px,0.053,depth+0.053,0.27,0.051,0.15)
            continue
          }
          const light = rand() < 0.27 ? '#716467' : '#fff0c4'
          const a = depth + 0.016
          glass.face(light,[px-0.076,y,a],[px+0.076,y,a],[px+0.076,y+0.25,a],[px-0.076,y+0.25,a])
          if (!simple) {
            b.box(shutters,px-0.108,y,depth,0.053,0.25,0.041)
            b.box(shutters,px+0.108,y,depth,0.053,0.25,0.041)
            b.box(chalk,px,y-0.03,depth,0.23,0.036,0.102)
          }
        }
        if (!simple && wall % 2 === 0 && j && j % 2) {
          b.box(chalk,0,y-0.065,depth,w-0.07,0.055,0.325)
          b.box(wood,0,y+0.089,depth+0.15,w-0.09,0.026,0.024)
          for (let k = -2; k <= 2; k++) b.box(wood,k*0.16,y-0.01,depth+0.15,0.018,0.11,0.018)
        }
      }
    }
    if (!simple && rand() > 0.35) {
      b.at(lot.x,land.level,lot.z,angle)
      for (let i = 0; i < 7; i++) {
        b.box(i%2 ? chalk : roof,(i-3)*w/7,0.515,z+0.09,w/7,0.075,0.25)
      }
    }
    if (house.changed) {
      b.rise(from,land.level)
      glass.rise(windowStart,land.level)
    }
  }
  return [b.mesh(surface), glass.mesh(windows,false)]
}
