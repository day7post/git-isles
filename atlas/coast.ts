import { random, type Island } from './plan.ts'

// Both renderers trace these points, in the same order, down to individual bays.
export function coast({radius,index,key}: Island) {
  const rng = random('shore-'+key)
  const turn = Math.PI*2, phase = rng()*turn, facing = 0.57+2.37*index
  const ring = Array.from({length:38},(_,i)=>{
    const a = turn*i/38
    const variation = 0.34*Math.sin(a*3+phase)+0.2*Math.sin(a*7-phase)+0.27*rng()-0.15
    const bay = Math.max(0,Math.cos(a-facing))
    const rad = radius + variation*(1-bay**6)
    const top = radius-0.82 + variation*0.49
    return { a,rad,top }
  })
  return { ring,facing }
}
