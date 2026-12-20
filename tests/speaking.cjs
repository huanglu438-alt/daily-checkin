const fs=require('fs'),assert=require('node:assert/strict'),path=require('path')
const {chromium}=require('playwright')
let old=false
const server=require('http').createServer((req,res)=>{
let name=req.url.split('/').pop()||'index.html'
if(!['studio.js','index.html','sw.js','icon.svg','manifest.webmanifest'].includes(name))return res.writeHead(404).end()
res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':name==='index.html'?'text/html; charset=utf-8':name==='icon.svg'?'image/svg+xml':'application/manifest+json')
res.end(fs.readFileSync(path.join(__dirname,'..',name),'utf8').replaceAll('daily-checkin-v12','daily-checkin-v12'))
})
server.listen(0,'127.0.0.1',async()=>{
let b
try{
b=await chromium.launch({channel:process.env.PW_CHANNEL||undefined,args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']})
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
const p=await ctx.newPage(),url='http://127.0.0.1:'+server.address().port+'/daily-checkin/'
p.setDefaultTimeout(15000)
let errors=[],alerts=0
p.on('pageerror',e=>{console.log(e.message);errors.push(String(e))})
p.on('dialog',d=>{alerts++;d.accept(d.type()==='prompt'?'Edited':undefined)})
await p.goto(url)
const q=['Part 1','What is your job?','Part 2','Describe a city.','Part 3','Why do people move?']
await p.click('#navLearn');await p.click('#openSpeaking')
for(const season of ['Q1','Q2']){
await p.fill('#season',season);await p.fill('#topic',q.join('\n'));await p.click('#entry button')
assert.equal(await p.evaluate(()=>speakingEntries().length),3)
}
assert(await p.evaluate(()=>speakingEntries().every(x=>x.seasons.length===2)&&speakingEntries()[0].links.length===1))
await p.getByText('New story',{exact:true}).click()
const row=p.locator('#entries > details').first();await row.locator('summary').first().click();await row.locator('select').first().selectOption({index:1})
assert(await p.evaluate(()=>speakingEntries().some(x=>x.story)))
await p.evaluate(()=>gotoQuestion(speakingEntries().find(x=>x.story)))
await p.getByText('Record answer',{exact:true}).first().click()
await p.waitForTimeout(1100);await p.getByText('Stop and save',{exact:true}).click()
await p.waitForSelector('audio',{state:'attached'})
await p.locator('details:has(> audio)>summary').first().click()
await p.waitForFunction(()=>document.querySelector('audio').readyState>0)
await p.evaluate(()=>document.querySelector('audio').play())
console.log('PASS story, linked P2 P3, recording and playback')
await p.click('#navMe');await p.click('#backup')
await p.waitForSelector('#deliver a')
const get=p.waitForEvent('download');await p.click('#deliver a');const file=await get
await p.setInputFiles('#restoreZip',{name:'r.zip',mimeType:'application/zip',buffer:fs.readFileSync(await file.path())})
await p.waitForFunction(()=>data.imports?.length===1)
await p.reload();await p.waitForFunction(()=>!!db)
assert(await p.evaluate(async()=>{const x=speakingEntries().find(x=>x.story);return (await mediaOp('readonly',s=>s.get(x.practice[0].media))).size>0}))
assert.deepEqual(errors,[]);console.log('PASS audio ZIP')
}finally{await b?.close();server.close()}
})