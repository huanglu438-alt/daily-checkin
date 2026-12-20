import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const w=(await import('data:text/javascript;base64,'+readFileSync('connection/dist/server/index.js').toString('base64'))).default;
const db=new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('../connection/drizzle/0000_links.sql',import.meta.url),'utf8'));
db.exec(readFileSync('connection/drizzle/0001_proposals.sql','utf8'));
const env={DB:{prepare:sql=>({bind:(...a)=>({all:()=>({results:db.prepare(sql).all(...a)}),first:()=>db.prepare(sql).get(...a),run:()=>db.prepare(sql).run(...a)})})}};

import {createRequire} from 'node:module';
import path from 'node:path';
const {chromium}=createRequire(import.meta.url)('playwright')
const b=await chromium.launch({channel:process.env.PW_CHANNEL||undefined});
try{
 const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'});
 p.setDefaultTimeout(5000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 p.on('dialog',d=>d.accept());
 const root='https://example.test';
 await p.route('**/*',async r=>{
 const x=r.request();const headers=await x.allHeaders();headers['oai-authenticated-user-id']='local';
 const resp=await w.fetch(new Request(x.url(),{method:x.method(),headers,body:x.postData()||undefined}),env);
 await r.fulfill({status:resp.status,headers:Object.fromEntries(resp.headers),body:await resp.text()})
 });
 await p.goto(root);await p.click('#navMe');await p.waitForSelector('#chatLink button');
 const tap=t=>p.locator('#chatLink').getByText(t,{exact:true}).tap();
 await tap('Connect ChatGPT');await p.waitForFunction(()=>document.querySelector('#chatLink strong')?.innerText.length>10);
 const code=await p.innerText('#chatLink strong');
 const rpc=async(name,args={})=>JSON.parse((await(await w.fetch(new Request(root+'/mcp',{method:'POST',headers:{'oai-authenticated-user-id':'local'},body:JSON.stringify({method:'tools/call',params:{name,arguments:args}})}),env)).json()).result.content[0].text);
 assert((await rpc('link_device',{code})).deviceLinked);
 await tap('Refresh status');await tap('Share latest text snapshot');await p.waitForFunction(()=>document.querySelector('#chatLink').innerText.includes('Read Access · Yes'));
 assert.equal((await rpc('get_vocabulary')).total,0);
 const cards=[{word:'example',meaning:'例子',pos:'n',example:'An example.'}];
 const draft=await rpc('prepare_vocabulary_import',{cards});assert(draft.id);
 assert((await rpc('approve_pending_change',{id:draft.id})).requiresDeviceConfirmation);
 assert.equal(await p.evaluate(()=>rows().length),0);
 await tap('Review proposals');await tap('Approve and save');await p.waitForFunction(()=>rows().length===1);
 await p.waitForFunction(()=>!document.querySelector('#pendingList button'));
 await rpc('prepare_vocabulary_import',{cards:[{...cards[0],word:'rejected'}]});
 await tap('Review proposals');await tap('Reject');await p.waitForFunction(()=>!document.querySelector('#pendingList button'));
 assert.equal(await p.evaluate(()=>rows().length),1);
 await p.evaluate(async()=>{
 const legacy={tasks:{'2025-04-05':['first']},checked:{'2025-04-05':[true]}};
 const f=new File([JSON.stringify(legacy)],'old.json');
 await migrateFile(f);await migrateFile(f);
 if(data.tasks['2025-04-05'].length!==1||!data.checked['2025-04-05'][0])throw Error('merge');
 const previous=raw;
 try{await migrateFile(new File(['bad'],'bad.zip'))}catch{}
 if(raw!==previous)throw Error('corrupt overwrite')
 });
 await p.getByText(/Rollback last merge/).click();
 await p.waitForFunction(()=>!data.tasks['2025-04-05']);
 assert.equal(await p.evaluate(()=>rows().length),1);console.log('PASS approval, rejection, legacy merge, idempotence, corrupt file, rollback')
 await tap('Disconnect ChatGPT');await p.waitForFunction(()=>document.querySelector('#chatLink').innerText.includes('Device Linked · No'));
 assert((await rpc('get_vocabulary')).error);
 await p.click('#language');await p.waitForFunction(()=>document.querySelector('#chatLink').innerText.includes('始终禁用'));
 assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);console.log('PASS Edge 390 Profile linking, sync, revoke, bilingual')
}finally{await b.close()}



