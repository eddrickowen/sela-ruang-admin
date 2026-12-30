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
  form.draftKey=JSON.stringify([currentMember().id,kind,id,job,quote,chat||initial.get('chat'),initial.get('evidence'),initial.get('setId'),initial.get('setChat')]);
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
    if(!name||['messageIds','evidence','setId','setChat'].includes(name))continue;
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
    picker.outerHTML=taskMessagePicker(cid,readEvidence(saved.get('evidence')),
      {chat:saved.get('setChat'),id:saved.get('setId')});
  }
  const hint=document.createElement('small');
  hint.className='draft-restored';
  hint.setAttribute('role','status');
  hint.textContent=uiT('Draft restored · Cancel to discard','Draf dipulihkan · Batal untuk membuang');
  form.querySelector('.editor-fields').prepend(hint);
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
    const sources=editor.querySelector('#task-msg-picker');
    if(sources){updateEvidenceEditor(sources);filterTaskSources(sources)}
    updateDuePreview(editor);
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
function selField(label,name,items,val){
  const options=items.map(item=>{
    const [value,text,disabled]=Array.isArray(item)?item:[item,item,false];
    return `<option value="${E(value)}" ${value===val?'selected':''} ${disabled?'disabled':''}>${E(text)}</option>`;
  }).join('');
  return `<label class="field">${E(label)}<select name="${name}">${options}</select></label>`;
}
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
function readEvidence(value){
  try{
    const refs=JSON.parse(value||'[]');
    if(Array.isArray(refs))return refs.filter(r=>typeof r?.chat==='string'&&typeof r.mid==='string');
  }catch{/* A missing or invalid form value carries no references. */}
  return [];
}
function distinctEvidence(refs){
  return [...new Map(refs.map(ref=>[JSON.stringify([ref.chat,ref.mid]),ref])).values()];
}
function taskEvidence(task){
  return distinctEvidence([...(task.messageIds||[]).map(mid=>({chat:task.chat,mid})),...(task.evidence||[])]);
}
function taskGroup(task){
  const c=chat(task.setChat||task.chat);
  const group=task.setId&&c?.messageSets?.find(item=>item.id===task.setId);
  return group?{chat:c.id,id:group.id,name:group.name}:null;
}
function evidenceMessage(ref){
  const c=chat(ref.chat);
  return c&&selectedMessage(c,ref.mid);
}
function applyTaskEvidence(task,fields,data,previousRefs=[]){
  const refs=readEvidence(fields.get('evidence'));
  // Preserve references that an operator cannot see in the picker.
  const evidence=distinctEvidence([
    ...refs.filter(evidenceMessage),...previousRefs.filter(ref=>!evidenceMessage(ref))
  ]);
  const primary=evidence.filter(ref=>ref.chat===task.chat).map(ref=>ref.mid);
  const supporting=evidence.filter(ref=>ref.chat!==task.chat);
  if(primary.length)task.messageIds=primary;else delete task.messageIds;
  if(supporting.length)task.evidence=supporting;else delete task.evidence;
  const group=taskGroup({setChat:data.setChat,setId:data.setId,chat:task.chat});
  if(group){task.setId=group.id;task.setChat=group.chat}
  else{delete task.setId;delete task.setChat}
}
function taskSourceRows(c,refs){
  if(!c)return '';
  const picked=new Set(refs.filter(ref=>ref.chat===c.id).map(ref=>ref.mid));
  return visibleMessages(c).filter(m=>!m.revoked).reverse().map(m=>{
    const sender=m.kind==='out'?(m.by||uiT('Team','Tim')):(m.sender||c.name);
    const file=can(c,'media')&&m.file;
    const meta=sender+' · '+(m.time||'');
    const title=file?.name||meta;
    const summary=file?meta:m.text.slice(0,110);
    return `<label class="task-msg-opt" data-file="${E(file?.name||'')}" data-body="${E(m.text)}"><input type="checkbox" name="messageIds" value="${E(m.id)}" ${picked.has(m.id)?'checked':''}>${sourceThumbnail(c,m)}<span><b>${E(title)}</b><small>${E(summary)}</small></span></label>`;
  }).join('');
}
function taskMessagePicker(cid,refs=[],group=null,browse=cid){
  const c=chat(browse)||chat(cid)||D.chats[0];
  const linkedGroup=group?.id?taskGroup({setId:group.id,setChat:group.chat,chat:cid}):null;
  const links=linkedGroup?`<div class="task-linked-group"><span>${I('folder',14)} ${E(linkedGroup.name)}</span>
    <button type="button" class="smalllink" data-unlink-group>${uiT('Unlink group','Lepas kelompok')}</button></div>`:'';
  const sets=(c?.messageSets||[]).map(s=>({s,members:setMembers(c,s)})).filter(x=>x.members.length);
  const groupChips=sets.length?`<div class="task-group-bar"><span class="task-group-label">${uiT('Add from group','Tambah dari kelompok')}</span>${sets.map(({s,members})=>`<button type="button" class="task-group-chip" data-task-group="${E(s.id)}" aria-pressed="${linkedGroup?.id===s.id&&linkedGroup.chat===c.id}">${I('folder',12)}<span>${E(s.name)}</span><em>${members.length}</em></button>`).join('')}</div>`:'';
  return `<div id="task-msg-picker" class="task-msg-picker" data-cid="${E(c?.id||'')}" ${c?'':'hidden'}>
    <input type="hidden" name="setId" value="${E(linkedGroup?.id||'')}">
    <input type="hidden" name="setChat" value="${E(linkedGroup?.chat||'')}">
    <input type="hidden" name="evidence" value="${E(JSON.stringify(refs))}">
    <div class="task-msg-head"><span>${I('paperclip',15)}${uiT('Linked evidence','Bukti terkait')}</span><span class="task-msg-count" role="status"></span>
      <button type="button" class="smalllink" data-task-clear-msgs ${refs.some(evidenceMessage)?'':'hidden'}>${uiT('Clear selection','Hapus pilihan')}</button>
    </div>
    ${links}
    <div class="task-evidence-contexts"></div>
    <label class="field task-source-choice">${uiT('Browse messages from','Cari pesan dari')}
      <select id="task-evidence-chat">${chatChoices().map(([id,label])=>opt(id,label,c?.id)).join('')}</select>
    </label>
    ${groupChips}
    <div class="source-filter">
      <input type="search" aria-label="${uiT('Search messages and files','Cari pesan dan berkas')}" placeholder="${uiT('Search messages and files','Cari pesan dan berkas')}">
      <button type="button" aria-pressed="false">${I('paperclip',14)}${uiT('Files','Berkas')}</button>
    </div>
    <div class="casechecks task-msg-list">${taskSourceRows(c,refs)}</div>
    <small class="source-none" hidden>${uiT('No matching messages','Tidak ada pesan yang cocok')}</small>
  </div>`;
}
function pickerRefs(picker){
  return readEvidence(picker.querySelector('[name=evidence]').value);
}
function updateEvidenceEditor(picker,refs=pickerRefs(picker)){
  const count=refs.length;
  const sources=new Set(refs.map(ref=>ref.chat)).size;
  picker.querySelector('[name=evidence]').value=JSON.stringify(refs);
  picker.querySelector('.task-msg-count').textContent=count?
    uiT(`${count} selected · ${sources} ${sources===1?'chat':'chats'}`,`${count} dipilih · ${sources} chat`):
    uiT('None','Belum dipilih');
  picker.querySelector('[data-task-clear-msgs]').hidden=!refs.some(evidenceMessage);
  const contexts=picker.querySelector('.task-evidence-contexts');
  contexts.innerHTML=[...new Set(refs.map(ref=>ref.chat))]
    .map(chat).filter(c=>c&&c.id!==picker.dataset.cid).map(c=>
      `<button type="button" class="smalllink" data-browse-evidence="${E(c.id)}">
        ${I('chevron-right',13)} ${E(c.name)} · ${refs.filter(ref=>ref.chat===c.id).length}
      </button>`).join('');
}
function refreshEvidenceEditor(form,browse,refs,group){
  const current=form.querySelector('#task-msg-picker');
  current.outerHTML=taskMessagePicker(form.elements.namedItem('chat').value,refs,group,browse);
  const next=form.querySelector('#task-msg-picker');
  updateEvidenceEditor(next);
  filterTaskSources(next);
  return next;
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
function pickerGroup(picker){
  return {chat:picker.querySelector('[name=setChat]').value,id:picker.querySelector('[name=setId]').value};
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
function taskDueField(value){
  return field('Tenggat · WIB','due',value,'datetime-local')+
    '<small class="task-due-preview" data-due-preview></small>';
}
function updateDuePreview(form){
  const preview=form.querySelector('[data-due-preview]');
  const due=form.elements.namedItem('due')?.value;
  if(preview)preview.textContent=due?formatDate(due)+' WIB':'';
}
function addTask(id,presetText='',opts={}){
  const members=staffList().filter(s=>s!=='Belum ditugaskan');
  const linkedId=id||'';
  const refs=distinctEvidence([...(opts.messageIds||[]).map(mid=>({chat:linkedId,mid})),...(opts.evidence||[])]);
  const primary=opts.choosePrimary;
  const choices=primary?[
    ['',uiT('Choose which chat owns this task','Pilih chat pemilik tugas'),true],
    ...chatChoices().filter(([id])=>refs.some(ref=>ref.chat===id))
  ]:[['','Tugas pribadi'],...chatChoices()];
  showModal('Buat tugas atau janji',form('task',
    field('Pekerjaan yang perlu dilakukan','text',presetText)+
    selField(uiT('Primary conversation','Percakapan utama'),'chat',choices,linkedId)+
    (primary?`<small class="task-owner-hint">${uiT('Open work follows this chat during handover.','Tugas terbuka mengikuti chat ini saat serah terima.')}</small>`:'')+
    selField('Penanggung jawab','owner',primary?[['',uiT('Choose assignee','Pilih penanggung jawab'),true],...members]:members,
      primary?'':members.includes(chat(linkedId)?.owner)?chat(linkedId).owner:currentAdmin())+
    taskDueField(localInput(Date.now()+3600000))+
    taskMessagePicker(linkedId,refs,{chat:linkedId,id:opts.setId}),
    'Buat tugas'));
  if(primary){
    const f=$('#workspace-form'),{chat:source,owner}=f.elements;
    const saveButton=f.querySelector('[type=submit]');
    owner.required=source.required=true;
    function syncOwner(update){
      if(update){
        const suggested=chat(source.value)?.owner;
        owner.value=members.includes(suggested)?suggested:'';
      }
      owner.disabled=!source.value;
      saveButton.disabled=!source.value||!owner.value;
    }
    source.addEventListener('change',()=>syncOwner(true));
    owner.addEventListener('change',()=>syncOwner(false));
    syncOwner(false);
  }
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
function chatOwnerChoices(c){
  return staffList().map(name=>{
    const error=ownerChangeError(c,name);
    return [name,error?name+' · '+uiT('Unavailable','Tidak tersedia'):name,Boolean(error)];
  });
}
function boardCard(c){if(!c)return;const ck=U.page==='boards'&&U.board==='Kontak'||U.page==='contacts';showModal(c.name,`<div class="feature-head">${who(c,43)}<div>${accountTag(c.acc)}<small>${E(c.phone||'Grup operasional')}</small></div></div><p>${E(visibleMessages(c).length?quotedText(visibleMessages(c).at(-1)):'Percakapan baru')}</p>`+form('card',selField(ck?'Tahap kontak':'Status kasus','stage',ck?REL:STATUS,ck?c.rel:c.status)+selField('Penanggung jawab','owner',chatOwnerChoices(c),c.owner),'Simpan perubahan',c.id)+`<div class="dialog-acts">${btn('message-circle','Buka percakapan','linkedChat',c.id)}${c.group?'':btn('pen-line','Ubah kontak','editContact',c.id)}${btn('trash-2','Hapus percakapan','deleteChat',c.id,'danger')}</div>`)}
function simulateForm(){
  if(!D.chats.length){showModal('Simulasi pesan masuk',empty('messages-square','Belum ada percakapan','Buat percakapan baru terlebih dahulu untuk menjalankan simulasi.')+`<div class="dialog-acts">${btn('square-pen','Percakapan baru','newChat','','primary')}</div>`);return}
  showModal('Simulasi pesan masuk',form('simulate',selField('Percakapan simulasi','chat',chatChoices(),active()?.id)+field('Isi pesan masuk','text','Kak, boleh cek resi pesanan saya?','area')+`<label class="field">Mode<select name="mode"><option value="preview">Pratinjau aturan saja</option><option value="apply">Tambahkan pesan ke inbox demo</option></select></label><small>Balasan cepat memerlukan mode Otomatis pada chat terpilih.</small>`,'Jalankan simulasi'));
}
function previewRule(c,text){return D.rules.filter(r=>r.on&&r.account===c.acc&&r.scope===(c.group?'Grup':'Chat pribadi')&&text.toLowerCase().includes(r.keyword.toLowerCase()))}
modal.addEventListener('input',clearModalError);
modal.addEventListener('input',e=>{
  if(e.target.name==='due'&&e.target.form)updateDuePreview(e.target.form);
});
modal.addEventListener('change',e=>{
  clearModalError();
  const form=e.target.closest('#workspace-form');
  const picker=form?.querySelector('#task-msg-picker');
  if(!picker)return;
  const refs=pickerRefs(picker);
  if(e.target.name==='chat'||e.target.id==='task-evidence-chat'){
    const next=refreshEvidenceEditor(form,e.target.value,refs,pickerGroup(picker));
    if(e.target.id==='task-evidence-chat')next.querySelector('#task-evidence-chat').focus();
  }else if(e.target.name==='messageIds'){
    const ref={chat:picker.dataset.cid,mid:e.target.value};
    const updated=refs.filter(r=>r.chat!==ref.chat||r.mid!==ref.mid);
    if(e.target.checked)updated.push(ref);
    updateEvidenceEditor(picker,updated);
  }
});
modal.addEventListener('click',e=>{
  const b=e.target.closest('[data-task-group],[data-task-clear-msgs],[data-unlink-group],[data-browse-evidence]');
  const picker=b?.closest('#task-msg-picker');
  if(!picker)return;
  const form=b.form,c=chat(picker.dataset.cid);
  let refs=pickerRefs(picker),group=pickerGroup(picker);
  if(b.dataset.browseEvidence){
    refreshEvidenceEditor(form,b.dataset.browseEvidence,refs,group).querySelector('#task-evidence-chat').focus();
    return;
  }
  if(b.hasAttribute('data-task-clear-msgs')){
    refs=refs.filter(ref=>!evidenceMessage(ref));
  }else if(b.hasAttribute('data-unlink-group')){
    group=null;
  }else{
    const set=c?.messageSets?.find(item=>item.id===b.dataset.taskGroup);
    if(!set)return;
    group={chat:c.id,id:set.id};
    refs=distinctEvidence([...refs,...setMembers(c,set).map(m=>({chat:c.id,mid:m.id}))]);
    const title=form.elements.namedItem('text');
    if(!title.value.trim())title.value=set.name;
  }
  const next=refreshEvidenceEditor(form,c?.id,refs,group);
  const sameChip=[...next.querySelectorAll('[data-task-group]')].find(el=>el.dataset.taskGroup===b.dataset.taskGroup);
  (sameChip||next.querySelector('#task-evidence-chat')).focus();
});

