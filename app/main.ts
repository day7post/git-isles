import { readVoyage, type Voyage } from '../atlas/voyage.ts'
import { plan, census } from '../atlas/plan.ts'
import { createWorld } from '../world/scene.ts'

declare const __DEMO__: Voyage
const data = readVoyage(__DEMO__)
const map = plan(data,'',innerWidth/innerHeight < 0.83)
const state = census(map, data.frames.at(-1)!)
const view = createWorld(document.querySelector('#map')!, {tap: console.log,hover(){},draw(){}})
view.setMap(map,state)
Object.assign(window,{ view, map })
