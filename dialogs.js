const modal=$('#modal');
function modalError(msg){
  if(!modal.open){notify(msg);return}
  let box=modal.querySelector('.modal-error');
  if(!box){
    box=document.createElement('div');
    box.className='modal-error';
    box.setAttribute('role','alert');
    const body=modal.querySelector('.modal-body');
    if(body)body.prepend(box);
  }
  box.innerHTML=I('circle-alert',15)+`<span>${E(msg)}</span>`;
  box.scrollIntoView({block:'nearest'});
}
function clearModalError(){modal.querySelector('.modal-error')?.remove()}
// Keep the original form node (including file references and user input) across workspace renders.
// Keep interruptions local to this workspace session. Never serialize drafts or
// reuse sender permissions/options from a previously rendered form.
const editorDrafts=new Map();
function rememberEditor(){
  const form=modal.querySelector('form');
  if(!form?.draftKey)return;
  const fields=new FormData(form);
  if(JSON.stringify([...fields])===form.initialFields)editorDrafts.delete(form.draftKey);
  else editorDrafts.set(form.draftKey,{fields,attachment:form.attachment,originalDraft:form.originalDraft});
}
function forgetEditor(){
  const form=modal.querySelector('form');
  if(!form?.draftKey)return;
  editorDrafts.delete(form.draftKey);
  delete form.draftKey;
}
function resumeEditor(form,schedule){
  const kind=form.dataset.kind||form.id;
  if(!['task','taskEdit','shift','schedule-form'].includes(kind))return;
  const initial=new FormData(form);
  const {chat,job,quote,id}=form.dataset;
  form.draftKey=JSON.stringify([currentMember().id,kind,id,job,quote,chat||initial.get('chat'),initial.getAll('messageIds')]);
  form.initialFields=JSON.stringify([...initial]);
  const draft=editorDrafts.get(form.draftKey);
  if(schedule){
    form.attachment=schedule.file;
    form.originalDraft=schedule.originalDraft;
    // A different file means a new message, even when the filename matches.
    if(draft && draft.attachment!==schedule.file){
      editorDrafts.delete(form.draftKey);
      return;
    }
    if(draft)form.originalDraft=draft.originalDraft;
  }
  if(!draft)return;
  const saved=draft.fields;
  for(const control of form.elements){
    const name=control.name;
    if(!name||name==='messageIds'||name==='setId')continue;
    if(control.type==='checkbox')control.checked=saved.has(name);
    else if(saved.has(name)){
      const value=saved.get(name);
      if(control.tagName==='SELECT'&&![...control.options].some(o=>o.value===value)){
        control.selectedIndex=-1;
        control.required=true;
      }else control.value=value;
    }
  }
  const picker=form.querySelector('#task-msg-picker');
  if(picker){
    const cid=form.elements.namedItem('chat').value;
    const setId=chatSetExists(cid,saved.get('setId'))?saved.get('setId'):'';
    picker.outerHTML=taskMessagePicker(cid,saved.getAll('messageIds'),setId);
  }
  const hint=document.createElement('small');
  hint.className='draft-restored';
  hint.setAttribute('role','status');
  hint.textContent=uiT('Draft restored · Cancel to discard','Draf dipulihkan · Batal untuk membuang');
  form.querySelector('.editor-fields').prepend(hint);
}
function chatSetExists(cid,id){
  return id&&chat(cid)?.messageSets?.some(s=>s.id===id);
}
function undockEditor(){
  if(!modal.classList.contains('work-editor'))return;
  modal.classList.remove('work-editor','inspector');
  document.body.append(modal);
  attachPaneResizers();
}
function closeModal(){
  rememberEditor();
  const wasMedia=modal.classList.contains('media-dialog');
  modal.classList.remove('media-dialog');
  delete modal.dataset.palette;
  if(modal.open)modal.close();
  undockEditor();
  modal.innerHTML='';
  U.modal=null;
  if(wasMedia&&window.location?.hash?.startsWith('#media/')){
    const c=active();
    if(c)updateJumpLocation(c);
    else window.history?.replaceState(null,'',window.location.pathname+window.location.search);
  }
}
function showModal(title,html,variant='',schedule=null){
  rememberEditor();
  if(!modal.open&&document.activeElement&&document.activeElement!==document.body){
    previousFocus=document.activeElement;
  }
  modal.classList.remove('media-dialog');
  delete modal.dataset.palette;
  modal.innerHTML=`<div class="modal-head"><h2 id="dialog-title">${E(title)}</h2>${iconBtn('x','Tutup dialog','close')}</div><div class="modal-body">${html}</div>`;
  const editor=modal.querySelector('[data-kind="task"],[data-kind="taskEdit"],[data-kind="shift"],[data-kind="transferReview"],#schedule-form,[data-kind="collectionMessages"],#pick-name');
  modal.classList.toggle('notifications-dialog',variant==='notifications-dialog');
  if(modal.open && Boolean(editor)!==modal.classList.contains('work-editor')){
    modal.close();
    undockEditor();
  }
  modal.setAttribute('aria-labelledby','dialog-title');
  if(editor){
    modal.classList.add('work-editor','inspector');
    const content=document.createElement('div');
    content.className='editor-fields';
    const footer=editor.querySelector('.formfoot');
    for(const node of [...editor.childNodes])if(node!==footer)content.append(node);
    editor.prepend(content);
    resumeEditor(editor,schedule);
    $('.panes').append(modal);
    if(!modal.open)modal.show();
    attachPaneResizers();
    content.querySelector('input:not([type=hidden]),textarea,select')?.focus({preventScroll:true});
  }else{
    // The fields scroll independently from the heading and submit actions.
    const card=modal.querySelector('form[data-kind="card"]');
    if(card){
      const body=card.parentElement;
      card.prepend(...[...body.children].filter(node=>node!==card&&!node.matches('.dialog-acts')));
      card.querySelector('.formfoot').before(body.querySelector('.dialog-acts'));
    }
    const form=modal.querySelector('.modal-body > form:only-child');
    const footer=form?.querySelector(':scope > .formfoot');
    if(footer){
      const fields=document.createElement('div');
      fields.className='dialog-fields';
      for(const node of [...form.childNodes])if(node!==footer)fields.append(node);
      form.prepend(fields);
    }
    if(!modal.open)modal.showModal();
  }
  modal.scrollTop=0;
  const bodyEl=modal.querySelector('.modal-body');if(bodyEl)bodyEl.scrollTop=0;
}
function choice(ic,label,a,id='',desc='',chosen=false,cls=''){
  return UI.pickerRow({leading:I(ic,17),title:label,subtitle:desc,selected:chosen,attrs:action(a,id),cls});
}
function field(label,name,val='',type='text',required=true){return `<label class="field">${E(label)}${type==='area'?`<textarea name="${name}" ${required?'required':''}>${E(val)}</textarea>`:`<input type="${type}" name="${name}" value="${E(val)}" ${required?'required':''}>`}</label>`}
function selField(label,name,items,val){return `<label class="field">${E(label)}<select name="${name}">${items.map(x=>Array.isArray(x)?opt(x[0],x[1],val):opt(x,x,val)).join('')}</select></label>`}
function form(kind,fields,label='Simpan',id='',inline=false){
  const cancel=inline
    ? `<button type="button" class="btn secondary" ${wbAct('closeCreator')}>${uiT('Cancel','Batal')}</button>`
    : btn('','Batal','close');
  return `<form id="${inline?'creation-form':'workspace-form'}" data-kind="${kind}" data-id="${E(id)}">${fields}<div class="formfoot">${cancel}<button class="btn primary" type="submit">${E(label)}</button></div></form>`;
}
function formError(formNode,message){
  if(formNode.id!=='creation-form'){modalError(message);return;}
  let alert=formNode.querySelector('.form-error');
  if(!alert){
    alert=document.createElement('p');
    alert.className='form-error';
    alert.setAttribute('role','alert');
    formNode.prepend(alert);
  }
  alert.textContent=message;
  alert.scrollIntoView({block:'nearest'});
}
const chatChoices=()=>D.chats.map(c=>[c.id,`${account(c.acc).name} · ${c.name}`]);
function taskMessagePicker(cid,selectedIds=[],activeSetId=''){
  const c=chat(cid);
  if(!c)return '<div id="task-msg-picker" class="task-msg-picker" hidden><input type="hidden" name="setId" value=""></div>';
  const msgs=visibleMessages(c).filter(m=>!m.revoked);
  if(!msgs.length)return '<div id="task-msg-picker" class="task-msg-picker" hidden><input type="hidden" name="setId" value=""></div>';
  const picked=new Set(selectedIds||[]);
  const sets=(c.messageSets||[]).map(s=>({s,members:typeof setMembers==='function'?setMembers(c,s):[]})).filter(x=>x.members.length);
  const groupChips=sets.length?`<div class="task-group-bar"><span class="task-group-label">${I('folder',12)}${uiT('From group:','Dari kelompok:')}</span>${sets.map(({s,members})=>`<button type="button" class="task-group-chip ${activeSetId===s.id?'is-active':''}" data-task-group="${E(s.id)}" data-group-ids="${E(members.map(m=>m.id).join(','))}" data-group-name="${E(s.name)}">${I('folder',12)}<span>${E(s.name)}</span><em>${members.length}</em></button>`).join('')}</div>`:'';
  const list=msgs.reverse().map(m=>{
    const sender=m.kind==='out'?(m.by||uiT('Team','Tim')):(m.sender||c.name);
    const body=(m.text||m.file?.name||uiT('Attachment','Lampiran')).slice(0,110);
    const file=can(c,'media')&&m.file;
    return `<label class="task-msg-opt" data-file="${E(file?.name||'')}" data-body="${E(m.text)}"><input type="checkbox" name="messageIds" value="${E(m.id)}" ${picked.has(m.id)?'checked':''}>${sourceThumbnail(c,m)}<span><b>${E(sender)} · ${E(m.time||'')}</b><small>${E(body)}</small></span></label>`;
  }).join('');
  return `<div id="task-msg-picker" class="task-msg-picker" data-cid="${E(c.id)}">
    <input type="hidden" name="setId" value="${E(activeSetId||'')}">
    <div class="task-msg-head"><span>${I('message-square-text',13)}${uiT('Linked messages (optional)','Pesan terkait (opsional)')}</span><span class="task-msg-count">${picked.size?uiT(`${picked.size} selected`,`${picked.size} dipilih`):uiT('None','Belum dipilih')}</span>${picked.size?`<button type="button" class="smalllink" data-task-clear-msgs="1">${uiT('Clear','Bersihkan')}</button>`:''}</div>
    ${groupChips}
    <div class="source-filter">
      <input type="search" aria-label="${uiT('Search messages and files','Cari pesan dan berkas')}" placeholder="${uiT('Search messages and files','Cari pesan dan berkas')}">
      <button type="button" aria-pressed="false">${I('paperclip',14)}${uiT('Files','Berkas')}</button>
    </div>
    <div class="casechecks task-msg-list">${list}</div>
    <small class="source-none" hidden>${uiT('No matching messages','Tidak ada pesan yang cocok')}</small>
  </div>`;
}
function filterTaskSources(picker){
  const q=picker.querySelector('input[type=search]').value.trim().toLowerCase();
  const files=picker.querySelector('.source-filter button').getAttribute('aria-pressed')==='true';
  let matches=0;
  for(const row of picker.querySelectorAll('.task-msg-opt')){
    row.hidden=(files&&!row.dataset.file)||![row.dataset.body,row.dataset.file,row.textContent].some(s=>s.toLowerCase().includes(q));
    if(!row.hidden)matches++;
  }
  picker.querySelector('.task-msg-list').hidden=!matches;
  picker.querySelector('.source-none').hidden=!!matches;
}
modal.addEventListener('input',e=>{
  if(e.target.matches('.source-filter input'))filterTaskSources(e.target.closest('.task-msg-picker'));
});
modal.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target.matches('.source-filter input'))e.preventDefault();
});
modal.addEventListener('click',e=>{
  const b=e.target.closest('.source-filter button');
  if(!b)return;
  b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));
  filterTaskSources(b.closest('.task-msg-picker'));
});
function addTask(id,presetText='',opts={}){
  const members=staffList().filter(s=>s!=='Belum ditugaskan');
  const linkedId=id||'';
  const messageIds=Array.isArray(opts?.messageIds)?opts.messageIds:[];
  const setId=opts?.setId||'';
  showModal('Buat tugas atau janji',form('task',
    field('Pekerjaan yang perlu dilakukan','text',presetText)+
    selField('Percakapan terkait','chat',[['','Tugas pribadi'],...chatChoices()],linkedId)+
    selField('Penanggung jawab','owner',members,members.includes(chat(linkedId)?.owner)?chat(linkedId).owner:currentAdmin())+
    field('Tenggat · WIB','due',localInput(Date.now()+3600000),'datetime-local')+
    taskMessagePicker(linkedId,messageIds,setId),
    'Buat tugas'));
}
function setupRule(id){const r=D.rules.find(x=>x.id===id)||{name:'',account:D.accounts[0].id,scope:'Chat pribadi',keyword:'',action:'Labeli Pengiriman',reply:''};showModal(id?'Ubah aturan':'Buat aturan',form('rule',field('Nama aturan','name',r.name)+selField('Akun','account',D.accounts.map(a=>[a.id,a.name]),r.account)+selField('Jenis chat','scope',['Chat pribadi','Grup'],r.scope)+field('Jika pesan memuat','keyword',r.keyword)+selField('Tindakan','effect',['Labeli Pengiriman','Buat tugas','Balas cepat'],r.action)+`<div id="rule-label" ${r.action==='Labeli Pengiriman'?'':'hidden'}>${field(uiT('Chat label','Label chat'),'label',r.label||'Pengiriman','text',false)}</div><div id="rule-reply" ${r.action==='Balas cepat'?'':'hidden'}>${field('Teks balasan','reply',r.reply,'area',false)}</div>`,'Simpan aturan',id))}
const DEFAULT_EN_SNIPPETS={
  '/resi':'Hi {nama}, I am checking the shipping status for order {pesanan} and will update you as soon as the tracking number is confirmed.',
  '/alamat':'Hi {nama}, could you please confirm your full shipping address and postal code?',
  '/followup':'Hi {nama}, I am following up on our previous conversation. Please let me know if there is anything else we can help with.'
};
function fillText(c,s,key=''){
  const isEn=D.prefs.language!=='id';
  let text=s;
  if(isEn&&key&&DEFAULT_EN_SNIPPETS[key]&&s===baseData().snippets.find(x=>x.key===key)?.text){
    text=DEFAULT_EN_SNIPPETS[key];
  }
  const fallback=isEn?'your order':'yang dimaksud';
  return text.replaceAll('{nama}',c.name.split(' ')[0]).replaceAll('{pesanan}',c.order?'#'+c.order:fallback);
}
function aiAnswer(c,q,selected=''){
  const isEn=D.prefs.language!=='id';
  const last=visibleMessages(c).filter(m=>m.kind==='in'&&!m.revoked).at(-1);
  const text=selected||last?.text||(isEn?'No incoming messages yet.':'Belum ada pesan masuk.');
  const task=D.tasks.find(t=>t.chat===c.id&&!t.done);
  const order=c.order?'#'+c.order:(isEn?'the order mentioned':'yang disebut pelanggan');
  const asked=q.toLowerCase();
  if(/sop|panduan|retur|kebijakan|policy|return|guide/.test(asked)){
    const idx=/retur|tukar|return|exchange/.test(asked)?1:/shift|serah|handover/.test(asked)?2:0;
    const s=SOPS[idx];
    if(isEn){
      const enSops=[
        ['Shipment tracking','Match the order number and contact. Confirm tracking from Warehouse notes before sharing status. If unavailable, create a follow-up reminder.'],
        ['Returns & exchanges','Ask for the order number, reason, and item condition photo. Escalate to a supervisor for review before confirming approval.'],
        ['Shift handover','Record the latest action, blockers, and next steps. The incoming admin confirms takeover and reviews open deadlines.']
      ][idx];
      return enSops[1]+'\nSource: SOP '+enSops[0]+' · v1 (local demo).';
    }
    return s[1]+'\nSumber: SOP '+s[0]+' · versi 1.';
  }
  if(/balas|jawab|draf|reply|draft/.test(asked)){
    if(isEn){
      if(c.tag==='Pengiriman'||/resi|paket|kirim|ship|track|parcel/.test(text.toLowerCase()))return `Hi ${c.name.split(' ')[0]}, I'm checking the shipment for order ${order} with our Warehouse team. I'll update you right away once tracking is confirmed.`;
      if(c.group)return `Thanks for the update. Noted—I'll confirm the follow-up with the team.`;
      return `Hi ${c.name.split(' ')[0]}, thanks for reaching out! I'm checking on your ${englishLabel(c.tag).toLowerCase()} inquiry and will get back to you shortly.`;
    }
    if(c.tag==='Pengiriman'||/resi|paket|kirim/.test(text.toLowerCase()))return `Baik, Kak ${c.name.split(' ')[0]}. Saya bantu cek pengiriman pesanan ${order} ke tim Gudang. Saya kabari lagi setelah resinya terkonfirmasi, ya.`;
    if(c.group)return `Terima kasih atas informasinya. Saya catat dan akan mengonfirmasi tindak lanjutnya ke tim.`;
    return `Baik, Kak ${c.name.split(' ')[0]}. Terima kasih informasinya. Saya bantu periksa ${c.tag.toLowerCase()} yang Kakak tanyakan dan akan kembali dengan kabar terbaru.`;
  }
  if(/tugas|tindak|berikut|janji|task|follow|next/.test(asked)){
    if(isEn)return task?`Follow-up for ${c.name}: ${task.text}. Owner: ${task.owner}. Due: ${formatDate(task.due)} WIB.`:`No open tasks for ${c.name}. Confirm what is needed from the latest message, then assign an owner and due date.`;
    return task?`Tindak lanjut untuk ${c.name}: ${task.text}. Pemilik: ${task.owner}. Tenggat: ${formatDate(task.due)} WIB.`:`Belum ada tugas terbuka untuk ${c.name}. Konfirmasi kebutuhan pada pesan terakhir lalu tentukan pemilik dan tenggat.`;
  }
  if(selected){
    if(isEn)return `Selected quote: “${text}”\nContext: ${c.name}, ${account(c.acc).name}${c.order?', order #'+c.order:''}. ${task?'Next follow-up: '+task.text+'.':'No open follow-up task.'}`;
    return `Kutipan yang dipilih: “${text}”\nKonteks: ${c.name}, akun ${account(c.acc).name}${c.order?', pesanan #'+c.order:''}. ${task?'Tindak lanjut: '+task.text+'.':'Belum ada tindak lanjut terbuka.'}`;
  }
  if(isEn)return `${c.name} via ${account(c.acc).name} (${englishLabel(c.tag).toLowerCase()}). Latest message: “${text}”\nStatus: ${englishLabel(c.status)}. ${task?'Next action: '+task.text+'.':'No open tasks yet.'}`;
  return `${c.name} melalui ${account(c.acc).name} membahas ${c.tag.toLowerCase()}. Pesan terakhir pelanggan: “${text}”\nStatus: ${c.status}. ${task?'Tindakan berikutnya: '+task.text+'.':'Belum ada tugas terbuka.'}`;
}
function aiSheet(c,question,selected=''){if(!c)return;if(c.aiMode==='Mati'){showModal('AI untuk chat ini dinonaktifkan',`<p>Aktifkan mode Bantu admin pada percakapan ${E(c.name)} untuk menggunakan konteksnya.</p>${btn('settings-2','Atur mode AI','aiMode',c.id)}`);return}const answer=aiAnswer(c,question,selected);U.modal={answer,cid:c.id};showModal(question,`<small>${I('sparkles',14)} Simulasi AI · ${E(account(c.acc).name)} · ${E(c.name)}</small><div class="quote-box">${E(answer)}</div>${selected?form('askSelection',field('Pertanyaan tentang kutipan','question'),'Tanya',c.id):''}<div class="dialog-acts">${btn('pen-line','Gunakan sebagai draf','useAnswer',c.id,'primary')}${btn('calendar-check-2','Buat tugas','addTask',c.id)}</div>`)}
function boardCard(c){if(!c)return;const ck=U.page==='boards'&&U.board==='Kontak'||U.page==='contacts';showModal(c.name,`<div class="feature-head">${who(c,43)}<div>${accountTag(c.acc)}<small>${E(c.phone||'Grup operasional')}</small></div></div><p>${E(visibleMessages(c).length?quotedText(visibleMessages(c).at(-1)):'Percakapan baru')}</p>`+form('card',selField(ck?'Tahap kontak':'Status kasus','stage',ck?REL:STATUS,ck?c.rel:c.status)+selField('Penanggung jawab','owner',staffList(),c.owner),'Simpan perubahan',c.id)+`<div class="dialog-acts">${btn('message-circle','Buka percakapan','linkedChat',c.id)}${c.group?'':btn('pen-line','Ubah kontak','editContact',c.id)}${btn('trash-2','Hapus percakapan','deleteChat',c.id,'danger')}</div>`)}
function simulateForm(){
  if(!D.chats.length){showModal('Simulasi pesan masuk',empty('messages-square','Belum ada percakapan','Buat percakapan baru terlebih dahulu untuk menjalankan simulasi.')+`<div class="dialog-acts">${btn('square-pen','Percakapan baru','newChat','','primary')}</div>`);return}
  showModal('Simulasi pesan masuk',form('simulate',selField('Percakapan simulasi','chat',chatChoices(),active()?.id)+field('Isi pesan masuk','text','Kak, boleh cek resi pesanan saya?','area')+`<label class="field">Mode<select name="mode"><option value="preview">Pratinjau aturan saja</option><option value="apply">Tambahkan pesan ke inbox demo</option></select></label><small>Balasan cepat memerlukan mode Otomatis pada chat terpilih.</small>`,'Jalankan simulasi'));
}
function previewRule(c,text){return D.rules.filter(r=>r.on&&r.account===c.acc&&r.scope===(c.group?'Grup':'Chat pribadi')&&text.toLowerCase().includes(r.keyword.toLowerCase()))}
modal.addEventListener('input',clearModalError);
modal.addEventListener('change',e=>{
  clearModalError();
  const formEl=e.target.closest('#workspace-form');
  if(!formEl||!['task','taskEdit'].includes(formEl.dataset.kind))return;
  if(e.target.name==='chat'){
    const old=$('#task-msg-picker');
    if(old)old.outerHTML=taskMessagePicker(e.target.value,[],'');
    return;
  }
  if(e.target.name==='messageIds'){
    const picker=$('#task-msg-picker');if(!picker)return;
    const count=picker.querySelectorAll('input[name="messageIds"]:checked').length;
    const badge=picker.querySelector('.task-msg-count');
    if(badge)badge.textContent=count?uiT(`${count} selected`,`${count} dipilih`):uiT('None','Belum dipilih');
    const clearBtn=picker.querySelector('[data-task-clear-msgs]');
    if(count&&!clearBtn){
      picker.querySelector('.task-msg-head')?.insertAdjacentHTML('beforeend',`<button type="button" class="smalllink" data-task-clear-msgs="1">${uiT('Clear','Bersihkan')}</button>`);
    }else if(!count&&clearBtn){clearBtn.remove();}
    const setInp=picker.querySelector('input[name="setId"]');
    if(setInp)setInp.value='';
    picker.querySelectorAll('.task-group-chip.is-active').forEach(b=>b.classList.remove('is-active'));
  }
});
modal.addEventListener('click',e=>{
  const chip=e.target.closest('[data-task-group]');
  if(chip){
    const picker=$('#task-msg-picker');if(!picker)return;
    const ids=new Set((chip.dataset.groupIds||'').split(',').filter(Boolean));
    const wasActive=chip.classList.contains('is-active');
    picker.querySelectorAll('.task-group-chip').forEach(b=>b.classList.remove('is-active'));
    picker.querySelectorAll('input[name="messageIds"]').forEach(cb=>{
      if(wasActive)cb.checked=false;
      else if(ids.has(cb.value))cb.checked=true;
    });
    const setInp=picker.querySelector('input[name="setId"]');
    if(!wasActive){
      chip.classList.add('is-active');
      if(setInp)setInp.value=chip.dataset.taskGroup||'';
      const titleInp=modal.querySelector('#workspace-form [name="text"]');
      if(titleInp&&!titleInp.value.trim())titleInp.value=chip.dataset.groupName||'';
    }else if(setInp){setInp.value='';}
    const count=picker.querySelectorAll('input[name="messageIds"]:checked').length;
    const badge=picker.querySelector('.task-msg-count');
    if(badge)badge.textContent=count?uiT(`${count} selected`,`${count} dipilih`):uiT('None','Belum dipilih');
    const clearBtn=picker.querySelector('[data-task-clear-msgs]');
    if(count&&!clearBtn)picker.querySelector('.task-msg-head')?.insertAdjacentHTML('beforeend',`<button type="button" class="smalllink" data-task-clear-msgs="1">${uiT('Clear','Bersihkan')}</button>`);
    else if(!count&&clearBtn)clearBtn.remove();
    return;
  }
  if(e.target.closest('[data-task-clear-msgs]')){
    const picker=$('#task-msg-picker');if(!picker)return;
    picker.querySelectorAll('input[name="messageIds"]').forEach(cb=>cb.checked=false);
    picker.querySelectorAll('.task-group-chip.is-active').forEach(b=>b.classList.remove('is-active'));
    const setInp=picker.querySelector('input[name="setId"]');if(setInp)setInp.value='';
    const badge=picker.querySelector('.task-msg-count');if(badge)badge.textContent=uiT('None','Belum dipilih');
    e.target.closest('[data-task-clear-msgs]')?.remove();
  }
});

