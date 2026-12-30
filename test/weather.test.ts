import test from 'node:test'
import assert from 'node:assert/strict'
import * as fc from 'fast-check'
import { BufferGeometry, Float32BufferAttribute } from 'three'
import { climate, conditions, cycle } from '../atlas/climate.ts'
import { snowCover } from '../world/weather.ts'

test('only declared weather modes survive a URL, and cycling restores the initial mode', () =>
  fc.assert(fc.property(fc.oneof(fc.string(),fc.constantFrom(...conditions)),fc.boolean(),(weather,night)=>{
    const query=new URLSearchParams({weather,night:String(+night)})
    const sky=climate(query.toString())
    assert.equal(sky.night,night)
    assert.equal(sky.weather,conditions.find(kind=>kind===weather)??'clear')
    assert.equal(cycle(cycle(cycle(sky.weather))),sky.weather)
    assert.notEqual(cycle(sky.weather),sky.weather)
  })))

test('winter changes only exposed faces and thaw restores each float exactly without replacing buffers', () =>
  fc.assert(fc.property(fc.array(fc.tuple(fc.nat(255),fc.integer({min:-10,max:10}),fc.integer({min:-1,max:10})),
    {minLength:1,maxLength:128}),fc.array(fc.boolean(),{minLength:1,maxLength:32}),(parts,steps)=>{
    const geometry=new BufferGeometry()
    const attr=(values:number[])=>new Float32BufferAttribute(values,3)
    const colors=attr(parts.flatMap(([r])=>[r/255,.2,.18]))
    geometry.setAttribute('color',colors)
    geometry.setAttribute('normal',attr(parts.flatMap(([,slope])=>[0,slope/10,0])))
    geometry.setAttribute('position',attr(parts.flatMap(([,,height])=>[0,height/10,0])))
    const original=colors.array.slice(), cover=snowCover(geometry)
    for (const snow of [...steps,true,false]) {
      cover(snow)
      assert.equal(geometry.getAttribute('color'),colors)
      parts.forEach(([,slope,h],i)=>{
        if(snow && slope>=2 && h>=2)assert.ok(colors.getZ(i)>original[i*3+2])
        else assert.equal(colors.getZ(i),original[i*3+2])
      })
      if (!snow) assert.deepEqual(colors.array,original)
    }
  })))
