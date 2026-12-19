function studyDay(instant=Date.now()){
 return bj.format(new Date(Number(instant)-10*3600000))
}
function subjects(){
 return ['Listening','Reading','Writing','Speaking','Vocabulary']
}
function planMeta(k){
 const meta=(data.planMeta??={})[k]??=[];
 const tasks=data.tasks[k]||[];
 while(meta.length<tasks.length)meta.push({id:crypto.randomUUID()});
 return meta
}
function insertTask(k,title,meta,front=false){
 const a=data.tasks[k]??=[],m=planMeta(k),c=data.checked[k]??=[];
 while(c.length<a.length)c.push(false);
 const method=front?'unshift':'push';
 a[method](title);m[method](meta);c[method](false)
}
function partName(n){
 return n<16?'Cambridge '+(n<4?'11':'8')+' · Test '+Math.max(1,Math.floor(n/4))+' · Part '+(n%4+1):'Next listening material · 选择下一份材料'
}
function nextPart(){
 const done=new Set(rows().filter(x=>x.kind==='Intensive'&&x.finished).map(x=>x.sequence));
 for(const [k,line] of Object.entries(data.planMeta||{}))line.forEach((m,i)=>{if(data.checked[k]?.[i]&&k<=TODAY)done.add(m.sequence)});
 let n=0;while(done.has(n))n++;return n
}
function planToday(){
 if(locked||!data.autoPlan||data.planned===TODAY)return;
 const previous=data.planned||shift(TODAY,-1);
 const old=Object.keys(data.tasks).filter(d=>d<TODAY&&d>=previous).sort().reverse();
 const already=new Set(planMeta(TODAY).map(m=>m.id));
 const finished=new Set();
 for(const d of Object.keys(data.tasks))planMeta(d).forEach((m,i)=>{if(data.checked[d]?.[i])finished.add(m.id)});
 for(const d of old){
 const m=planMeta(d);
 for(let i=m.length-1;i>=0;i--){
 const x=m[i];
 if(!x||already.has(x.id)||finished.has(x.id)||x.sequence!==undefined||x.daily)continue;
 if(x.full&&(rows().some(r=>r.kind==='Cambridge'&&week(r.date)===week(TODAY))||Object.keys(data.tasks).some(k=>k>=TODAY&&week(k)===week(TODAY)&&planMeta(k).some(v=>v.full))))continue;
 insertTask(TODAY,data.tasks[d][i],{...x,from:d,origin:x.origin||d},true);already.add(x.id)
 }}
 const start=week(TODAY),n=nextPart();
 for(let i=0;i<7;i++){
 const day=shift(start,i);
 if(day<TODAY)continue;
 const add=(name,subject,opts={})=>{
 const id=day+'-'+name;
 if(!planMeta(day).some(x=>x.id===id)&&!(data.skipped||[]).includes(id))
 insertTask(day,name,{id,subject,...opts})
 };
 if(!planMeta(day).some(x=>x.sequence!==undefined)&&n<16){
 const last=planMeta(previous).find(x=>x.sequence===n);
 add('精听 · '+partName(n),'Listening',{sequence:n,...(day===TODAY&&last?{from:previous,origin:last.origin||previous}:{})})
 }
 add('整理精听生词','Vocabulary',{daily:true});add('背诵自记生词','Vocabulary',{daily:true});
 if(i<5)add('单词书 · 第 '+(i+1)+' 页','Vocabulary');
 if([0,2,4].includes(i))add('Task 1 · 自选题目','Writing');
 if([1,3].includes(i))add('阅读 · 老师的方法、段意总结与生词','Reading');
 if([1,3,5].includes(i))add('情景英语 · 老师材料 '+((i+1)/2),'Speaking');
 if(i===5&&!Object.keys(data.tasks).some(k=>week(k)===start&&planMeta(k).some(v=>v.full))&&!rows().some(x=>x.kind==='Cambridge'&&week(x.date)===start))add('Cambridge · 完整听力一套','Listening',{full:true});
 if(i===3)add('机经 · 完整听力一套','Listening',{mock:true});
 if(i===6)add('复习上周单词书与错题词汇','Vocabulary')
 }
 data.planned=TODAY;resequence();save()
}
function resequence(){
 if(!data.autoPlan)return;
 let n=nextPart();
 for(const k of Object.keys(data.tasks).sort()){
 if(k<TODAY)continue;
 planMeta(k).forEach((m,i)=>{
 if(m.sequence===undefined||data.checked[k]?.[i])return;
 if(!m.custom)data.tasks[k][i]='精听 · '+partName(n);
 m.sequence=n++;
 })
 }
}
function calendarExtras(){
 const summary=document.querySelector('.summary');
 let extra=$('planner');
 if(!extra){extra=document.createElement('section');extra.id='planner';extra.className='card';summary.after(extra)}
 const days=dates().filter(k=>k.startsWith(selected.slice(0,7))),monthly=stats(days);
 extra.innerHTML='<b>'+selected.slice(0,7)+' · '+tr('Month','月报')+'</b><p>'+monthly.days+tr(' study days · ',' 个学习日 · ')+monthly.done+'/'+monthly.total+' · '+monthly.rate+'</p>';
 action(extra,data.autoPlan?tr('Pause schedule','暂停自动排程'):tr('Start weekly plan','启用七天计划'),()=>{
 if(locked)return;
 data.autoPlan=!data.autoPlan;
 if(data.autoPlan){data.planned=null;planToday()}
 else save();render()
 });
 action(extra,tr('Today','今天'),()=>{selected=TODAY;month=selected.slice(0,7);render()});
 const note=document.createElement('p');note.className='sub';note.textContent=tr('Beijing · new day at 10:00','北京时间每天 10:00 切换学习日');extra.append(note);
 document.querySelectorAll('#list .task label').forEach((el,i)=>{
 const meta=data.planMeta?.[selected]?.[i];
 if(meta?.from){const info=document.createElement('small');info.textContent=' ↳ '+meta.from;el.append(info)}
 })
}
function recordDone(row){
 if(!data.autoPlan)return;
 const day=row.date,subject=row.module;
 if(!data.tasks[day])return;
 const m=planMeta(day),i=m.findIndex((x,j)=>!data.checked[day]?.[j]&&x.subject===subject&&(
 subject==='Listening'?(row.kind==='Intensive'?row.finished&&x.sequence===row.sequence:row.kind==='Cambridge'?x.full:x.mock):
 subject==='Writing'?row.kind==='Task 1':subject==='Reading'||subject==='Speaking'));
 if(i>=0){(data.checked[day]??=[])[i]=true;m[i].record=row.id;resequence()}
}

