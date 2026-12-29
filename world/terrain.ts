import { Batch, type V } from './batch.ts'
import { random, rotate, type Plan, type Island } from '../atlas/plan.ts'
import { dock, lighthouse, windmill } from './landmarks.ts'
import type { Material } from 'three'

const tau = Math.PI * 2
const grass = '#9ec954'
const sand = ['#f3d49c', '#fada9b', '#ffe1a2', '#ffe7a8']
const cliff = ['#c29573', '#9f7c64', '#dba67c', '#e6b585']
const rock = ['#998a78','#af9f8b','#c5af8f','#d7c29f']
const greens = ['#499941','#95be31','#4ca53e','#77b329','#358c56']
const pick = (t: string[], r: number) => t[Math.floor(r*t.length)]

function tree(b: Batch, x: number, z: number, h: number, k: number) {
  const trunk = '#764727'
  b.gem('#77a23c',x,0.012,z,h*0.34,0.018,h*0.31)
  b.box(trunk,x,0,z,0.085,h*0.54,0.085)
  if (k < 0.38) {
    b.taper('#1c7154',x,0.18*h,z,h*0.137,h*0.106,h*0.44,7)
    b.taper('#228353',x,0.56*h,z,h*0.117,0,h*0.53,7)
  } else if (k < 0.67) {
    b.taper('#268850',x,h*0.14,z,h*0.28,0,h*0.69,7)
    b.taper('#469e3d',x,h*0.42,z,h*0.214,0,h*0.59,7)
  } else {
    b.gem(pick(greens,(k-0.67)/0.33),x,h*0.56,z,h*0.32,h*0.4,h*0.32)
    b.gem('#83b635',x-0.13,h*0.7,z,h*0.22,h*0.26,h*0.23)
  }
}

function terrain(b: Batch, isle: Island, dense: boolean) {
  const { x,z,radius:r,level:y,index } = isle
  const rng = random('shore-' + isle.key)
  const n = 38
  const phase = rng() * tau, facing = 0.57 + 2.37 * index
  const shore: V[] = []
  const bands: V[][] = []
  b.at(x,0,z)
  for (let i=0; i<n; i++) {
    const a = tau * i/n
    const variation = 0.34*Math.sin(a*3+phase)+0.2*Math.sin(a*7-phase)+0.27*rng()-0.15
    const bay = Math.max(0, Math.cos(a-facing))
    const rad = r + variation*(1-bay**6)
    const top = r - 0.82 + variation*0.49
    const v = (len: number, height: number): V => [Math.sin(a)*len,height,Math.cos(a)*len]
    bands.push([v(rad+0.15,-0.28), v(rad,0.09), v(rad-0.13-rng()*0.14,0.2),
      v(top+0.29,0.22+0.1*rng()), v(top+0.17,0.44*y+rng()*0.13),
      v(top+0.12,y-0.19), v(top,y-0.045), v(top-0.069,y)])
    shore.push([x+rad*Math.sin(a),0,z+rad*Math.cos(a)])
  }
  for (let i=0; i<n; i++) {
    const a = bands[i], c = bands[(i+1)%n]
    const colors = ['#ffc67a', pick(sand,rng()),pick(sand,rng()),pick(cliff,rng()),pick(cliff,rng()),'#b58d54','#82ae3b']
    for (let j=0; j<colors.length; j++) b.face(colors[j],a[j],c[j],c[j+1],a[j+1])
    b.face(grass,a.at(-1)!,c.at(-1)!,[0,y,0])
  }

  // Only the narrow band between streets and cliffs is available for trees.
  b.at(x,y,z)
  const clear = (u: number, v: number, margin: number) => {
    const local = rotate(u,v,-facing)
    return (local.z < r-1.98 || Math.abs(local.x) > 0.61) &&
      (index > 1 || Math.hypot(u,v) > 1.16) &&
      isle.lots.every(p => Math.hypot(p.x-x-u,p.z-z-v) > margin)
  }
  for (let i=0; i<r*14; i++) {
    const a = rng()*tau, d = (r-1.26)*Math.sqrt(rng())
    const u = d*Math.cos(a), v = d*Math.sin(a)
    if (!clear(u,v,0.97)) continue
    if (rng() < 0.75) tree(b,u,v,0.56+rng()*1.31,rng())
    else b.gem(pick(greens,rng()),u,0.12,v,0.38,0.34,0.34)
  }
  for (let i=0; i<r*(dense ? 10 : 31); i++) {
    const a = rng()*tau, d = (r-1.18)*Math.sqrt(rng())
    const u = d*Math.cos(a), v = d*Math.sin(a)
    const l = 0.038 + rng()*0.088
    if (clear(u,v,0.7)) b.gem(pick(['#ffc53b','#fffa96','#f4ffd4','#669d30','#7cac42'],rng()),u,0.021,v,l,l*0.75,l)
  }
  for (let i=0; i<r*5; i++) {
    const a = tau*rng()
    if (Math.cos(a-facing) > 0.96) continue
    const d = r+0.6*rng()-0.23
    const l = 0.12+rng()**2*0.46
    b.at(x,0,z,a)
    b.gem(pick(rock,rng()),0,0.057,d,l,l*(0.7+rng()),l*0.84)
    b.gem(pick(rock,rng()),l,0.015,d+0.13,l*0.52,l*0.56,l*0.48)
  }
  b.at(x,y,z,facing)
  for (let i=0; i<Math.floor((r-1.09)/0.19); i++) {
    b.box(i%3 ? '#e3c58b' : '#ebd49b',0,0.006,r-1.09-i*0.19,0.48+rng()*0.12,0.019,0.181)
  }
  dock(b,isle,facing)
  return shore
}

export function landscape(plan: Plan, material: Material, lantern: Material) {
  const b = new Batch(), bulb = new Batch()
  const shores = plan.islands.map(isle => terrain(b,isle,plan.lots.length>120))
  lighthouse(b,bulb,plan.islands[0])
  const fan = plan.islands[1] ? windmill(b,material,plan.islands[1]) : null
  return { shores, fan, land: b.mesh(material), bulb: bulb.mesh(lantern,false) }
}
