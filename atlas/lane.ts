import { BEARING, rotate, type Island, type Point } from './plan.ts'

export const CLEARANCE = 2.72
const count = 128, step = Math.PI*2/count
const normals = Array.from({length:count},(_,i)=>rotate(Math.cos(i*step),Math.sin(i*step),BEARING))

// Intersect successive supporting lines of the padded island disks. Every edge
// is on a supporting line, so even points BETWEEN sampled corners clear land.
export function sailingLane(islands: Island[]) {
  const heights = normals.map(({x,z})=>Math.max(...islands.map(s=>x*s.x+z*s.z+s.radius))+CLEARANCE)
  const points = normals.map(({x,z},i)=>{
    const d = heights[i]
    const along = (heights[(i+1)%count]-d*Math.cos(step))/Math.sin(step)
    return { x:x*d-z*along, z:z*d+x*along }
  })
  points.push(points[0])
  const ends = new Float64Array(count+1)
  for (let i=0;i<count;i++) {
    const a = points[i], b = points[i+1]
    ends[i+1] = ends[i]+Math.hypot(a.x-b.x,a.z-b.z)
  }
  const length = ends[count]
  function sample(distance: number, out: Point) {
    const d = distance-Math.floor(distance/length)*length
    let lo = 0, hi = count
    while (hi-lo>1) {
      const mid = (lo+hi)>>1
      if (ends[mid]>d) hi=mid
      else lo=mid
    }
    const f = (d-ends[lo])/(ends[hi]-ends[lo])
    const a = points[lo], b = points[hi]
    out.x = a.x+(b.x-a.x)*f
    out.z = a.z+(b.z-a.z)*f
    return out
  }

  const fore = { x:0,z:0 }, aft = { x:0,z:0 }
  const fleet = ['#ff4a21','#027e9a','#fda930'].map((accent,i)=>({
    x:0,z:0,heading:0,accent,scale:i===2?0.74:1.02,
  }))
  function sail(time: number) {
    for (let i=0;i<fleet.length;i++) {
      const ship = fleet[i]
      const d = time*0.68+length*(i===0 ? 0.47 : i===1 ? 0.065 : 0.325)
      sample(d,ship)
      sample(d+0.56,fore)
      sample(d-0.56,aft)
      ship.heading = Math.atan2(fore.x-aft.x,fore.z-aft.z)
    }
    return fleet
  }
  return {points,length,sample,sail}
}
