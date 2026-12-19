const fs=require('fs'),assert=require('node:assert/strict'),path=require('path')
const {chromium}=require('playwright')
let old=false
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
const ctx=await b.newContext({timezoneId:'America/Los_Angeles',viewport:{width:390,height:844},isMobile:true,hasTouch:true})
const p=await ctx.newPage(),url='http://127.0.0.1:'+server.address().port+'/daily-checkin/'
p.setDefaultTimeout(3500)
let errors=[],alerts=0
p.on('pageerror',e=>{console.log(e.message);errors.push(String(e))})
p.on('dialog',d=>{alerts++;d.accept(d.type()==='prompt'?'Edited':undefined)})
await p.clock.setFixedTime(new Date('2027-01-01T03:00Z'))
await p.goto(url)
await p.waitForFunction(()=>!!db)
await p.locator('#planner button').first().click()
const first=await p.evaluate(()=>Object.entries(data.tasks).filter(([k])=>k>='2027-01-01').flatMap(([,v])=>v))
for(const [str,n] of [['Task 1',3],['阅读',2],['情景英语',3],['单词书 ·',5],['Cambridge ·',1]])assert.equal(first.filter(t=>t.startsWith(str)).length,n,str)
await p.clock.setFixedTime(new Date('2027-01-02T02:00Z'));await p.evaluate(()=>refreshDate())
assert(await p.evaluate(()=>data.planMeta[TODAY].some(x=>x.from==='2027-01-01')))
console.log('PASS Friday week, quotas and rollover')
for(const m of ['Writing','Reading','Listening']){
 await p.click('#navLearn');await p.click('#open'+m)
 await p.fill('#topic','Example')
 if(m==='Writing')await p.fill('#notes','My draft.')
 else{await p.fill('#volume','12');await p.fill('#correct','30');await p.fill('#band','7')}
 await p.click('#entry button')
 await p.click('#entries > details > summary')
 await p.getByText('Edit record',{exact:true}).click()
 await p.locator('#entries form input').nth(1).fill('Revised')
 await p.getByText('Save changes',{exact:true}).click()
 assert.match(await p.innerText('#entries'),/Revised/)
 await p.click('#entries > details > summary')
 if(m==='Writing'){
 await p.getByText('Practice estimate · —',{exact:true}).click()
 for(const f of await p.locator('#entries input[type=number]').all())await f.fill('7')
 await p.getByText('Save evaluation',{exact:true}).click()
 assert.equal(await p.evaluate(()=>rows()[0].feedback.band),7)
 await p.click('#entries > details > summary')
 }
 await p.getByText('Delete record',{exact:true}).click();assert.equal(await p.locator('#entries > details').count(),0)
 await p.click('#navMe');await p.getByText(/Restore archived/).click()
 assert.equal(await p.evaluate(()=>rows()[0].topic),'Revised')
 console.log('PASS CRUD',m)
}
const download=async id=>{
 await p.click(id);await p.waitForSelector('#deliver a')
 const dl=p.waitForEvent('download');await p.click('#deliver a');return fs.readFileSync(await (await dl).path())
}
const payload=buffer=>({name:'save.zip',mimeType:'application/zip',buffer})
const base=await download('#backup')
await p.setInputFiles('#baseZip',payload(base))
await p.evaluate(()=>{data.tasks[TODAY].push('changed');save()})
const delta=await download('text=Save changes · 导出增量')
const full=await download('text=Full JSON · 完整导出')
for(const bytes of [delta,full]){
 await p.evaluate(()=>{data.tasks[TODAY].push('extra');save()})
 await p.setInputFiles('#restoreZip',payload(bytes));await p.waitForFunction(()=>!document.querySelector('#restoreZip').value)
 assert(await p.evaluate(()=>data.tasks[TODAY].includes('changed')&&data.tasks[TODAY].includes('extra')&&data.imports.length===1))
 await p.click('#navMe')
}
await p.reload();assert.equal(await p.evaluate(()=>rows().length),3)
assert.deepEqual(errors,[]);console.log('PASS full JSON, differential restore, reload')
}finally{await b?.close();server.close()}
})