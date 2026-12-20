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
p.setDefaultTimeout(8500)
let errors=[],alerts=0
p.on('pageerror',e=>{console.log(e.message);errors.push(String(e))})
p.on('dialog',d=>{alerts++;d.accept(d.type()==='prompt'?'Edited':undefined)})
const seed={tasks:{'2024-03-21':['older','done']},checked:{'2024-03-21':[null,true]},selected:'2024-03-21',settings:{language:'zh'}}
await ctx.addInitScript(seed=>{
 if(!localStorage.getItem('seeded')){
 localStorage.setItem('daily-checkin-v1',JSON.stringify(seed))
 localStorage.setItem('daily-checkin-language','zh')
 localStorage.setItem('seeded','yes')
 }
},seed)
await p.goto(url)
await p.waitForFunction(()=>ready14)
assert.equal(await p.title(),'IELTS Studio 14.0')
assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN')
assert.deepEqual(await p.evaluate(()=>data),seed)
assert.equal(await p.evaluate(async()=>(await mediaOp('readonly',s=>s.get(pointKey))).local),JSON.stringify(seed))
await p.evaluate(()=>{data.tasks[TODAY]=['another'];save()})
await p.reload();await p.waitForFunction(()=>ready14)
assert(await p.evaluate(()=>data.tasks[TODAY][0]==='another'))
await p.tap('#navMe');await p.getByText(/Restore pre-upgrade/).tap()
await p.waitForFunction(()=>!data.tasks[TODAY])
assert.deepEqual(await p.evaluate(()=>data),seed)
await p.evaluate(async()=>{
 const id='media:'+crypto.randomUUID()
 data.study=[{id:'sample',module:'Words',date:TODAY,topic:'event',notes:'事件',reviews:[{date:TODAY,rating:'Easy'}],due:shift(TODAY,5),media:id}]
 await mediaOp('readwrite',s=>s.put(new Blob(['test'],{type:'image/png'}),id))
 save();await mediaOp('readonly',s=>s.get('current'))
 localStorage.removeItem(KEY)
})
await p.reload();await p.waitForFunction(()=>ready14)
assert(await p.evaluate(async()=>data.study[0].reviews.length===1&&data.study[0].due===shift(TODAY,5)&&(await mediaOp('readonly',s=>s.get(data.study[0].media))).size===4))
await p.click('#navMe')
const buf=Buffer.from(JSON.stringify(seed))
for(let i=0;i<2;i++){
 await p.setInputFiles('#restoreZip',{name:'old.json',mimeType:'application/json',buffer:buf})
 await p.waitForFunction(()=>!document.querySelector('#restoreZip').value)
}
assert(await p.evaluate(()=>data.tasks['2024-03-21'].length===2&&data.checked['2024-03-21'][1]&&data.study.length===1))
const before=await p.evaluate(()=>raw)
await p.setInputFiles('#restoreZip',{name:'broken.zip',mimeType:'application/zip',buffer:Buffer.from('PKbad')})
await p.waitForFunction(()=>!document.querySelector('#restoreZip').value)
assert.equal(await p.evaluate(()=>raw),before)
await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
await ctx.setOffline(true);await p.reload();await p.waitForFunction(()=>ready14)
assert.equal(await p.evaluate(()=>raw),before)
for(const w of [320,375,390,430]){
 await p.setViewportSize({width:w,height:840})
 for(const nav of ['Home','Insights','Learn','Me']){
 await p.tap('#nav'+nav);assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),nav+' '+w)
 }}
assert.deepEqual(errors,[])
console.log('PASS legacy, checkpoint, restore, IDB-only media + due date, duplicate and corrupt merge, offline widths')
}finally{await b?.close();server.close()}
})