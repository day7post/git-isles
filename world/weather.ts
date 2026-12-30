import {
  BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, Vector2, type BufferAttribute,
} from 'three'
import type { Weather } from '../atlas/climate.ts'
import { random } from '../atlas/plan.ts'
import type { Camera } from './camera.ts'

// Prepare an alternate palette on first snowfall. Preserve vertical cliffs and
// building colours. Switching back restores the original buffer exactly.
export function snowCover(ground: BufferGeometry) {
  const base = ground.getAttribute('color') as BufferAttribute
  const normal = ground.getAttribute('normal')
  const pos = ground.getAttribute('position')
  let original: BufferAttribute | undefined, winter: BufferAttribute | undefined
  return (snow: boolean) => {
    if (snow && !winter) {
      original = base.clone()
      winter = base.clone()
      for (let i=0;i<base.count;i++) {
        if (pos.getY(i)<.18) continue
        const w = Math.max(0,Math.min(.98,(normal.getY(i)-.18)*1.26))
        winter.setXYZ(i,base.getX(i)*(1-w)+.81*w,base.getY(i)*(1-w)+.93*w,base.getZ(i)*(1-w)+w)
      }
    }
    if (original && winter) {
      base.copyArray((snow? winter : original).array)
      base.needsUpdate = true
    }
  }
}

// A cyclic volume in world space. The particles share a single draw call,
// use the scene depth buffer and never enter the reflection or shadow passes.
export function precipitation() {
  const rng = random('harbour-weather')
  const geometry = new BufferGeometry()
  const seeds = Float32Array.from({length:4608*3},rng)
  geometry.setAttribute('position',new Float32BufferAttribute(seeds,3))
  const uniforms = {
    time:{value:0}, rain:{value:false}, center:{value:new Vector2()}, span:{value:0},
    slope:{value:new Vector2()}, pixels:{value:0}, ratio:{value:1},
  }
  const material = new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      uniform float time, span, pixels, ratio;
      uniform bool rain;
      uniform vec2 center, slope;
      varying float opacity;
      void main() {
        float seed = position.x;
        float t = time*(.84+.32*seed);
        float y = 11.*fract(position.z-t*(rain?.87:.093));
        vec2 wind = rain ? vec2(-1.58*t,.38*t) :
          vec2(-.54*t+.38*sin(t+seed*17.),.38*cos(t*1.2+seed*24.));
        vec2 pivot = center+slope*(y-1.);
        vec2 p = mod(position.xy*span+wind-pivot+span*.5,span)+pivot-span*.5;
        gl_Position = projectionMatrix*viewMatrix*vec4(p.x,y,p.y,1.);
        gl_PointSize = ratio*(rain ? clamp(.39*pixels,5.,22.) : clamp(pixels*.082,1.7,5.8))*(.64+.67*seed);
        opacity = smoothstep(.02,.9,y)*(1.-smoothstep(9.,11.,y))*(.4+.54*position.y);
      }
    `,
    fragmentShader:`
      uniform bool rain;
      varying float opacity;
      void main() {
        vec2 p = gl_PointCoord-.5;
        float k;
        if (rain) {
          float edge = abs(p.x+.26*p.y);
          k = (1.-smoothstep(.02,.083,edge))*(1.-smoothstep(.21,.49,abs(p.y)))*.73;
        } else {
          k = 1.-smoothstep(.18,.5,length(p));
        }
        gl_FragColor = vec4(.88,.97,1.,opacity*k);
      }
    `,
  })
  const drops = new Points(geometry,material)
  drops.frustumCulled=false
  drops.renderOrder=5
  function update(camera: Camera, weather: Weather, time: number, ratio: number) {
    drops.visible = weather!=='clear'
    if (!drops.visible) return
    const { view,scale,width } = camera
    uniforms.span.value = Math.max(18,Math.hypot(width/scale,view.span/Math.sin(view.pitch))+2)
    uniforms.pixels.value = scale
    uniforms.ratio.value = ratio
    uniforms.time.value = time
    uniforms.rain.value = weather==='rain'
    uniforms.center.value.set(view.x,view.z)
    uniforms.slope.value.set(Math.sin(view.yaw),Math.cos(view.yaw)).multiplyScalar(1/Math.tan(view.pitch))
  }
  return {drops,update}
}
