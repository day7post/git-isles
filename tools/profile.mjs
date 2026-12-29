import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { strict as assert } from 'node:assert'

const browser = await chromium.launch({ channel:process.env.BROWSER ?? 'chromium' })
const files = Array.from({length:30_000},(_,i) =>
  ['lib-'+i%24+'/folder-'+i%7+'/path-'+i+['.ts','.rs','.py','.html','.js'][i%5],(137*i)%31000])
const frames = [1,2,3,4,5].map(i=>({ files:files.slice(0,6000*i) }))
const buffer = Buffer.from(JSON.stringify({ v:1, name:'Stress', frames }))

try {
  for (const [width,height] of [[1440,900],[390,844]]) {
    const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:width===390?2:1})
    await page.goto(pathToFileURL('dist/index.html').href+'?stats')
    await page.waitForSelector('.pin')
    const sample = () => page.evaluate(async () => {
      const read = ()=> window.__THREE_GAME_DIAGNOSTICS__?.renderer
      if (!read()) throw new Error('Profiling requires WebGL2')
      const frame = () => new Promise(resolve=>requestAnimationFrame(resolve))
      await new Promise(resolve=>setTimeout(resolve,600))
      const id = read().frame, start = performance.now()
      let calls = 0, triangles = 0
      while (performance.now()-start < 2000) {
        await frame()
        calls = Math.max(calls,read().calls)
        triangles = Math.max(triangles,read().triangles)
      }
      const fps = (read().frame-id)*1000/(performance.now()-start)
      return { ...read(), calls, triangles, fps:+fps.toFixed(1) }
    })
    const home = await sample()
    await page.locator('#repo').click()
    await page.locator('#pick-snapshot').setInputFiles({name:'stress.json',mimeType:'application/json',buffer})
    await page.locator('#modal').waitFor({state:'hidden'})
    assert.equal(await page.locator('.pin').count(),12)
    const dense = await sample()
    const times = await page.evaluate(async()=>{
      const bar = document.querySelector('#scrub')
      const times = []
      for (let i=0;i<25;i++) {
        const t = performance.now()
        bar.value = i%5
        bar.dispatchEvent(new Event('input',{bubbles:true}))
        times.push(+(performance.now()-t).toFixed(2))
        await new Promise(done=>requestAnimationFrame(done))
      }
      return times
    })
    const warm = times.slice(5).sort((a,b)=>a-b)
    const gpu = await page.evaluate(()=>{
      const gl = document.querySelector('canvas').getContext('webgl2')
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'undisclosed'
    })
    console.log(JSON.stringify({ width,height,gpu,home,dense,firstPassMs:times.slice(0,5),
      repeatMedianMs:(warm[9]+warm[10])/2,repeatP95Ms:warm[18] },null,2))
    await page.close()
  }
} finally {
  await browser.close()
}