const scripts=new Map();
function library(url){
 if(!scripts.has(url))scripts.set(url,new Promise((resolve,reject)=>{
 const script=document.createElement('script');script.src=url;
 script.onload=resolve;script.onerror=()=>{scripts.delete(url);reject(Error('Download failed · 请联网重试'))};
 document.head.append(script)
 }));
 return scripts.get(url)
}
async function readBank(file){
 const bytes=await file.arrayBuffer();
 if(/\.docx$/i.test(file.name)){
 await library('https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js');
 return (await mammoth.extractRawText({arrayBuffer:bytes})).value
 }
 if(!/\.pdf$/i.test(file.name))throw Error('Choose PDF or DOCX · 旧版 DOC 请另存为 DOCX');
 const base='https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/';
 await library(base+'pdf.min.js');pdfjsLib.GlobalWorkerOptions.workerSrc=base+'pdf.worker.min.js';
 const pdf=await pdfjsLib.getDocument({data:bytes,isEvalSupported:false}).promise;
 try{
 const lines=[];
 for(let i=1;i<=pdf.numPages;i++){
 const page=await pdf.getPage(i),text=await page.getTextContent();
 let y=null,line='';
 for(const token of text.items){
 if(!token.str)continue;
 if(y!==null&&Math.abs(y-token.transform[5])>4){lines.push(line);line=''}
 y=token.transform[5];line+=' '+token.str
 }
 lines.push(line)
 }
 return lines.join('\n')
 }finally{await pdf.destroy()}
}
function parseBank(text,part){
 const result=[];
 for(let line of text.split(/\r?\n/)){
 line=line.trim().replace(/^\d+[.)、]\s*/,'');
 const mark=line.match(/^(?:speaking\s*)?part\s*([123])\b\s*[:：.\-–]?\s*/i);
 if(mark){part='Part '+mark[1];line=line.slice(mark[0].length)}
 if(!line||/^\d+$/.test(line))continue;
 if(part==='Part 2'&&result.at(-1)?.part===part&&!/^describe\b/i.test(line))result.at(-1).topic+='\n'+line;
 else result.push({part,topic:line})
 }
 return result
}
const normTopic=t=>t.normalize('NFKC').toLowerCase().replace(/[?.!。？]/g,'').replace(/\s+/g,' ').trim();
function speakingEntries(){return rows().filter(x=>x.module==='Speaking')}
function importQuestions(bank,season,date){
 if(locked||!season.trim()||!validDate(date))return;
 let parent=null;
 for(const {part,topic} of bank){
 if(!topic.trim())continue;
 let item=speakingEntries().find(x=>x.part===part&&normTopic(x.topic)===normTopic(topic));
 if(!item){
 const tokens=new Set(normTopic(topic).split(' '));
 const similar=speakingEntries().find(x=>x.part===part&&tokens.size>=4&&normTopic(x.topic).split(' ').filter(t=>tokens.has(t)).length/Math.max(tokens.size,normTopic(x.topic).split(' ').length)>.72);
 if(similar&&confirm(tr('Link to previous question?','关联旧题？')+'\n'+topic+'\n↔ '+similar.topic))item=similar
 }
 if(!item){addRow({module:'Speaking',topic:topic.trim(),date,notes:'',part});item=rows()[0]}
 item.id??=crypto.randomUUID();item.seasons=[...new Set([...(item.seasons||[]),season.trim()])];
 if(part==='Part 2')parent=item.id;
 if(part==='Part 1')parent=null;
 if(part==='Part 3'&&parent)item.links=[...new Set([...(item.links||[]),parent])]
 }
 save();study()
}
let seasonFilter='';
function speakingHeader(){
 const spot=document.createElement('div');$('entry').before(spot);
 spot.innerHTML='<label>'+tr('Question bank · PDF / Word','季度题库 · PDF / Word')+'<input id="bankFile" type="file" accept=".pdf,.docx"></label><p role="status" id="bankStatus"></p><div id="bankDraft"></div>';
 $('bankFile').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 const status=$('bankStatus'),draft=$('bankDraft');draft.replaceChildren();status.textContent=tr('Reading…','解析中…');
 try{
 const parsed=parseBank(await readBank(f),$('part').value);
 if(!parsed.length)throw Error('No text · 扫描版请先识别文字再粘贴');
 const controls=[];
 status.textContent=parsed.length+tr(' drafts · check and enter season',' 条草稿 · 请核对并填写季度');
 for(const row of parsed){
 const select=document.createElement('select'),area=document.createElement('textarea');
 for(const v of ['Part 1','Part 2','Part 3'])select.add(new Option(v,v));
 select.value=row.part;area.value=row.topic;draft.append(select,area);
 controls.push(()=>({part:select.value,topic:area.value}))
 }
 action(draft,tr('Confirm questions','确认导入题库'),()=>{
 if(!$('season').reportValidity()||!$('season').value.trim())return;
 seasonFilter='';importQuestions(controls.map(fn=>fn()),$('season').value,$('date').value)
 })
 }catch(err){status.textContent=err.message}
 };
 const filter=document.createElement('select');filter.id='seasonFilter';filter.add(new Option(tr('All seasons','全部季度'),''));
 for(const season of new Set(speakingEntries().flatMap(x=>x.seasons||[])))filter.add(new Option(season,season));
 filter.value=seasonFilter;filter.onchange=()=>{seasonFilter=filter.value;study()};$('entries').before(filter)
}
function gotoQuestion(x){
 seasonFilter='';study();const target=document.getElementById('question-'+x.id);if(target){target.open=true;target.scrollIntoView({block:'start'})}
}
function speakingDetail(x,el){
 x.id??=crypto.randomUUID();el.id='question-'+x.id;
 const all=speakingEntries();
 if(x.part==='Part 3'){
 const link=document.createElement('details');link.innerHTML='<summary>'+tr('Link Part 2','关联 Part 2')+'</summary>';el.append(link);
 for(const parent of all.filter(q=>q.part==='Part 2')){
 parent.id??=crypto.randomUUID();
 const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=x.links?.includes(parent.id)||false;
 check.onchange=()=>{x.links=check.checked?[...(x.links||[]),parent.id]:(x.links||[]).filter(id=>id!==parent.id);save();gotoQuestion(x)};
 label.append(check,parent.topic);link.append(label)
 }}
 for(const q of all.filter(q=>x.part==='Part 2'?q.links?.includes(x.id):x.links?.includes(q.id)))action(el,q.part+' · '+q.topic,()=>gotoQuestion(q));
 action(el,tr('Edit question','修改题目'),()=>{
 const next=prompt('Question',x.topic)?.trim();if(!next)return;
 if(all.some(q=>q!==x&&q.part===x.part&&normTopic(q.topic)===normTopic(next)))return alert('Duplicate question · 已有相同题目');
 x.topic=next;save();gotoQuestion(x)
 });
 if(seasonFilter)action(el,tr('Remove from season','移出本季度'),()=>{if(confirm(seasonFilter)){x.seasons=x.seasons.filter(s=>s!==seasonFilter);save();study()}});
 action(el,tr('Record answer','录制回答'),()=>recordAnswer(x));
 const upload=document.createElement('input');upload.type='file';upload.accept='audio/*';upload.onchange=()=>{if(upload.files[0])addAudio(x,upload.files[0]).catch(e=>alert(e.message))};el.append(upload);
 const attempts=x.practice||[];
 for(const a of attempts.filter(a=>!a.archived).reverse()){
 const entry=document.createElement('details'),title=document.createElement('summary');
 title.textContent=a.date+' · '+(a.media?'Audio':'Text')+' · '+(a.feedback?.band??'—');entry.append(title);el.append(entry);
 const player=document.createElement('audio');player.controls=true;
 if(a.media){
 entry.append(player);entry.addEventListener('toggle',async()=>{
 if(!entry.open||player.src)return;
 const blob=await mediaOp('readonly',s=>s.get(a.media));if(!blob)return;
 player.src=URL.createObjectURL(blob);
 const download=document.createElement('a');download.href=player.src;download.download='practice.'+(blob.type.includes('mp4')?'m4a':blob.type.split('/')[1]?.split(';')[0]||'audio');download.textContent=tr('Download audio','导出音频');entry.append(download)
 });
 action(entry,tr('Transcribe locally · download model','本地转写 · 需下载模型'),async()=>{
 const msg=document.createElement('p');entry.append(msg);msg.textContent=tr('Transcribing…','转写中…');
 try{
 const result=await transcribeAudio(await mediaOp('readonly',s=>s.get(a.media)));
 a.answer=result.text;a.segments=result.chunks.map(c=>({time:c.timestamp[0],text:c.text}));save();gotoQuestion(x)
 }catch(e){msg.textContent=e.message+' · 可手动输入转写'}
 });
 }
 const answer=document.createElement('textarea');answer.value=a.answer||'';answer.placeholder='Transcript';entry.append(answer);
 action(entry,tr('Save transcript','保存转写'),()=>{a.answer=answer.value;save();gotoQuestion(x)});
 for(const seg of a.segments||[])action(entry,seg.time+'s · '+seg.text,()=>{player.currentTime=Number(seg.time);player.play()});
 feedbackUI(a,entry,player,()=>gotoQuestion(x),true);
 action(entry,tr('Delete attempt','删除练习'),()=>{if(confirm('Delete this attempt?')){a.archived=true;save();gotoQuestion(x)}})
 }
}
let localWhisper;
async function transcribeAudio(blob){
 const t=await import('https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js');
 t.env.allowLocalModels=false;t.env.backends.onnx.wasm.numThreads=1;
 const ac=new AudioContext();
 let decoded;try{decoded=await ac.decodeAudioData(await blob.arrayBuffer())}finally{await ac.close()}
 const offline=new OfflineAudioContext(1,Math.ceil(16000*decoded.duration),16000),src=offline.createBufferSource();
 src.buffer=decoded;src.connect(offline.destination);src.start();
 const samples=(await offline.startRendering()).getChannelData(0);
 try{
 localWhisper??=t.pipeline('automatic-speech-recognition','Xenova/whisper-tiny.en');
 return await (await localWhisper)(samples,{chunk_length_s:25,stride_length_s:4,return_timestamps:true})
 }catch(e){localWhisper=null;throw e}
}
async function addAudio(x,file){
 if(locked||!file?.size)throw Error('No audio / 无音频');
 const id=await storeFile(file);if(!rows().includes(x))throw Error('Question changed');
 const a={date:studyDay(),at:new Date().toISOString(),answer:'',media:id};(x.practice??=[]).push(a);
 recordDone({...x,date:a.date});save();gotoQuestion(x)
}
async function recordAnswer(x){
 const d=document.createElement('dialog');document.body.append(d);
 let stream,rec;const parts=[];
 const stop=()=>stream?.getTracks().forEach(t=>t.stop());
 try{
 stream=await navigator.mediaDevices.getUserMedia({audio:true});rec=new MediaRecorder(stream);
 rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
 rec.onstop=async()=>{stop();try{if(d.returnValue!=='cancel')await addAudio(x,new Blob(parts,{type:(rec.mimeType||parts[0]?.type||'audio/webm').split(';')[0]}))}catch(e){alert(e.message)}finally{d.remove()}};
 d.oncancel=e=>{e.preventDefault();d.returnValue='cancel';rec.stop()};
 d.textContent=tr('Recording…','录音中…');action(d,tr('Stop and save','结束并保存'),()=>{if(rec.state==='recording')rec.stop()});d.showModal();rec.start()
 }catch(e){stop();d.remove();alert(e.message+' · 可上传录音')}
}

