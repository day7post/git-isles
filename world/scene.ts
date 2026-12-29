import {
  Color, DirectionalLight, HemisphereLight, MeshBasicMaterial, MeshLambertMaterial, Scene,
  WebGLRenderer, PCFShadowMap, Mesh, PlaneGeometry, ShadowMaterial,
} from 'three'
import type { Census, Plan } from '../atlas/plan.ts'
import { Camera } from './camera.ts'
import { landscape } from './terrain.ts'
import { village } from './houses.ts'
import { ocean } from './ocean.ts'

export function createWorld(container: HTMLElement, plan: Plan, state: Census) {
  const mobile = innerWidth < 760
  const renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio,mobile ? 1.5 : 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const scene = new Scene(), camera = new Camera()
  scene.background = new Color('#40adca')
  const surface = new MeshLambertMaterial({ vertexColors: true })
  const windows = new MeshBasicMaterial({ vertexColors: true, color: '#355061' })
  const lantern = new MeshBasicMaterial({ vertexColors: true, color: '#ffe164' })
  const sky = new HemisphereLight('#fff9ef','#d2e3ff',1.67)
  const sun = new DirectionalLight('#fff1d4',2.44)
  sun.position.set(-18,29,9)
  sun.castShadow = true
  const resolution = mobile ? 1024 : 2048
  sun.shadow.mapSize.set(resolution,resolution)
  sun.shadow.normalBias = 0.027
  sun.shadow.bias = -0.00019
  sun.shadow.radius = 2
  const reach = Math.max(...plan.islands.map(i => Math.hypot(i.x,i.z)+i.radius)) + 2
  Object.assign(sun.shadow.camera,{ left: -reach, right: reach, top: reach, bottom: -reach, near: 0.1, far: 95 })
  sun.shadow.camera.updateProjectionMatrix()
  const { shores, land, bulb, fan } = landscape(plan,surface,lantern)
  const { plane, uniforms } = ocean(shores)
  const shade = new Mesh(new PlaneGeometry(130,130),new ShadowMaterial({ color: '#125977', opacity: 0.36 }))
  shade.rotation.x = -Math.PI/2
  shade.position.y = 0.013
  shade.receiveShadow = true
  scene.add(sun,sky,land,bulb,plane,shade,...village(plan,state,surface,windows))
  if (fan) scene.add(fan)
  renderer.shadowMap.needsUpdate = true
  container.append(renderer.domElement)
  function resize() {
    const { clientWidth: w, clientHeight: h } = container
    camera.resize(w,h,plan.islands)
    renderer.setSize(w,h)
  }
  resize()
  window.addEventListener('resize',resize)
  let last = 0
  function tick(ms: number) {
    const dt = Math.min(0.1,(ms-last)/1000)
    last = ms
    uniforms.time.value += dt
    fan?.rotateY(dt*0.66)
    camera.update(1-Math.exp(-9*dt))
    renderer.render(scene,camera.lens)
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  return { camera, renderer, scene }
}
