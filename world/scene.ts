import {
  Color, DirectionalLight, HemisphereLight, MeshBasicMaterial, MeshLambertMaterial, Scene,
  WebGLRenderer, PCFShadowMap, Mesh, PlaneGeometry, ShadowMaterial, RingGeometry, ConeGeometry,
  AdditiveBlending, ShaderMaterial, DoubleSide, type Object3D,
} from 'three'
import type { Census, Plan } from '../atlas/plan.ts'
import { Camera } from './camera.ts'
import { chart } from './chart.ts'
import { navigation, pick, type Hit } from './input.ts'
import { landscape } from './terrain.ts'
import { village, roofline } from './houses.ts'
import { ocean } from './ocean.ts'
import { traffic } from './traffic.ts'

export type Hooks = {
  tap: (hit: Hit | null) => void
  hover: (hit: Hit | null, x: number, y: number) => void
  draw: (camera: Camera) => void
}
const day = new Color('#fff9ef'), moon = new Color('#94b4ff')
const warm = new Color('#fff1d4'), cool = new Color('#85b3ff')
const pane = new Color('#355061'), gold = new Color('#ffcf72')

function lightCone() {
  const material = new ShaderMaterial({
    uniforms: { level: { value: 0 } }, blending: AdditiveBlending, depthWrite: false, transparent: true,
    vertexShader: `varying float fade;
      void main() {
        fade = uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `uniform float level; varying float fade;
      void main() { gl_FragColor = vec4(1.,.84,.46,level*.26*fade*fade); }`,
  })
  const geometry = new ConeGeometry(1.31,10,24,1,true)
  geometry.translate(0,-5,0)
  geometry.rotateX(-Math.PI/2)
  return new Mesh(geometry,material)
}

export function createWorld(container: HTMLElement, hooks: Hooks) {
  const canvas = document.createElement('canvas')
  const params = new URLSearchParams(location.search)
  const gl = params.get('view') === 'chart' ? null :
    canvas.getContext('webgl2',{ antialias:true, alpha:false, powerPreference:'high-performance' })
  if (!gl) return chart(container,hooks)
  const renderer = new WebGLRenderer({ canvas, context:gl, antialias:true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const scene = new Scene(), camera = new Camera()
  if (new URLSearchParams(location.search).has('stats')) {
    Object.defineProperty(window,'__THREE_GAME_DIAGNOSTICS__',{ get: () => ({
      renderer: { ...renderer.info.render,...renderer.info.memory,dpr:renderer.getPixelRatio() }
    }) })
  }
  const surface = new MeshLambertMaterial({ vertexColors: true })
  const windows = new MeshBasicMaterial({ vertexColors: true, color: pane })
  const lantern = new MeshBasicMaterial({ vertexColors: true, color: '#ffe164' })
  const sky = new HemisphereLight(day,'#cddfff',1.67)
  const sun = new DirectionalLight(warm,2.44)
  sun.position.set(-31,46,16)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(innerWidth < 760 ? 1024 : 2048)
  sun.shadow.normalBias = 0.027
  sun.shadow.bias = -0.00014
  sun.shadow.radius = 2
  const shade = new Mesh(new PlaneGeometry(300,300),new ShadowMaterial({ color: '#125977', opacity: 0.38 }))
  shade.rotation.x = -Math.PI/2
  shade.position.y = 0.012
  shade.receiveShadow = true
  const outline = new MeshBasicMaterial({ color: '#fff899', side: DoubleSide })
  const ring = new Mesh(new RingGeometry(0.89,1,48),outline)
  const pin = new Mesh(new ConeGeometry(0.14,0.31,6),outline)
  const beam = lightCone()
  ring.rotation.x = -Math.PI/2
  pin.rotation.x = Math.PI
  scene.add(sun,sky,shade,ring,pin,beam)
  container.append(canvas)
  const options = { night: false, motion: !matchMedia('(prefers-reduced-motion: reduce)').matches }
  let plan: Plan, state: Census, sea: ReturnType<typeof ocean>, boats: ReturnType<typeof traffic>
  let fan: Mesh | null, land: Object3D[] = [], houses: ReturnType<typeof village>
  let elapsed = 0, last = 0, growth = 0, dark = 0
  let selected: Hit | null = null, over: Hit | null = null

  function remove(objects: Object3D[]) {
    for (const obj of objects) {
      scene.remove(obj)
      obj.traverse(part => { if (part instanceof Mesh) part.geometry.dispose() })
    }
  }

  function setFrame(next: Census, animate = true) {
    state = next
    growth = animate && options.motion && state.houses.some(h=>h.changed) ? 1 : 0
    houses.update(state,growth)
    selected = over = null
    renderer.shadowMap.needsUpdate = true
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = container
    if (!w || !h) return
    camera.resize(w,h,plan.islands)
    renderer.setPixelRatio(Math.min(devicePixelRatio,w < 760 ? 1.5 : 2))
    renderer.setSize(w,h)
  }

  function setMap(map: Plan, frame: Census) {
    plan = map
    if (sea) {
      remove(land)
      houses.meshes.forEach(mesh=>mesh.dispose())
      sea.uniforms.reef.value.dispose()
      sea.plane.material.dispose()
    }
    const reach = Math.max(...plan.islands.map(i => Math.hypot(i.x,i.z)+i.radius))+2
    Object.assign(sun.shadow.camera,{ left: -reach, right: reach, top: reach, bottom: -reach, near: 0.1, far: 130 })
    sun.shadow.camera.updateProjectionMatrix()
    const terrain = landscape(plan,surface,lantern)
    sea = ocean(terrain.shores)
    boats = traffic(plan,surface,reach)
    fan = terrain.fan
    houses = village(plan,surface,windows)
    land = [terrain.land,terrain.bulb,sea.plane,boats.group,...houses.meshes]
    if (fan) land.push(fan)
    beam.position.set(0,plan.islands[0].level+4.39,0)
    scene.add(...land)
    setFrame(frame,false)
    resize()
  }

  function marker() {
    const hit = over ?? selected
    const lot = hit?.lot
    ring.visible = pin.visible = lot !== undefined && !!state.houses[lot]?.floors
    if (!ring.visible || lot === undefined) return
    const { x,z,island } = plan.lots[lot]
    const base = plan.islands[island].level
    ring.position.set(x,base+0.075,z)
    ring.scale.setScalar(0.79)
    pin.position.set(x,base+roofline(state.houses[lot].floors)+0.81+0.08*Math.sin(elapsed*4),z)
    outline.color.set(over ? '#fff697' : '#ffbd2d')
  }

  function render(ms: number) {
    const dt = Math.min(0.1,(ms-last)/1000)
    last = ms
    const step = options.motion ? dt : 0
    const k = options.motion ? 1-Math.exp(-10*dt) : 1
    elapsed += step
    dark += (+options.night-dark)*k
    camera.update(k)
    sky.color.lerpColors(day,moon,dark)
    sky.intensity = 1.66-1.12*dark
    sun.color.lerpColors(warm,cool,dark)
    sun.intensity = 2.55-1.69*dark
    windows.color.lerpColors(pane,gold,dark)
    beam.visible = dark > 0.015
    beam.rotation.y = elapsed*0.52
    beam.material.uniforms.level.value = dark
    sea.uniforms.time.value = elapsed
    sea.uniforms.night.value = dark
    fan?.rotateY(step*0.66)
    boats.animate(elapsed)
    if (growth > 0) {
      growth = options.motion ? Math.max(0,growth-dt*2.7) : 0
      houses.update(state,growth**3)
      renderer.shadowMap.needsUpdate = true
    }
    marker()
    renderer.render(scene,camera.lens)
    hooks.draw(camera)
  }

  function locate(x: number,y: number) { return pick(camera,plan,state,x,y) }
  navigation(canvas,camera,(x,y) => hooks.tap(locate(x,y)),(x,y) => {
    over = x === undefined ? null : locate(x,y!)
    canvas.style.cursor = over ? 'pointer' : ''
    hooks.hover(over,x ?? 0,y ?? 0)
  })
  function tick(time: number) {
    if (plan && !document.hidden && time-last > 1000/70) render(time)
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  function capture() {
    const copy = document.createElement('canvas')
    const ratio = renderer.getPixelRatio()
    const w = camera.width, h = camera.height
    renderer.setPixelRatio(Math.min(3,3200/Math.max(w,h)))
    try {
      renderer.render(scene,camera.lens)
      copy.width = canvas.width
      copy.height = canvas.height
      copy.getContext('2d')!.drawImage(canvas,0,0)
    } finally {
      renderer.setPixelRatio(ratio)
      renderer.render(scene,camera.lens)
    }
    return copy
  }

  return { camera, renderer, options, setMap, setFrame, resize, capture,
    select(hit: Hit | null) { selected = hit },
  }
}
