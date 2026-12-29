import { performance } from 'node:perf_hooks'
import { cpus } from 'node:os'
import { strict as assert } from 'node:assert'
import { plan, census, random } from '../atlas/plan.ts'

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
console.log(JSON.stringify({
  node: process.version, cpu: cpus()[0].model.trim(), files: n, lookups, runs,
  planMs: +mapTime.toFixed(2), censusMs: +frameTime.toFixed(2),
  scanMs: +scan.median.toFixed(3), indexedMs: +index.median.toFixed(3),
  lookupSpeedup: +(scan.median / index.median).toFixed(1),
}, null, 2))
