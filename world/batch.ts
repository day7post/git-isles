import { BufferGeometry, Color, Float32BufferAttribute, IcosahedronGeometry, Mesh, type Material } from 'three'

export type V = [number, number, number]
export type Paint = string | number
const stone = new IcosahedronGeometry(1).getAttribute('position')
const palette = new Map<Paint, Color>()

/** One flat-shaded, vertex-coloured mesh per moving part or material. */
export class Batch {
  private positions: number[] = []
  private colors: number[] = []
  private rises: [from: number, to: number, floor: number][] = []
  private x = 0
  private y = 0
  private z = 0
  private c = 1
  private s = 0

  at(x = 0, y = 0, z = 0, yaw = 0) {
    this.x = x
    this.y = y
    this.z = z
    this.c = Math.cos(yaw)
    this.s = Math.sin(yaw)
    return this
  }

  private vertex([x, y, z]: V, color: Color) {
    this.positions.push(this.x + x * this.c + z * this.s, this.y + y, this.z + z * this.c - x * this.s)
    this.colors.push(color.r, color.g, color.b)
  }

  face(color: Paint, a: V, b: V, c: V, d?: V) {
    let paint = palette.get(color)
    if (!paint) palette.set(color, paint = new Color(color))
    this.vertex(a, paint)
    this.vertex(b, paint)
    this.vertex(c, paint)
    if (d) {
      this.vertex(a, paint)
      this.vertex(c, paint)
      this.vertex(d, paint)
    }
  }

  box(color: Paint, x: number, y: number, z: number, w: number, h: number, d: number) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h
    const a: V = [x0,y,z1], b: V = [x1,y,z1], c: V = [x1,y,z0], e: V = [x0,y,z0]
    const A: V = [x0,y1,z1], B: V = [x1,y1,z1], C: V = [x1,y1,z0], E: V = [x0,y1,z0]
    this.face(color, a,b,B,A)
    this.face(color, b,c,C,B)
    this.face(color, c,e,E,C)
    this.face(color, e,a,A,E)
    this.face(color, A,B,C,E)
    this.face(color, e,c,b,a)
  }

  taper(color: Paint, x: number, y: number, z: number, r: number, top: number, h: number, n = 10) {
    let a: V = [x,y,z+r], b: V = [x,y+h,z+top]
    for (let i = 1; i <= n; i++) {
      const theta = i * 2 * Math.PI / n, s = Math.sin(theta), c = Math.cos(theta)
      const p: V = [x+s*r,y,z+c*r], q: V = [x+s*top,y+h,z+c*top]
      this.face(color, a,p,q,top ? b : undefined)
      if (top) this.face(color, b,q,[x,y+h,z])
      a = p
      b = q
    }
  }

  gem(color: Paint, x: number, y: number, z: number, a: number, b: number, c: number) {
    const p = (i: number): V => [x+a*stone.getX(i), y+b*stone.getY(i), z+c*stone.getZ(i)]
    for (let i = 0; i < stone.count; i += 3) this.face(color, p(i), p(i+1), p(i+2))
  }

  get count() { return this.positions.length }

  rise(from: number, floor: number) {
    this.rises.push([from,this.count,floor])
  }

  mesh(material: Material, shadow = true) {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    if (this.rises.length) {
      const low = new Float32Array(this.positions)
      for (const [from,to,y] of this.rises) for (let i=from+1; i<to; i+=3) low[i] = y+0.08*(low[i]-y)
      geometry.morphAttributes.position = [new Float32BufferAttribute(low,3)]
    }
    geometry.computeVertexNormals()
    const mesh = new Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = shadow
    return mesh
  }
}
