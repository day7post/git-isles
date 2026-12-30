import { performance } from 'node:perf_hooks'
import { cpus } from 'node:os'
import { strict as assert } from 'node:assert'
import { plan, census, random } from '../atlas/plan.ts'
import { trend } from '../atlas/history.ts'

const n = 30_000, lookups = 1_024, runs = 9
const rng = random('git-isles')
const files = Array.from({ length: n }, (_, i) => ['lib' + (i % 19) + '/module-' + i + '.ts', i * 17])
const frame = { files }
const start = performance.now()
const chart = plan({ v: 1, name: 'bench', frames: [frame] })
const mapTime = performance.now() - start
const state = census(chart, frame)
const queries = Array.from({ length: lookups }, () => files[Math.floor(rng() * n)][0])
const byScan = path => state.houses.findIndex(h => h.files.some(e => e[0] === path))
const byIndex = path => chart.address.get(path).index
assert.deepEqual(queries.map(byScan), queries.map(byIndex))

function measure(fn, repeats = 1) {
  let checksum = 0
  const times = []
  for (let i = -2; i < runs; i++) {
    const t = performance.now()
    for (let j = 0; j < repeats; j++) checksum += fn()
    if (i >= 0) times.push((performance.now() - t) / repeats)
  }
  return { median: times.sort((a, b) => a - b)[runs >> 1], checksum: checksum / repeats }
}
const lookup = find => () => queries.reduce((sum, path) => sum + find(path), 0)
const scan = measure(lookup(byScan))
const index = measure(lookup(byIndex), 300)
assert.equal(scan.checksum, index.checksum)
const frameTime = measure(() => census(chart, frame, frame).count, 4).median
// The exact inspector operation: look up one file's size in every frame.
const data = { v:1,name:'history',frames:Array.from({length:10},(_,i)=>({
  files:files.map(([path,size])=>[path,size+i]),
})) }
const paths = queries.slice(0,64)
const naive = path=>data.frames.map(f=>f.files.find(([p])=>p===path)?.[1])
const cached = path=>trend(data,path)
const t0 = performance.now()
cached(paths[0])
const buildMs = performance.now()-t0
assert.deepEqual(paths.map(naive),paths.map(cached))
const histories = read=>()=>paths.reduce((sum,path)=>sum+read(path).reduce((s,n)=>s+n,0),0)
const linear = measure(histories(naive))
const indexed = measure(histories(cached),100)
assert.equal(linear.checksum,indexed.checksum)
console.log(JSON.stringify({
  node: process.version, cpu: cpus()[0].model.trim(), files: n, lookups, runs,
  planMs: +mapTime.toFixed(2), censusMs: +frameTime.toFixed(2),
  scanMs: +scan.median.toFixed(3), indexedMs: +index.median.toFixed(3),
  lookupSpeedup: +(scan.median / index.median).toFixed(1),
  history:{records:n*data.frames.length, paths:paths.length, buildMs:+buildMs.toFixed(2),
    scanMs:+linear.median.toFixed(3), indexedMs:+indexed.median.toFixed(3),
    warmSpeedup:+(linear.median/indexed.median).toFixed(1)},
}, null, 2))
