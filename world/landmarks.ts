import { type Material } from 'three'
import { Batch } from './batch.ts'
import type { Island } from '../atlas/plan.ts'

const red = '#f13b25', milk = '#fff8df', iron = '#28435a', wood = '#905337'

export function lighthouse(b: Batch, light: Batch, isle: Island) {
  const { x, level, z } = isle
  b.at(x,level,z)
  b.taper('#bb9676',0,0,0,0.86,0.82,0.18,16)
  b.taper(iron,0,0.17,0,0.7,0.64,0.22,16)
  const stripes = [milk,red,milk,red,milk]
  stripes.forEach((c,i) => b.taper(c,0,0.39+i*0.67,0,0.64-i*0.052,0.588-i*0.052,0.67,16))
  b.taper(iron,0,3.72,0,0.38,0.64,0.24,16)
  b.taper(milk,0,3.93,0,0.65,0.65,0.095,16)
  b.taper(iron,0,4.02,0,0.63,0.63,0.065,16)
  light.at(x,level,z).taper('#fffdd2',0,4.08,0,0.345,0.345,0.61,12)
  b.taper(iron,0,4.68,0,0.46,0.46,0.082,16)
  b.taper(red,0,4.76,0,0.47,0.08,0.37,16)
  b.taper(iron,0,5.12,0,0.038,0.027,0.45,6)
  b.gem('#ffd252',0,5.54,0,0.09,0.09,0.09)
  b.face(red,[0,5.24,0],[0.62,5.34,0.08],[0,5.48,0])
  b.face(red,[0,5.48,0],[0.62,5.34,0.08],[0,5.24,0])
  for (let i=0; i<12; i++) {
    b.at(x,level,z,i*Math.PI/6)
    b.box(iron,0,4.08,0.593,0.033,0.28,0.033)
    b.box(iron,0,4.335,0.593,0.33,0.035,0.042)
    if (i%2 === 0) {
      b.box(iron,0,4.08,0.34,0.035,0.62,0.045)
      const j = i % 3
      b.box(iron,0,0.65+j*1.33,0.61-j*0.103,0.135,0.235,0.072)
    }
  }
  b.at(x,level,z,0.48)
  b.box(wood,0,0.18,0.615,0.31,0.52,0.11)
  b.box(iron,0,0.68,0.68,0.45,0.055,0.25)
}

export function windmill(b: Batch, material: Material, isle: Island) {
  const { x, level, z } = isle
  b.at(x,level,z,0.53)
  b.taper('#ded4b9',0,0,0,0.74,0.7,0.29)
  b.taper(milk,0,0.28,0,0.68,0.44,1.97)
  b.taper(wood,0,2.18,0,0.61,0.61,0.11)
  b.taper('#ca4922',0,2.28,0,0.62,0.12,0.67)
  b.box(wood,0,0.05,0.665,0.32,0.54,0.11)
  b.box(iron,0,2.01,0.61,0.15,0.16,0.48)
  const fan = new Batch()
  fan.taper(wood,0,-0.07,0,0.158,0.138,0.22)
  for (let i=0; i<4; i++) {
    fan.at(0,0,0,Math.PI/2*i)
    fan.box(wood,0,0,0.78,0.055,0.075,1.56)
    fan.box(milk,0.142,0.005,0.94,0.24,0.045,1.22)
    for (let j=0; j<5; j++) fan.box('#c48750',0.145,0.047,0.38+j*0.28,0.245,0.012,0.021)
  }
  const blades = fan.mesh(material,false)
  blades.position.set(x+0.43,level+2.09,z+0.74)
  blades.rotation.order = 'YXZ'
  blades.rotation.set(Math.PI/2,0.53,0)
  return blades
}

export function dock(b: Batch, isle: Island, angle: number) {
  const { x,z,radius,level } = isle
  b.at(x,0,z,angle)
  const base = radius - 0.98
  const drift = radius - 0.015
  for (let i=0; i<8; i++) {
    const height = 0.31 + (level-0.31)*(8-i)/8
    b.box('#e7c69e',0,0.15,base+i*0.13,0.68,height-0.103,0.15)
  }
  for (let i=0; i<13; i++) b.box(i%2 ? '#db9152' : '#f0b26c',0,0.21,drift+i*0.116,0.73,0.114,0.108)
  for (const side of [-1,1]) for (const i of [1,6,11]) {
    b.taper(wood,0.34*side,-0.1,drift+i*0.116,0.061,0.061,0.62,7)
    b.taper(milk,0.34*side,0.44,drift+i*0.116,0.064,0.064,0.045,7)
  }
  b.box('#a96a35',-0.13,0.33,drift+1.12,0.25,0.26,0.27)
}
