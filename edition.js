(()=>{
const q=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const sheets=all('.sheet'),rail=q('#rail'),jumps=all('#jump a'),app=q('#app-modal')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')

function paint(){
 for(const el of all('.lid img')){
   const original=el.dataset[document.documentElement.dataset.theme]
   const preview=original.replace('/demos/','/demo-previews/').replace('.png','.webp')
   if(el.getAttribute('src')!==preview)el.src=preview
   el.closest('article').querySelector('[data-shot]').href=original
 }
}
q('#theme').addEventListener('click',paint);paint()
q('nav a[href="#about"]').onclick=()=>q('#about details').open=true
q('#rail button').onclick=e=>{
 const expanded=rail.classList.toggle('wide')
 e.target.textContent=expanded?'‹':'›'
 e.target.setAttribute('aria-expanded',String(expanded))
 e.target.setAttribute('aria-label',expanded?'Collapse project index':'Expand project index')
}
// A sticky sheet may already be pinned. Anchor to its original flow position.
// A tall sheet must finish scrolling before the next one can cover its notes.
const sizeObserver=new ResizeObserver(entries=>{
 for(const entry of entries){
   const s=entry.target
   s.style.setProperty('--sheet-height',Math.ceil(s.offsetHeight)+'px')
 }
 update()
})
for(const sheet of sheets){
 const proof=sheet.querySelector('.proofline')
 const notes=proof.querySelector('details')
 notes.addEventListener('toggle',()=>{
   if(!notes.open)return
   // Expanded text moves with the document, outside the sticky stack.
   const box=proof.getBoundingClientRect()
   if(box.bottom>innerHeight-16 || box.top<80)proof.scrollIntoView({block:'center'})
 })
}

for(const s of sheets){
 sizeObserver.observe(s)
 const anchor=document.createElement('div')
 anchor.className='page-anchor';anchor.style.setProperty('--order',s.style.getPropertyValue('--order'))
 s.before(anchor)
 s.tabIndex=-1
 s.addEventListener('focusin',e=>{
  if(e.target!==s&&e.target.matches(':focus-visible')&&s.classList.contains('behind'))anchor.scrollIntoView({behavior:'instant'})
 })
}
function goToSheet(id,focus){
 const s=sheets.find(e=>'#'+e.id===id)
 if(!s)return
 s.previousElementSibling.scrollIntoView({block:'start'})
 if(focus)s.focus({preventScroll:true})
}
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]')
 if(!a||!sheets.some(s=>'#'+s.id===a.hash)||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return
 e.preventDefault()
 if(location.hash!==a.hash)history.pushState(null,'',a.hash)
 goToSheet(a.hash,e.detail===0)
})
window.addEventListener('hashchange',()=>goToSheet(location.hash,false))
window.addEventListener('load',()=>goToSheet(location.hash,false))
let scheduled=false
function draw(){
 scheduled=false
 const v=innerHeight,top=q('#projects').getBoundingClientRect()
 const points=sheets.map(s=>s.getBoundingClientRect().top)
 const current=Math.max(0,points.findLastIndex(h=>h<Math.min(v*.49,430)))
 rail.classList.toggle('on',top.top<v*.67&&top.bottom>v*.38)
 sheets.forEach((s,i)=>{
   const h=points[i]
   if(h<v*.93)s.classList.add('seen')
   if(i===current)jumps[i].setAttribute('aria-current','location')
   else jumps[i].removeAttribute('aria-current')
   if(reduced.matches){s.classList.remove('behind');return}
   if(h<v+100&&h>-1000){
     const entry=Math.min(1,Math.max(0,(h/v-.24)/.76))
     const dim=Math.max(0,Math.min(1,(v*.69-points[i+1])/(v*.59)))||0
     s.style.setProperty('--zoom',(.96-.095*entry).toFixed(3))
     s.style.setProperty('--yaw',((i%2?1:-1)*(16+entry*14)).toFixed(2)+'deg')
     s.style.setProperty('--pitch',(6+12*entry).toFixed(2)+'deg')
     s.classList.toggle('behind',dim>.72&&matchMedia('(min-width:901px)').matches);s.style.transform=matchMedia('(min-width:901px)').matches?'scale('+(1-dim*.032)+')':''
   }
 })
}
function update(){if(!scheduled){scheduled=true;requestAnimationFrame(draw)}}
for(const e of ['scroll','resize'])addEventListener(e,update,{passive:true})
reduced.onchange=()=>{sheets.forEach(s=>s.style.removeProperty('transform'));update()}
new ResizeObserver(update).observe(q('main'));draw()
const copyDemo=app.querySelector('#copy-demo')
const demoURL=app.querySelector('#demo-url')
let copyTimer, resetTimer
function resetCopy(){
 clearTimeout(copyTimer)
 copyDemo.textContent='Copy demo link'
 demoURL.hidden=true
}
copyDemo.onclick=async()=>{
 const frame=app.querySelector('iframe')
 if(!frame)return
 resetCopy()
 const url=app.querySelector('a').href
 try {
  await navigator.clipboard.writeText(url)
  if(!frame.isConnected)return
  copyDemo.textContent='Link copied'
  copyTimer=setTimeout(resetCopy,2000)
 }catch{
  if(!frame.isConnected)return
  demoURL.value=url
  demoURL.hidden=false
  demoURL.focus()
  demoURL.select()
 }
}
for(const el of all('.app')){
 const id=el.dataset.id
 el.onclick=e=>{
  if(e.ctrlKey||e.shiftKey||e.altKey||e.metaKey)return
  e.preventDefault()
  const name=el.closest('article').querySelector('h3').textContent
  function openPreview(){
    resetCopy()
    clearTimeout(resetTimer)
    reset.textContent='Reset demo'
    const frame=document.createElement('iframe')
    frame.title=name+' interactive preview'
    frame.addEventListener('load',()=>{
      const doc=frame.contentDocument
      if(!doc)return
      // Escape events inside embedded apps do not reach the portfolio dialog.
      let eligible
      doc.addEventListener('keydown',event=>{
        if(event.key!=='Escape'||event.isComposing||event.defaultPrevented)return
        const nested=doc.querySelectorAll('dialog[open],[role="dialog"],[role="alertdialog"],[role="menu"],[aria-expanded="true"][aria-haspopup]')
        if(Array.from(nested).some(el=>el.getClientRects().length))return
        if(event.target.closest('select,[role="combobox"],input[type="search"]'))return
        eligible=event
      },true)
      doc.defaultView.addEventListener('keydown',event=>{
        if(event===eligible&&!event.defaultPrevented&&app.open&&frame.isConnected)app.close()
      })
    })
    frame.src=el.href
    app.querySelector('.viewport').replaceChildren(frame)
  }
  app.querySelector('strong').textContent=name
  app.querySelector('a').href=el.href
  app.querySelector('.app-head span').textContent=({sentineliq:'Try Simulator → Run scenario',fraudguard:'Try Simulator → Combined risk',portfolioiq:'Try Holdings → Edit',aegis:'Try a bank alert example',artha:'Try a different savings split'})[id]+' · Sample data'
  const reset=app.querySelector('#restart-demo')
  reset.onclick=()=>{
    openPreview()
    reset.textContent='Reset ✓'
    resetTimer=setTimeout(()=>reset.textContent='Reset demo',1200)
  }
  openPreview()
  app.showModal()
  app.querySelector('[aria-label="Close app"]').focus()
 }
}
app.querySelector('[aria-label="Close app"]').onclick=()=>app.close()
app.onclose=()=>app.querySelector('.viewport').replaceChildren()
})()

