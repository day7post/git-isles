import { CanvasTexture, Mesh, PlaneGeometry, ShaderMaterial, Vector4, type Texture } from 'three'
import type { V } from './batch.ts'

// Paint the distance bands once. Each water fragment then takes a single lookup,
// independent of how many islands or shoreline segments the repository has.
function shoals(shores: V[][]) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1536
  const pen = canvas.getContext('2d')!
  pen.fillStyle = 'black'
  pen.fillRect(0,0,1536,1536)
  pen.translate(768,768)
  const extent = Math.max(32,...shores.flat().map(([x,,z]) => Math.max(Math.abs(x),Math.abs(z))+5))
  pen.scale(768/extent,768/extent)
  pen.beginPath()
  for (const shore of shores) {
    pen.moveTo(shore[0][0],shore[0][2])
    for (const [x,,z] of shore) pen.lineTo(x,z)
    pen.closePath()
  }
  pen.lineJoin = 'round'
  for (let i=64; i>=1; i--) {
    const g = 256-4*i
    pen.strokeStyle = 'rgb(' + g + ',' + g + ',' + g + ')'
    pen.lineWidth = i * 0.09375
    pen.stroke()
  }
  pen.fillStyle = 'white'
  pen.fill()
  const map = new CanvasTexture(canvas)
  map.flipY = false
  return { map, extent }
}

export function ocean(shores: V[][], mirror: Texture) {
  const { map, extent } = shoals(shores)
  const uniforms = { mirror: { value: mirror }, reef: { value: map }, width: { value: 2*extent },
    weather:{value:0},
    time: { value: 0 }, night: { value: 0 }, wakes:{value:Array.from({length:3},()=>new Vector4())} }
  const surface = new ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 sea;
      varying vec2 screen;
      void main() {
        sea = (modelMatrix * vec4(position,1.)).xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        screen = gl_Position.xy;
      }
    `,
    fragmentShader: `
      uniform sampler2D reef, mirror;
      uniform float time, night, width, weather;
      uniform vec4 wakes[3];
      varying vec2 sea;
      varying vec2 screen;
      float hash(vec2 p) {
        vec3 q = fract(p.xyx * vec3(0.1031,0.1030,0.0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
      }
      void main() {
        float t = time * 0.42;
        vec2 p = mat2(.89,.46,-.46,.89)*sea;
        float swell = noise(sea*0.24 + t*0.14);
        float ripples = noise(p*vec2(1.3,5.) + vec2(t*0.34,t));
        float cloud = noise(sea*0.071 + vec2(0.,t*0.1));
        float shoal = texture2D(reef,sea/width+0.5).r;
        float coast = shoal + (0.062+0.015*swell)*(ripples-0.5);
        float surf = 0.865 + 0.056*sin(t*2.7+3.*swell);
        float foam = smoothstep(surf-0.013,surf,coast) * (1.-smoothstep(surf+0.025,surf+0.064,coast));
        foam += smoothstep(.956,1.,coast);
        // In boat coordinates the bow splits a narrow V of broken foam.
        for (int i=0; i<3; i++) {
          vec4 boat = wakes[i];
          vec2 offset = sea-boat.xy;
          if (dot(offset,offset)<16.) {
            float back = 0.95-dot(offset,boat.zw);
            float side = abs(dot(offset,vec2(boat.w,-boat.z)));
            float trail = abs(side-(0.08+back*0.29+0.09*(ripples-.5)));
            float crest = (1.-smoothstep(.018,.12,trail))*smoothstep(-.05,.3,back);
            crest += .47*(1.-smoothstep(.02,.36,side))*smoothstep(1.65,2.2,back);
            foam += crest * (1.-smoothstep(.8,4.5,back)) * (.52+.88*ripples);
          }
        }
        float lagoon = smoothstep(0.,0.92,coast + 0.18*(swell-0.5));
        vec3 deep = mix(vec3(0.028,0.431,0.708),vec3(0.267,0.824,0.878),
          clamp(0.45+0.41*screen.y+0.48*(cloud-0.5),0.,1.));
        vec3 cyan = mix(deep,vec3(0.21,0.899,0.82),lagoon);
        cyan = mix(cyan,vec3(0.70,0.989,0.84),smoothstep(.61,.98,coast));
        vec3 blue = mix(vec3(0.028,0.096,0.255),vec3(0.058,0.33,0.487),
          clamp(0.32+0.32*screen.y+0.31*(cloud-0.5)+lagoon*0.71,0.,1.));
        vec3 water = mix(cyan,blue,night);
        water += (0.035*(ripples-0.5)+0.049*(swell-0.5)-0.035*dot(screen,screen)) * (1.-night*0.4);
        float glare = noise(p*vec2(1.22,13.5)-vec2(0.3*t,t));
        vec2 shift = vec2(glare-.5,ripples-.5)*vec2(.014,.026);
        vec4 shadow = texture2D(mirror,vec2(.5)+screen*vec2(.5,-.5)+shift);
        vec3 reflection = pow(max(vec3(0.),shadow.rgb),vec3(0.4545));
        float gloss = (0.19+0.21*night+0.14*ripples) * shadow.a;
        water = mix(water,reflection,gloss);
        float sheen = smoothstep(0.1,1.12,screen.y+0.36*screen.x);
        water += mix(vec3(.42,.47,.35),vec3(.18,.30,.43),night)*sheen*
          (.35*swell+.39*smoothstep(.46,.9,glare)+.12*cloud);
        water += vec3(.036,.058,.048)*smoothstep(.74,.96,swell+0.14*ripples)*(1.-night);
        float sparkle = smoothstep(.82,.98,glare)*smoothstep(.47,.81,ripples);
        water += mix(vec3(0.15,0.27,0.28),vec3(0.09,0.25,0.37),night)
          * (sparkle*1.85 + smoothstep(.8,.95,ripples)*0.31);
        water = mix(water,mix(vec3(.95,1.,1.),vec3(.34,.79,.88),night),clamp(foam,0.,1.)*0.89);
        if (weather > .5) {
          float frost = step(1.5,weather);
          vec3 grey = mix(vec3(.27,.45,.56),vec3(.035,.091,.18),night);
          vec3 ice = mix(vec3(.48,.74,.86),vec3(.098,.24,.4),night);
          water = mix(water,mix(grey,ice,frost),.38+.15*cloud);
          if (frost < .5) {
            vec2 cell = sea*1.16;
            float seed = hash(floor(cell));
            float life = fract(time*(.92+seed*.74)+seed*28.);
            vec2 jitter = fract(seed*vec2(19.13,71.21))-.5;
            float r = length(fract(cell)-.5-jitter*.43);
            float drop = abs(r-.27*life);
            float edge = max(.028,fwidth(r)*.79);
            float ring = 1.-smoothstep(0.,edge,drop);
            water += vec3(.26,.37,.45)*ring*(1.-life)*step(.67,seed)*(.58-.24*night);
          }
        }
        gl_FragColor = vec4(water,1.);
      }
    `,
  })
  const plane = new Mesh(new PlaneGeometry(640,640),surface)
  plane.rotation.x = -Math.PI/2
  return { plane, uniforms }
}