function feedbackUI(a,holder,player,refresh,oral=false){
 const d=document.createElement('details'),labels=oral?['FC · 流利与连贯','LR · 词汇','GRA · 语法','P · 发音']:['TA/TR · 任务回应','CC · 连贯衔接','LR · 词汇','GRA · 语法'];
 const f=a.feedback||{};
 d.innerHTML='<summary>'+tr('Practice estimate','练习估分')+' · '+(f.band??'—')+'</summary>';
 holder.append(d);
 const source=document.createElement('select');
 for(const s of ['Self · 自评','Teacher · 教师','External AI · 外部 AI'])source.add(new Option(s,s));
 source.value=f.source||source.value;d.append(source);
 const controls=labels.map((l,i)=>{
 const wrap=document.createElement('label');wrap.textContent=l;
 const score=document.createElement('input'),note=document.createElement('textarea');
 Object.assign(score,{type:'number',min:'0',max:'9',step:'.5',placeholder:'Band',value:f.scores?.[i]??''});
 note.placeholder=tr('Evidence and advice','评分依据与建议');note.value=f.notes?.[i]||'';
 if(oral&&i===3&&!a.media)score.disabled=true;wrap.append(score,note);d.append(wrap);return {score,note}
 });
 const comment=document.createElement('textarea'),fix=document.createElement('textarea');
 comment.placeholder=tr('Overall advice','总体建议');comment.value=f.comment||'';
 fix.placeholder=tr('One per line: seconds | original → correction / vocabulary','每行一项：秒数 | 原句 → 语法修正 / 词汇替换');fix.value=f.fix||'';d.append(comment,fix);
 for(const line of fix.value.split('\n').filter(Boolean)){
 const p=document.createElement('p');p.textContent=line;d.append(p);
 if(a.media&&/^\d+(\.\d+)?\s*\|/.test(line))action(p,'▶',()=>{player.currentTime=parseFloat(line);player.play()})
 }
 const heard=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=!!f.heard;
 if(oral&&a.media){heard.append(check,tr('Pronunciation evaluated from audio','发音已依据音频评估'));d.append(heard)}
 action(d,tr('Prepare AI review prompt','生成 AI 评阅提示词'),()=>{
 const t=document.createElement('textarea');d.append(t);
 t.value='请做 IELTS 非官方练习估分。按 '+labels.join('/')+' 依次给出分数和中文依据。没有音频不得评发音，缺失项填 null。仅返回 JSON {"scores":[null,null,null,null],"notes":["","","",""],"comment":"总体建议","fix":"每行一项，若有真实时间戳则用 秒数 | 原句 → 修正、词汇替换"}\n'+(oral?a.answer:[a.kind,a.topic,a.revision||a.notes].join('\n'));t.select()
 });
 action(d,tr('Paste AI feedback','粘贴 AI 反馈'),()=>{
 const input=prompt('JSON');if(!input)return;
 try{
 const x=JSON.parse(input);if(x.scores.length!==4||x.notes.length!==4)throw Error();
 controls.forEach(({score,note},i)=>{score.value=oral&&i===3?'':x.scores[i]??'';note.value=x.notes[i]||''});
 comment.value=x.comment||'';fix.value=x.fix||'';source.selectedIndex=2;check.checked=false
 }catch{alert('Invalid JSON')}
 });
 action(d,tr('Save evaluation','保存评价'),()=>{
 const scores=controls.map(c=>c.score.value),notes=controls.map(c=>c.note.value);
 if(controls.some(c=>!c.score.checkValidity())||oral&&scores[3]&&(!a.media||!check.checked||!notes[3].trim()))return alert('Check scores and audio evidence · 请核实评分及音频依据');
 if(a.feedback)(a.feedbackHistory??=[]).push(a.feedback);
 a.feedback={date:studyDay(),source:source.value,scores,notes,heard:check.checked,comment:comment.value,fix:fix.value,band:scores.every(Boolean)?Math.round(scores.reduce((s,v)=>s+Number(v),0)/2)/2:null};
 save();refresh()
 });
 for(const old of a.feedbackHistory||[]){const p=document.createElement('p');p.textContent=[old.date,old.source,old.band,...old.notes,old.comment,old.fix].join(' · ');d.append(p)}
}
function archiveControl(x,el,refresh=study){
 action(el,tr('Delete record','删除记录'),()=>{if(!locked&&confirm(tr('Move to archive?','移入回收站？'))){x.archived=true;save();refresh()}})
}
function editRecord(x,el){
 const form=document.createElement('form'),fields={};
 for(const key of ['date','topic','volume','test','section','notes','revision','errors','words','minutes','correct','total','band','timed']){
 if(!(key in x))continue;
 const label=document.createElement('label'),v=document.createElement(['notes','revision','errors','words'].includes(key)?'textarea':'input');
 label.textContent=key;v.value=x[key]??'';label.append(v);form.append(label);fields[key]=v
 }
 form.hidden=true;el.append(form);action(el,tr('Edit record','编辑记录'),()=>form.hidden=!form.hidden);
 const b=document.createElement('button');b.textContent=tr('Save changes','保存修改');form.append(b);
 form.onsubmit=e=>{
 e.preventDefault();const next=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value.trim()]));
 if(!validDate(next.date)||!next.topic||next.band&&!(+next.band>=0&&+next.band<=9)||next.minutes&&!(+next.minutes>=0))return alert('Check fields');
 if(x.kind==='Cambridge'&&rows().some(y=>y!==x&&y.kind===x.kind&&week(y.date)===week(next.date)))return alert('One Cambridge test per week');
 if('total'in next){
 next.total=Number(next.total);next.correct=Number(next.correct);
 if(!Number.isInteger(next.correct)||!Number.isInteger(next.total)||next.total<1||next.correct<0||next.correct>next.total)return alert('Check score')
 }
 (x.edits??=[]).push(Object.fromEntries(Object.keys(fields).map(k=>[k,x[k]])));
 Object.assign(x,next);save();study()
 }
}
function trend(list){
 const points=list.filter(x=>x.feedback?.band!=null).sort((a,b)=>a.date.localeCompare(b.date));
 return points.length?chart('Writing',points.map(x=>({...x,correct:x.feedback.band,total:9}))):''
}
function moreInsights(){
 const box=document.createElement('div');box.className='card studio';$('analytics').prepend(box);
 const all=rows(),speaking=speakingEntries().flatMap(x=>x.practice||[]).filter(a=>!a.archived),reviews=all.flatMap(x=>x.reviews||[]);
 const tally={},add=(d,n)=>tally[d]=(tally[d]||0)+Number(n);
 for(const r of all)if(r.minutes)add(r.date,r.minutes);
 for(const s of data.sessions||[])add(s.date,s.minutes);
 const count=fn=>stats(dates().filter(k=>k<=TODAY&&fn(k))).done;
 box.innerHTML='<h3>'+tr('Study log','学习记录')+'</h3>'+tr('Completed · week / month ','完成任务 · 周 / 月 ')+count(k=>week(k)===week(TODAY))+' / '+count(k=>k.slice(0,7)===TODAY.slice(0,7))+'<p>'+modules.map(m=>m+' '+(m==='Speaking'?speaking.length:all.filter(x=>x.module===m).length)).join(' · ')+'</p>'+tr('Reviews','复习')+' '+reviews.length+' · Again '+reviews.filter(x=>x.rating==='Again').length+'<p>Writing · '+tr('Practice estimates','练习估分')+'</p>'+trend(all.filter(x=>x.module==='Writing'));
 const weak=['Reading','Listening'].map(m=>[m,all.filter(x=>x.module===m&&x.total)]).filter(([,a])=>a.length).map(([m,a])=>[m,Math.round(100*a.reduce((n,x)=>n+x.correct,0)/a.reduce((n,x)=>n+x.total,0))]).sort((a,b)=>a[1]-b[1]);
 if(weak.length)box.insertAdjacentHTML('beforeend','<p>'+tr('Lowest recorded accuracy','已记录最低正确率')+' · '+weak[0].join(' ')+'%</p>');
 const p=document.createElement('p');p.textContent=tr('Daily minutes · avoid logging the same time twice','每日分钟 · 已填写用时的练习请勿重复计时')+'\n'+Object.keys(tally).sort().reverse().map(k=>k+' · '+tally[k].toFixed(1)).join('\n');box.append(p);
 action(box,data.timer?tr('Stop timer','结束计时'):tr('Start timer','开始计时'),()=>{
 if(!data.timer)data.timer={date:studyDay(),start:Date.now()};
 else{(data.sessions??=[]).push({...data.timer,minutes:Math.max(0,Date.now()-data.timer.start)/60000});delete data.timer}
 save();insights()
 })
}
let dictionary;
async function wordData(){
 const url=encodeURI('https://cdn.jsdelivr.net/gh/KyleBing/english-vocabulary@731240a848dca14e2cf17510f384312b788863c1/full_line_jsonl/sentence/正序/雅思.jsonl');
 const res=await fetch(url);if(!res.ok)throw Error();
 const map=new Map();
 for(const line of (await res.text()).trim().split('\n')){
 const x=JSON.parse(line);map.set(x.word.toLowerCase(),x);
 for(const p of x.phrases||[])if(p.phrase&&!map.has(p.phrase.toLowerCase()))map.set(p.phrase.toLowerCase(),{translations:[p]})
 }
 return map
}
function dictionaryControl(fields,card,enabled,update){
 const status=document.createElement('small');card.append(status);
 async function lookup(){
 const word=fields[0].value.trim().toLowerCase();if(!word)return;
 status.textContent='KyleBing · IELTS …';
 try{
 const x=(await (dictionary??=wordData())).get(word);
 if(enabled.checked||!card.isConnected||fields[0].value.trim().toLowerCase()!==word)return;
 status.replaceChildren();
 if(!x){status.textContent=tr('No match · edit manually','词典未收录 · 请手动补充');return}
 const sentence=x.sentences?.[0],example=[sentence?.sentence,sentence?.translation].filter(Boolean).join(' ');
 const fill=(t,overwrite)=>{[t.type,t.translation,example].forEach((v,i)=>{if(v&&(overwrite||!fields[i+1].value)){fields[i+1].value=v.trim();auto[i]=fields[i+1].value}});enabled.checked=false;update()};
 if(x.translations?.length&&!fields[2].value)fill(x.translations[0],false);
 for(const t of x.translations||[])action(status,(t.type||'')+' '+t.translation,()=>fill(t,true))
 }catch{dictionary=null;status.textContent=tr('Dictionary offline','词典不可用，请手填')}
 }
 let timer;const auto=[];
 function changed(){
 clearTimeout(timer);auto.forEach((v,i)=>{if(fields[i+1].value===v)fields[i+1].value=''});auto.length=0;
 status.replaceChildren();enabled.checked=false;update();timer=setTimeout(lookup,350)
 }
 fields[0].oninput=changed;fields[0].onchange=()=>{clearTimeout(timer);lookup()};action(card,tr('Dictionary','查词'),lookup);if(fields[0].value)lookup()
}