;(() => {
  const dialog = document.querySelector('#credential');
  if (!dialog.showModal) return;
  const records = [...document.querySelectorAll('#certifications [data-group]')];
  const pager = dialog.querySelector('.pager');
  const [previous, next] = pager.querySelectorAll('button');
  const [full, verify] = dialog.querySelectorAll('.document-links a');
  const documentLink = dialog.querySelector('.document');
  const image = documentLink.querySelector('img');
  let items, index;
  function show(i) {
    index = (i + items.length) % items.length;
    const link = items[index];
    const label = link.dataset.title + (items.length > 1 && !index ? ' badge' : '');
    dialog.querySelector('h3').textContent = label;
    image.alt = label + ' · Open full size';
    documentLink.href = full.href = image.src = link.href;
    verify.hidden = !link.dataset.verify;
    if (verify.hidden) verify.removeAttribute('href');
    else verify.href = link.dataset.verify;
    pager.hidden = items.length === 1;
    pager.querySelector('span').textContent = (index + 1) + ' of ' + items.length;
  }
  for (const link of records) {
    link.onclick = event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      items = records.filter(item => item.dataset.group === link.dataset.group);
      show(items.indexOf(link));
      dialog.showModal();
    };
  }
  dialog.querySelector('.bar button').onclick = () => dialog.close();
  previous.onclick = () => show(index - 1);
  next.onclick = () => show(index + 1);
  dialog.onkeydown = event => {
    if (event.key === 'ArrowRight') next.click();
    if (event.key === 'ArrowLeft') previous.click();
  };
})();
