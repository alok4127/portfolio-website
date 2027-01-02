const {createRequire}=require('node:module'),{pathToFileURL}=require('node:url'),fs=require('fs'),path=require('path')
const desk=path.resolve(process.argv[2] || path.join(__dirname,'../..'))
const dest=path.resolve(__dirname,'../apps')
// Reuse only the public, synthetic response map already shipped with each demo.
// Decode the JSON as data. Never execute the previous bundle or capture live API traffic.
function seed(name){
 const old=fs.readFileSync(path.join(dest,name.toLowerCase()+'.js'),'utf8').replaceAll('\r\n','\n')
 const start=old.indexOf(',{"/api/')
 const end=old.indexOf(');\n',start)
 if(start<0 || end<0)throw Error('Missing demo seed: '+name)
 const [records,prices]=JSON.parse('['+old.slice(start+1,end)+']')
 if(!Array.isArray(prices)||!records['/api/session']&&!records['/api/services'])throw Error('Invalid demo seed: '+name)
 return records
}
fs.mkdirSync(dest,{recursive:true})
for (const [folder,name] of [['Aegis','Aegis'],['Artha - Give your money purpose','Artha']]){
const file=path.join(desk,folder,name+'.html')
if(name==='Artha'){
 const page=fs.readFileSync(file,'utf8'), start=page.lastIndexOf('<script>'),end=page.lastIndexOf('</script>')
 if(start<0||end<start)throw Error('Unexpected offline bundle')
 fs.writeFileSync(path.join(dest,'artha.js'),page.slice(start+8,end))
 fs.writeFileSync(path.join(dest,'artha.html'),page.slice(0,start)+'<script src="artha.js"></script>'+page.slice(end+9))
}else fs.copyFileSync(file,path.join(dest,'aegis.html'))
}
async function bundle([id,folder,name]){
const root=path.join(desk,folder,'frontend')
const req=createRequire(path.join(root,'package.json'))
const {build}=await import(pathToFileURL(req.resolve('vite')))
const {default:react}=await import(pathToFileURL(req.resolve('@vitejs/plugin-react')))
const result=await build({root,configFile:false,publicDir:false,logLevel:'error',cacheDir:path.join(root,'node_modules','.vite-demo'),resolve:{alias:{'@':path.join(root,'src')}},plugins:[{name:'local-demo',enforce:'pre',transform(code,f){
 if(!f.includes('/src/')||!f.match(/\.tsx?$/))return
 let s=code.replaceAll('BrowserRouter','HashRouter')
 if(f.endsWith('/StreamStatus.tsx'))s=s.slice(0,s.indexOf('export function StreamStatus'))+'export function StreamStatus(){return <span className="env" role="status">System health</span>}'
 if(f.endsWith('/useRealtimeStream.ts'))s=s.replace('queueMicrotask(connect);','')
 if(id==='si'&&s.includes('sseStatus'))s=s.replace("reconnecting ? 'Reconnecting' : 'Connecting'","'Sample data'")
 if(f.endsWith('/DashboardPage.tsx'))s=s.replace("const stale = status !== 'CONNECTED' || ","const stale = ").replace("{status !== 'CONNECTED' && <div className=\"stream-notice\"","{false && <div className=\"stream-notice\"").replaceAll("Connecting to stream","Sample events")
 if(f.endsWith('/ui.tsx'))s=s.replace('Ledger synced','Ledger snapshot').replace("snapshot.simulator ? 'Auto simulation on' : 'Manual simulation'","'Recorded payments'")
 if(id==='si'&&f.endsWith('/App.tsx'))s+="\nwindow.addEventListener('demo-data',()=>queryClient.invalidateQueries())\n"
 if(id==='fg'&&f.endsWith('/security.ts'))s=s.slice(0,s.indexOf('export function confirmIdentity'))+"export async function confirmIdentity(session: Session, title: string, detail: string){return window.confirm(title+' in this demo?\\n'+detail)}"
 if(id==='fg'&&f.endsWith('/tools.tsx'))s=s.replace(/<Panel title="Encrypted backups">[\s\S]*?<\/Panel>/,'<Panel title="Demo storage"><p>Sample data stays in this tab. Reset the demo to restore the original ledger.</p></Panel>')
 if(id==='fg'&&f.endsWith('/main.tsx'))s=s.replace('onClick={signOut}','onClick={()=>location.reload()}').replaceAll('"Sign out"','"Restart demo"')
 if(id==='pi'&&f.endsWith('/main.tsx'))s=s.replace('setExportPath(path)\n    setModal(\'export\')','void downloadReport(path).catch(()=>setNotice("Unable to download this report."))').replace('useActivity(!!account.data?.signedIn && !locked)','useActivity(false)').replace('await signOut()','location.reload()').replaceAll("'Sign out'","'Restart demo'").replaceAll('Private workspace','Practice workspace').replace(/<SecuritySettings key=.+?\/>/,'<p>Demo data is temporary. No account is needed.</p>').replace('} private</span>','} in this demo</span>')
 if(id==='pi'&&f.endsWith('/Imports.tsx'))s=s.replace('/sample-holdings.csv','sample-holdings.csv')
 if(id==='pi'&&f.endsWith('/Reports.tsx'))s=s.replace(/Private downloads[\s\S]*?<\/p>/,'</p>')
 if(f.endsWith('/App.tsx')||f.endsWith('/main.tsx'))s=s.replace(/defaultOptions:\s*\{\s*queries:\s*\{/g,"defaultOptions:{mutations:{networkMode:'always'},queries:{networkMode:'always',")
 if(id==='pi'&&f.endsWith('/main.tsx'))s=s.replaceAll('!navigator.onLine','false').replaceAll('if (navigator.onLine)','if (false)').replace("useActivity(!!account.data?.signedIn && !locked)","useActivity(false)")
 if(id==='pi'&&f.endsWith('/Forms.tsx'))s=s.replace('<option value="SPY">SPY (Alpha Vantage)</option>','')
 if(s!==code)return {code:s,map:null}
}},react()],build:{modulePreload:false,write:false,assetsInlineLimit:5e6,cssCodeSplit:false,rolldownOptions:{input:path.join(root,'src/main.tsx'),output:{codeSplitting:false,format:'iife'}}}})
const items=result.output||result[0].output
const js=items.find(x=>x.type==='chunk').code
const css=items.find(x=>x.fileName.endsWith('.css')).source
const records=seed(name)
console.log(id,items.map(x=>x.fileName).join(),js.length,css.length,Object.keys(records).length)

let prices=[]
if(id==='pi'){
 const [head,...rows]=fs.readFileSync(path.join(root,'../datasets/fixtures/prices.csv'),'utf8').trim().split(/\r?\n/)
 prices=rows.map(l=>Object.fromEntries(l.split(',').map((x,i)=>[head.split(',')[i],i?Number(x):x])))
 fs.copyFileSync(path.join(root,'public/sample-holdings.csv'),path.join(dest,'sample-holdings.csv'))
}
const lab={si:incidentLab,pi:investmentLab,fg:paymentLab}[id]
const prefix='('+browser.toString()+')('+lab.toString()+','+JSON.stringify(records)+','+JSON.stringify(prices)+');\n'
const summary={
 si:'Trace a simulated checkout failure from the gateway to the payment timeout and inspect the incident.',
 fg:'Compare risk scores for synthetic payments and inspect the rules behind a decision.',
 pi:'Compare sample investments with a benchmark, inspect holdings and explore drawdown.'
}[id]
const origin='https://alokramtekeportfolio.vercel.app'
const slug=name.toLowerCase()
const preview=`<meta property="og:type" content="website">
<meta property="og:title" content="${name} · Interactive demo">
<meta property="og:description" content="${summary}">
<meta property="og:image" content="${origin}/assets/demos/${slug}-light.png">
<meta property="og:image:alt" content="${name} dashboard with sample data">
<meta property="og:url" content="${origin}/apps/${slug}.html">
<meta name="description" content="${summary}">`
const contents='<!doctype html><html lang="en" data-portfolio-demo><meta charset="utf-8"><title>'+name+' · Interactive demo</title>'+preview+'<meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style><body><div id="root"></div><script src="'+name.toLowerCase()+'.js"></script></body></html>'
fs.writeFileSync(path.join(dest,name.toLowerCase()+'.html'),contents)
fs.writeFileSync(path.join(dest,name.toLowerCase()+'.js'),prefix+js)
}
function browser(factory,records,prices){
 let refresh
 const notify=()=>{clearTimeout(refresh);refresh=setTimeout(()=>window.dispatchEvent(new Event('demo-data')),60)}
 const handle=factory(records,notify,prices)
 window.fetch=async(input,options={})=>{
   const u=new URL(input.url||input,'https://demo.invalid')
   if(!u.pathname.startsWith('/api/'))return Response.json({message:'No external requests in this demo'},{status:400})
   try{
    const path=decodeURIComponent(u.pathname.slice(5)),query=Object.fromEntries(u.searchParams)
    const result=handle(path,query,options.method||'GET',options.body?JSON.parse(options.body):{})
    if(result===undefined){console.info('Demo path',path);throw Error('Choose a sample record to continue.')}
    return result instanceof Response?result:Response.json(result)
   }catch(e){return Response.json({message:e.message,error:e.message},{status:422})}
 }
}
function incidentLab(seed,notify){
 const stamp=()=>new Date().toISOString(), uid=()=>crypto.randomUUID()
 const events=[],incidents=[],alarms=[]
 let sim={...seed['/api/simulator/status']},tick=0
 const names=['gateway','orders','payment','inventory']
 const services=names.map((name,i)=>({...seed['/api/services'][0],id:'srv-'+name,name,description:['Checkout entry point','Order processing','Payment authorisation','Stock checks'][i],dependencies:[['orders'],['payment','inventory'],[],[]][i],tier:i===3?'Tier 2':'Tier 1',environment:'demo'}))
 const windowSize={'15m':15,'1h':60,'6h':360,'24h':1440}
 function insert(at,i,slow=false,trace=uid()){
  const service=names[i%4],latency=slow?4200:18+(i*19)%56
  const when=new Date(at).toISOString()
  events.unshift({eventId:uid(),schemaVersion:'1.0',occurredAt:when,receivedAt:when,source:'checkout-demo',service,environment:'demo',eventType:'request',severity:slow?'ERROR':'INFO',traceId:trace,requestId:uid(),hostId:service+'-01',message:slow?'Payment authorisation exceeded the checkout timeout':'Checkout request completed',attributes:{latencyMs:latency,latency_ms:latency,status:slow?504:200}})
 }
 for(let i=120;i>0;i--)insert(Date.now()-i*15000,i)
 function log(d,action,details){
  d.auditTrail.unshift({id:d.auditTrail.length+1,actor:'Demo operator',entity:'INCIDENT',entityId:d.id,createdAt:stamp(),action,details})
  d.updatedAt=stamp()
 }
 function outage(){
  const cascade=sim.scenario==='CASCADING_FAILURE'
  const affected=cascade?['payment','orders','gateway']:['payment']
  const at=stamp(),trace=uid()
  const relatedEvents=events.slice(0,10).filter(e=>affected.includes(e.service))
  relatedEvents.forEach(e=>e.traceId=trace)
  const anomaly={id:uid(),service:'payment',metric:'p95_latency_ms',observed:4200,baseline:70,score:9.2,detectorVersion:'demo',thresholdConfig:'p95 > 1500ms',windowStart:new Date(Date.now()-60000).toISOString(),windowEnd:at,createdAt:at}
  alarms.unshift(anomaly)
  const id=uid(),d={id,title:cascade?'Checkout timeout after payment latency spike':'Payment service latency spike',severity:cascade?'CRITICAL':'ERROR',status:'OPEN',startedAt:at,updatedAt:at,summary:'Payment authorisation took 4.2 seconds, above the simulated checkout timeout.',rootCauseHypothesis:'The first slow response came from payment. Inspect the shared trace before retrying.',affectedServices:affected,auditTrail:[],evidence:[],relatedEvents,relatedAnomalies:[anomaly],moreHistory:false,moreEvidence:false,analysis:{candidates:affected.map(service=>({service,anomalies:service==='payment'?1:0,events:relatedEvents.filter(e=>e.service===service).length,firstWindowEnd:at,lastWindowEnd:at})),dependencies:affected.slice(1).map((service,i)=>({service,dependsOn:affected[i]})),firstObservations:[anomaly],related:[]}}
  d.evidence=relatedEvents.map(e=>({id:uid(),incidentId:id,eventId:e.eventId,type:'TRACE_MATCH',weight:.91,explanation:e.service+' shares the affected checkout trace.',createdAt:at}))
  d.evidence.push({id:uid(),incidentId:id,anomalyId:anomaly.id,type:'ANOMALY_SEVERITY',weight:.99,explanation:'Payment latency exceeded the scenario threshold.',createdAt:at})
  d.evidenceCount=d.evidence.length;log(d,'CREATED','Detected during a sample checkout.');incidents.unshift(d)
 }
 function stop(){clearInterval(tick);sim.running=false;sim.phase='IDLE';sim.remainingSeconds=0;notify();return sim}
 function start(body){
  stop()
  const duration=Math.min(600,Number(body.durationSeconds)||60)
  sim={running:true,phase:'BASELINE',remainingSeconds:duration,durationSeconds:duration,currentRate:Math.min(100,Math.max(1,Number(body.eventsPerSecond)||10)),scenario:body.scenario,eventsEmitted:0}
  const failAt=sim.scenario==='GRADUAL_DEGRADATION'?5:3
  tick=setInterval(()=>{
   const elapsed=duration-(--sim.remainingSeconds)
   const failing=sim.scenario!=='NORMAL'&&elapsed>=failAt
   sim.phase=failing?'FAILURE':sim.scenario==='NORMAL'?'TRAFFIC':'BASELINE'
   for(let i=0;i<sim.currentRate;i++){
    const n=sim.eventsEmitted++
    insert(Date.now(),failing&&i===0?2:n,failing&&(i===0||n%4===2))
   }
   if(failing&&elapsed===failAt)outage()
   if(events.length>5000)events.length=5000
   if(sim.remainingSeconds<=0)stop()
   else if(elapsed===failAt||elapsed%3===0)notify()
  },1000)
  return sim
 }
 const err=e=>['ERROR','CRITICAL'].includes(e.severity)
 function stats(rows){
  const ms=rows.map(e=>Number(e.attributes?.latencyMs??e.attributes?.latency_ms)).filter(Number.isFinite).sort((a,b)=>a-b)
  const pct=n=>ms[Math.max(0,Math.ceil(ms.length*n)-1)]??0
  return {p50:pct(.5),p95:pct(.95),p99:pct(.99),samples:ms.length,events:rows.length,errors:rows.filter(err).length}
 }
 const active=d=>d.status!=='RESOLVED'
 function catalogue(){
  return services.map(v=>{
   const hits=incidents.filter(d=>active(d)&&d.affectedServices.includes(v.name)).length
   const s=stats(events.filter(e=>e.service===v.name&&Date.parse(e.occurredAt)>Date.now()-60000))
   return {...v,activeIncidentsCount:hits,recentAnomaliesCount:alarms.filter(a=>a.service===v.name).length,healthStatus:hits?'DEGRADED':'HEALTHY',throughputRps:s.events/60,p50LatencyMs:s.p50,p95LatencyMs:s.p95,p99LatencyMs:s.p99,errorRatePercent:s.errors*100/(s.events||1),updatedAt:stamp()}
  })
 }
 function overview(w){
  const now=Date.now(),step=(windowSize[w]||60)*5000,from=now-12*step
  const rows=events.filter(e=>Date.parse(e.occurredAt)>from),s=stats(rows),open=incidents.filter(active)
  const bins=Array.from({length:12},(_,i)=>{
   const t=from+i*step,bucketStart=new Date(t).toISOString()
   return {time:new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}),bucketStart,...stats(rows.filter(e=>Date.parse(e.occurredAt)>=t&&Date.parse(e.occurredAt)<t+step))}
  })
  const avg=field=>{const list=incidents.filter(d=>d[field]);return list.length?list.reduce((t,d)=>t+Date.parse(d[field])-Date.parse(d.startedAt),0)/list.length/60000:null}
  return {liveEventRateRps:events.filter(e=>Date.parse(e.occurredAt)>now-60000).length/60,totalEventsCount:events.length,totalEventsLastHour:events.filter(e=>Date.parse(e.occurredAt)>now-3600000).length,latencySamples:s.samples,monitoredServicesCount:services.length,detectedAnomaliesCount:alarms.length,errorRatePercent:s.errors*100/(s.events||1),activeIncidentsCount:open.length,criticalIncidentsCount:open.filter(d=>d.severity==='CRITICAL').length,avgMttrMinutes:avg('resolvedAt')||0,p50LatencyMs:s.p50,p95LatencyMs:s.p95,p99LatencyMs:s.p99,timeSeriesVolume:bins,timeSeriesLatency:bins,incidentFrequencyByDay:[{day:stamp().slice(0,10),incidents:incidents.length}],serviceHealthSummary:catalogue().map(v=>({service:v.name,tier:v.tier,health:v.healthStatus,throughput:v.throughputRps,errorRate:v.errorRatePercent,p95:v.p95LatencyMs})),investigation:{from:new Date(from).toISOString(),until:stamp(),incidents:incidents.length,anomalies:alarms.length,previousIncidents:0,previousAnomalies:0,mttaMinutes:avg('acknowledgedAt'),mttrMinutes:avg('resolvedAt'),acknowledgedSamples:incidents.filter(d=>d.acknowledgedAt).length,resolvedSamples:incidents.filter(d=>d.resolvedAt).length,severity:['CRITICAL','ERROR','WARN','INFO'].map(severity=>({severity,incidents:incidents.filter(d=>d.severity===severity).length,previousIncidents:0})),affected:names.map(service=>({service,incidents:incidents.filter(d=>d.affectedServices.includes(service)).length})),reliability:names.map(service=>({service,...stats(rows.filter(e=>e.service===service))}))}}
 }
 return (path,q,method,b)=>{
 const [group,id,action]=path.split('/')
 if(group==='simulator')return id==='start'?start(b):id==='stop'?stop():sim
 if(group==='analytics')return overview(q.window)
 if(group==='services')return id?catalogue().find(v=>v.name===id):catalogue()
 if(group==='ingest'){let accepted=0;for(const e of b.events){if(!events.some(x=>x.eventId===e.eventId)){events.unshift({...e,receivedAt:stamp()});accepted++}}notify();return {accepted,duplicates:b.events.length-accepted,rejected:0}}
 const records=({events,anomalies:alarms,incidents})[group]
 if(!Array.isArray(records))return seed['/api/'+path]
 if(id){
 const d=records.find(x=>(x.id||x.eventId)===id)
 if(d&&action){
 if(action==='notes')log(d,b.type,b.text)
 else{
 d.status=({acknowledge:'ACKNOWLEDGED',investigate:'INVESTIGATING',resolve:'RESOLVED',reopen:'OPEN'})[action]||d.status
 if(action==='acknowledge')d.acknowledgedAt=stamp()
 if(action==='resolve')d.resolvedAt=stamp()
 if(action==='reopen'){delete d.resolvedAt;delete d.acknowledgedAt}
 log(d,d.status,'Updated in the browser demo.')
 }
 notify()
 }
 return d
 }
 const list=records.filter(x=>{
  const time=Date.parse(x.startedAt||x.occurredAt||x.createdAt)
  return (!q.active||active(x))&&(!q.service||x.service===q.service||x.affectedServices?.includes(q.service))&&['status','severity','eventType'].every(k=>!q[k]||q[k]===x[k])&&(!q.search||JSON.stringify(x).toLowerCase().includes(q.search.toLowerCase()))&&(!q.from||time>=Date.parse(q.from))&&(!q.to||time<=Date.parse(q.to))
 })
 const size=Number(q.size)||20,offset=(Number(q.page)||0)*size
 return {content:list.slice(offset,offset+size),totalElements:list.length,totalPages:Math.ceil(list.length/size)}
 }
}
function paymentLab(seed,notify){
 const cases=seed['/api/cases'],rules=seed['/api/rules']
 const details=new Map(Object.entries(seed).filter(([k])=>k.startsWith('/api/transactions/')).map(([,v])=>[v.payment.id,v]))
 const payments=()=>Array.from(details.values(),v=>v.payment).sort((a,b)=>b.created_at-a.created_at)
 const uid=prefix=>prefix+'-'+crypto.randomUUID().slice(0,18)
 const event=(d,kind,note)=>d.events.push({seq:d.events.length+1,tx:d.payment.id,kind,actor:'demo',note,at_ms:Date.now(),schema_version:1})
 const evidence={}
 for(const d of details.values())for(const r of d.risk.evidence)evidence[r.rule_id]=r
 function simulate(s){
  const ids=[],group=uid('demo'),n=s==='velocity-spike'||s==='combined-risk'?6:s==='repeated-failures'?4:1
  for(let i=0;i<n;i++){
   const id=uid('TX'),last=i===n-1,signals=[]
   const big=last&&['unusual-amount','combined-risk'].includes(s)
   if(big)signals.push('AMOUNT')
   if(i>=4)signals.push('VELOCITY')
   if(last&&s==='region-change')signals.push('REGION','DEVICE')
   if(last&&s==='combined-risk')signals.push('DEVICE')
   if(last&&['combined-risk','new-beneficiary','unusual-amount'].includes(s))signals.push('BENEFICIARY')
   if(i>=3&&s==='repeated-failures')signals.push('FAILURES')
   const hits=rules.items.filter(r=>r.enabled&&signals.includes(r.id)).map(r=>({...evidence[r.id],tx:id,rule_id:r.id,weight:r.weight,observed:r.id==='VELOCITY'?String(i):r.id==='AMOUNT'?'105.95x':evidence[r.id]?.observed||r.title}))
   const score=Math.min(100,hits.reduce((a,r)=>a+r.weight,0)),band=score>=80?'HIGH':score>=43?'ELEVATED':'LOW',decision=score>=80?'DECLINE':score>=43?'REVIEW':'ALLOW'
   const p={id,account_id:group,instrument_id:'demo_card',region:s==='region-change'?'EMEA':'APAC',state:score>=80||s==='repeated-failures'&&!last?'DECLINED':'SETTLED',amount:big?8900:82+i,created_at:Date.now()+i,device:signals.includes('DEVICE')?'dev_mobile':'dev_home',beneficiary:signals.includes('BENEFICIARY')?'ben_new':'ben_market',currency:'USD',score,decision,band,version:rules.version}
   const d={payment:p,risk:{evidence:hits,assessment:{tx:id,score,decision,band,version:rules.version,review_threshold:43,decline_threshold:80}},events:[],caseId:null}
   event(d,'INITIATED','Simulated payment');event(d,'RISK_ASSESSED',decision);event(d,p.state,'Scenario result')
   if(score>=43){d.caseId=uid('CS');cases.unshift({id:d.caseId,tx:id,status:'OPEN',assignee:null,version:0,priority:band,opened_at:p.created_at})}
   details.set(id,d);ids.push(id)
  }
  notify();return {ids}
 }
 function overview(){
  const list=payments(),base=seed['/api/risk/overview'],open=cases.filter(c=>c.status!=='CLOSED'),active=open.filter(c=>!['FALSE_POSITIVE','CONFIRMED_SUSPICIOUS'].includes(c.status))
  const flagged=list.filter(p=>p.score>=43)
  const priority=active.map(c=>({...details.get(c.tx).payment,case_id:c.id,case_status:c.status,assignee:c.assignee})).sort((a,b)=>b.score-a.score||b.created_at-a.created_at)
  const signals=rules.items.map(r=>({rule_id:r.id,n:[...details.values()].filter(d=>d.risk.evidence.some(h=>h.rule_id===r.id)).length})).sort((a,b)=>b.n-a.n)
  const buckets=(period,k)=>{const m=new Map();for(const x of list){const key=Math.floor(x.created_at/period);if(!m.has(key))m.set(key,{[k]:key,total:0,flagged:0});const row=m.get(key);row.total++;if(x.score>=43)row.flagged++}return [...m.values()].reverse()}
  return {...base,asOf:Date.now(),counts:{total:list.length,flagged:flagged.length,declines:list.filter(x=>x.decision==='DECLINE').length},signals,recentSignals:signals,segments:[...new Set(list.map(x=>x.region))].map(region=>({region,n:list.filter(x=>x.region===region).length,flagged:flagged.filter(x=>x.region===region).length})),trends:buckets(3600000,'hour'),recent:buckets(10000,'bucket').slice(-30),simulationEnabled:false,latest:list.slice(0,12),priority,alerts:flagged.slice(0,12),queue:open.length,workload:{unassigned:active.filter(c=>!c.assignee).length,waiting:active.filter(c=>c.status==='OPEN').length,pending:active.filter(c=>c.status!=='OPEN').length,resolved:open.length-active.length},bands:['LOW','ELEVATED','HIGH'].map(band=>({band,n:list.filter(p=>p.band===band).length}))}
 }
 return (path,q,method,b)=>{
  const [group,id,action]=path.split('/')
  if(path==='simulator/reset'&&b.confirmation!=='RESET DEMO')throw Error('Type RESET DEMO to confirm.')
  if(path==='simulator/reset'){details.clear();cases.length=0;notify();return {}}
  if(group==='simulator')return simulate(action)
  if(path==='risk/overview')return overview()
  if(group==='users')return ['admin','analyst','reviewer']
  if(path==='transactions'){
   const rows=payments().filter(p=>(!q.riskBand||p.band===q.riskBand)&&(!q.status||p.state===q.status)&&(!q.currency||p.currency===q.currency)&&(!q.decision||p.decision===q.decision)&&(!q.q||(p.id+' '+p.account_id).toLowerCase().includes(q.q.toLowerCase()))&&(!q.min||p.amount>=+q.min)&&(!q.max||p.amount<=+q.max)&&(!q.from||p.created_at>=+q.from)&&(!q.to||p.created_at<=+q.to))
   rows.sort((a,b)=>q.sort==='risk'?b.score-a.score:q.sort==='amount'?b.amount-a.amount:q.sort==='oldest'?a.created_at-b.created_at:b.created_at-a.created_at)
   const n=+q.size||20,offset=(+q.page||0)*n
   return {total:rows.length,items:rows.slice(offset,offset+n)}
  }
  if(group==='transactions'){
   const d=details.get(id)
   if(action==='state'&&d){d.payment.state=b.state;event(d,b.state,'Changed by demo reviewer');notify()}
   return d
  }
  if(group==='cases'){
   if(!id)return cases
   const record=cases.find(c=>c.id===id);if(!record)return
   const detail=details.get(record.tx)
   if(action){
    if(action==='assign')record.assignee=b.assignee
    if(action==='actions'&&b.action!=='NOTE')record.status=b.action
    event(detail,action==='assign'?'ASSIGNED':'CASE_'+b.action,b.note||b.assignee||'Updated')
    record.version++;notify()
   }
   return {record,detail,related:payments().filter(p=>p.account_id===detail.payment.account_id&&p.id!==record.tx).slice(0,10)}
  }
  if(path==='rules'&&method==='POST'){
    rules.proposals.unshift({id:uid('PR'),rule_id:b.id,weight:b.weight,enabled:b.enabled,base_version:rules.version,proposed_by:'admin',status:'PENDING'});notify();return {}
  }
  return seed['/api/'+path]
 }
}
function investmentLab(seed,notify,prices){
 const stamp=()=>new Date().toISOString(),original=seed['/api/portfolios/1/valuation'],catalog=original.holdings
 const portfolios=seed['/api/portfolios'],books=new Map()
 let seq=100,dirty=false
 const make=(sample)=>({rows:sample?structuredClone(catalog).map(h=>({...h,id:seq++})):[],audit:[],snapshots:[],trades:[],imports:[],files:new Set()})
 portfolios[0].owner_id=1
 books.set(1,make(true))
 const sum=a=>a.reduce((a,b)=>a+b,0),mean=a=>sum(a)/(a.length||1)
 const cov=(a,b)=>{const ma=mean(a),mb=mean(b);return sum(a.map((x,i)=>(x-ma)*(b[i]-mb)))/Math.max(1,a.length-1)}
 function value(book,p,from){
  if(!dirty&&p.id===1){
   const r=seed['/api/portfolios/1/'+(from?'performance?from='+from:'valuation')]
   if(r)return {...r,holdings:book.rows}
  }
  const history=prices.filter(row=>!from||row.day>=from)
  const cost=row=>sum(book.rows.map(h=>h.quantity*(row[h.symbol]||1)))*(p.currency==='INR'?row.USDINR:1)
  const fx=p.currency==='INR'?prices.at(-1).USDINR:1
  const total=cost(prices.at(-1))
  const holdings=book.rows.map(h=>{
   const price=(prices.at(-1)[h.symbol]||1)*fx,value=h.quantity*price
   return {...h,price,value,pnl:value-h.quantity*h.cost*fx,weight:total?value/total:0}
  })
  const daily=[],compare=[],base=cost(history[0]||prices[0])
  let peak=100
  const series=total?history.map((r,i)=>{
    const portfolio=100*cost(r)/base,benchmark=100*r.IQ100/history[0].IQ100
    const change=i?cost(r)/cost(history[i-1])-1:0
    if(i){daily.push(change);compare.push(r.IQ100/history[i-1].IQ100-1)}
    peak=Math.max(peak,portfolio)
    return {day:r.day,portfolio,benchmark,drawdown:portfolio/peak-1,daily:change}
  }):[]
  const end=series.at(-1),periodReturn=end?end.portfolio/100-1:0,benchmarkReturn=end?end.benchmark/100-1:0
  const variance=cov(daily,daily),market=cov(compare,compare),both=cov(daily,compare)
  const metrics={periodReturn,benchmarkReturn,excess:periodReturn-benchmarkReturn,drawdown:Math.min(0,...series.map(x=>x.drawdown)),volatility:Math.sqrt(variance*252),beta:market?both/market:0,correlation:market*variance?both/Math.sqrt(market*variance):0,observations:daily.length}
  return {...original,holdings,series,total,pricedSubtotal:total,pnl:sum(holdings.map(h=>h.pnl)),dailyChange:daily.at(-1)||0,topFive:sum(holdings.map(h=>h.weight).sort((a,b)=>b-a).slice(0,5)),metrics}
 }
 function check(row){
  const base=catalog.find(h=>h.symbol===row.symbol),quantity=Number(row.quantity),cost=Number(row.average_cost||0)
  if(!base||!Number.isFinite(quantity)||quantity<=0||!Number.isFinite(cost)||cost<0)throw Error('Use a teaching symbol and a positive quantity.')
  return {...base,id:seq++,quantity,cost,tradeDate:row.trade_date||null}
 }
 return (path,q,method,b)=>{
  const [group,id,kind,key]=path.split('/')
  if(path==='session')return {...seed['/api/session'],signedIn:true,username:'Demo visitor'}
  if(group==='session')return {}
  if(group==='instruments')return catalog
  if(group==='market-data')return seed['/api/market-data']
  if(path==='portfolios'){
   if(method==='GET')return portfolios
   const p={...portfolios[0],id:seq++,name:b.name,currency:b.currency,benchmark:'IQ100',created_at:stamp()}
   portfolios.push(p);books.set(p.id,make(b.sample));return p
  }
  const pid=group==='holdings'?[...books.keys()].find(x=>books.get(x).rows.some(r=>r.id===+id)):+id
  const book=books.get(pid),p=portfolios.find(p=>p.id===pid)
  if(!book)return
  const audit=detail=>{if(pid===1)dirty=true;book.audit.unshift({id:seq++,event:'DEMO',created_at:stamp(),detail});notify()}
  if(group==='holdings'||kind==='holdings'){
   if(method==='DELETE')book.rows=book.rows.filter(h=>h.id!==+id)
   else{
    const r=check(b),pos=book.rows.findIndex(h=>group==='holdings'?h.id===+id:h.symbol===b.symbol)
    if(pos>=0&&group!=='holdings')throw Error('Edit the existing holding for this symbol.')
    if(pos>=0)book.rows[pos]={...r,id:+id}
    else book.rows.push(r)
   }
   audit('Holdings updated');return {}
  }
  if(method==='PATCH'){Object.assign(p,{name:b.name,currency:b.currency,updated_at:stamp()});audit('Portfolio updated');return p}
  if(kind==='valuation'||kind==='performance')return value(book,p,q.from)
  if(kind==='trades'){
   if(method==='GET')return book.trades
   const h=book.rows.find(x=>x.symbol===b.symbol),qty=Number(b.quantity),buy=b.side.toUpperCase()==='BUY'
   if(!buy&&(!h||qty>h.quantity))throw Error('Not enough units to sell.')
   if(h){if(buy)h.cost=(h.cost*h.quantity+Number(b.price)*qty+Number(b.fee||0))/(h.quantity+qty);h.quantity+=buy?qty:-qty}
   else book.rows.push(check({...b,trade_date:b.date,average_cost:b.price}))
   book.rows=book.rows.filter(x=>x.quantity>0)
   book.trades.unshift({...b,id:seq++,trade_date:b.date,quantity:qty,unit_price:+b.price,fee:+b.fee||0})
   audit('Demo trade recorded');return {}
  }
  if(kind==='audit')return q.before?[]:book.audit
  if(kind==='snapshots'){
   if(key)return book.snapshots.find(s=>s.id===+key)?.data
   if(method==='POST'){
    const data=value(book,p)
    if(!book.snapshots.some(s=>JSON.stringify(s.data)===JSON.stringify(data)))book.snapshots.unshift({id:seq++,as_of:data.asOf,created_at:stamp(),version:'demo',data:structuredClone(data)})
    return {}
   }
   return book.snapshots
  }
  if(kind==='report'){
   const rows=value(book,p).holdings.map(h=>[h.symbol,h.quantity,h.price,h.value,h.pnl,h.weight].join(','))
   return new Response(['Symbol,Quantity,Price,Value,PnL,Weight',...rows].join('\r\n'),{headers:{'Content-Type':'text/csv'}})
  }
  if(kind==='imports'){
   if(method==='GET')return book.imports
   const lines=b.csv.trim().split(/\r?\n/).map(l=>l.split(',').map(x=>x.trim().replace(/^"|"$/g,''))),header=lines.shift()
   const errors=[],preview=[],rows=[]
   for(const [i,cells] of lines.entries()){
    const row=Object.fromEntries(Object.entries(b.mapping).map(([k,v])=>[k,cells[header.indexOf(v)]]))
    try{const h=check(row);if(rows.some(x=>x.symbol===h.symbol))throw Error('Duplicate symbol');rows.push(h);preview.push({...h,date:h.tradeDate})}
    catch(e){errors.push({row:i+2,message:e.message})}
   }
   const duplicate=book.files.has(b.csv)
   if(b.commit&&!duplicate&&!errors.length&&rows.length){book.rows=rows;book.files.add(b.csv);book.imports.unshift({id:seq++,row_count:rows.length,created_at:stamp()});audit('Sample holdings imported')}
   return {preview,errors,duplicate,committed:b.commit&&!duplicate&&!errors.length}
  }
 }
}
;(async()=>{for(const p of [['si','Sentinel IQ','SentinelIQ'],['pi','PortfolioIQ','PortfolioIQ'],['fg','Fraudguard','FraudGuard']])await bundle(p)})().catch(e=>{console.error(String(e).slice(0,620));process.exitCode=1})
