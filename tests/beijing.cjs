const fs=require('fs'),assert=require('node:assert/strict'),path=require('path')
const {chromium}=require('playwright')
let old=true
const server=require('http').createServer((req,res)=>{
let name=req.url.split('/').pop()||'index.html'
if(!['studio.js','index.html','sw.js','icon.svg','manifest.webmanifest'].includes(name))return res.writeHead(404).end()
res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':name==='index.html'?'text/html; charset=utf-8':name==='icon.svg'?'image/svg+xml':'application/manifest+json')
res.end(fs.readFileSync(path.join(__dirname,'..',name),'utf8').replaceAll('daily-checkin-v1400',old?'daily-checkin-v12':'daily-checkin-v1400'))
})
server.listen(0,'127.0.0.1',async()=>{
let b
try{
b=await chromium.launch({channel:process.env.PW_CHANNEL||undefined})
const ctx=await b.newContext({timezoneId:'America/Los_Angeles',viewport:{width:390,height:844},isMobile:true,hasTouch:true})
const p=await ctx.newPage(),url='http://127.0.0.1:'+server.address().port+'/daily-checkin/'
p.setDefaultTimeout(3500)
let errors=[],alerts=0
p.on('pageerror',e=>{console.log(e.message);errors.push(String(e))})
p.on('dialog',d=>{alerts++;d.accept(d.type()==='prompt'?'Edited':undefined)})
await p.clock.setFixedTime(new Date('2027-01-01T01:59:58Z'));await p.goto(url)
await p.evaluate(async()=>{await navigator.serviceWorker.ready;await caches.open('other-app')})
old=false
await p.evaluate(async()=>{const r=await navigator.serviceWorker.ready;await r.update()})
await p.waitForFunction(async()=>!(await caches.has('daily-checkin-v12'))&&await caches.has('daily-checkin-v1400'))
assert(await p.evaluate(()=>caches.has('other-app')))
await ctx.setOffline(true);await p.reload()
assert(await p.locator('.date').count()>=28)
console.log('PASS v12 to v1400, unrelated cache, offline reload')
await ctx.setOffline(false)
const tap=s=>p.tap(s),fill=(s,v)=>p.fill(s,v)
const open=async()=>{await tap('#navLearn');await tap('#openWords')}
await open()
assert.equal(await p.evaluate(()=>TODAY),'2026-12-31')
await p.evaluate(()=>{data.tasks['2026-12-31']=['old'];data.checked['2026-12-31']=[true];data.study=[{module:'Words',topic:'sample',notes:'样本',date:'2026-12-30',due:'2027-01-01',reviews:[{rating:'Hard',date:'2026-12-31'}]}];save()})
await p.reload();await open()
assert.equal(await p.locator('#dailyWords details').count(),0)
await p.clock.setFixedTime(new Date('2027-01-01T02:00:02Z'))
await p.evaluate(()=>refreshDate());assert.equal(await p.evaluate(()=>TODAY),'2027-01-01')
assert.equal(await p.locator('#dailyWords details').count(),1)
await tap('#startReview');await tap('#flipWord');await p.locator('.ratings').getByText('Good',{exact:true}).first().tap()
await p.reload();await open();assert.equal(await p.locator('#dailyWords details').count(),0)
assert(await p.evaluate(()=>data.checked['2026-12-31'][0]&&data.study[0].reviews[1].date==='2027-01-01'))
console.log('PASS LA phone · Beijing 10:00, New Year, old check-in and review persistence')
}finally{await b?.close();server.close()}
})