import test from 'node:test'
import assert from 'node:assert/strict'
import * as fc from 'fast-check'
import { readVoyage, safePath, safeSize, bytes, type Entry } from '../atlas/voyage.ts'
import { language, languages } from '../atlas/languages.ts'
import { openJSON, snapshotFile } from '../sources/local.ts'

const project = (files: unknown[]) => ({ name: 'demo', v: 1, frames: [{ files }] })
const component = fc.stringMatching(/^[a-zA-Z0-9_-]{1,20}$/).filter(safePath)
const path = fc.array(component, { minLength: 1, maxLength: 6 }).map(p => p.join('/') + '.ts')
const entry = fc.tuple(path, fc.integer({ min: 0, max: 2 ** 36 }))

test('wire format is idempotent and removes arbitrary extra fields', () => {
  return fc.assert(fc.property(fc.uniqueArray(entry, { minLength: 1, selector: e => e[0] }), fc.jsonValue(), (files, secret) => {
    const data = project(files)
    const clean = readVoyage({ ...data, secret, frames: [{ files, secret }] })
    assert.deepEqual(clean, data)
    assert.deepEqual(readVoyage(JSON.parse(JSON.stringify(clean))), clean)
    assert.deepEqual(readVoyage({ ...data, frames: [data.frames[0], data.frames[0]] }).frames[1], clean.frames[0])
  }))
})

test('a downloaded snapshot fits the reader in UTF-8 bytes and round-trips exactly', () =>
  fc.assert(fc.asyncProperty(fc.uniqueArray(entry,{minLength:1,selector:e=>e[0]}),
    fc.constantFrom('🎈','港口','a"b','café'),async (files,part)=>{
      const data = readVoyage(project(files.map(([p,n])=>[part+'/'+p,n])))
      const size = Buffer.byteLength(JSON.stringify(data))
      assert.equal(snapshotFile(data,size-1),null)
      const file = snapshotFile(data,size)
      assert.ok(file)
      assert.equal(file.size,size)
      assert.deepEqual(await openJSON(file),data)
    })))

test('unsafe components fail in any position, duplicate keys fail even at size zero', () => {
  return fc.assert(fc.property(entry, fc.constantFrom('..', '', '.', '.git', '.env.test', 'secret.pem',
    'x\\y', 'D:', 'node_modules', 'a\u0000b', '\u202e', '.npmrc', 'a.isles.json'), ([p, size], bad) => {
    for (const s of [bad + '/' + p, p + '/' + bad, p + '/' + bad + '/' + p]) {
      assert.throws(() => readVoyage(project([[s, size]])), /schema/)
    }
    assert.throws(() => readVoyage(project([[p, size], [p, 0]])), /schema/)
  }))
})

test('byte and language labels cover zero, suffixes and every finite admitted size', () => {
  return fc.assert(fc.property(entry, fc.double(), ([p, size]: Entry, x) => {
    assert.equal(safeSize(x), Number.isSafeInteger(x) && x >= 0 && x <= 2 ** 36)
    assert.equal(languages[language(p.toUpperCase())].name, 'TypeScript')
    assert.equal(languages[language(p + '/LICENSE')].name, 'Other')
    assert.match(bytes(size), /^\d+(\.\d)? (?:[KMGT]i)?B$/)
    if (!safeSize(x)) assert.throws(() => readVoyage(project([[p, x]])), /schema/)
  }))
})
