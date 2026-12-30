import test from 'node:test'
import assert from 'node:assert/strict'
import * as fc from 'fast-check'
import { Quota, publicVoyage, retry } from '../sources/github.ts'
import { viaCLI } from '../tools/public.mjs'

const seconds = fc.integer({min:0,max:86_400})
test('GitHub cooldown respects both headers, rejects invalid clocks and never expires early', () =>
  fc.assert(fc.property(seconds,seconds,fc.boolean(),(after,reset,empty)=>{
    const now = 1_700_000_000_000
    const h = new Headers({'retry-after':String(after),'x-ratelimit-remaining':empty?'0':'8',
      'x-ratelimit-reset':String(now/1000+reset)})
    assert.equal(new Quota(h,now).retryAt,now+1000*(Math.max(after,empty?reset:0)||60))
    h.set('retry-after','Infinity')
    assert.equal(new Quota(h,now).retryAt,now+1000*((empty && reset)||60))
  })))

test('an interrupted GET can repeat once, terminal failures and cancelled jobs never repeat', () =>
  fc.assert(fc.asyncProperty(fc.boolean(),fc.boolean(),fc.boolean(),async(transient,cancel,twice)=>{
    const c = new AbortController()
    const error = transient ? new TypeError('network disconnected') : new Quota(new Headers())
    let calls=0, waits=0
    const result = retry(async()=>{
      if (++calls === 1 || twice) throw error
      return 42
    },c.signal,async()=>{ waits++; if(cancel)c.abort() })
    if (!transient || cancel || twice) await assert.rejects(result,e=>e===error || e.name==='AbortError')
    else assert.equal(await result,42)
    assert.equal(calls,transient&&!cancel ? 2 : 1)
    assert.equal(waits,+transient)
  })))

test('a failed history read recovers only that tree, preserving order and discarding the rest of the payload', () =>
  fc.assert(fc.asyncProperty(fc.integer({min:1,max:8}),fc.nat(),async(count,seed)=>{
    const ids=Array.from({length:count},(_,i)=>String(i).padStart(40,'0'))
    const head=ids.map((sha,i)=>({sha,parents:i?[{sha:ids[i-1]}]:[],commit:{committer:{date:'2026-03-01'}}})).reverse()
    const fail=seed%count, calls=[]
    const read=async endpoint=>{
      if (endpoint.endsWith('commits?per_page=100')) return head
      const i=ids.findIndex(id=>endpoint.endsWith('/'+id+'?recursive=1'))
      if(i===fail && !calls.includes(i)) { calls.push(i); throw new TypeError() }
      calls.push(i)
      return {truncated:false,tree:[{path:'a',type:'blob',size:i,extra:'not exported'}]}
    }
    const v=await publicVoyage('hello/world',true,p=>retry(()=>read(p),new AbortController().signal,async()=>{}))
    assert.deepEqual(v.frames.map(f=>f.id),ids)
    assert.deepEqual(v.frames.map(f=>f.files),ids.map((_,i)=>[['a',i]]))
    assert.deepEqual(calls,ids.flatMap((_,i)=>i===fail?[i,i]:[i]))
  })))

test('the CLI bridge never requests a tree until public identity is confirmed', () =>
  fc.assert(fc.asyncProperty(fc.boolean(),fc.boolean(),fc.boolean(),async(isPublic,visible,same)=>{
    const calls=[]
    const v=viaCLI('a/b',false,async path=>{
      calls.push(path)
      if(calls.length===1)return {private:!isPublic,visibility:visible?'public':'internal',full_name:same?'A/B':'a/c'}
      return {truncated:false,tree:[{type:'blob',size:1,path:'entry.ts'}]}
    })
    if(isPublic&&visible&&same) {
      assert.equal((await v).name,'a/b')
      assert.deepEqual(calls,['repos/a/b','repos/a/b/git/trees/HEAD?recursive=1'])
    } else {
      await assert.rejects(v,/public/)
      assert.deepEqual(calls,['repos/a/b'])
    }
  })))
