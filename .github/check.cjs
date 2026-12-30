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
  for (const rule of headers) if (rule.source==='/(.*)' || rule.source===url.pathname)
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
    const p = await browser.newPage({reducedMotion:'reduce',serviceWorkers:'block'})
    p.setDefaultTimeout(6000)
    let status=503, requests=0
    const errors=[]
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
    const credentials=p.locator('#certifications a')
    assert.equal(await credentials.count(),9)
    assert.equal(await p.locator('#certifications a[href="https://aiskillhouse.iict.org/"]').count(),1)
    const courses=p.locator('#prompting a[href^="https://coursera.org/verify/"]')
    assert.equal(await courses.count(),4)
    assert.equal(new Set(await courses.evaluateAll(nodes=>nodes.map(n=>n.href))).size,4)
    assert.equal(await p.locator('#certifications a[href^="https://www.credly.com/badges/"]').count(),3)
    assert.equal(await p.locator('#certifications a[href="assets/credentials/vertex-ai.png"]').count(),1)
    const resumeUrl=await p.locator('#resume a[download]').getAttribute('href')
    assert.equal(await p.locator('#resume a.primary').getAttribute('href'),resumeUrl)
    const resume=fs.readFileSync(path.join(root,resumeUrl))
    assert.equal(resume.subarray(0,5).toString(),'%PDF-')
    assert(resume.equals(fs.readFileSync(path.join(root,'assets/resume/AlokRamteke_Resume.pdf'))),'Resume copies differ')
    const snapshot={}
    for(const width of [1440,390]){
      await p.setViewportSize({width,height:900})
      assert.equal(await p.locator('.demo-strip a').count(),3)
      assert(await p.locator('.demo-strip a').evaluateAll(links => links.every(a =>
        a.getBoundingClientRect().height >= 44 && a.scrollWidth <= a.clientWidth + 1)))
      assert(await p.locator('.film-start').isHidden())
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
        const portrait = p.locator('.portrait img')
        assert.equal(await portrait.evaluate(img=>getComputedStyle(img).borderRadius),'0px')
        assert.equal(await p.locator('.portrait svg').count(),0)
        const icon = mode==='light' ? '.moon' : '.sun'
        assert(await p.locator('#theme '+icon).isVisible())
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        await p.evaluate(async()=>{
          document.activeElement.blur()
          window.scrollTo({top:0,behavior:'instant'})
          await document.fonts.ready
          await document.querySelector('.portrait img').decode()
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
    }
    await p.setViewportSize({width:1440,height:960})
    await p.locator('#projects').evaluate(el=>el.scrollIntoView())
    const indexToggle=p.locator('.index-toggle')
    await indexToggle.waitFor()
    const chapters = await p.locator('#chapter-links a').evaluateAll(links =>
      links.map(link => [link.hash, link.getAttribute('aria-label'), link.firstChild.textContent]))
    const titles = await p.locator('.project').evaluateAll(items =>
      items.map(item => ['#'+item.id, item.querySelector('h3').textContent]))
    assert.equal(chapters.length, 3)
    assert.deepEqual(chapters.map(([hash, name]) => [hash, name]), titles)
    for (const [, name, initials] of chapters) assert.equal(initials, name.replace(/[^A-Z]/g,''))
    await indexToggle.focus()
    await p.keyboard.press('Enter')
    assert.equal(await indexToggle.getAttribute('aria-expanded'),'false')
    await p.keyboard.press('Enter')
    assert.equal(await indexToggle.getAttribute('aria-expanded'),'true')
    for(const project of await p.locator('.project').all()){
      const slider=project.locator('.compare-tools input')
      await slider.scrollIntoViewIfNeeded()
      await slider.focus()
      await p.keyboard.press('Home')
      assert((await project.locator('.screen').getAttribute('href')).endsWith('-dark.png'))
      await p.keyboard.press('End')
      assert((await project.locator('.screen').getAttribute('href')).endsWith('-light.png'))
      await slider.press('Enter')
      assert.equal(await slider.inputValue(),'50')
      assert.equal(await slider.getAttribute('aria-valuetext'),'50% light, 50% dark')
      await slider.fill('55')
    }
    const first = p.locator('.compare-frame').first()
    await first.scrollIntoViewIfNeeded()
    await first.evaluate(el=>el.scrollIntoView({block:'center'}))
    const bounds = await first.boundingBox()
    const grip=await first.locator('.compare-grip').boundingBox()
    await p.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2)
    await p.mouse.down()
    await p.mouse.move(bounds.x+.21*bounds.width,grip.y+grip.height/2,{steps:8})
    await p.mouse.up()
    const control=p.locator('.compare-tools input').first()
    assert(Math.abs(Number(await control.inputValue())-21)<=1)
    await control.fill('55')
    if(process.env.SHOTS){
      await p.locator('#projects').evaluate(el=>el.scrollIntoView())
      await p.screenshot({path:path.join(process.env.SHOTS,'Website-index.png')})
    }
    await p.locator('[data-shot]').first().focus()
    await p.keyboard.press('Enter')
    await p.waitForSelector('dialog[open]')
    await p.keyboard.press('Escape')
    await p.waitForSelector('dialog',{state:'hidden'})
    const themed = ['sentineliq','fraudguard','portfolioiq','artha','aegis']
    const clips = themed.map(id => '#projects article [data-demo][href="assets/demos/'+id+'.webm"]')
    for(const selector of clips) assert.equal(await p.locator(selector).count(),1,selector)
    for(const a of await p.locator([...clips, '.demo-strip [data-demo]'].join(',')).all()){
      console.log('Checking playback',await a.getAttribute('href'))
      await a.click()
      const video=p.locator('dialog[open] video')
      await video.waitFor()
      await p.waitForFunction(()=>{
        const player=document.querySelector('dialog[open] video')
        if(!player)throw Error('Player was removed during loading')
        if(player.error)throw Error(player.error.message)
        return player?.readyState>=2
      },null,{timeout:20000}).catch(async error=>{
        console.error(await p.evaluate(()=>{
          const v = document.querySelector('dialog video')
          return v ? [v.currentSrc, v.readyState, v.networkState, v.error?.message] : 'Missing video'
        }))
        throw error
      })
      const duration=await video.evaluate(async v=>{
        await v.play()
        return v.duration
      })
      assert(Number.isFinite(duration) && duration > 0)
      assert.equal(await video.evaluate(v=>v.currentSrc),await a.evaluate(el=>el.href))
      const badge=a.locator('.demo-window span')
      if(await badge.count()) assert.equal(await badge.textContent(),'▶ 0:'+Math.round(duration))
      await p.keyboard.press('Escape')
      await p.waitForSelector('dialog',{state:'hidden'})
    }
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
    for (const app of ['fraudguard','portfolioiq','sentineliq']) {
      await p.locator('[data-try='+app+']').click()
      await p.waitForSelector('.studio[data-app='+app+']')
    }
    const work = p.locator('#projects article')
    assert.equal(await work.count(),8)
    const demo = await browser.newPage({reducedMotion:'reduce',serviceWorkers:'block'})
    demo.setDefaultTimeout(6000)
    demo.on('pageerror',e=>errors.push(e.message))
    await demo.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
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
        if(themed.includes(slug)){
          const toggle=demo.locator('.appearance')
          const before=await demo.getAttribute('html','data-theme')
          const surface=()=>demo.locator('.studio').evaluate(el=>getComputedStyle(el).backgroundImage)
          const gradient=await surface()
          assert(gradient.includes('linear-gradient'))
          await toggle.press('Enter')
          assert.notEqual(await demo.getAttribute('html','data-theme'),before)
          assert.notEqual(await surface(),gradient)
          const shotUrl = await demo.locator('header a:last-child').evaluate(link=>link.href)
          const mode = await demo.getAttribute('html','data-theme')
          const suffix = mode==='light' && ['artha','aegis'].includes(slug) ? '' : '-'+mode
          assert(shotUrl.endsWith('/'+slug+suffix+'.png'))
          await demo.locator('header a:last-child').evaluate(async a=>{
            const img = new Image()
            img.src = a.href
            await img.decode()
            if(img.naturalWidth!==1440 || img.naturalHeight!==1040) throw Error('Wrong screenshot dimensions')
          })
          assert.equal(await line.textContent(),initial)
          assert(await demo.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),slug+' alternate theme at '+width)
          await toggle.click()
          assert.equal(await demo.getAttribute('html','data-theme'),before)
        }
        if(process.env.SHOTS && width!==320)
          await demo.screenshot({animations:'disabled',path:path.join(process.env.SHOTS,slug+width+'.png')})
        if(slug==='aegis') {
          await demo.getByText('Reveal analysis').press('Enter')
          assert.match(await line.textContent(),/High risk/)
          await demo.getByText('Private information').click()
          assert.equal(await demo.locator('.marked').textContent(),'enter your OTP')
          await demo.getByRole('button',{name:'Email',exact:true}).press('Enter')
          assert(await demo.locator('.findings').isHidden())
          await demo.getByText('Reveal analysis').click()
          assert.equal(await demo.locator('.marked').textContent(),'agent@billing.example')
        } else if(slug==='registration') {
          await demo.getByLabel('Year').selectOption('3')
          await demo.getByRole('button',{name:'Register'}).click()
          assert.equal(await line.textContent(),'Registered in this demo for CSE (Core), year 3')
        } else if(slug==='fraudguard') {
          assert.match(initial,/92 points · Decline/)
          await demo.getByRole('button',{name:'Review payment'}).press('Enter')
          assert.match(await line.textContent(),/Case opened at 92/)
          await demo.getByText('Mark legitimate').click()
          assert.match(await line.textContent(),/Original decision · Decline/)
          await demo.getByText('High amount').click()
          assert.match(await line.textContent(),/57 points · Review/)
          await demo.getByText('New device').click()
          assert.match(await line.textContent(),/42 points · Allow/)
          assert(await demo.getByRole('button',{name:'Review payment'}).isDisabled())
          await reset.click()
          await demo.getByText('Start replay').click()
          for(const n of [35,65,80,92]){
            await demo.getByText('Next signal').click()
            assert((await line.textContent()).startsWith(n+' points'))
          }
          await demo.getByText('Rapid payments').click()
        } else if(slug==='artha') {
          assert.match(initial,/Apr 2027/)
          await demo.getByText('Divide equally').click()
          assert.match(await line.textContent(),/Jun 2027/)
          await demo.getByLabel('Emergency fund share').press('Home')
          assert.match(await line.textContent(),/Paused/)
          await demo.getByLabel('Reduce monthly expenses by').press('End')
          assert.match(await line.textContent(),/18,500/)
        } else if(slug==='portfolioiq') {
          assert.match(initial,/50,981.58/)
          await demo.getByLabel('Price change').press('Home')
          assert.match(await line.textContent(),/35,721.05/)
          await demo.getByLabel('Cash reserve').press('Home')
          assert.match(await line.textContent(),/level/)
          await demo.getByText('Flat market').click()
          assert.match(await line.textContent(),/56,068.42/)
        } else if(slug==='sentineliq') {
          await demo.getByText('Play trace').click()
          await demo.getByText('Pause trace').click()
          await demo.getByText('Follow to Orders').press('Enter')
          await demo.getByText('Follow to Payment').click()
          assert.match(await line.textContent(),/times out/)
          await demo.getByText('Link incident').click()
          assert.match(await line.textContent(),/trace links/)
          await demo.getByText('Back',{exact:true}).click()
          await demo.getByText('Back',{exact:true}).click()
          assert.match(await line.textContent(),/Inventory reserved/)
        }
        assert.notEqual(await line.textContent(),initial)
        assert(await demo.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),slug+' at '+width)
        await reset.click()
        assert.equal(await line.textContent(),initial)
      }
    }
    await demo.close()
    await p.emulateMedia({reducedMotion:'no-preference'})
    await p.click('.film-start')
    for(const name of ['PortfolioIQ','SentinelIQ','FraudGuard']){
      await p.locator('.film-chapters button',{hasText:name}).click()
      await p.waitForFunction(name=>{
        const current = document.querySelector('.film-chapters [aria-current="step"]')
        const video = document.querySelector('.film-stage video')
        if(video?.error)throw Error(video.error.message)
        return current?.textContent===name && video?.readyState>=2
      },name,{timeout:20000})
    }
    await p.keyboard.press('Escape')
    await p.waitForSelector('.film-track',{state:'detached'})
    assert(await p.locator('.film-start:focus').count())
    await p.click('.film-start')
    await p.emulateMedia({reducedMotion:'reduce'})
    await p.waitForSelector('.film-track',{state:'detached'})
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
