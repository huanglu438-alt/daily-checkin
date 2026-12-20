import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import w from './worker.mjs';
const db=new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('./drizzle/0000_links.sql',import.meta.url),'utf8'));
db.exec(readFileSync(new URL('./drizzle/0001_proposals.sql',import.meta.url),'utf8'));
const env={DB:{prepare:sql=>({bind:(...a)=>({all:()=>({results:db.prepare(sql).all(...a)}),first:()=>db.prepare(sql).get(...a),run:()=>db.prepare(sql).run(...a)})})}};
const url='https://example.test';
let cookie='',time=Date.now();Date.now=()=>time;
async function call(path,body,user='one',device=cookie){
 const headers={origin:url,'x-ielts-device':'1',cookie:device};if(user)headers['oai-authenticated-user-id']=user;
 const r=await w.fetch(new Request(url+path,{method:'POST',headers,body:JSON.stringify(body)}),env);
 if(r.headers.has('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0];
 return r
}
const browser=(action,snapshot,device)=>call('/device',{action,snapshot},'one',device);
async function rpc(name,args={},owner='one'){
 const r=await call('/mcp',{id:1,method:'tools/call',params:{name,arguments:args}},owner);
 const a=await r.json();assert(a.result,JSON.stringify(a));return JSON.parse(a.result.content[0].text)
}
const start=async()=>({code:(await (await browser('start')).json()).code});
assert.equal((await call('/mcp',{method:'tools/call'},'')).status,401);
assert((await rpc('get_vocabulary')).error);
assert((await rpc('link_device',{code:'123456'})).error);
const first=await start();time+=301000;assert((await rpc('link_device',first)).error);
const code=await start();
assert((await rpc('link_device',code,'two')).error);
assert((await rpc('link_device',code)).deviceLinked);
assert((await rpc('link_device',code)).error);
assert((await rpc('get_learning_overview')).error);
const empty={study:[],stories:[],checked:{},tasks:{}};
assert.equal((await browser('sync',empty,'bad')).status,403);
assert.equal((await browser('sync',empty)).status,200);
const names=(await (await call('/mcp',{method:'tools/list'})).json()).result.tools.map(x=>x.name).filter(n=>n.startsWith('get_')&&n!=='get_connection_status');
assert.equal(names.length,9);
for(const n of names)assert.equal((await rpc(n)).status,'empty');
const date=new Date(time-7200000).toISOString().slice(0,10);
const s={...empty,tasks:{[date]:['exercise']},study:['Words','Words','Reading','Speaking','Listening','Writing'].map(module=>({module,date,topic:'fixture',practice:[{date,answer:'sample'}]}))};
assert.equal((await browser('sync',{...s,media:'invalid'})).status,400);
assert.equal((await browser('sync',s)).status,200);
for(const n of names){const x=await rpc(n);assert(x.items.length,n);assert((await rpc(n,{},'two')).error);console.log('PASS',n)}
assert.equal((await rpc('get_vocabulary',{offset:0,limit:1})).next,1);
assert((await rpc('prepare_vocabulary_import')).error);
assert.equal((await rpc('get_connection_status')).writes,false);
const draft=await rpc('prepare_vocabulary_import',{cards:[{word:'trial',meaning:'试验',example:'',pos:'n'}]});
assert(draft.id);assert((await rpc('approve_pending_change',{id:draft.id})).requiresDeviceConfirmation);
assert.equal((await rpc('get_vocabulary')).total,2);
assert((await rpc('approve_pending_change',{id:draft.id},'two')).error);
assert.equal((await (await browser('inbox')).json()).items.length,1);
await browser('revoke');for(const n of names)assert((await rpc(n)).error);
await rpc('link_device',await start());await browser('sync',s);time+=8*86400000;assert((await rpc('get_vocabulary')).error);
console.log('PASS anonymous, owner isolation, single use, expiry, empty, pagination, media, no writes, revoke')