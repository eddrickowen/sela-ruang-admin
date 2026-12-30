document.addEventListener('submit',e=>{const f=e.target;const d=Object.fromEntries(new FormData(f));for(const key of Object.keys(d))if(typeof d[key]==='string')d[key]=d[key].trim();if(f.id==='ask-ai'){e.preventDefault();if(d.q)askAssistant(d.q);return}if(f.id==='staff-form'){e.preventDefault();if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can add team members','Hanya Head Admin atau Supervisor yang dapat menambah anggota tim'));return}if(!d.member)return;ensureGovernance();if(D.staff.some(s=>s.toLowerCase()===d.member.toLowerCase())){notify('Nama anggota sudah ada');return}D.staff.push(d.member);D.team.push({name:d.member,role:'agent'});if(D.accounts[0]&&!D.accounts[0].allowedStaff.includes(d.member))D.accounts[0].allowedStaff.push(d.member);refresh('Anggota tim ditambahkan');return}if(f.id==='profile-form'){e.preventDefault();if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can update workspace profile','Hanya Head Admin atau Supervisor yang dapat memperbarui profil ruang kerja'));return}if(!d.name||!d.workspace)return;ensureGovernance();const oldName=D.prefs.name;D.prefs.name=d.name;D.prefs.workspace=d.workspace;if(oldName!==d.name){const ix=D.staff.indexOf(oldName);if(ix>=0&&!D.staff.some(s=>s.toLowerCase()===d.name.toLowerCase())){D.staff[ix]=d.name;const tm=D.team.find(m=>m.name===oldName);if(tm)tm.name=d.name;D.accounts.forEach(a=>{a.allowedStaff=(a.allowedStaff||[]).map(n=>n===oldName?d.name:n)});if(D.prefs.activeAdmin===oldName)D.prefs.activeAdmin=d.name;D.chats.forEach(ch=>{if(ch.owner===oldName)ch.owner=d.name;(ch.notes||[]).forEach(n=>{if(n.who===oldName||n.who===oldName.split(' ')[0])n.who=d.name;});});D.tasks.forEach(t=>{if(t.owner===oldName)t.owner=d.name;});D.handovers.forEach(h=>{if(h.from===oldName)h.from=d.name;if(h.to===oldName)h.to=d.name;});(D.ops?.cases||[]).forEach(k=>{if(k.owner===oldName)k.owner=d.name;});}else if(!D.staff.some(s=>s.toLowerCase()===d.name.toLowerCase())){D.staff.unshift(d.name);D.team.unshift({name:d.name,role:'head_admin'});}}refresh('Profil ruang kerja disimpan');return}if(!['workspace-form','creation-form'].includes(f.id))return;e.preventDefault();clearModalError();f.querySelector('.form-error')?.remove();const id=f.dataset.id,c=active();if(['accountEdit','accountCreate','taskEdit','contactEdit'].includes(f.dataset.kind)){saveProductSettings(f.dataset.kind,id,d,f);return}if(f.dataset.kind.startsWith('collection')){saveCollection(f,d);return}if(f.dataset.kind.startsWith('wa')){handleChatForm(f,d);return}switch(f.dataset.kind){
case 'newContact':
case 'newChat':{if(!d.name){formError(f,uiT('Enter a contact name','Masukkan nama kontak'));return}if(!D.accounts.some(a=>a.id===d.acc)){formError(f,uiT('Choose an available account','Pilih akun yang tersedia'));return}const now=Date.now();const x={id:makeId(),createdAt:now,sentAt:now,name:d.name,img:'initial',acc:d.acc,time:clockNow(),tag:'Umum',status:'Baru',unread:0,group:false,star:false,vip:false,owner:'Belum ditugaskan',rel:'Prospek',phone:d.phone,order:'',tags:['Umum'],draft:'',aiMode:'Bantu admin',notes:[],pins:[],log:[{text:'Percakapan demo dibuat',at:now,time:clockNow()}],messages:[]};D.chats.unshift(x);save();navigateToChat(x.id);notify(f.dataset.kind==='newContact'?uiT('Contact saved','Kontak tersimpan'):'Percakapan baru dibuat');break}
case 'task':{
  if(f.elements.chat.required&&(!chat(d.chat)||!D.staff.includes(d.owner))){
    modalError(uiT('Choose the primary chat and assignee','Pilih chat utama dan penanggung jawab'));return
  }
  if(!d.text||!d.due){modalError('Isi pekerjaan dan tenggat waktu');return}
  const task={id:makeId(),text:d.text,chat:d.chat,owner:d.owner,due:d.due,done:false};
  applyTaskEvidence(task,new FormData(f),d);
  D.tasks.unshift(task);
  const source=chat(d.chat);
  if(source)log(source,'Tugas dibuat · '+d.text);
  forgetEditor();done('Tugas dan tenggat tersimpan');break;
}
case 'card':{
  const x=chat(id);if(!x||!staffList().includes(d.owner))return;
  const error=ownerChangeError(x,d.owner);
  if(error){modalError(error);return}
  const ck=U.page==='contacts'||U.board==='Kontak';
  x[ck?'rel':'status']=d.stage;x.owner=d.owner;
  log(x,'Tahap diperbarui ke '+d.stage);done('Kartu diperbarui');break;
}
case 'order':{const x=chat(id)||c;if(!x)return;const cleaned=(d.order||'').replace(/^#/,'').trim();if(cleaned){if(cleaned!==x.order)delete x.tracking;x.order=cleaned;log(x,'Pesanan ditautkan · '+x.order);done('Pesanan ditautkan')}else{x.order='';delete x.tracking;log(x,'Tautan pesanan dilepas');done('Tautan pesanan dilepas')}break}
case 'verifyTracking':{const x=chat(id)||c;if(!x)return;if(!d.resi){modalError(uiT('Enter a tracking number','Masukkan nomor resi'));return}x.tracking={courier:d.courier||'JNE',number:d.resi,verified:true};x.notes.unshift({id:makeId(),createdAt:Date.now(),after:visibleMessages(x).at(-1)?.id,text:`Resi dikonfirmasi: ${x.tracking.courier} ${x.tracking.number}`,who:currentAdmin(),time:clockNow()});log(x,`Resi diverifikasi · ${x.tracking.courier} ${x.tracking.number}`);done(uiT('Tracking verified and saved','Resi berhasil diverifikasi dan disimpan'));break}
case 'tags':{if(!c)return;const arr=d.tags.split(',').map(x=>x.trim()).filter(Boolean);if(!arr.length){modalError('Masukkan minimal satu label');return}c.tags=[...new Set(arr)];c.tag=arr[0];log(c,'Label diperbarui');done('Label tersimpan');break}
case 'aiMode':{const x=chat(id);if(!x)return;x.aiMode=d.mode;log(x,'Mode AI · '+d.mode);done('Mode AI disimpan untuk chat ini');break}
case 'transferReview':acceptHandover(id,f);break;
case 'shift':{const x=chat(d.chat);if(!x){modalError('Pilih percakapan terlebih dahulu');return}const recipient=eligibleRecipients().find(m=>m.name===d.to);if(!recipient){modalError(uiT('Choose an active teammate','Pilih anggota tim aktif'));return}if(!canTakeOver(x,recipient.name)){modalError(uiT('Recipient cannot reply from this number. Check sending access.','Penerima tidak bisa membalas dari nomor ini. Periksa akses kirim.'));return}if(x.owner===d.to){modalError('Pilih penerima yang berbeda dari pemilik saat ini');return}if(D.handovers.some(h=>!h.done&&h.chat===d.chat)){modalError('Kasus ini memiliki serah terima yang masih menunggu');return}D.handovers.unshift({id:makeId(),from:x.owner,to:d.to,toId:recipient.id,chat:d.chat,text:d.text,done:false,requestedBy:currentMember().id});U.shiftTab='sent';log(x,'Serah terima diajukan ke '+d.to);forgetEditor();done('Serah terima diajukan');break}
case 'accountDelete':{
  if(!canManageWorkspace()){modalError(uiT('Insufficient permissions','Izin tidak mencukupi'));return}
  if(D.accounts.length<=1){modalError(uiT('At least one account must stay active','Minimal satu akun harus tetap aktif'));return}
  const idx=D.accounts.findIndex(a=>a.id===id);if(idx<0)return;
  const target=D.accounts.find(a=>a.id===d.targetAcc&&a.id!==id)||D.accounts.find(a=>a.id!==id);
  const removed=D.accounts[idx];
  const movedChats=D.chats.filter(ch=>ch.acc===id).map(ch=>ch.id);
  const movedReply=D.chats.filter(ch=>ch.replyAcc===id).map(ch=>ch.id);
  const movedRules=D.rules.filter(r=>r.account===id).map(r=>r.id);
  const movedJobs=[];
  D.chats.forEach(ch=>{(ch.outbox||[]).forEach(j=>{if(j.account===id&&j.state!=='sent'){movedJobs.push({cid:ch.id,jid:j.id,state:j.state,reason:j.reason});
    j.account=target.id;j.state='paused';j.reason=uiT('Sender changed','Pengirim berubah');}})});
  movedChats.forEach(cid=>{const ch=chat(cid);if(ch)ch.acc=target.id});
  movedReply.forEach(cid=>{const ch=chat(cid);if(ch)delete ch.replyAcc});
  movedRules.forEach(rid=>{const r=D.rules.find(x=>x.id===rid);if(r)r.account=target.id});
  const oldWa=D.prefs?.whatsapp?.accounts?.[id];
  if(D.prefs?.whatsapp?.accounts)delete D.prefs.whatsapp.accounts[id];
  D.accounts.splice(idx,1);
  if(U.acc===id)U.acc='all';
  if(U.pageAcc===id)U.pageAcc='all';
  if(typeof jumpState!=='undefined'&&jumpState.account===id)jumpState.account='all';
  if(typeof featureState!=='undefined'&&featureState.account===id)featureState.account='default';
  done(uiT(`${removed.name} deleted · migrated to ${target.name}`,`${removed.name} dihapus · dipindahkan ke ${target.name}`),()=>{
    D.accounts.splice(Math.min(idx,D.accounts.length),0,removed);
    movedChats.forEach(cid=>{const ch=chat(cid);if(ch)ch.acc=removed.id});
    movedReply.forEach(cid=>{const ch=chat(cid);if(ch)ch.replyAcc=removed.id});
    movedRules.forEach(rid=>{const r=D.rules.find(x=>x.id===rid);if(r)r.account=removed.id});
    movedJobs.forEach(({cid,jid,state,reason})=>{const j=chat(cid)?.outbox?.find(x=>x.id===jid);if(j)Object.assign(j,{account:removed.id,state,reason})});
    if(oldWa&&D.prefs?.whatsapp?.accounts)D.prefs.whatsapp.accounts[id]=oldWa;
  });
  break;
}
case 'rule':{if(!canManageWorkspace()){modalError(uiT('Only Head Admin or Supervisor can save rules','Hanya Head Admin atau Supervisor yang dapat menyimpan aturan'));return}if(!d.keyword){modalError(uiT('Enter a trigger keyword','Masukkan kata kunci pemicu'));return}if(d.effect==='Balas cepat'&&!d.reply){modalError('Isi teks balasan untuk tindakan ini');return}let r=D.rules.find(r=>r.id===id);if(!r){r={id:makeId(),on:false};D.rules.unshift(r)}Object.assign(r,{name:d.name,account:d.account,scope:d.scope,keyword:d.keyword,action:d.effect,label:d.label?.trim()||'Pengiriman',reply:d.reply});done('Aturan disimpan');break}
case 'simulate':{const x=chat(d.chat);if(!x){modalError('Belum ada percakapan untuk disimulasikan');return}if(!account(x.acc).online){modalError('Aktifkan sesi akun demo untuk simulasi');return}const rules=previewRule(x,d.text);const result=rules.map(r=>r.name+' · '+(r.action==='Labeli Pengiriman'?'Apply label · '+(r.label||'Pengiriman'):r.action==='Balas cepat'&&x.aiMode!=='Otomatis'?'Balasan ditahan sesuai mode chat':r.action)).join('\n')||'Tidak ada aturan yang cocok.';if(d.mode==='apply'){const time=clockNow();x.messages.push({id:makeId(),kind:'in',text:d.text,time,sentAt:Date.now(),...expiryForChat(x)});x.time=time;incomingWork(x);if(x.id!==U.chat||U.page!=='inbox')x.unread++;for(const r of rules){if(r.action==='Labeli Pengiriman'){const label=r.label||'Pengiriman';x.tags=[...new Set([label,...x.tags])];x.tag=label;log(x,'Applied label · '+label+' · '+r.name)}else if(r.action==='Buat tugas'){D.tasks.unshift({id:makeId(),chat:x.id,owner:x.owner,text:d.text,due:localInput(Date.now()+3600000),done:false});}else if(r.action==='Balas cepat'&&x.aiMode==='Otomatis'){pushDemoMessage(x,{text:fillText(x,r.reply),by:r.name})}}log(x,'Pesan masuk disimulasikan');processQueue(Date.now());save();render()}showModal('Hasil simulasi',`<p>${E(d.mode==='apply'?'Pesan tercatat pada inbox demo.':'Pratinjau selesai tanpa mengubah inbox.')}</p><div class="sim-result">${E(result)}</div>${btn('message-circle','Buka percakapan','linkedChat',x.id)}`);break}
case 'snippet':{if(isViewer()){modalError(uiT('Viewer role is read-only','Peran pemantau hanya baca'));return}if(!/^\/[\w-]+$/.test(d.key)){modalError('Awali pintasan dengan / lalu huruf atau angka');return}if(D.snippets.some(s=>s.key===d.key&&s.key!==id)){modalError('Pintasan ini sudah ada');return}let s=D.snippets.find(x=>x.key===id);if(!s){s={};D.snippets.push(s)}s.key=d.key;s.text=d.text;done('Pintasan autofill disimpan');break}
case 'tool':{const x=chat(d.chat),tool=D.tools.find(t=>t.key===id);if(!tool?.on)return;if(!x){modalError('Pilih percakapan terlebih dahulu');return}if(x.aiMode==='Mati'){modalError('Chat ini menonaktifkan akses AI');return}let result;if(id==='lihat_tugas')result=D.tasks.filter(t=>t.chat===x.id).map(t=>`${t.done?'Selesai':'Terbuka'} · ${t.text}`).join('\n')||'Tidak ada tugas.';else if(id==='buat_draf')result=aiAnswer(x,'Susun balasan');else result=visibleMessages(x).filter(m=>m.text.toLowerCase().includes((d.q||'').toLowerCase())).map(m=>m.time+' · '+m.text).join('\n')||'Tidak ada pesan yang cocok.';showModal('Hasil alat · '+id,`<small>${E(account(x.acc).name)} · ${E(x.name)}</small><div class="sim-result">${E(result)}</div>`);break}
case 'askSelection':aiSheet(chat(id),d.question,U.selectedText);break;
}})

