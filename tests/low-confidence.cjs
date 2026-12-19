const fs=require('fs'),assert=require('node:assert/strict'),path=require('path')
const {chromium}=require('playwright')
let old=true
const server=require('http').createServer((req,res)=>{
let name=req.url.split('/').pop()||'index.html'
if(!['studio.js','index.html','sw.js','icon.svg','manifest.webmanifest'].includes(name))return res.writeHead(404).end()
res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':name==='index.html'?'text/html; charset=utf-8':name==='icon.svg'?'image/svg+xml':'application/manifest+json')
res.end(fs.readFileSync(path.join(__dirname,'..',name),'utf8').replaceAll('daily-checkin-v13',old?'daily-checkin-v12':'daily-checkin-v13'))
})
server.listen(0,'127.0.0.1',async()=>{
let b
try{
b=await chromium.launch({channel:process.env.PW_CHANNEL||undefined})
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
const p=await ctx.newPage(),url='http://127.0.0.1:'+server.address().port+'/daily-checkin/'
p.setDefaultTimeout(3500)
let errors=[],alerts=0
p.on('pageerror',e=>{console.log(e.message);errors.push(String(e))})
p.on('dialog',d=>{alerts++;d.accept(d.type()==='prompt'?'Edited':undefined)})
await p.goto(url)
await p.evaluate(async()=>{await navigator.serviceWorker.ready;await caches.open('other-app')})
old=false
await p.evaluate(async()=>{const r=await navigator.serviceWorker.ready;await r.update()})
await p.waitForFunction(async()=>!(await caches.has('daily-checkin-v12'))&&await caches.has('daily-checkin-v13'))
assert(await p.evaluate(()=>caches.has('other-app')))
await ctx.setOffline(true);await p.reload()
assert(await p.locator('.date').count()>=28)
console.log('PASS v12 to v13, unrelated cache, offline reload')
await ctx.setOffline(false)
const tap=s=>p.tap(s),fill=(s,v)=>p.fill(s,v)
const month=await p.innerText('#month')
await tap('#prev');assert.notEqual(await p.innerText('#month'),month)
await tap('#next');assert.equal(await p.innerText('#month'),month)
await tap('.date.today')
await tap('#navInsights');await p.waitForSelector('#analytics')
await tap('#navAdd');assert.equal(await p.locator('#quick button').count(),8)
await tap('#quick button:first-child');await fill('#newtask','PRACTICE');await tap('#add')
await p.locator('#list input').last().tap()
await tap('#langSwitch');assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN')
await tap('#langSwitch');await p.reload()
assert(await p.locator('#list input').last().isChecked())
assert((await p.innerText('#list')).includes('PRACTICE'))
console.log('PASS calendar, check-in, reload and language')
for(const m of ['Words','Speaking','Reading','Writing','Listening']){
await tap('#navLearn');await tap('#open'+m)
if(m==='Words')await tap('#entry >> xpath=../summary')
await fill('#topic',m==='Words'?'cat 猫\ncat 猫':m)
if(m==='Speaking')await fill('#season','Winter')
if(['Reading','Listening'].includes(m))await fill('#correct','31')
if(m==='Writing')await fill('#notes','Essay')
await tap('#entry button')
await p.waitForSelector('#entries details')
await tap('#entries summary')
if(m==='Words'){
await tap('#dailyWords summary');await tap('#dailyWords details button:nth-of-type(3)')
assert.equal(await p.locator('#dailyWords details').count(),0)
const encoded=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=850;c.height=160;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,850,160);g.fillStyle='black';g.font='48px Arial';g.fillText('abandon   放弃',50,60);g.fillText('garden   花园',50,125);return c.toDataURL().split(',')[1]})
const file={name:'ocr.png',mimeType:'image/png',buffer:Buffer.from(encoded,'base64')}
await p.evaluate(()=>{window.startOCR=async lang=>({terminate(){},setParameters(){},recognize(){return {data:{words:[{confidence:32}],text:lang==='eng'?'aband0n':'放弃'}}}})})
await p.setInputFiles('#album',file);await p.waitForFunction(()=>!document.querySelector('#album').disabled)
assert.equal(await p.locator('.uncertain').count(),2)
assert(await p.isDisabled('#confirmWords'))
assert.equal(await p.locator('.uncertain input[placeholder=Word]').first().inputValue(),'')
assert(await p.locator('.uncertain input[type=checkbox]').first().isDisabled())
await p.locator('.uncertain input[placeholder=Word]').first().fill('abandon')
await p.locator('.uncertain input[type=checkbox]').first().check()
await p.tap('#confirmWords')
await p.waitForFunction(()=>document.querySelectorAll('#entries details').length===2)
const words=await p.evaluate(()=>JSON.parse(localStorage.getItem('daily-checkin-v1')).study.map(x=>x.topic))
assert(!words.includes('aband0n'));assert(words.includes('abandon'));assert.equal(await p.locator('#dailyWords details').count(),1)
console.log('PASS injected low confidence rejected, only corrected verified row enters daily queue')
break
}}
}finally{await b?.close();server.close()}
})