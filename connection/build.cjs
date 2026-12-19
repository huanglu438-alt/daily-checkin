const fs=require('node:fs'),assert=require('node:assert/strict');
const file=(p)=>fs.readFileSync(p,'utf8');
const assets={};
for(const [p,type] of Object.entries({'index.html':'text/html','studio.js':'application/javascript','sw.js':'application/javascript','manifest.webmanifest':'application/manifest+json','icon.svg':'image/svg+xml'})){
 let s=file('../'+p);
 if(p==='index.html')s=s.replace(/initial=\{[^\n]+\};/,'initial={};').replace('<body>','<body><div>IELTS STUDIO TEST · 13.2 · READ ONLY</div>').replace('</body>',()=>'<script>\n'+file('profile.js')+'\n</script></body>');
 if(p==='sw.js')s=s.replace('daily-checkin-v13','daily-checkin-v132');assert(!s.includes('clipboard-'));assets['/'+p]=[type+'; charset=utf-8',s]
}
const out='const assets='+JSON.stringify(assets)+';\n'+file('worker.mjs');
fs.mkdirSync('dist/server',{recursive:true});fs.mkdirSync('dist/.openai',{recursive:true});
fs.writeFileSync('dist/server/index.js',out);fs.writeFileSync('dist/.openai/hosting.json',JSON.stringify({capabilities:['mcp'],d1:'DB',r2:null}));
fs.cpSync('drizzle','dist/drizzle',{recursive:true});