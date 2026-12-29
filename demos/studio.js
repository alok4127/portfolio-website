// Browser-only product studies. All data is fictional and reset on reload.
(() => {
  const stage = document.querySelector('.studio')
  const picker = document.querySelector('.spotlight')
  const el = (tag, label, parent = stage, cls = '') => {
    const node = document.createElement(tag)
    node.className = cls
    node.textContent = label
    parent.append(node)
    return node
  }
  const button = (label, parent, click) => {
    const node = el('button', label, parent)
    node.type = 'button'
    node.addEventListener('click', click)
    return node
  }
  // Standalone demos inherit the portfolio preference. A local preview never
  // changes the visitor's choice on the main site.
  const root = document.documentElement
  const standalone = !picker && stage.dataset.app !== 'registration'
  if (standalone) {
    let theme
    try { theme = localStorage.getItem('portfolio-theme') } catch {}
    root.dataset.theme = theme === 'light' || theme === 'dark' ? theme :
      matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  function appearance(tools) {
    const toggle = button('', tools, () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'
      sync()
    })
    toggle.className = 'appearance'
    const shot = document.querySelector('.playground header a:last-child')
    function sync() {
      toggle.textContent = root.dataset.theme === 'dark' ? 'Light mode' : 'Dark mode'
      if (shot) shot.href = shot.href.replace(/-(light|dark)\.png$/, '-' + root.dataset.theme + '.png')
    }
    sync()
  }
  function head(title, intro) {
    const bar = el('div', '', stage, 'desk')
    el('span', 'Try the demo with sample data', bar)
    const tools = standalone ? el('div', '', bar, 'tools') : bar
    button('Reset', tools, () => {
      render(stage.dataset.app)
      stage.querySelector('button').focus({preventScroll:true})
    })
    if (standalone) appearance(tools)
    el('h2', title)
    el('div', intro, stage, 'hint')
  }
  function svg(tag, parent, attributes) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [key,value] of Object.entries(attributes)) node.setAttribute(key,value)
    parent.append(node)
    return node
  }
  function controls() {
    return el('div', '', stage, 'switches')
  }
  function report() {
    const line = el('div', '', stage, 'readout')
    line.setAttribute('role','status')
    return line
  }
  function timeline(app) {
    const latency = app === 'sentineliq'
    const spending = app === 'artha'
    const expenses = [10500,340,800,0,135,400,750,0,200,1300,700,200,0,310,1200,90,1000,0,1400,450,65,980,480,0,410,230,790,140,0,160]
    const benchmark = [0,1,3,2,4,1,0,-1,3,2,6,7,8,5,6,7,8,7,8,11,9,10,8,12]
    const values = latency ? [47,52,49,61,53,62,56,79,72,126,97,188,260,142,382,610,361,422,203,123,78,96,68,53] :
      spending ? expenses.map((_,i)=>expenses.slice(0,i+1).reduce((a,b)=>a+b)) :
      [0,2,1,4,5,2,-2,0,4,6,9,6,4,3,8,12,10,13,11,16,15,17,14,19]
    const last = values.length-1
    const peak = values.indexOf(Math.max(...values))
    const label = i => latency ? '14:'+String(i).padStart(2,'0') : spending ? (i+1)+' Sep' :
      ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][i%12]+' '+(2024+Math.floor(i/12))
    const money = n => '₹'+n.toLocaleString('en-IN')
    head(latency?'Trace a latency spike':spending?'Follow the monthly budget':'Compare two returns',
      latency?'Explore 24 minutes of checkout traffic. The dashed line marks the 200 ms target.':
      spending?'Move through September to see how each expense changes a ₹30,000 budget.':
      'Explore two years of growth. The dashed line tracks the benchmark.')
    const result = el('div','',stage,'result')
    const amount = el('strong','',result)
    const legend = el('span','',result)
    const plot = el('div','',stage,'plot')
    const chart = svg('svg',plot,{viewBox:'0 0 800 200',preserveAspectRatio:'none','aria-hidden':true})
    const x = i => i*800/last
    const y = v => 185-(v+(latency||spending?0:3))*170/(latency?650:spending?30000:23)
    for(let i=0;i<=4;i++) svg('line',chart,{x1:0,x2:800,y1:i*50,y2:i*50,class:'ruler'})
    const path = data => data.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ')
    const track = path(values)
    svg('path',chart,{d:track+' V200 H0 Z',class:'wash'})
    svg('path',chart,{d:path(latency?values.map(()=>200):spending?values.map((_,i)=>(i+1)*1000):benchmark),class:'guide'})
    svg('path',chart,{d:track,pathLength:1,class:'trace'})
    const cursor = svg('line',chart,{y1:0,y2:200,class:'cursor'})
    const point = el('div','',plot,'point')
    const slider = el('input','',stage,'scrub')
    slider.type='range'
    slider.min=0
    slider.max=last
    slider.setAttribute('aria-label',latency?'Minute':spending?'Day':'Month')
    const ticks = el('div','',stage,'ticks')
    for(const i of [0,Math.floor(last/2),last]) el('span',label(i),ticks)
    const line = report()
    const row = controls()
    const prev = button('Earlier',row,()=>show(Number(slider.value)-1))
    button(latency?'Find peak':spending?'Largest expense':'Lowest return',row,()=>show(latency?peak:spending?expenses.indexOf(Math.max(...expenses)):values.indexOf(Math.min(...values))))
    const next = button('Later',row,()=>show(Number(slider.value)+1))
    function show(i) {
      i = Math.max(0,Math.min(last,i))
      const v = values[i]
      slider.value=i
      prev.disabled=i===0
      next.disabled=i===last
      cursor.setAttribute('x1',x(i))
      cursor.setAttribute('x2',x(i))
      point.style.left=i*100/last+'%'
      point.style.top=y(v)/2+'%'
      amount.textContent=latency?v+' ms':spending?money(30000-v):(v>0?'+':'')+v+'%'
      legend.textContent=(latency?'P95 latency at ':spending?'Remaining on ':'Portfolio return for ')+label(i)
      line.textContent=latency?'Checkout API '+(v>200?'exceeded the target by '+(v-200)+' ms':'was within target by '+(200-v)+' ms'):
        spending?money(expenses[i])+' spent today, '+money(v)+' in total. The dashed line shows even daily spending.':
        'Benchmark '+benchmark[i]+'%. '+(v===benchmark[i]?'Level with benchmark':
          Math.abs(v-benchmark[i])+' percentage point'+(Math.abs(v-benchmark[i])===1?' ':'s ')+(v>benchmark[i]?'ahead':'behind'))
      slider.setAttribute('aria-valuetext',legend.textContent+' '+amount.textContent)
    }
    slider.oninput=()=>show(Number(slider.value))
    const seek = event => {
      const box=plot.getBoundingClientRect()
      show(Math.round((event.clientX-box.left)*last/box.width))
    }
    plot.onpointerdown=e=>{plot.setPointerCapture(e.pointerId);seek(e)}
    plot.onpointermove=e=>{if(e.pointerType==='mouse'||plot.hasPointerCapture(e.pointerId))seek(e)}
    show(latency?14:spending?17:last)
  }
  function payment() {
    head('Investigate an $8,900 payment','Toggle the signals to see how a simplified review score changes.')
    const dial = el('div','',stage,'dial')
    const ring = svg('svg', dial, {viewBox:'0 0 230 230','aria-hidden':true})
    const circle = {cx:115,cy:115,r:103,fill:'none',stroke:'currentColor','stroke-width':12}
    svg('circle',ring,{...circle,opacity:0.1})
    const arc = svg('circle',ring,{...circle,pathLength:100,'stroke-dasharray':'100','stroke-linecap':'round'})
    const score = el('strong','',dial)
    el('span','Risk / 100',dial)
    const row = controls()
    const signals = [['High amount',40],['Rapid payments',32],['New device',20]]
    const buttons = signals.map(([label,weight])=>{
      const node = button(label+' +'+weight,row,()=>{
        node.setAttribute('aria-pressed',node.getAttribute('aria-pressed')!=='true')
        update()
      })
      node.setAttribute('aria-pressed','true')
      return node
    })
    const line = report()
    const review = button('Review payment',controls(),()=>{
      line.textContent = 'Case opened at '+score.textContent+' points. Confirm the payment with the account holder.'
      review.disabled=true
    })
    function update() {
      const n = buttons.reduce((sum,b,i)=>sum+(b.getAttribute('aria-pressed')==='true'?signals[i][1]:0),0)
      arc.setAttribute('stroke-dashoffset',100-n)
      score.textContent=n
      line.textContent=n+' points. '+(n>=60?'Flagged for review':'Below the 60-point review threshold')
      review.disabled=n<60
    }
    update()
  }
  function practice() {
    head('Spot the warning signs','Select the suspicious phrases in this example message.')
    const letter=el('div','',stage,'letter')
    const found = new Set()
    const clues = [
      ['Act now','Time pressure is meant to stop you checking.'],
      ['send your OTP','A one-time code can give someone access to your account.'],
      ['Keep this private','Secrecy cuts you off from advice.']
    ]
    const line = report()
    line.textContent='0 of 3 clues found'
    clues.forEach(([word,why],i)=>{
      const clue=button(word,letter,()=>{
        found.add(i)
        clue.setAttribute('aria-pressed','true')
        line.textContent=found.size+' of 3 clues found. '+why
        if(found.size===3) end.hidden=false
      })
      clue.setAttribute('aria-pressed','false')
      letter.append([' or we will lock your account. Please ',' to restore access. ','.'][i])
    })
    const end=el('div','Stop replying. Open the official app independently to check your account.',stage,'advice')
    end.hidden=true
  }
  function registration() {
    head('Register a student','Choose a branch and year for the sample student. No record is saved.')
    const card=el('div','',stage,'record')
    el('small','DEMO2026',card)
    el('strong','Demo Student',card)
    function select(label, choices) {
      const field=el('label',label,card)
      const list=el('select','',field)
      for(const choice of choices) list.add(new Option(choice,choice))
      list.onchange=preview
      return list
    }
    const branch=select('Branch',['CSE (Core)','ECE','Mechanical'])
    const year=select('Year',['1','2','3','4'])
    const line=report()
    const submit=button('Register',controls(),()=>{
      line.textContent='Registered in this demo for '+branch.value+', year '+year.value
      submit.disabled=true
    })
    function preview() {
      line.textContent='Draft for '+branch.value+', year '+year.value
      submit.disabled=false
    }
    preview()
  }
  function render(app) {
    stage.replaceChildren()
    stage.dataset.app=app
    if(app==='aegis') practice()
    else if(app==='fraudguard') payment()
    else if(app==='registration') registration()
    else timeline(app)
    if(picker) {
      for(const node of picker.querySelectorAll('[data-try]')) node.setAttribute('aria-pressed',node.dataset.try===app)
    }
  }
  if(picker) {
    for(const node of picker.querySelectorAll('[data-try]')) node.onclick=()=>render(node.dataset.try)
    picker.hidden=false
  }
  render(stage.dataset.app)
})()
