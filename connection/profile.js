(()=>{
const panel=document.createElement('section');panel.className='card studio';panel.id='chatLink';$('mePanel').prepend(panel);
const api=async(action,snapshot)=>{
 const res=await fetch('/device',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','X-IELTS-Device':'1'},body:JSON.stringify({action,snapshot})});
 const d=await res.json();if(!res.ok)throw Error(d.error||'Connection failed');return d
};
const message=document.createElement('p'),secret=document.createElement('strong');
let expiry=0;
const show=t=>message.textContent=t;
const date=t=>t?new Date(t).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):'—';
const keep='id module date topic notes pos example due occurrences reviews story seasons part links practice answer feedback kind volume test section correct total errors words minutes timed finished revision versions'.split(' ');
function snapshot(){
 if(locked||raw!==localStorage.getItem(KEY))throw Error('Refresh first · 请先刷新');
 const study=rows().filter(x=>x.module!=='Journal').map(x=>{
 const out={};
 for(const k of keep)if(Object.hasOwn(x,k))out[k]=x[k];
 if(x.practice)out.practice=x.practice.filter(p=>!p.archived);
 return out
 });
 return JSON.parse(JSON.stringify({study,stories:data.stories||[],tasks:data.tasks,checked:data.checked,sessions:data.sessions||[]},(key,v)=>['media','audio','photo','image','file','blob','edits'].includes(key)?undefined:v))
}
function button(label,fn){
 action(panel,label,async e=>{const b=e.currentTarget;b.disabled=true;try{await fn()}catch(err){show(err.message)}finally{b.disabled=false}})
}
async function draw(){
 const st=await api('status');
 const linked=st.deviceLinked,yes=tr('Yes','是'),no=tr('No','否');
 if(linked||Date.now()>expiry)secret.textContent='';
 panel.innerHTML='<h3>ChatGPT Connection</h3>';
 for(const [key,value] of [[tr('Connection Status','连接状态'),st.other?tr('Another device','另一台设备'):linked?tr('Connected','已连接'):tr('Disconnected','未连接')],[tr('Device Linked','设备已关联'),linked?yes:no],[tr('Read Access','读取权限'),st.studyAccess?yes:no],[tr('Write Access','写入权限'),tr('Disabled','始终禁用')],[tr('Last Connected','上次关联'),date(st.lastConnected)],[tr('Last shared','上次分享'),date(st.lastSync)],[tr('Expires · Beijing','到期 · 北京时间'),date(st.expires)]]){
 const row=document.createElement('p');row.textContent=key+' · '+value;panel.append(row)
 }
 panel.append(secret,message);
 if(!linked&&!st.other)button(tr('Connect ChatGPT','连接 ChatGPT'),async()=>{
 const a=await api('start');expiry=a.until;secret.textContent=a.code.match(/.{4}/g).join('-');
 show(tr('Valid 5 min. Send this code only to link_device in IELTS Studio Read Only. Then refresh status.','5 分钟内仅交给 IELTS Studio Read Only 的 link_device 工具。然后刷新状态。'))
 });
 if(linked)button(tr('Share latest text snapshot','分享最新文字快照'),async()=>{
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