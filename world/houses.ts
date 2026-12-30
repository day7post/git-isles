import { Color, DynamicDrawUsage, InstancedMesh, Matrix4, type Material } from 'three'
import { languages } from '../atlas/languages.ts'
import { random, type Plan, type Census } from '../atlas/plan.ts'
import { Batch, type V } from './batch.ts'

const plaster = ['#ffe0ad','#ffedce','#fff8e0','#fbb58e','#ffd374','#d6e8df'].map(s=>new Color(s))
const colors = languages.map(k=>new Color(k.color))
const wood = '#6a4430', chalk = '#fff2d5', stone = '#bd9975'
export const roofline = (floors: number) => 0.22 + floors * 0.49

// Bake the house kit once per map. Travel changes only transforms, colours and counts.
export function village(plan: Plan, surface: Material, windows: Material) {
  const detailed = plan.lots.length <= 120
  const base = new Batch(), body = new Batch(), cap = new Batch(), tiles = new Batch()
  const trim = new Batch(), glass = new Batch(), shop = new Batch(), balcony = new Batch()
  const snow = new Batch()
  const white = 0xffffff
  base.box('#dacbad',0,0.01,0,1.19,0.05,1.04)
  base.box(stone,0,0.055,0,1.05,0.12,0.89)
  base.box(wood,-0.24,0.08,0.44,0.22,0.41,0.055)
  base.box(chalk,-0.24,0.06,0.49,0.29,0.052,0.16)
  body.box(white,0,0,0,1,1,0.84)
  cap.box(chalk,0,-0.08,0,1.06,0.08,0.9)
  cap.box(wood,0,0,0,1.14,0.055,0.98)
  cap.box(stone,-0.25,0.06,-0.13,0.155,0.43,0.15)
  cap.box(wood,-0.25,0.48,-0.13,0.185,0.05,0.18)
  for (const side of [-1,1]) {
    const a = side*0.5
    cap.face(chalk,[a,0,0.42*side],[a,0,-0.42*side],[a,0.39,0])
    const p: V = [-side*0.59,0.05,side*0.51], q: V = [side*0.59,0.05,side*0.51]
    // Snow catches on the ridge. Leave the lower tiles visible as the language key.
    snow.face('#f3fcff',[p[0],.308,.19*side],[q[0],.308,.19*side],[q[0],.445,0],[p[0],.445,0])
    tiles.face(white,p,q,[q[0],0.39,0],[p[0],0.39,0])
    tiles.face(white,q,p,[p[0],0.39,0],[q[0],0.39,0])
    if (detailed) for (let i=1; i<=3; i++) tiles.box(white,0,0.38-i*0.085,i*p[2]/4,1.17,0.024,0.033)
  }
  tiles.box(white,0,0.36,0,1.22,0.069,0.08)
  for (let i=0; i<7; i++) shop.box(i%2 ? chalk : '#e8492b',(i-3)/7,0.518,0.51,1/7,0.075,0.25)
  for (let wall=0; wall<4; wall++) {
    const yaw = wall*Math.PI/2, z = (wall%2 ? 0.5 : 0.42)+0.014
    trim.at(0,0,0,yaw)
    glass.at(0,0,0,yaw)
    for (const side of [-1,1]) {
      const x = side*(wall%2 ? 0.2 : 0.24)
      glass.face(wall===1 && side===1 ? '#635b62' : '#fff3ce',
        [x-0.078,0,z],[x+0.078,0,z],[x+0.078,0.25,z],[x-0.078,0.25,z])
      if (detailed) {
        for (const dx of [-0.105,0.105]) trim.box('#277375',x+dx,0,z-0.012,0.05,0.25,0.04)
        trim.box(chalk,x,-0.032,z,0.24,0.04,0.098)
      }
    }
    if (wall%2===0) {
      balcony.at(0,0,0,yaw)
      balcony.box(chalk,0,-0.065,z,0.9,0.055,0.325)
      balcony.box(wood,0,0.09,z+0.15,0.87,0.025,0.024)
      for (let k=-2;k<=2;k++) balcony.box(wood,k*0.2,-0.01,z+0.15,0.018,0.11,0.018)
    }
  }
  const meshes: InstancedMesh[] = []
  const matrix = new Matrix4()
  function instances(part: Batch, capacity = 1, material = surface) {
    const mesh = new InstancedMesh(part.mesh(material).geometry,material,plan.lots.length*capacity)
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.castShadow = mesh.receiveShadow = material === surface
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    meshes.push(mesh)
    return (paint?: Color) => {
      if (paint) mesh.setColorAt(mesh.count,paint)
      mesh.setMatrixAt(mesh.count++,matrix)
    }
  }
  const foot = instances(base), wall = instances(body), eaves = instances(cap), roof = instances(tiles)
  const lights = instances(glass,7,windows)
  const capSnow = instances(snow)
  const frost = meshes.at(-1)!
  frost.visible = false
  const sill = detailed && instances(trim,7), porch = detailed && instances(balcony,3)
  const awning = detailed && instances(shop)
  const styles = plan.lots.map(lot => {
    const rng = random(plan.islands[lot.island].key+':'+lot.index)
    const angle = lot.angle + (rng()<0.46 ? Math.PI/2 : 0)
    return { c: Math.cos(angle), s: Math.sin(angle), w: 0.84+0.21*rng(), d: 0.91+0.16*rng(),
      paint: plaster[Math.floor(rng()*plaster.length)], shop: rng()>0.37 }
  })
  function update(state: Census, growth: number) {
    for (const mesh of meshes) mesh.count = 0
    for (const lot of plan.lots) {
      const h = state.houses[lot.index]
      if (!h.floors) continue
      const { c,s,w,d,paint,shop } = styles[lot.index]
      const scale = h.changed ? 1-0.92*growth : 1
      const height = roofline(h.floors), y = plan.islands[lot.island].level
      matrix.set(c*w,0,s*d,lot.x, 0,scale,0,y, -s*w,0,c*d,lot.z, 0,0,0,1)
      foot()
      if (shop && awning) awning()
      const m = matrix.elements
      m[13] = y+0.17*scale
      m[5] = (height-0.17)*scale
      wall(paint)
      m[5] = scale
      m[13] = y+height*scale
      eaves()
      roof(colors[h.kind])
      capSnow()
      for (let i=0; i<h.floors; i++) {
        m[13] = y+(0.25+0.49*i)*scale
        lights()
        if (sill) sill()
        if (porch && i%2) porch()
      }
    }
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }
  return { meshes, update, frost }
}
