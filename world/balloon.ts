import type { Material } from 'three'
import { Batch, type V } from './batch.ts'

// Each gore bulges slightly between two stitched edges.
export function balloon(material: Material) {
  const b = new Batch()
  const profile = [[0.22,0.7],[0.31,0.89],[0.63,1.24],[0.87,1.63],[0.96,1.98],
    [0.95,2.27],[0.83,2.57],[0.55,2.84],[0.28,2.94],[0.12,2.96]]
  const n = 32
  function panel(i: number,j: number): V {
    const [radius,h] = profile[j], a = 2*Math.PI*i/n, r = radius*(i%2 ? 1.035 : 0.967)
    return [r*Math.sin(a),h,r*Math.cos(a)]
  }
  for (let i=0;i<n;i++) {
    for (let j=0;j<profile.length-1;j++) {
      const stripe = Math.floor(i/2)%2
      const c = j===0 ? '#bb3d28' : j===1 ? '#ffae38' : stripe ? '#fff3cb' : '#fb4a25'
      b.face(c,panel(i,j),panel(i+1,j),panel(i+1,j+1),panel(i,j+1))
    }
  }
  b.taper('#b72d23',0,2.93,0,0.21,0.15,0.064)
  b.taper('#452d26',0,0.69,0,0.21,0.25,0.089)
  b.box('#a75821',0,0,0,0.4,0.31,0.4)
  b.box('#613130',0,0.29,0,0.46,0.062,0.46)
  b.box('#ffb438',0,0.11,0,0.411,0.06,0.411)
  for (const x of [-0.15,0.15]) for (const z of [-0.15,0.15]) {
    b.box('#442f22',x,0.28,z,0.018,0.47,0.018)
  }
  b.taper('#fd9922',0,0.53,0,0.045,0.091,0.25,6)
  b.taper('#36404c',0,0.43,0,0.084,0.07,0.14,6)
  return b.mesh(material,false)
}
