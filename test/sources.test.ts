import test from 'node:test'
import assert from 'node:assert/strict'
import * as fc from 'fast-check'
import { entries, fileLink, recent, repoName } from '../sources/github.ts'
import { zip } from '../sources/zip.ts'

const word = fc.stringMatching(/^[A-Za-z0-9][A-Za-z0-9-]{0,18}$/)
test('remote imports accept only owner/repo and links cannot leave github.com', () => {
  return fc.assert(fc.property(word, word, fc.string(), (owner, name, noise) => {
    const slug = owner + '/' + name
    assert.equal(repoName('https://github.com/'+slug+'.git/'), slug)
    for (const input of ['https://github.com.evil/'+slug,slug+'/..',slug+'?x='+noise,slug+'#'+noise,'user/..']) {
      assert.throws(() => repoName(input), /repo/)
    }
    const url = new URL(fileLink(slug,'a #?%/海港.ts'))
    assert.equal(url.origin, 'https://github.com')
    assert.equal(decodeURIComponent(url.pathname), '/'+slug+'/blob/HEAD/a #?%/海港.ts')
    assert.equal(url.search+url.hash,'')
  }))
})

test('truncated data fails atomically, only blob metadata survives', () => {
  return fc.assert(fc.property(word,fc.nat(), (path,size) => {
    const tree = ['blob','commit','tree'].map(type => ({ path, size, type }))
    assert.throws(() => entries({ truncated: true, tree }), /truncated/)
    assert.deepEqual(entries({ truncated: false, tree }), [[path,size]])
  }))
})

test('sampling follows only first parents and terminates on a cycle or missing parent', () => {
  return fc.assert(fc.property(fc.integer({ min: 1, max: 100 }), fc.boolean(), (n,cycle) => {
    const id = (i: number) => i.toString(16).padStart(40,'0')
    const log = Array.from({ length: n }, (_,i) => ({
      sha: id(i), parents: [{sha: id(cycle ? (i+1)%n : i+1)}, {sha: id(n+3)}],
      commit: { committer: { date: '2026-01-01T00:00:00Z' } },
    }))
    const frames = recent(log)
    assert.equal(frames.length,Math.min(n,8))
    assert.equal(frames[0].id,id(n-1))
    assert.equal(frames.at(-1)!.id,id(0))
    assert.ok(frames.every((f,i) => !i || f.id! < frames[i-1].id!))
  }))
})

// The ZIP reader depends only on the central directory, never on this opaque prefix.
function archive(names: string[], prefix: Uint8Array, comment: Uint8Array) {
  const items = names.map((name,i) => {
    const h = Buffer.alloc(46)
    h.writeUInt32LE(0x02014b50)
    h.writeUInt32LE(i,24)
    h.writeUInt16LE(Buffer.byteLength(name),28)
    return Buffer.concat([h,Buffer.from(name)])
  })
  const dir = Buffer.concat(items), end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(names.length,8)
  end.writeUInt16LE(names.length,10)
  end.writeUInt32LE(dir.length,12)
  end.writeUInt32LE(prefix.length,16)
  end.writeUInt16LE(comment.length,20)
  return new File([Buffer.concat([prefix,dir,end,comment])],'demo.zip')
}

test('ZIP imports are UTF-8 safe, bounded, insensitive to payloads and reject broken tails', async () => {
  await fc.assert(fc.asyncProperty(fc.uniqueArray(word,{minLength:1}), fc.uint8Array(), fc.uint8Array(),
    async (names, payload, comment) => {
      const paths = names.map(n=>'demo-main/蓝/'+n+'.ts')
      const data = archive([...paths, 'demo-main/.env', 'demo-main/../x', 'demo-main/'],payload,comment)
      const v = await zip(data)
      assert.deepEqual(v.frames[0].files,names.map((n,i)=>['蓝/'+n+'.ts',i]))
      const broken = new File([data.slice(0,-1)],'broken.zip')
      await assert.rejects(zip(broken), /zip/)
    }))
})
