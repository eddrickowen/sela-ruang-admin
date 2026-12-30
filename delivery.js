// A queue item belongs to one conversation and one connected line throughout its life.
const queuedJobs=c=>c.outbox||[];
const localInput=ts=>new Date(ts+7*3600000).toISOString().slice(0,16);
const whenText=ts=>Number.isFinite(ts)?groupClock(ts)+' WIB':'Time unavailable';
const sourceTime=m=>Number.isFinite(stamp(m))?whenText(stamp(m)):(m.time||'Time unavailable');
function schedulePreset(kind,now=Date.now()){
  const day=new Date(now+7*3600000),offset=kind==='monday'?(8-day.getUTCDay())%7||7:kind==='tomorrow'?1:0;
  day.setUTCDate(day.getUTCDate()+offset);
  day.setUTCHours(kind==='today'?17:9,kind==='monday'?30:0,0,0);
  return day.getTime()-7*3600000;
}
function scheduleEditor(c,quoteId='',job=null){
  if(!c)return;
  ensureGovernance();
  const sender=D.accounts.find(a=>a.id===(job?job.account:c.replyAcc||c.acc));
  const authorizedAccounts=D.accounts.filter(a=>canSendAs(a,c).ok);
  const isMessage=active()?.id===c.id&&U.compose!=='Catatan'&&!currentMessageEdit(c);
  const mid=job?job.quoteId:(quoteId||(isMessage&&c.replyTo)||'');
  const quote=mid?selectedMessage(c,mid):null, file=job?job.file:isMessage?c.pendingFile:null;
  const text=job?job.text:isMessage?c.draft:'';
  const when=job&&job.due>Date.now()?job.due:schedulePreset('tomorrow');
  const available=authorizedAccounts.some(a=>a.id===sender?.id);
  const choose=uiT('Choose a sending account','Pilih akun pengirim');
  const senderOptions=selField(uiT('Send from WhatsApp account','Kirim dari akun WhatsApp'),'senderAcc',
    [['',choose,true],...authorizedAccounts.map(a=>[a.id,a.name+' · '+a.phone])],available?sender.id:'');
  const warning=available?'':UI.callout({tone:'amber',icon:'lock-keyhole',
    title:uiT('Original sender unavailable','Pengirim awal tidak tersedia'),
    text:authorizedAccounts.length?uiT(`You cannot send from ${sender?.name||uiT('the original number','nomor awal')}. Choose a different account to continue.`,
      `Anda tidak bisa mengirim dari ${sender?.name||uiT('the original number','nomor awal')}. Pilih akun lain untuk melanjutkan.`):
      uiT('Request sender access before scheduling.','Minta akses pengirim sebelum menjadwalkan.')});
  showModal(mid?uiT('Schedule reply','Jadwalkan balasan'):uiT('Schedule message','Jadwalkan pesan'),'<form id="schedule-form" data-chat="'+E(c.id)+'" data-job="'+E(job?.id||'')+'" data-quote="'+E(mid)+'">'+
    '<p class="schedule-context"><span>'+E(c.name)+'</span><span data-schedule-sender aria-live="polite"></span></p>'+
    warning+senderOptions+
    (mid?'<blockquote>'+E(quote?quotedText(quote):'Original message unavailable')+'</blockquote>':'')+
    field(uiT('Message','Pesan'),'body',text,'area',!file)+(file?'<p>'+I('paperclip',14)+' '+E(file.name)+'</p>':'')+
    '<div class="time-presets">'+['today','tomorrow','monday'].filter(k=>schedulePreset(k)>Date.now()).map(k=>deskButton('preset',({today:uiT('Today · 17:00','Hari ini · 17:00'),tomorrow:uiT('Tomorrow · 09:00','Besok · 09:00'),monday:uiT('Next Monday · 09:30','Senin depan · 09:30')})[k],k)).join('')+'</div>'+
    field(uiT('Send at · WIB','Kirim pada · WIB'),'due',localInput(when),'datetime-local')+
    '<label class="schedule-condition"><input type="checkbox" name="pauseInbound" '+(!job||job.pauseInbound?'checked':'')+'>'+uiT('Pause if a new message arrives','Jeda jika pesan baru masuk')+'</label>'+
    '<p class="schedule-help">'+uiT('Local demo. Keep the workspace open for on-time delivery.','Demo lokal. Biarkan ruang kerja terbuka agar pengiriman tepat waktu.')+'</p><div class="formfoot">'+btn('',uiT('Cancel','Batal'),'close')+'<button class="btn primary" type="submit" '+(authorizedAccounts.length?'':'disabled')+'>'+uiT('Save schedule','Simpan jadwal')+'</button></div></form>','',{file,originalDraft:isMessage&&!job?c.draft:null});
  const formNode=$('#schedule-form');
  const selector=formNode.elements.senderAcc;
  selector.required=true;
  selector.disabled=!authorizedAccounts.length;
  // Recheck restored drafts as well as changes in the active editor.
  function syncAccount(){
    const selected=authorizedAccounts.find(a=>a.id===selector.value);
    formNode.querySelector('[data-schedule-sender]').innerHTML=selected?UI.accountBadge(selected):'';
    const submit=formNode.querySelector('[type=submit]');
    submit.disabled=!selected;
    submit.textContent=selected?uiT('Schedule via ','Jadwalkan via ')+selected.name:uiT('Save schedule','Simpan jadwal');
  }
  selector.addEventListener('change',syncAccount);
  syncAccount();
  (selector.value?formNode.querySelector('textarea'):selector).focus({preventScroll:true});
}
function scheduleCards(c){
  return queuedJobs(c).filter(j=>j.state!=='sent').sort((a,b)=>a.due-b.due).map(j=>
    '<article class="scheduled-card"><header>'+I('clock-3',15)+'<b>'+E(j.state==='paused'?uiT('Paused','Dijeda'):uiT('Scheduled','Terjadwal'))+'</b><time>'+E(whenText(j.due))+'</time></header>'+
    '<small>'+E(account(j.account).name)+' · '+E(c.name)+' · '+E(scheduledBy(j))+'</small>'+
    (j.quoteId?'<blockquote>'+E(quotedText(selectedMessage(c,j.quoteId)||{text:'Original message unavailable'}))+'</blockquote>':'')+
    '<p>'+E(j.text||j.file?.name||'Attachment')+'</p>'+(j.reason?'<small>'+E(j.reason)+'</small>':'')+
    '<footer>'+deskButton('editSchedule',j.state==='paused'?uiT('Review & reschedule','Tinjau & jadwalkan ulang'):uiT('Edit','Ubah'),c.id+'|'+j.id)+deskButton('cancelSchedule',uiT('Cancel schedule','Batalkan jadwal'),c.id+'|'+j.id)+'</footer></article>').join('');
}
function outboxPanel(c){
  return '<section class="queue-section"><h3>Scheduled messages</h3>'+deskButton('newSchedule','Schedule message',c.id)+(scheduleCards(c)||'<small>No messages queued</small>')+'</section>';
}
function allScheduled(){
  const cards=D.chats.filter(c=>pageAccounts()==='all'||c.acc===pageAccounts()).map(scheduleCards).join('');
  return '<section class="record"><h2>Scheduled messages</h2>'+(cards||'<small>No messages queued</small>')+'</section>';
}
let deliveryTimer;
function armDelivery(){
  clearTimeout(deliveryTimer);
  let due=Infinity;
  for(const c of D.chats)for(const j of queuedJobs(c))if(j.state==='queued')due=Math.min(due,j.due);
  if(Number.isFinite(due))deliveryTimer=setTimeout(checkDelivery,Math.max(10,Math.min(due-Date.now(),2147483647)));
}
function processQueue(now){
  let changed=false;
  for(const c of D.chats){
    const list=queuedJobs(c);
    for(const j of list){
      if(j.state!=='queued')continue;
      const received=c.messages.slice(j.startIndex).some(m=>m.kind==='in');
      // Delivery belongs to the scheduling operator, independent of the open tab.
      const quote=j.quoteId?c.messages.find(m=>m.id===j.quoteId&&!m.removed&&!m.revoked&&!isExpired(m)&&!m.hiddenFor?.includes(j.operatorId)):null;
      const operator=j.operatorId&&D.team.find(member=>member.id===j.operatorId);
      const sender=D.accounts.find(a=>a.id===j.account);
      const access=operator?canSendAs(sender,c,operator.name):null;
      const reason=!access?'Review required: scheduling operator unavailable':
        !access.ok?access.reason:j.pauseInbound&&received?'New inbound message':j.quoteId&&(!quote||!can(c,'quotes'))?'Original reply unavailable':
        j.file&&!can(c,'media')?'Media disabled':
        now-j.due>300000?'Missed delivery window':'';
      if(reason){j.state='paused';j.reason=reason;changed=true;continue}
      if(j.due>now)continue;
      const id='scheduled-'+j.id;
      if(!c.messages.some(m=>m.id===id)){
        pushDemoMessage(c,{id,by:operator.name,text:j.text,file:j.file,scheduledFor:j.due,...(j.account!==c.acc?{fromAcc:j.account}:{}),...(quote?{quote:{id:quote.id,who:ownerLabel(c,quote),text:quotedText(quote)}}:{})});
      }
      j.state='sent';j.deliveredAt=now;delete j.file;j.text='';
      log(c,'Scheduled message sent in demo',operator.name);changed=true;
    }
    if(list.length>20){
      let sentCount=0;
      c.outbox=list.filter(j=>j.state!=='sent'||++sentCount<=20);
    }
  }
  return changed;
}
function checkDelivery(){
  if(!workspaceReady||stagingImport)return;
  if(processQueue(Date.now())){save();render()}
  armDelivery();
}
window.addEventListener('pageshow',checkDelivery);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkDelivery()});
document.addEventListener('submit',e=>{
  const f=e.target;if(f.id!=='schedule-form')return;e.preventDefault();
  clearModalError();
  const c=chat(f.dataset.chat),text=f.querySelector('[name="body"]').value.trim(),due=Date.parse(f.querySelector('[name="due"]').value+':00+07:00');
  const chosenAccId=f.elements.senderAcc.value;
  const senderCheck=canSendAs(D.accounts.find(a=>a.id===chosenAccId),c);
  if(!senderCheck.ok){modalError(senderCheck.reason);return}
  if(!c||!Number.isFinite(due)||due<=Date.now()){modalError('Choose a future time');return}
  if(!text&&!f.attachment){modalError('Enter a message or attach a file');return}
  if(f.dataset.quote&&(!selectedMessage(c,f.dataset.quote)||!can(c,'quotes'))){modalError('Original reply unavailable');return}
  if(f.attachment&&!can(c,'media')){modalError('Media disabled');return}
  c.outbox||=[];
  const old=c.outbox.find(j=>j.id===f.dataset.job);
  if(f.dataset.job&&(!old||old.state==='sent')){modalError('Schedule is no longer editable');return}
  const oldJob=old?{...old}:null,previousDraft=c.draft,previousFile=c.pendingFile,previousQuote=c.replyTo;
  const job=old||{id:makeId(),createdAt:Date.now(),account:chosenAccId};
  Object.assign(job,{operatorId:currentMember().id,account:chosenAccId,text,due,file:f.attachment,quoteId:f.dataset.quote,state:'queued',reason:'',updatedAt:Date.now(),startIndex:c.messages.length,pauseInbound:f.querySelector('[name="pauseInbound"]').checked});
  if(!old)c.outbox.push(job);
  if(!old&&f.originalDraft!==null&&f.originalDraft===c.draft){
    c.draft='';if(c.pendingFile===f.attachment)delete c.pendingFile;if(c.replyTo===job.quoteId)delete c.replyTo;
  }
  if(!save()){
    if(old)Object.assign(old,oldJob);else c.outbox=c.outbox.filter(j=>j!==job);
    c.draft=previousDraft;c.pendingFile=previousFile;c.replyTo=previousQuote;
    return;
  }
  forgetEditor();closeModal();render();notify('Scheduled · '+whenText(due));
});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-desk]');if(!b)return;
  const [cid,id]=(b.dataset.id||'').split('|'),c=chat(cid)||active();
  if(b.dataset.desk==='preset')$('#schedule-form [name="due"]').value=localInput(schedulePreset(cid));
  if(b.dataset.desk==='newSchedule')scheduleEditor(c);
  if(b.dataset.desk==='showQueue')openInspector('Work');
  if(!['editSchedule','cancelSchedule'].includes(b.dataset.desk))return;
  if(!requireEditor())return;
  const job=queuedJobs(c).find(j=>j.id===id);
  if(!job||job.state==='sent')return;
  if(b.dataset.desk==='editSchedule')scheduleEditor(c,'',job);
  else{
    const idx=c.outbox.indexOf(job);
    c.outbox=c.outbox.filter(j=>j!==job);
    refresh('Schedule canceled',()=>{c.outbox||=[];c.outbox.splice(Math.min(idx,c.outbox.length),0,job)});
  }
});
function datedButton(action,title,id,meta,thumb=''){
  return '<button type="button" class="shelf-button dated-row" data-desk="'+E(action)+'" data-id="'+E(id)+'">'+thumb+'<span>'+E(title)+'</span><small>'+E(meta)+'</small></button>';
}
function savedChatTimes(c){
  return [['Favorite chat',c.favorite??c.star,c.favoriteAt],['Pinned chat',c.chatPinned,c.chatPinnedAt],['Group created',c.group,c.createdAt]].filter(([,show])=>show).map(([label,,time])=>'<p class="saved-time">'+E(label)+' · '+E(whenText(time))+'</p>').join('');
}
Object.assign(indonesia,{'Schedule message':'Jadwalkan pesan','Schedule reply':'Jadwalkan balasan','Scheduled messages':'Pesan terjadwal','Save schedule':'Simpan jadwal','Send at · WIB':'Kirim pada · WIB','Pause if a new message arrives':'Jeda jika pesan baru masuk','Scheduled':'Terjadwal','Paused':'Dijeda','Edit':'Ubah','Cancel schedule':'Batalkan jadwal','Review and reschedule':'Tinjau dan jadwalkan ulang','No messages queued':'Tidak ada pesan terjadwal','Search messages':'Cari pesan','Search in this chat':'Cari di percakapan ini','Filter by date':'Saring menurut tanggal','Older':'Lebih lama','Newer':'Lebih baru','No matching messages':'Tidak ada pesan yang cocok','Shared media and files':'Media dan berkas bersama','Starred messages':'Pesan berbintang','Time unavailable':'Waktu tidak tersedia','Local demo. Keep the workspace open for on-time delivery.':'Demo lokal. Biarkan aplikasi terbuka agar pengiriman tepat waktu.'});
function starFileButton(c,m){
  return can(c,'reactions')?deskButton('starFile',m.starred?'Remove from Saved':'Add to Saved',c.id+'|'+m.id):'';
}
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-desk="starFile"]');if(!button)return;
  if(!requireEditor())return;
  const [cid,id]=button.dataset.id.split('|'),c=chat(cid),m=c&&selectedMessage(c,id);
  if(!m||!can(c,'reactions')||!can(c,'media'))return;
  m.starred=!m.starred;m.starredAt=m.starred?Date.now():null;
  const persisted=save();render();
  button.textContent=m.starred?'Remove from Saved':'Add to Saved';
  if(persisted)notify(m.starred?'Saved':'Removed from Saved');
});
Object.assign(indonesia,{'Accent color':'Warna aksen','Add to Saved':'Tambahkan ke Tersimpan','Remove from Saved':'Hapus dari Tersimpan','Removed from Saved':'Dihapus dari Tersimpan'});
