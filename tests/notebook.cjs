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
const open=async()=>{await tap('#navLearn');await tap('#openWords')}
await open()
const file=process.env.NOTEBOOK_PHOTO
const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('daily-checkin-v1'))?.study||[])
for(let round=0;round<2;round++){
await p.check('#deepRead');await p.setInputFiles('#album',file)
await p.waitForFunction(()=>!document.querySelector('#album').disabled,null,{timeout:240000})
const cards=p.locator('.candidate')

assert.equal(await cards.count(),19)
const words=JSON.parse(fs.readFileSync(process.env.CORRECTION_FILE,'utf8'))
assert.equal((await read()).length,round*19)
assert(await p.isDisabled('#confirmWords'))
await p.setInputFiles('#previews input[type=file]',process.env.CORRECTION_FILE)
await p.waitForFunction(()=>document.querySelector('.candidate input[placeholder=Word]').value&&document.querySelector('#previews').innerText.includes('Corrections applied'))
assert(await p.isDisabled('#confirmWords'))
await cards.evaluateAll(els=>els.forEach(el=>el.querySelector('input[type=checkbox]').click()))
await p.getByText('Compare checked rows').click();console.log((await p.innerText('#previews')).split('\n').filter(x=>x.includes('Checked rows')));await tap('#confirmWords');await p.waitForFunction(()=>!document.querySelector('.candidate'))
assert.equal((await read()).length,19);const storedRows=await read();assert(words.every(([w,m,pos,example])=>(awaitRows=>awaitRows.some(x=>x.topic===w&&x.notes===m&&x.pos===pos&&x.example===example))(storedRows)))
if(!round){
await tap('#startReview');assert(await p.isHidden('.ratings'))
for(const label of ['Again','Good','Hard','Easy']){
await tap('#flipWord');assert((await p.innerText('#flipWord')).includes('\n'))
await p.locator('.ratings').getByText(label,{exact:true}).tap()
}
await p.reload();await open();assert.equal(await p.locator('#dailyWords details').count(),16)
assert.deepEqual((await read()).flatMap(x=>x.reviews||[]).map(x=>x.rating).sort(),['Again','Easy','Good','Hard'])
console.log('PASS 19 corrected cards, flip, Again + Good, refresh')
}
}
assert((await read()).every(x=>x.occurrences.length===1&&x.occurrences[0].media))
console.log('PASS repeated upload, 19 unique, 38 occurrences')
await tap('#navMe');await tap('#backup')
await p.waitForTimeout(200);console.log(await p.innerText('#backupInfo'))
const dl=p.waitForEvent('download');await tap('#deliver a')
const f=await dl;assert.equal(f.suggestedFilename(),'IELTS_Learning_Backup.zip')
const bytes=fs.readFileSync(await f.path());const restore=async buffer=>{await p.setInputFiles('#restoreZip',{name:'test.zip',mimeType:'application/zip',buffer});await p.waitForFunction(()=>!document.querySelector('#restoreZip').value)}
const get=()=>p.evaluate(()=>localStorage.getItem('daily-checkin-v1'))
const before=await get();const reviewState=JSON.stringify((await read()).map(x=>[x.topic,x.notes,x.due,x.reviews]));const bad=Buffer.from(bytes);bad[75]^=1;await restore(bad);assert.equal(await get(),before)
await restore(bytes);await p.waitForSelector('body[data-tab=home]')
await p.reload();await open()
const restored=await read()
assert.equal(restored.length,19);assert.equal(JSON.stringify(restored.map(x=>[x.topic,x.notes,x.due,x.reviews])),reviewState)
assert.equal(restored.flatMap(x=>x.reviews||[]).length,4)
assert.equal(await p.evaluate(async()=>{const photos=new Set(attachmentRows(data).map(x=>x.media));for(const id of photos){const blob=await mediaOp('readonly',s=>s.get(id));if(!blob.size)return -1}return photos.size}),2)
assert.deepEqual(errors,[]);console.log('PASS ZIP review history and both photos')
}finally{await b?.close();server.close()}
})