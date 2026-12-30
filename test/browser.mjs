import { chromium } from 'playwright'
import * as fc from 'fast-check'
import { strict as assert } from 'node:assert'
import { pathToFileURL } from 'node:url'
import { readFile, mkdir } from 'node:fs/promises'

const url = process.env.SITE ?? pathToFileURL('dist/index.html').href
const browser = await chromium.launch({ channel: process.env.BROWSER ?? 'chromium', headless: true })
const errors = []
const fixture = (v, files, n = 4) => ({
  name: '港湾 & <demo>', v,
  frames: Array.from({length:n},(_,i)=>({files:files.map(([p,k])=>[p,k+i])})),
})
const paths = [['a/hello.ts',0],['a/paper.md',28],['b/sub/<img src=x>.txt',93],['space and #.html',5]]
const file = data => ({ name:'map.isles.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(data)) })
await mkdir('test-results',{recursive:true})
try {
  for (const [width,height,locale] of [[1440,900,'en-US'],[390,844,'zh-CN']]) {
    const phone = width < 700
    const page = await browser.newPage({ viewport:{width,height},locale,hasTouch:phone,
      reducedMotion: process.env.CI ? 'reduce' : 'no-preference' })
    const epoch = Date.now()
    await page.clock.install({time:new Date(epoch)})
    page.setDefaultTimeout(process.env.CI ? 30000 : 8000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',msg=>{
      if (msg.type()==='error' && !(/api\.github\.com/.test(msg.location().url) && /403|429|503/.test(msg.text()))) errors.push(msg.text())
    })
    const $ = sel => page.locator(sel)
    const act = action => $('[data-action="'+action+'"]:visible').first().click()
    const shot = name => page.screenshot({path:'test-results/'+width+'-'+name+'.png'})
    const esc = () => page.keyboard.press('Escape')
    const assertVisible = async sel => $(sel).first().waitFor({state:'visible'})
    const importFile = async input => {
      await $('#repo').click()
      await $('#pick-snapshot').setInputFiles(input)
    }
    const download = async name => {
      const promise = page.waitForEvent('download')
      await act('menu')
      await $('#modal [data-action="'+name+'"]').click()
      const file = await promise
      const path = 'test-results/'+width+'-'+file.suggestedFilename()
      await file.saveAs(path)
      return readFile(path)
    }
    const api = []
    await page.route('https://api.github.com/**',async route=>{
      api.push(route.request().url())
      assert.ok(!route.request().headers().authorization)
      const last = api.at(-1)
      if (last.includes('/limit/')) return route.fulfill({status:403,json:{}})
      if (last.includes('/quota/') && api.filter(p=>p===last).length===1)
        return route.fulfill({status:429,headers:{'retry-after':'10','access-control-expose-headers':'Retry-After'},json:{}})
      if (last.includes('/flaky/') && api.filter(p=>p===last).length===1)
        return route.fulfill({status:503,json:{}})
      const tree = paths.map(([path,size])=>({path,size,type:'blob'}))
      return route.fulfill({ json: { truncated:false, tree } })
    })
    await page.goto(url)
    await assertVisible('.pin')
    assert.equal(await $('html').getAttribute('lang'),phone?'zh-CN':'en')
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
    await shot('home')
    // A press must never move a label away from the pointer that activated it.
    for (const pin of await $('.pin:visible').all()) {
      const rect = await pin.boundingBox()
      const x = rect.x+rect.width/2, y = rect.y+rect.height/2
      await page.mouse.move(x,y)
      await page.mouse.down()
      const attached = await pin.evaluate((node,[x,y])=>node.contains(document.elementFromPoint(x,y)),[x,y])
      await page.mouse.move(2,2)
      await page.mouse.up()
      assert.ok(attached,'pin must own its hit target while pressed')
    }
    await act('search')
    await $('#filter').fill('MAIN.TS')
    await $('.result[data-path="app/main.ts"]').click()
    assert.equal(await $('.path bdi').innerText(),'app/main.ts')
    await shot('file')
    // The same model is usable with or without a live GPU. No URL reload or data request.
    const engine = () => $('#map canvas').getAttribute('data-view')
    const initial = await engine()
    const place = async () => [await $('#scrub').evaluateAll(nodes=>nodes[0]?.value),await $('.path bdi').innerText()]
    const saved = await place()
    await page.keyboard.press('m')
    const capable = initial==='3d' || await page.evaluate(()=>!!document.createElement('canvas').getContext('webgl2'))
    assert.equal(await engine(),initial==='3d' || !capable ? 'chart' : '3d')
    assert.deepEqual(await place(),saved)
    await page.keyboard.press('m')
    assert.equal(await engine(),initial)
    assert.deepEqual(await place(),saved)
    if (phone) {
      await page.setViewportSize({width:844,height:390})
      await page.waitForFunction(()=>document.querySelector('#map canvas').clientWidth===844)
      assert.deepEqual(await place(),saved)
      await shot('landscape')
      await page.setViewportSize({width,height})
      await page.waitForFunction(()=>document.querySelector('#map canvas').clientWidth===390)
      assert.deepEqual(await place(),saved)
    }
    if (await $('.chart button').count() > 1) {
      await $('.chart button').first().click()
      assert.equal(await $('#scrub').inputValue(),'0')
    }
    await esc()
    await importFile(file(fixture(1,paths)))
    await $('#modal').waitFor({state:'hidden'})
    assert.equal(await $('.pin').count(),3)
    assert.equal(await $('img').count(),0)
    assert.equal(await $('#scrub').inputValue(),'3')
    // Browser rendering time varies widely on software GPUs. Advance only the app clock.
    await page.clock.pauseAt(new Date(epoch+3600000))
    // A source archive has one frame. Exercise the full keyboard path on generated history.
    await fc.assert(fc.asyncProperty(fc.integer({min:0,max:3}),fc.boolean(),async (start,right)=>{
      const bar = $('#scrub')
      await bar.focus()
      await bar.press('Home')
      for (let i=0;i<start;i++) await bar.press('ArrowRight')
      await bar.press(right?'ArrowRight':'ArrowLeft')
      const frame = Math.max(0,Math.min(3,start+(right?1:-1)))
      assert.equal(await bar.inputValue(),String(frame))
      await page.keyboard.press('Space')
      await page.clock.fastForward(1350)
      assert.equal(await bar.inputValue(),String(frame===3?1:frame+1))
      await page.keyboard.press('/')
      await assertVisible('#filter')
      const query = 'm n / ? [ ]'
      await page.keyboard.type(query)
      assert.equal(await $('#filter').inputValue(),query)
      assert.equal(await engine(),initial)
      await esc()
      await bar.press('End')
    }),{numRuns:4})
    await fc.assert(fc.asyncProperty(fc.integer({ min:1,max:1349 }), async delay=>{
      await act('play')
      assert.equal(await $('#scrub').inputValue(),'0')
      await page.clock.fastForward(delay)
      assert.equal(await $('#scrub').inputValue(),'0')
      await page.clock.fastForward(1350-delay)
      assert.equal(await $('#scrub').inputValue(),'1')
      await act('play')
      await page.clock.fastForward(2700+delay)
      assert.equal(await $('#scrub').inputValue(),'1')
      await act('next')
      assert.equal(await $('#scrub').inputValue(),'2')
      await act('next')
    }),{ numRuns:3 })
    await act('prev')
    await page.clock.resume()
    await act('changes')
    assert.equal(await $('.result').count(),paths.length)
    await fc.assert(fc.asyncProperty(fc.integer({min:0,max:3}),fc.integer({min:0,max:3}),async (a,b)=>{
      // Display labels start at 1, option values at 0. Match the value explicitly.
      await $('#from').selectOption({value:String(a)})
      await $('#to').selectOption({value:String(b)})
      assert.equal(await $('#from').inputValue(),String(a))
      assert.equal(await $('#to').inputValue(),String(b))
      assert.equal(await $('.result').count(),a===b?0:paths.length)
      const net = (b-a)*paths.length
      assert.equal(await $('.delta strong').innerText(),(net<0?'−':net>0?'+':'')+Math.abs(net)+' B')
      await act('swap')
      assert.equal(await $('#from').inputValue(),String(b))
      assert.equal(await $('#to').inputValue(),String(a))
      assert.equal(await $('#scrub').inputValue(),String(a))
    }),{numRuns:6,examples:[[0,1],[3,0],[2,2]]})
    await $('#from').selectOption({value:'0'})
    await $('#to').selectOption({value:'2'})
    await $('.result').first().click()
    assert.equal(await $('.chart button').count(),4)
    await esc()
    await act('prev')
    assert.equal(await $('#scrub').inputValue(),'1')
    await $('.pin').filter({hasText:'b'}).first().click()
    await act('drill')
    await assertVisible('#crumb')
    assert.equal(await $('#crumb b').innerText(),'b/')
    await $('#crumb').click()
    await act('search')
    await $('#filter').fill('<img')
    await $('.result').click()
    assert.equal(await $('img').count(),0)
    assert.equal(await $('.details a').count(),0)
    await act('parent')
    assert.equal(await $('#crumb b').innerText(),'b/sub/')
    await act('home')
    assert.equal(await $('#crumb').count(),0)
    await act('night')
    await page.waitForFunction(()=>document.body.classList.contains('night'))
    const png = await download('camera')
    assert.equal(png.toString('ascii',1,4),'PNG')
    assert.ok(png.readUInt32BE(16) > width)
    const json = await download('snapshot')
    assert.deepEqual(JSON.parse(json),fixture(1,paths))
    await importFile(file(JSON.parse(json)))
    await $('#modal').waitFor({state:'hidden'})
    assert.equal(await $('#scrub').inputValue(),'3')
    await act('prev')
    await act('prev')
    await importFile(file(fixture(2,paths)))
    await assertVisible('#message.error')
    await esc()
    assert.equal(await $('#scrub').inputValue(),'1')
    assert.equal(api.length,0)
    await $('#repo').click()
    await $('#name').fill('limit/demo')
    await $('#github button').click()
    await assertVisible('#message.error')
    assert.equal(await $('#fallback a').getAttribute('href'),'https://github.com/limit/demo/archive/HEAD.zip')
    await $('#name').fill('harbour/demo')
    await $('#github button').click()
    await $('#modal').waitFor({state:'hidden'})
    assert.equal(api.length,2)
    await act('search')
    await $('.result').first().click()
    assert.match(await $('.details a').getAttribute('href'),/^https:\/\/github.com\/harbour\/demo\/blob\/HEAD\//)
    await esc()
    await $('#repo').click()
    await $('#name').fill('quota/demo')
    await page.clock.pauseAt(new Date(epoch+7200000))
    await $('#github button').click()
    await assertVisible('#message.error')
    assert.equal(await $('#github button').isDisabled(),true)
    assert.match(await $('#message').innerText(),/限流|rate-limited/)
    await page.clock.fastForward(9900)
    assert.equal(await $('#github button').isDisabled(),true)
    await page.clock.fastForward(200)
    assert.equal(await $('#github button').isEnabled(),true)
    await page.clock.resume()
    await $('#github button').click()
    await $('#modal').waitFor({state:'hidden'})
    assert.equal(api.length,4)
    await $('#repo').click()
    await $('#name').fill('flaky/demo')
    await $('#github button').click()
    await $('#modal').waitFor({state:'hidden'})
    assert.equal(api.length,6)
    await act('menu')
    await act('language')
    assert.equal(await $('html').getAttribute('lang'),phone?'en':'zh-CN')
    await $('#repo').click()
    await act('demo')
    await page.keyboard.press('h')
    await assertVisible('.reveal')
    await esc()
    await assertVisible('header')
    await shot('night')
    if (initial==='3d') {
      const supported = await page.evaluate(()=>{
        const gl = document.querySelector('#map canvas').getContext('webgl2')
        const loss = gl.getExtension('WEBGL_lose_context')
        loss?.loseContext()
        return !!loss
      })
      if (supported) {
        await assertVisible('#map canvas[data-view=chart]')
        await assertVisible('.pin')
        // Source archives have no .git. Test recovery independently of the demo's length.
        await fc.assert(fc.asyncProperty(fc.integer({min:1,max:64}),fc.nat(),async (length,seed)=>{
          await importFile(file(fixture(1,paths,length)))
          await $('#modal').waitFor({state:'hidden'})
          assert.equal(await engine(),'chart')
          const bar = $('#scrub')
          assert.equal(await bar.count(),Number(length>1))
          if (length===1) return
          const i = seed%length
          await bar.evaluate((node,n)=>{
            node.value=n
            node.dispatchEvent(new Event('input',{bubbles:true}))
          },i)
          assert.equal(await bar.inputValue(),String(i))
        }),{numRuns:6,examples:[[1,0],[64,63]]})
      }
    }
    console.log('OK',width,locale,api.length,'mock API calls')
    await page.close()
  }
  assert.deepEqual(errors,[])
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
