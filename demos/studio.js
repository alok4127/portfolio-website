// Browser-only product studies. All data is fictional and reset on reload.
(() => {
  const stage = document.querySelector('.studio')
  const picker = document.querySelector('.spotlight')
  const mobilePicker = picker?.querySelector('.study-picker select')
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
    const light = shot?.href
    const dark = shot?.dataset.dark || light?.replace('-light.png', '-dark.png')
    function sync() {
      toggle.textContent = root.dataset.theme === 'dark' ? 'Light mode' : 'Dark mode'
      if (shot) shot.href = root.dataset.theme === 'dark' ? dark : light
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
  function range(parent, name, min, max, value, step, change) {
    const label = el('label', name, parent, 'adjust')
    const output = el('b', '', label)
    const input = el('input', '', label, 'scrub')
    Object.assign(input, {type:'range', min, max, step, value})
    input.setAttribute('aria-label', name)
    input.oninput = change
    return {input, set(text) {
      output.textContent = text
      input.setAttribute('aria-valuetext', text)
    }}
  }

  function envelopeLabel(parent, label) {
    const row = el('div', '', parent, 'measure')
    el('span', label, row)
    const amount = el('b', '', row)
    return (value, fraction) => {
      amount.textContent = value
      parent.style.setProperty('--funded', Math.max(0, Math.min(100, fraction * 100)) + '%')
    }
  }

  function stress() {
    head('Stress-test Core Growth', 'Move market prices and see how a cash reserve changes the result.')
    const usd = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD'})
    const total = 56068.42
    const desk = el('div', '', stage, 'scenario')
    const balance = el('div', '', desk, 'valuation')
    el('span', 'Estimated portfolio value', balance)
    const value = el('strong', '', balance)
    const difference = el('span', '', balance)
    const settings = el('div', '', desk, 'settings')
    const move = range(settings, 'Price change', -40, 40, -10, 1, update)
    const cash = range(settings, 'Cash reserve', 0, 20000, 5200, 100, update)
    const bars = el('dl', '', stage, 'comparison')
    function entry(name) {
      const row = el('div','',bars)
      el('dt',name,row)
      return el('dd','',row)
    }
    const baseline = entry('Original value')
    const exposed = entry('Fully invested')
    const adjusted = entry('With reserve')
    const line = report()
    const row = controls()
    for (const [title, percent] of [['Sell-off −25%',-25],['Flat market',0],['Rally +15%',15]]) {
      button(title, row, () => { move.input.value = percent; update() })
    }
    el('small', 'Hypothetical rebalance before the shock. Cash stays fixed. Fees and currency effects excluded.', stage, 'footnote')
    function update() {
      const pct = move.input.valueAsNumber
      const reserve = cash.input.valueAsNumber
      const delta = (total - reserve) * pct / 100
      const effect = reserve * Math.abs(pct) / 100
      move.set((pct > 0 ? '+' : '') + pct + '%')
      cash.set(usd.format(reserve))
      value.textContent = usd.format(total + delta)
      difference.textContent = (delta > 0 ? '+' : '') + usd.format(delta) + ' vs original'
      baseline.textContent = usd.format(total)
      exposed.textContent = usd.format(total * (1 + pct / 100))
      adjusted.textContent = value.textContent
      line.textContent = value.textContent + ' · ' + (effect === 0 ? 'Both strategies finish level.' :
        'Holding cash ' + (pct < 0 ? 'avoids ' : 'forgoes ') + usd.format(effect) + (pct < 0 ? ' in losses.' : ' in gains.'))
    }
    update()
  }

  let replayTimer
  function outage() {
    head('Trace a checkout outage', 'Follow one simulated request from the gateway to the failing service.')
    const frames = [
      ['Gateway', '18 ms', '14:02:00.000', 0, 18, 'Checkout accepted. The gateway passes the order to the next service.'],
      ['Orders', '42 ms', '14:02:00.018', 18, 42, 'Inventory reserved. Orders is waiting for payment confirmation.'],
      ['Payment', '4,200 ms', '14:02:00.060', 60, 4200, 'Payment times out. Orders cannot confirm the purchase and the gateway returns an error.'],
      ['Incident', '1 cause', '14:02:04.260', 4260, 0, 'One trace links all three failures. Inspect Payment first, then verify checkout after recovery.']
    ]
    const strip = el('div', '', stage, 'pathway')
    strip.setAttribute('role','group')
    strip.setAttribute('aria-label','Follow the simulated request')
    const drawings = [
      'M8 24h17m-6-6 6 6-6 6M28 8h11v32H28M7 12h8M7 36h8',
      'M11 6h26v36l-7-4-6 4-6-4-7 4zM17 15h14m-14 8h14m-14 8h7',
      'M6 11h36v26H6zM6 19h36M12 29h9m12 0h3',
      'M9 34h30l-3-5V19a12 12 0 0 0-24 0v10zM21 40q3 4 6 0M24 4v3'
    ]
    const buttons = frames.map(([service,duration], i) => {
      const node = button('',strip,() => select(i))
      const graphic = svg('svg',node,{viewBox:'0 0 48 48','aria-hidden':true})
      svg('path',graphic,{d:drawings[i],fill:'none',stroke:'currentColor','stroke-width':2.2,'stroke-linecap':'round','stroke-linejoin':'round'})
      el('span',service,node)
      el('b',duration,node)
      return node
    })
    const stamp = el('div', '', stage, 'trace-label')
    const line = report()
    const row = controls()
    let current = 2
    const play = button('Play trace', row, () => {
      if (replayTimer) return select(current)
      select(0)
      play.textContent = 'Pause trace'
      replayTimer = setInterval(() => select(current + 1, true), 2100)
    })
    const prev = button('Back', row, () => select(current - 1))
    const next = button('', row, () => select((current + 1) % frames.length))
    next.className = 'study-action'
    function select(i, playing = false) {
      if (!playing || i === frames.length - 1) {
        clearInterval(replayTimer)
        replayTimer = undefined
        play.textContent = 'Play trace'
      }
      current = i
      buttons.forEach((item, index) => item.setAttribute('aria-pressed', String(i === index)))
      buttons.forEach((node,index) => node.classList.toggle('passed', index < i))
      stamp.textContent = 'Trace 7F21  /  ' + frames[i][2] + '  /  ' + (i === 3 ? 'Incident linked' : frames[i][0])
      line.textContent = frames[i][5]
      prev.disabled = i === 0
      next.textContent = i === 3 ? 'Restart trace' : i === 2 ? 'Link incident' : 'Follow to ' + frames[i+1][0] + ' →'
    }
    select(current)
  }

  function allocate() {
    head('Split this month’s savings', 'December 2026 · ₹35,000 income less ₹21,500 expenses leaves ₹13,500.')
    const money = n => '₹' + n.toLocaleString('en-IN')
    const balance = el('div', '', stage, 'fund-gap')
    const gap = el('strong', '', balance)
    el('span', 'short of the ₹28,750 monthly plan', balance)
    const box = el('div', '', stage, 'goals')
    const funds = [['Emergency fund',40000,10000,'Apr 2027'],['Home deposit',900000,18750,'Dec 2030']]
    const rows = funds.map(([name,,target,date]) => {
      const card = el('div', '', box)
      const fill = envelopeLabel(card, name)
      el('span', 'Needs ' + money(target) + '/mo by ' + date, card)
      const finish = el('b', '', card, 'finish')
      return {fill,finish}
    })
    const allocation = range(stage,'Emergency fund share',0,13500,10000,125,update)
    const cut = range(stage,'Reduce monthly expenses by',0,5000,0,250,update)
    const line = report()
    const row = controls()
    button('Prioritise emergency fund', row, () => { allocation.input.value = 10000; update() })
    button('Divide equally', row, () => { allocation.input.value = allocation.input.max / 2; update() })
    el('small','Illustration with fixed monthly amounts starting in January 2027. No interest or automatic transfers after a goal is reached.',stage,'footnote')
    function update() {
      const extra = cut.input.valueAsNumber
      const available = 13500 + extra
      allocation.input.max = available
      const first = allocation.input.valueAsNumber
      allocation.set(money(first))
      cut.set(money(extra))
      gap.textContent = money(28750 - available)
      const dates = rows.map(({fill,finish},i) => {
        const [,remaining,target] = funds[i]
        const amount = i ? available - first : first
        const months = Math.ceil(remaining/amount)
        const date = amount ? new Date(2026,11 + months,1).toLocaleDateString('en-US',{month:'short',year:'numeric'}) : 'Paused'
        finish.textContent = 'Projected finish · ' + date
        fill(money(amount), amount / target)
        return date
      })
      line.textContent = money(available) + ' allocated · Emergency fund ' + dates[0] + ' · Home deposit ' + dates[1]
    }
    update()
  }

  function payment() {
    head('Investigate a payment', 'Reconstruct the decision using the default rules. Switch off a signal to test its effect.')
    const layout = el('div', '', stage, 'investigate')
    const ticket = el('div','',layout,'payment-slip')
    el('span','Payment · USD',ticket)
    el('strong','$8,900.00',ticket)
    const score = el('b','',ticket)
    const verdict = el('span','',ticket,'stamp')
    const signals = [
      ['High amount','Over 3× the account baseline',35],
      ['Rapid payments','5 prior attempts in 5 minutes',30],
      ['New device','Device changed since last payment',15],
      ['New beneficiary','First transfer to this recipient',12]
    ]
    const list = el('div', '', layout, 'signals')
    const buttons = signals.map(([label, reason, weight]) => {
      const node = button('',list,() => {
        node.setAttribute('aria-pressed',String(node.getAttribute('aria-pressed') !== 'true'))
        update()
      })
      el('b',label,node)
      el('span',reason,node)
      el('b','+' + weight,node)
      node.setAttribute('aria-pressed','true')
      return node
    })
    el('div','Allow 0–42   ·   Review 43–79   ·   Decline 80–100',stage,'hint')
    const line = report()
    const row = controls()
    const replay = button('Start replay',row,() => {
      const next = buttons.find(node => node.getAttribute('aria-pressed') === 'false')
      if (next) next.setAttribute('aria-pressed','true')
      else buttons.forEach(node => node.setAttribute('aria-pressed','false'))
      update()
    })
    const review = button('Review payment',row,() => {
      decisions.hidden = false
      line.textContent = 'Case opened at ' + score.textContent + ' points. The automated decision stays on record.'
      decisions.querySelector('button').focus()
    })
    review.className = 'study-action'
    const decisions = controls()
    for(const label of ['Confirm fraud','Mark legitimate']) {
      button(label,decisions,() => {
        line.textContent = 'Analyst decision · ' + label + '. Original decision · ' + verdict.textContent + '. Sample only.'
        decisions.hidden = true
        review.focus()
      })
    }
    function update() {
      let n = 0
      buttons.forEach((node,i) => {
        const on = node.getAttribute('aria-pressed') === 'true'
        node.lastChild.textContent = on ? '+' + signals[i][2] : 'Off'
        if(on) n += signals[i][2]
      })
      score.textContent = n
      ticket.classList.toggle('flagged', n >= 80)
      verdict.textContent = n >= 80 ? 'Decline' : n >= 43 ? 'Review' : 'Allow'
      line.textContent = n + ' points · ' + verdict.textContent + (n >= 43 ? ' · Analyst decision pending' : ' · No case opened')
      review.disabled = n < 43
      decisions.hidden = true
      replay.textContent = n === 92 ? 'Start replay' : 'Next signal →'
    }
    update()
  }

  function practice() {
    head('Inspect a suspicious message','Choose an example, then reveal the evidence behind each warning.')
    const samples = [
      ['Bank alert', 'URGENT: Your bank account will be suspended within 2 hours. Update your KYC immediately at https://secure-bank-login.example/verify and enter your OTP.', [
        ['within 2 hours','Time pressure','A short deadline gives you less time to check the sender.'],
        ['secure-bank-login.example','Unverified domain','Words such as “secure” and “login” do not establish who owns the site.'],
        ['enter your OTP','Private information','The message asks for a one-time code that could grant account access.']
      ],'High risk · Stop here. Check your account in the official app and keep the code private.'],
      ['Email','From: Parcel Service <support@delivery.example>\nReply-To: agent@billing.example\nSubject: Parcel on hold\n\nWe could not deliver your parcel. Pay a small delivery fee of ₹25 within 24 hours to confirm your address: https://parcel-fees.example/', [
        ['agent@billing.example','Reply address','Replies go to a different domain from the sender.'],
        ['₹25','Payment request','The message introduces an unexpected fee.'],
        ['within 24 hours','Deadline','The deadline pressures you to follow the payment link.']
      ],'Check the tracking number independently in the courier’s app before paying.'],
      ['Prize offer','http://amaz0n-rewards.example/claim-prize',[
        ['amaz0n','Lookalike name','The domain uses a zero in place of the letter o.'],
        ['claim-prize','Unexpected prize','The path promises a reward to encourage a click.']
      ],'Leave the link closed. Check offers through the retailer’s official app.']
    ]
    const tabs = controls()
    tabs.classList.add('samples')
    const grid = el('div', '', stage, 'evidence')
    const letter = el('div','',grid,'message-copy')
    const details = el('div','',grid,'findings')
    const line = report()
    const trigger = button('Reveal analysis',stage,() => show(0))
    trigger.className = 'study-action'
    const choices = samples.map(([name],i) => button(name,tabs,() => select(i)))
    let current,marks,items
    function select(i) {
      current = i
      choices.forEach((node,j) => node.setAttribute('aria-pressed',String(i === j)))
      details.replaceChildren()
      letter.replaceChildren()
      const [,text,clues] = samples[i]
      let offset = 0
      marks = clues.map(([phrase]) => {
        const start = text.indexOf(phrase,offset)
        letter.append(text.slice(offset,start))
        offset = start + phrase.length
        return el('mark',phrase,letter)
      })
      letter.append(text.slice(offset))
      items = clues.map(([,title,why],j) => {
        const node = button('',details,() => show(j))
        el('b',title,node)
        el('span',why,node)
        return node
      })
      details.hidden = true
      trigger.hidden = false
      line.textContent = 'Recorded example · No personal messages are collected or analysed here.'
    }
    function show(i) {
      const first = details.hidden
      trigger.hidden = true
      details.hidden = false
      items.forEach((node,j) => {
        node.setAttribute('aria-pressed',String(i === j))
        marks[j].classList.toggle('marked',i === j)
      })
      line.textContent = samples[current][3]
      if(first) items[i].focus()
    }
    select(0)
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
    clearInterval(replayTimer)
    replayTimer = undefined
    stage.replaceChildren()
    stage.dataset.app=app
    if(app==='aegis') practice()
    else if(app==='fraudguard') payment()
    else if(app==='registration') registration()
    else if(app==='sentineliq') outage()
    else if(app==='portfolioiq') stress()
    else if(app==='artha') allocate()
    if(picker) {
      mobilePicker.value = app
      for(const node of picker.querySelectorAll('[data-try]')) node.setAttribute('aria-pressed',node.dataset.try===app)
    }
  }
  if(picker) {
    for(const node of picker.querySelectorAll('[data-try]')) {
      node.onclick = () => render(node.dataset.try)
      mobilePicker.add(new Option(node.textContent, node.dataset.try))
    }
    mobilePicker.onchange = () => render(mobilePicker.value)
    picker.hidden=false
  }
  render(stage.dataset.app)
})()
