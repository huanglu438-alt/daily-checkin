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
await p.check('#readChinese');await p.setInputFiles('#album',[file,{...file,name:'two.png'}])
await p.waitForFunction(()=>!document.querySelector('#album').disabled,null,{timeout:100000})
console.log(await p.innerText('#scanState'),await p.locator('.candidate input[placeholder=Word]').evaluateAll(els=>els.map(e=>e.value)))
assert.equal(await p.locator('.candidate').count(),4)
assert.equal(await p.locator('#entries details').count(),1)
console.log(await p.innerText('#previews'),await p.locator('.candidate input[aria-label^=Chinese]').evaluateAll(a=>a.map(x=>x.value)))
assert(await p.isDisabled('#confirmWords'))
for(const [i,w] of ['abandon','garden','abandon','garden'].entries()){
 const card=p.locator('.candidate').nth(i)
 assert.equal(await card.locator('input[type=checkbox]').isChecked(),false)
 if(await card.evaluate(c=>c.classList.contains('uncertain')))assert.equal(await card.locator('input[placeholder=Word]').inputValue(),'')
 await card.locator('input[placeholder=Word]').fill(w)
 await card.locator('input[aria-label^=Chinese]').fill(i%2?'花园':'放弃')
 await card.locator('input[type=checkbox]').check()
}
await p.locator('.candidate input[placeholder=Word]').last().fill('cat')
await p.locator('.candidate input[aria-label^=Chinese]').last().fill('猫')
assert((await p.innerText('#previews')).includes('Repeated Word'))
assert(!await p.locator('.candidate input[type=checkbox]').last().isChecked());await p.locator('.candidate input[type=checkbox]').last().check();await p.getByText('Compare checked rows').last().click()
assert((await p.innerText('#previews')).includes('Misspelled 1'));assert((await p.innerText('#previews')).includes('Chinese exact 1/2'))
await tap('#confirmWords')
await p.waitForFunction(()=>document.querySelectorAll('#entries details').length===3)
assert((await p.innerText('#entries')).includes('Repeated Word ×3'))
await p.reload();await tap('#navLearn');await tap('#openWords')
assert.equal(await p.locator('#dailyWords details').count(),3)
console.log('PASS OCR, multi-photo preview, confirmation, correction, repeat, review, reload')
}
console.log('PASS',m)
}
await tap('#navInsights');assert.equal(await p.locator('#analytics svg').count(),2)
await tap('#navAdd');await tap('#quick button:nth-child(7)')
await p.setInputFiles('#images',{name:'pic.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64')})
await tap('#saveImages');await p.waitForSelector('#photos img',{state:'attached'})
await tap('#navMe');await tap('#backup')
await p.waitForTimeout(200);console.log(await p.innerText('#backupInfo'))
const dl=p.waitForEvent('download');await tap('#deliver a')
const f=await dl;assert.equal(f.suggestedFilename(),'IELTS_Learning_Backup.zip')
const bytes=fs.readFileSync(await f.path());const restore=async buffer=>{await p.setInputFiles('#restoreZip',{name:'test.zip',mimeType:'application/zip',buffer});await p.waitForFunction(()=>!document.querySelector('#restoreZip').value)}
const get=()=>p.evaluate(()=>localStorage.getItem('daily-checkin-v1'))
const before=await get();const bad=Buffer.from(bytes);bad[75]^=1;await restore(bad);assert.equal(await get(),before)
await restore(bytes);await p.waitForSelector('body[data-tab=home]')
await p.reload();await tap('#navAdd');await tap('#quick button:nth-child(7)')
await p.waitForFunction(()=>document.querySelector('#photos img')?.naturalWidth===1)
await tap('#navLearn');await tap('#openWords');await tap('#entries summary');await tap('#entries details button');await p.waitForFunction(()=>document.querySelector('#entries img')?.naturalWidth===850)
console.log('PASS source image after ZIP recovery')
for(const width of [375,390]){
await p.setViewportSize({width,height:812});for(const id of ['navHome','navInsights','navLearn','navMe']){
await tap('#'+id);assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),id)
}}
assert.deepEqual(errors,[]);console.log('PASS insights, widths, corrupt zip rejected, photo ZIP restored')
}finally{await b?.close();server.close()}
})

