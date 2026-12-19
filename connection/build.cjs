const fs=require('node:fs'),assert=require('node:assert/strict');
const file=(p)=>fs.readFileSync(p,'utf8');
const assets={};
for(const [p,type] of Object.entries({'index.html':'text/html','studio.js':'application/javascript','sw.js':'application/javascript','manifest.webmanifest':'application/manifest+json','icon.svg':'image/svg+xml'})){
 const s=file('../'+p);assert(!s.includes('clipboard-'));assets['/'+p]=[type+'; charset=utf-8',s]
}
const out='const assets='+JSON.stringify(assets)+';\n'+file('worker.mjs');
fs.mkdirSync('dist/server',{recursive:true});fs.mkdirSync('dist/.openai',{recursive:true});
fs.writeFileSync('dist/server/index.js',out);fs.writeFileSync('dist/.openai/hosting.json',JSON.stringify({capabilities:['mcp'],d1:null,r2:null}));
(async()=>{
 const w=(await import('data:text/javascript;base64,'+Buffer.from(out).toString('base64'))).default;
 const call=(method,name,args={},user=null)=>w.fetch(new Request('https://test.invalid/mcp',{method:'POST',headers:user?{'oai-authenticated-user-id':user}:{},body:JSON.stringify({id:1,jsonrpc:'2.0',method,params:{name,arguments:args}})}));
 assert.equal((await call('tools/call','get_connection_status')).status,401);
 assert((await (await call('tools/list')).json()).result.tools.length>=2);
 for(const path in assets)assert.equal(await (await w.fetch(new Request('https://test.invalid'+path))).text(),assets[path][1]);
 const test=await(await call('tools/call','preview_connection',{challenge:123},'test')).json();
 assert.equal(JSON.parse(test.result.content[0].text).persisted,false);
 console.log('PASS assets, unauthorized denial, discovery and stateless preview')
})().catch(e=>{console.error(e.message);process.exitCode=1})