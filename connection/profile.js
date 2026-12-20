(()=>{
const panel=document.createElement('section');panel.className='card studio';panel.id='chatLink';$('mePanel').prepend(panel);
const api=async(action,snapshot,extra={})=>{
 const res=await fetch('/device',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','X-IELTS-Device':'1'},body:JSON.stringify({action,snapshot,...extra})});
 const d=await res.json();if(!res.ok)throw Error(d.error||'Connection failed');return d
};
const message=document.createElement('p'),secret=document.createElement('strong');
let expiry=0;
const show=t=>message.textContent=t;
const date=t=>t?new Date(t).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):'—';
const keep='id module date topic notes pos example due occurrences reviews story seasons part links practice answer feedback kind volume test section correct total errors words minutes timed finished revision versions'.split(' ');
function snapshot(){
 if(locked||raw!==localStorage.getItem(KEY))throw Error('Refresh first · 请先刷新');
 const study=rows().filter(x=>x.module!=='Journal').map((x,i)=>{
 const out={};
 for(const k of keep)if(Object.hasOwn(x,k))out[k]=x[k];
 out.id=identity(x,i);if(x.practice)out.practice=x.practice.filter(p=>!p.archived).map((p,j)=>({...p,id:identity(p,j)}));
 return out
 });
 return JSON.parse(JSON.stringify({study,stories:data.stories||[],tasks:data.tasks,checked:data.checked,sessions:data.sessions||[]},(key,v)=>['media','audio','photo','image','file','blob','edits'].includes(key)?undefined:v))
}
function button(label,fn){
 action(panel,label,async e=>{const b=e.currentTarget;b.disabled=true;try{await fn()}catch(err){show(err.message)}finally{b.disabled=false}})
}
function identity(x,i){return x.id||x.at||'legacy-'+i}
function project(p){
 const a=JSON.parse(p.payload),next=clone(data),log=(next.applied??=[]),preview=[];
 if(log.includes(p.id))throw Error('Already applied');
 if(p.kind==='prepare_vocabulary_import'){
 const batch=new Set();
 for(const c of a.cards){
 const row={module:'Words',topic:c.word.trim(),notes:c.meaning.trim(),pos:c.pos.trim(),example:c.example.trim(),date:studyDay(),id:crypto.randomUUID(),at:new Date().toISOString(),due:studyDay()};
 const key=wordKey(row);if(batch.has(key))continue;batch.add(key);
 const old=(next.study??=[]).find(x=>!x.archived&&x.module==='Words'&&wordKey(x)===key);
 if(old){(old.occurrences??=[]).push({at:row.at,date:row.date,example:row.example});old.due=row.date;preview.push('↻ '+row.topic)}
 else next.study.unshift(row)
 }
 }else if(p.kind==='prepare_weekly_plan'){
 for(const day of a.days){
 if(!validDate(day.date))throw Error('Invalid date');
 const list=next.tasks[day.date]??=[];
 preview.push(day.date+' · '+list.join(' / '));
 for(const t of day.tasks)if(!list.some(v=>norm(v)===norm(t)))list.push(t.trim())
 }
 }else{
 const oral=p.kind==='prepare_speaking_review';
 const record=(next.study||[]).filter(x=>!x.archived&&x.module!=='Journal').find((x,i)=>identity(x,i)===a.recordId&&x.module===(oral?'Speaking':'Writing'));
 if(!record)throw Error('Record missing');
 const x=oral?(record.practice||[]).filter(x=>!x.archived).find((v,i)=>identity(v,i)===a.attemptId):record;
 if(!x)throw Error('Attempt missing');
 preview.push(record.topic,x.date,x.answer||x.revision||x.notes||'',JSON.stringify(x.feedback||{}));
 if(x.feedback)(x.feedbackHistory??=[]).push(x.feedback);
 const scores=a.scores.map(v=>v==null?'':String(v));
 x.feedback={date:studyDay(),source:'External AI · 外部 AI',scores,notes:a.notes,comment:a.comment,fix:a.fix,heard:false,band:scores.every(Boolean)?Math.round(a.scores.reduce((s,v)=>s+v,0)/2)/2:null}
 }
 log.push(p.id);return {next,preview}
}
async function inbox(){
 const r=await api('inbox'),box=document.createElement('div');$('pendingList')?.remove();box.id='pendingList';panel.append(box);
 box.textContent=r.items.length?tr('Review in full before saving','请逐项核对，批准后保存'):tr('No pending changes','暂无待审批修改');
 for(const p of r.items){
 const el=document.createElement('section'),pre=document.createElement('pre');box.append(el);el.append(pre);
 pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font:inherit';
 const prior=raw;let proposal;
 pre.textContent=p.kind+'\n'+JSON.stringify(JSON.parse(p.payload),null,2);
 try{
 if(r.synced!==p.synced)throw Error('Stale snapshot · 快照已更新');
 proposal=project(p);pre.textContent+='\n'+proposal.preview.join('\n')
 }catch(e){pre.textContent+='\n'+e.message}
 function decide(accept){
 action(el,accept?tr('Approve and save','批准保存'):tr('Reject','拒绝'),async()=>{
 if(!confirm(accept?'Save this exact preview? · 确认保存以上内容？':'Reject? · 确认拒绝？'))return;
 try{
 if(accept){
 await api('check',null,{id:p.id});
 await persistChange(proposal.next,[],prior,p.kind)
 }
 await api('finish',null,{id:p.id,accept:accept||!!data.applied?.includes(p.id)});
 el.remove();show(accept?'Saved · 已保存':'Closed · 已关闭')
 }catch(e){show(e.message)}
 })
 }
 if(proposal)decide(true);decide(false)
 }
}

async function draw(){
 const st=await api('status');
 const linked=st.deviceLinked,yes=tr('Yes','是'),no=tr('No','否');
 window.offerShare=null;if(linked||Date.now()>expiry)secret.textContent='';
 panel.innerHTML='<h3>ChatGPT Connection</h3>';
 for(const [key,value] of [[tr('Connection Status','连接状态'),st.other?tr('Another device','另一台设备'):linked?tr('Connected','已连接'):tr('Disconnected','未连接')],[tr('Device Linked','设备已关联'),linked?yes:no],[tr('Read Access','读取权限'),st.studyAccess?yes:no],[tr('Write Access','写入权限'),tr('Disabled','始终禁用')],[tr('Last Connected','上次关联'),date(st.lastConnected)],[tr('Last shared','上次分享'),date(st.lastSync)],[tr('Expires · Beijing','到期 · 北京时间'),date(st.expires)]]){
 const row=document.createElement('p');row.textContent=key+' · '+value;panel.append(row)
 }
 panel.append(secret,message);
 if(!linked&&!st.other)button(tr('Connect ChatGPT','连接 ChatGPT'),async()=>{
 const a=await api('start');expiry=a.until;secret.textContent=a.code.match(/.{4}/g).join('-');
 show(tr('Valid 5 min. Send this code only to link_device in IELTS Studio Release Candidate. Then refresh status.','5 分钟内仅交给 IELTS Studio Release Candidate 的 link_device 工具。然后刷新状态。'))
 });
 if(st.studyAccess)button(tr('Review proposals','查看待审批修改'),inbox);
 if(linked)button(tr('Share latest text snapshot','分享最新文字快照'),window.offerShare=async()=>{
 const s=snapshot();
 if(!confirm(tr('Share ','分享 ')+s.study.length+tr(' records and tasks, including writing and transcripts, until expiry? No media. Replaces previous shared copy.',' 条记录及任务，包含作文和转写，不含媒体。将替换旧共享副本，授权到期后无法读取。确认？')))return;
 await api('sync',s);show(tr('Shared','已分享'));await draw()
 });
 button(tr('Refresh status','刷新状态'),async()=>{await draw();if(linked||!secret.textContent)show('')});
 button(tr('Disconnect ChatGPT','解除 ChatGPT 连接'),async()=>{
 if(!confirm(tr('Revoke account link and remove shared copy? Device history stays.','解除此账号的连接并清除共享副本？设备历史保留。')))return;
 await api('revoke');secret.textContent='';show(tr('Disconnected','已解除'));await draw()
 })
}
function refresh(){draw().catch(()=>{panel.replaceChildren(message);show(tr('Offline · write disabled','离线 · 禁止写入'));button(tr('Retry','重试'),refresh)})}
$('navMe').addEventListener('click',refresh);
$('langSwitch').addEventListener('click',refresh);
setInterval(()=>{if(secret.textContent&&Date.now()>=expiry){secret.textContent='';show(tr('Code expired','授权码已过期'))}},1000);
refresh()
})();