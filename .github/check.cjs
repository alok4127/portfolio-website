const { chromium } = require('playwright-core')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const root = path.resolve(__dirname, '..')
const headers = require('../vercel.json').headers
const mime = {html:'text/html',css:'text/css',js:'text/javascript',jpg:'image/jpeg',png:'image/png',webp:'image/webp',webm:'video/webm',svg:'image/svg+xml',ico:'image/x-icon',pdf:'application/pdf'}
const server = require('node:http').createServer((req,res) => {
  const url = new URL(req.url,'http://localhost')
  let file = path.resolve(root,'.'+decodeURIComponent(url.pathname))
  if (!file.startsWith(root+path.sep) && file!==root) return res.writeHead(403).end()
  if (fs.statSync(file,{throwIfNoEntry:false})?.isDirectory()) file = path.join(file,'index.html')
  if (!fs.existsSync(file)) return res.writeHead(404).end()
  for (const rule of headers) if (rule.source===url.pathname || (rule.source==='/((?!apps/).*)' && !url.pathname.startsWith('/apps/')) || (rule.source==='/apps/(.*)' && url.pathname.startsWith('/apps/')))
    for(const {key,value} of rule.headers) res.setHeader(key,value)
  res.setHeader('Content-Type',mime[path.extname(file).slice(1)] || 'application/octet-stream')
  const size = fs.statSync(file).size
  res.setHeader('Accept-Ranges', 'bytes')
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '')
  const start = range ? Number(range[1]) : 0
  const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1
  if (range) {
    if (start > end) return res.writeHead(416, {'Content-Range':'bytes */'+size}).end()
    res.statusCode = 206
    res.setHeader('Content-Range', 'bytes '+start+'-'+end+'/'+size)
  }
  res.setHeader('Content-Length', end - start + 1)
  if (req.method === 'HEAD') return res.end()
  const stream = fs.createReadStream(file, {start, end})
  res.on('close', () => stream.destroy())
  stream.pipe(res)
})
async function test(){
  const browser = await chromium.launch({channel:'chrome',headless:true})
  try {
    const base='http://127.0.0.1:'+server.address().port
    const p = await browser.newPage({hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'})
    p.setDefaultTimeout(12000)
    let status=503, requests=0
    const errors=[]
    p.context().on('request',req=>{
      if(new URL(req.url()).pathname==='/api/session')errors.push('Static demo attempted an account session lookup')
    })
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(/violates|content security policy/i.test(m.text()))errors.push(m.text())})
    await p.route('**/*',r=>{
      const u=new URL(r.request().url())
      if(u.origin===base)return r.continue()
      if(u.origin==='https://formspree.io'){
        requests++
        return r.fulfill({status,headers:{'access-control-allow-origin':base},json:{ok:status===200}})
      }
      return r.abort()
    })
    const response=await p.goto(base)
    assert(response.headers()['content-security-policy'])
    const bad=await p.evaluate(async()=>{
      const bad=[]
      for(const n of document.querySelectorAll('[href],[src]')){
        const u=new URL(n.getAttribute('href')||n.getAttribute('src'),location.href)
        if(u.origin!==location.origin)continue
        if(u.hash && u.pathname==='/' && !document.getElementById(u.hash.slice(1)))bad.push(u.hash)
        if(u.pathname!=='/')bad.push(u.pathname)
      }
      return bad
    })
    for(const asset of new Set(bad)){assert(!asset.startsWith('#'),asset);assert((await fetch(base+asset,{method:'HEAD'})).ok,asset)}

    const sleep=require('node:timers/promises').setTimeout
    assert.equal(await p.locator('[data-group=iict]').count(),1)
    assert.equal(await p.locator('[data-group=google]').count(),6)
    const courses=p.locator('#prompting a[href^="https://coursera.org/verify/"]')
    assert.equal(await courses.count(),4)
    assert.equal(new Set(await courses.evaluateAll(nodes=>nodes.map(n=>n.href))).size,4)
    assert.equal(await p.locator('#certifications a[href^="https://www.credly.com/badges/"]').count(),2)
    assert.equal(await p.locator('#certifications a[href="assets/credentials/vertex-ai.png"]').count(),1)
    const resumeUrl=await p.locator('#resume a[download]').getAttribute('href')
    assert.equal(await p.locator('#resume a.primary').getAttribute('href'),resumeUrl)
    const resume=fs.readFileSync(path.join(root,resumeUrl))
    assert.equal(resume.subarray(0,5).toString(),'%PDF-')
    assert(resume.equals(fs.readFileSync(path.join(root,'assets/resume/AlokRamteke_Resume.pdf'))),'Resume copies differ')
    const snapshot={}
    for(const width of [1440,390]){
      await p.setViewportSize({width,height:900})
      if(width===390){
        await p.focus('#menu')
        await p.keyboard.press('Enter')
        assert.equal(await p.getAttribute('#menu','aria-expanded'),'true')
        await p.keyboard.press('Escape')
        assert.equal(await p.getAttribute('#menu','aria-expanded'),'false')
      }
      for(const mode of ['dark','light']){
        if((await p.getAttribute('html','data-theme')||'dark')!==mode){
          await p.focus('#theme')
          await p.keyboard.press('Enter')
        }
        assert.equal(await p.getAttribute('html','data-theme')||'dark',mode)
        const portrait = p.locator('.headshot img')
        assert.equal(await portrait.evaluate(img=>getComputedStyle(img).borderRadius),'0px')
        assert.equal(await p.locator('.headshot svg').count(),0)
        const icon = mode==='light' ? '.moon' : '.sun'
        assert(await p.locator('#theme '+icon).isVisible())
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        await p.evaluate(async()=>{
          document.activeElement.blur()
          window.scrollTo({top:0,behavior:'instant'})
          await document.fonts.ready
          await document.querySelector('.headshot img').decode()
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        })
        const img=await p.screenshot({animations:'disabled',path:process.env.SHOTS && path.join(process.env.SHOTS,'Website-'+width+'-'+mode+'.png')})
        snapshot[width+mode]=await p.evaluate(async bytes=>{
          const im=new Image()
          im.src='data:image/png;base64,'+bytes
          await im.decode()
          const ctx=document.createElement('canvas').getContext('2d')
          ctx.imageSmoothingQuality='high'
          ctx.drawImage(im,0,0,12,10)
          return Array.from(ctx.getImageData(0,0,12,10).data).filter((_,i)=>i%4!==3)
        },img.toString('base64'))
      }

      const about = p.locator('#about summary')
      await about.press('Enter')
      await p.locator('#about .story').waitFor()
      assert(await about.getByText('Show less').isVisible())
      await about.press('Space')
      assert(await about.getByText('Read more').isVisible())
      const list = p.locator('.course-list summary')
      assert(await p.locator('.course-gallery').isHidden())
      await list.press('Enter')
      assert.equal(await p.locator('.course-gallery a:visible').count(),5)
      await list.press('Enter')
      const viewer = p.locator('#credential')
      for(const group of ['iict','google']){
        const links=p.locator('[data-group='+group+']')
        await links.first().click()
        for(let i=0;i<await links.count();i++){
          if(i)await p.keyboard.press('ArrowRight')
          const img=viewer.locator('img')
          await img.evaluate(el=>el.decode())
          assert.equal(await img.evaluate(el=>el.src),await links.nth(i).evaluate(el=>el.href))
          assert.equal(await viewer.locator('.pager').isVisible(),group==='google')
          assert.equal(await viewer.locator('.document-links a').last().isVisible(),group==='google')
          assert(await viewer.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
        }
        await p.keyboard.press('Escape')
        assert(await links.first().evaluate(el=>el===document.activeElement))
      }
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      await p.locator('.descriptor a').click()
      for(const id of ['sentineliq','fraudguard','portfolioiq','artha','aegis']){
        if(id!=='sentineliq') await p.locator('#jump a[href="#'+id+'"]').tap()
        else await p.evaluate(()=>document.querySelector('.page-anchor').scrollIntoView())
        await p.waitForFunction(id=>document.querySelector('#rail [aria-current]')?.hash==='#'+id,id)
        const selector='#'+id
        console.log('Exercising',id,width)
        const sample=p.locator(selector+' .example')
        const reading=sample.locator('output')
        if (id==='sentineliq') {
          await sample.getByText('Payment',{exact:true}).tap()
          assert.match(await reading.innerText(),/4,200 ms/)
          await sample.getByText('Incident',{exact:true}).press('Enter')
          assert.match(await reading.innerText(),/trace points back to Payment/)
        }
        if (id==='fraudguard') {
          const amount=sample.getByText('Amount',{exact:true})
          assert.match(await reading.innerText(),/92 .*Decline/)
          await amount.tap()
          assert.match(await reading.innerText(),/57 .*Review/)
          await sample.getByText('Frequency',{exact:true}).press('Space')
          assert.match(await reading.innerText(),/27 .*Allow/)
          await sample.getByText('Frequency',{exact:true}).tap()
          await amount.tap()
          assert.match(await reading.innerText(),/92 .*Decline/)
        }
        if (id==='portfolioiq') {
          const slider=sample.locator('input')
          await slider.press('Home')
          assert.match(await reading.innerText(),/2 Jan[\s\S]*0\.00%/)
          await slider.press('End')
          assert.match(await reading.innerText(),/30 Nov[\s\S]*40\.43%[\s\S]*40\.89%/)
        }
        if (id==='artha') {
          assert.match(await reading.innerText(),/Apr 2027/)
          assert.match(await reading.innerText(),/Jun 2048/)
          await sample.locator('input').press('Home')
          assert.match(await reading.innerText(),/Paused/)
          await sample.locator('input').press('End')
          assert.match(await reading.innerText(),/13,500/)
          await sample.locator('input').evaluate(el=>{ el.value=el.defaultValue; el.dispatchEvent(new Event('input')) })
          assert.match(await reading.innerText(),/Apr 2027/)
        }
        if (id==='aegis') {
          await sample.getByText('OTP',{exact:true}).tap()
          assert.match(await reading.innerText(),/one-time password/)
        }
        const image=p.locator(selector+' .lid img')
        await image.evaluate(img=>img.decode())
        assert.match(await image.getAttribute('src'),/demo-previews\/.+\.webp$/)
        assert.match(await p.locator(selector+' [data-shot]').getAttribute('href'),/\.png$/)
        const notesToggle=p.locator(selector+' .proofline summary')
        await notesToggle.press('Enter')
        await p.locator(selector+' .proofline h4').waitFor()
        await notesToggle.press('Enter')
        await p.locator(selector+' .proofline h4').waitFor({state:'hidden'})
        await p.locator('.page-anchor').nth(['sentineliq','fraudguard','portfolioiq','artha','aegis'].indexOf(id)).evaluate(el=>el.scrollIntoView({behavior:'instant'}))


        await p.locator(selector+(width===390?' .laptop':' .cta')).tap()
        const copy=p.locator('#copy-demo')
        await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
          writeText:async url=>{window.demoLink=url}
        }}))
        await copy.tap()
        await p.getByText('Link copied',{exact:true}).waitFor()
        assert.equal(await p.evaluate(()=>window.demoLink),await p.locator('#app-modal a').evaluate(a=>a.href))
        await p.evaluate(()=>delete navigator.clipboard)
        const f=p.frameLocator('iframe')
        const button=name=>f.getByRole('button',{name,exact:typeof name==='string'}).first()
        if(id==='sentineliq'){
          const replay=f.locator('.checkout-replay')
          await replay.waitFor()
          assert(await replay.evaluate(el=>el.open))
          await f.getByText('Latest simulated events',{exact:true}).waitFor()
          await button(/Next step/).tap()
          await button(/Previous step/).tap()
          await replay.getByText(/1 of 4/).waitFor()
          assert(await button(/Previous step/).isDisabled())
          await button(/Payment/).tap()
          await f.getByText(/times out/).waitFor()
          await replay.getByRole('button',{name:/Incident/}).tap()
          await replay.getByText(/before confirming a root cause/).waitFor()
          await f.locator('.chart-options summary').click()
          await button('Peak P95').click()
        }
        if(id==='fraudguard'){
          const slip=f.locator('.payment-trace')
          await button('Compare risk scores').tap()
          const before=await slip.innerText()
          await slip.getByText(/Next/).first().tap()
          await sleep(300)
          assert.notEqual(await slip.innerText(),before)
          await slip.getByText(/scored/).waitFor()
          await button('Clear comparison').tap()
          assert.equal(await slip.locator('.trace-compare span').innerText(),'')
          await slip.getByText(/Previous/).first().tap()
          await slip.getByText(/Inspect evidence/).first().click()
          await f.getByText('Transaction detail',{exact:true}).first().waitFor()
          await f.getByText(/105\.95×/).first().waitFor()
        }
        if(id==='portfolioiq'){
          await f.getByText('Closing prices',{exact:true}).first().waitFor()
          const holding=f.getByLabel('Inspect a holding')
          await holding.selectOption({index:1})
          const second=await holding.inputValue()
          await button('Previous holding').tap()
          assert.notEqual(await holding.inputValue(),second)
          await button('Next holding').tap()
          assert.equal(await holding.inputValue(),second)
          await button('6M').tap()
          await button('Drawdown').tap()
          await f.locator('.risk-glossary summary').click()
          await f.getByText(/Drawdown is the largest/).waitFor()
        }
        if(id==='artha'){
          await f.locator('html[data-standalone="true"]').waitFor({state:'attached'})
          await f.getByText('Sample monthly plan',{exact:true}).waitFor()
          await f.locator('.savings-split summary').click()
          await f.locator('.savings-split input').press('Home')
          await f.getByText(/Paused/).first().waitFor()
          await button('Split equally').click()
          const amounts=await f.locator('.envelopes .envelope b').allTextContents()
          assert.equal(amounts.length,2)
          assert.equal(amounts[0],amounts[1])
          await button('Reset split').click()
          await f.getByText(/June 2048/).first().waitFor()
        }
        if(id==='aegis'){
          await f.getByText(/Standalone checker/).waitFor()
          await button(/Bank alert/).click()
          await button(/Next clue/).click()
          await button(/Previous clue/).tap()
          await f.locator('.clue-step').getByText(/Clue 1 of/).waitFor()
          assert(await button(/Previous clue/).isDisabled())
          await button('Run check').tap()
          await f.getByText('High risk',{exact:true}).first().waitFor()
        }
        const oldFrame=await p.locator('iframe').elementHandle()
        await p.locator('#restart-demo').tap()
        await oldFrame.waitForElementState('hidden')
        await f.locator('main').first().waitFor()
        const control=f.locator('main button:visible:enabled,main a[href]:visible').first()
        await control.focus()
        assert.ok(await control.evaluate(el=>el===document.activeElement))
        await p.keyboard.press('Escape')
        await p.locator('#app-modal').waitFor({state:'hidden'})
        await p.locator('#app-modal iframe').waitFor({state:'detached'})
        await p.locator(selector+' [data-shot]').click()
        await p.locator('#media img').evaluate(img=>img.decode())
        await p.keyboard.press('Escape')
        await p.locator(selector+' .movie').click()
        await p.waitForFunction(()=>document.querySelector('#media video')?.currentTime>0)
        assert(await p.locator('#media video').evaluate(v=>v.videoWidth>0 && v.muted && v.duration>0))
        await p.keyboard.press('Escape')
        await p.locator('#media video').waitFor({state:'detached'})
      }
    }
    const notes = p.locator('.sheet .proofline')
    assert.equal(await notes.count(),5)
    for (const [width,height] of [[1280,720],[1440,800],[1536,800],[1600,820]]) {
      await p.setViewportSize({width,height})
      for (const [i,line] of (await notes.all()).entries()) {
        await p.locator('.page-anchor').nth(i).evaluate(el=>el.scrollIntoView({behavior:'instant'}))
        await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
        assert(await line.locator('summary').evaluate(el=>{
          const box=el.getBoundingClientRect()
          return box.bottom<=innerHeight && el.contains(document.elementFromPoint(box.left+5,box.top+box.height/2))
        }), 'Hidden engineering notes for project '+(i+1)+' at '+width)
      }
    }
    await p.setViewportSize({width:1440,height:960})
    assert.equal(await p.getAttribute('form','action'),'https://formspree.io/f/xaewvwej')
    await p.click('form button')
    assert.equal(requests,0)
    for(const [name,text] of Object.entries({name:'Test',email:'test@example.invalid',subject:'Local test',message:'Mock delivery'}))
      await p.fill('[name='+name+']',text)
    await p.click('form button')
    await p.getByText(/Delivery couldn/).waitFor()
    assert.equal(await p.inputValue('textarea'),'Mock delivery')
    status=200
    await p.click('form button')
    await p.getByText(/Your message was sent/).waitFor()
    assert.equal(await p.inputValue('textarea'),'')
    assert.equal(requests,2)

    await p.locator('.archive summary').click()
    const work=p.locator('.archive article')
    assert.equal(await work.count(),3)
    const demo = await browser.newPage({reducedMotion:'reduce',serviceWorkers:'block'})
    demo.setDefaultTimeout(6000)
    demo.on('pageerror',e=>errors.push(e.message))
    await demo.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
    await demo.setViewportSize({width:390,height:844})
    await demo.goto(base+'/apps/sentineliq.html#/topology')
    const graph=demo.locator('svg:has(g[role="button"])').first()
    await graph.waitFor()
    await demo.waitForFunction(()=>document.querySelector('svg:has(g[role="button"])')?.viewBox.baseVal.width===300)
    assert(await graph.evaluate(svg=>{
      const pane=svg.parentElement.parentElement
      return pane.scrollWidth<=pane.clientWidth+1
    }),'Service map must initially fit on a phone')
    await demo.getByTitle('Zoom In',{exact:true}).click()
    await demo.getByText('110%',{exact:true}).waitFor()
    await demo.getByTitle('Reset Zoom',{exact:true}).click()
    await demo.getByText('100%',{exact:true}).waitFor()
    await demo.goto(base+'/apps/fraudguard.html#/transactions')
    const extra=demo.locator('#payment-filters select').first()
    await demo.getByRole('button',{name:/More filters/}).click()
    await extra.waitFor()
    await extra.selectOption({index:1})
    const value=await extra.inputValue()
    await demo.getByRole('button',{name:/Hide filters/}).click()
    await extra.waitFor({state:'hidden'})
    await demo.getByRole('button',{name:/More filters/}).click()
    assert.equal(await extra.inputValue(),value)
    await demo.goto(base+'/apps/portfolioiq.html#/market-data')
    const prices=demo.locator('.historical-closes')
    await prices.waitFor()
    for (const width of [1366,390,320]){
      await demo.setViewportSize({width,height:844})
      assert(await prices.evaluate(grid=>{
        const cells=Array.from(grid.children,cell=>cell.getBoundingClientRect())
        return cells.length>1 && cells.slice(1).every((cell,i)=>
          cell.top>=cells[i].bottom+12 || cell.left>=cells[i].right+16)
      }),'Closing prices need space at '+width)
    }
    await demo.setViewportSize({width:1280,height:720})
    for (const article of await work.all()) {
      const shot=article.locator('.actions [data-shot]')
      await shot.click()
      await p.locator('dialog[open] img').evaluate(img=>img.decode())
      await p.keyboard.press('Escape')
      const link=article.getByRole('link',{name:/Guided demo|Live demo/})
      const url=await link.evaluate(a=>a.href)
      const slug=new URL(url).pathname.split('/')[2]
      console.log('Exercising',slug)
      assert((await demo.goto(url)).ok())
      if (slug==='margin') {
        const search=demo.getByPlaceholder('Search notes...')
        await search.fill('test query')
        assert.equal(await search.inputValue(),'test query')
        await search.clear()
        continue
      }
      if (slug==='forma') {
        for(const key of ['2','+','3','Enter']) await demo.keyboard.press(key)
        assert.equal(await demo.locator('#result').textContent(),'5')
        continue
      }
      for (const width of [1280,390,320]) {
        await demo.setViewportSize({width,height:900})
        const reset=demo.getByRole('button',{name:/Reset/})
        await reset.click()
        const line=demo.locator('.readout')
        const initial=await line.textContent()

        assert.equal(slug,'registration')
        await demo.getByLabel('Year').selectOption('3')
        await demo.getByRole('button',{name:'Register'}).click()
        assert.equal(await line.textContent(),'Registered in this demo for CSE (Core), year 3')
        await reset.click()
        assert.equal(await line.textContent(),initial)
      }
    }
    for(const id of ['sentineliq','fraudguard','portfolioiq','artha','aegis']){
      await demo.goto(base+'/demos/'+id+'/')
      await demo.waitForURL(base+'/apps/'+id+'.html')
      if (['sentineliq','fraudguard','portfolioiq'].includes(id)) {
        const property=key=>demo.locator('meta[property="og:'+key+'"]').getAttribute('content')
        const origin='https://alokramtekeportfolio.vercel.app'
        assert.equal(await property('url'),origin+'/apps/'+id+'.html')
        assert.equal(await property('image'),origin+'/assets/demos/'+id+'-light.png')
        assert.match(await property('title'),/Interactive demo/)
        assert.ok((await property('description')).length>30)
      }
      await demo.locator('main').first().waitFor()
    }
    await demo.close()
    await p.emulateMedia({reducedMotion:'no-preference'})
    await p.locator('#sentineliq').evaluate(el=>el.scrollIntoView())
    await p.waitForFunction(()=>document.querySelector('.sheet').style.getPropertyValue('--zoom'))
    await p.locator('#rail button').click()
    assert.equal(await p.getAttribute('#rail button','aria-expanded'),'true')
    assert.deepEqual(errors,[])
    const file=path.join(__dirname,process.platform==='linux'?'visual-baseline-linux.json':'visual-baseline.json')
    if(process.argv.includes('--record'))fs.writeFileSync(file,JSON.stringify(snapshot)+'\n')
    const expected=JSON.parse(fs.readFileSync(file))
    const drift = []
    for(const [key,values] of Object.entries(snapshot)){
      const diff=values.reduce((sum,x,i)=>sum+Math.abs(x-expected[key][i]),0)/values.length
      if (!(diff < 13)) drift.push(key+' visual drift '+diff)
    }
    if (drift.length) {
      // Report all four 12 by 10 colour samples together for visual review.
      console.log('Visual samples '+JSON.stringify(snapshot))
      assert.fail(drift.join(', '))
    }
    console.log('PASS headers, links, keyboard, layouts, four visual samples, eight demos, screenshot dialogs, recordings and both mock deliveries')
  } finally { await browser.close() }
}
server.listen(0,'127.0.0.1',()=>test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close()))
