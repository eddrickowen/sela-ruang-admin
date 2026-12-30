// Lists contain whole source chats and/or references to individual messages.
// Resolve references on demand so edits and disappearing messages stay in sync.
const timeline={list:'',query:'',kind:'all',day:'',limit:40};
function resetTimeline(id){
  Object.assign(timeline,{list:id,query:'',kind:'all',day:'',limit:40});
}
function openTimeline(id){
  collectionState.focused=id;
  collectionState.memberSearch='';
  resetTimeline(id);
  go('lists');
}

function saveMessagesDialog(c,ids){
  if(!requireEditor())return;
  const selected=visibleMessages(c).filter(m=>!m.revoked&&ids.has(m.id));
  if(!selected.length){notify(uiT('Select at least one message','Pilih minimal satu pesan'));return}
  const label=uiT('Save to list','Simpan ke daftar');
  const newLabel=uiT('New list','Daftar baru');
  const fields=selField(uiT('Destination','Tujuan'),'list',[['',newLabel],...D.collections.map(l=>[l.id,l.name])],'')+
    '<div id="new-list-name">'+field(uiT('List name','Nama daftar'),'name')+'</div>'+
    selectionPreview(c,ids)+
    '<p class="dialog-copy">'+uiT('Only selected messages will be saved. Nothing is forwarded.','Hanya pesan terpilih yang disimpan. Tidak ada pesan yang diteruskan.')+'</p>';
  showModal(label,form('collectionMessages',fields,label,c.id));
}
document.addEventListener('change',e=>{
  if(!e.target.matches('[data-kind="collectionMessages"] [name=list]'))return;
  const box=$('#new-list-name');
  box.hidden=!!e.target.value;
  box.querySelector('input').disabled=box.hidden;
});
function saveListMessages(formNode,data){
  const c=chat(formNode.dataset.id);
  if(!c||!requireEditor())return;
  const ids=new Set(new FormData(formNode).getAll('mid'));
  const msgs=visibleMessages(c).filter(m=>ids.has(m.id)&&!m.revoked);
  if(!msgs.length){modalError(uiT('Messages unavailable','Pesan tidak tersedia'));return}
  let list=savedList(data.list);
  if(!list){
    if(data.list||!data.name||D.collections.some(l=>l.name.toLowerCase()===data.name.toLowerCase())){
      modalError(uiT('Choose a unique list name','Pilih nama daftar yang unik'));return;
    }
    list={id:makeId(),name:data.name,color:'green',createdAt:Date.now(),members:[]};
    D.collections.unshift(list);
  }
  list.saved??=[];
  const existing=new Set(list.saved.filter(r=>r.chat===c.id).map(r=>r.mid));
  for(const m of msgs)if(!existing.has(m.id))list.saved.push({chat:c.id,mid:m.id});
  list.updatedAt=Date.now();
  picking=null;
  collectionState.focused=list.id;
  resetTimeline(list.id);
  done(uiT('Saved to ','Disimpan ke ')+list.name);
}

function listEvents(list){
  const sources=new Set(list.members), saved=new Map(), rows=[];
  for(const ref of list.saved||[]){
    if(!saved.has(ref.chat))saved.set(ref.chat,new Set());
    saved.get(ref.chat).add(ref.mid);
  }
  const includedByChat=new Map();
  for(const c of D.chats){
    if(!sources.has(c.id)&&!saved.has(c.id))continue;
    const included=new Set(), media=can(c,'media');
    includedByChat.set(c.id,included);
    for(const m of visibleMessages(c)){
      if(m.revoked)continue;
      const manual=saved.get(c.id)?.has(m.id);
      if(!manual&&(!sources.has(c.id)||!matchGroup(media?m:{...m,file:null},list.rule||{})))continue;
      included.add(m.id);
      const file=media?m.file:null;
      rows.push({c,m,manual,file,day:dayKey(m),time:stamp(m)||0});
    }
  }
  for(const t of D.tasks){
    const linked=taskEvidence(t).find(ref=>includedByChat.get(ref.chat)?.has(ref.mid));
    const c=chat(t.chat)||chat(linked?.chat);
    if(!c||(!linked&&(!sources.has(c.id)||list.rule?.word||list.rule?.kind)))continue;
    const time=Date.parse(t.due+'+07:00');
    rows.push({c,t,day:Number.isFinite(time)?t.due.slice(0,10):'',time:time||0});
  }
  return rows.sort((a,b)=>b.time-a.time);
}
function eventCard({c,m,t,manual,file},viewer){
  const via=m?.fromAcc&&D.accounts.find(a=>a.id===m.fromAcc);
  const source=E(account(c.acc).name)+' · '+E(c.name)+(via?' · via '+E(via.name):'');
  if(t)return `<button type="button" class="feed-card feed-task" ${action('taskView',t.id)}>
    <small>${I('calendar-check-2',14)} ${source} · ${t.done?uiT('Done','Selesai'):uiT('Due','Tenggat')} ${E(t.due.slice(11,16))} WIB</small>
    <b>${E(t.text)}</b><small>${E(t.owner)}</small></button>`;
  const src=file&&attachmentSource(file);
  const photo=src?.type.startsWith('image/');
  return `<article class="feed-card" data-cid="${E(c.id)}" data-mid="${E(m.id)}">
    <small>${source} · ${E(m.kind==='out'?(m.by||uiT('Team','Tim')):(m.sender||uiT('Incoming','Masuk')))} · ${E(m.time)} WIB</small>
    ${file?`<button class="feed-file" type="button" data-feed="preview" ${src?'':'disabled'}>${photo?`<img src="${E(src.src)}" alt="${E(file.name)}" loading="lazy">`:I('paperclip',14)}${E(file.name)}</button>`:''}
    <p>${E(m.text||m.share?.label||'')}</p>
    <div class="tools-line"><button type="button" data-feed="source">${I('message-circle',14)} ${uiT('Go to message','Ke pesan')}</button>
    ${viewer?'':`<button type="button" data-feed="task">${I('plus',13)} ${uiT('Task','Tugas')}</button>
    ${manual?`<button type="button" data-feed="remove">${uiT('Unsave','Batal simpan')}</button>`:''}`}</div>
  </article>`;
}
function filteredEvents(list){
  const terms=timeline.query.trim().toLowerCase().split(/\s+/);
  return listEvents(list).filter(({c,m,t,file,day,manual})=>{
    if(timeline.day&&day!==timeline.day)return false;
    if(timeline.kind==='images'&&!file?.type.startsWith('image/'))return false;
    if(timeline.kind==='files'&&!file)return false;
    if(timeline.kind==='tasks'&&!t)return false;
    if(timeline.kind==='saved'&&!manual)return false;
    const haystack=[c.name,c.order,account(c.acc).name,m?.fromAcc&&D.accounts.find(a=>a.id===m.fromAcc)?.name,m?.by,m?.sender,m?.text,m?.share?.label,file?.name,t?.text,t?.owner,day].join(' ').toLowerCase();
    return terms.every(term=>haystack.includes(term));
  });
}
function feedResults(list){
  const rows=filteredEvents(list);
  const saved=rows.filter(row=>row.manual).length;
  const total=(list.saved||[]).filter(evidenceMessage).length;
  const actions=total&&!isViewer()?`<div class="feed-task-actions">
    <button type="button" class="btn secondary" data-feed="taskFromSaved">${I('circle-plus',15)}
      ${uiT(`Task with all saved messages (${total})`,`Tugas dari semua pesan tersimpan (${total})`)}
    </button>
    ${saved&&saved<total?`<button type="button" class="btn secondary" data-feed="taskFromFiltered">${uiT(`Use filtered saved messages (${saved})`,`Gunakan hasil tersimpan (${saved})`)}</button>`:''}
  </div>`:'';
  if(!rows.length)return actions+empty('folder',uiT('No matching items','Tidak ada hasil'),uiT('Add source chats, save messages from a chat, or adjust your filters.','Tambahkan chat sumber, simpan pesan dari chat, atau ubah filter.'));
  const counts=new Map();
  for(const row of rows)counts.set(row.day,(counts.get(row.day)||0)+1);
  const viewer=isViewer();
  let prior=null;
  return actions+rows.slice(0,timeline.limit).map(row=>{
    const date=prior===row.day?'':'<h3>'+E(row.day?dayLabel(row.day):uiT('Undated','Tanpa tanggal'))+' ('+counts.get(row.day)+')'+'</h3>';
    prior=row.day;
    return date+eventCard(row,viewer);
  }).join('')+(rows.length>timeline.limit?`<button class="btn secondary" data-feed="more">${uiT('Show more','Lihat lainnya')}</button>`:'');
}
function listTimeline(list){
  if(timeline.list!==list.id)resetTimeline(list.id);
  const missing=(list.saved||[]).filter(ref=>{
    const source=chat(ref.chat);
    return !source||!selectedMessage(source,ref.mid);
  }).length;
  const search=uiT('Search messages, files, tasks…','Cari pesan, berkas, tugas…');
  const kinds=[['all',uiT('All items','Semua item')],['saved',uiT('Saved manually','Disimpan manual')],['images',uiT('Images','Gambar')],['files',uiT('Attachments','Lampiran')],['tasks',uiT('Tasks','Tugas')]];
  return `<section class="feed"><div class="feed-bar">
    <label class="searchfield compact">${I('search',15)}<input type="search" id="feed-search" aria-label="${search}" placeholder="${search}" value="${E(timeline.query)}"></label>
    <select class="select" id="feed-kind" aria-label="${uiT('Item type','Jenis item')}">${kinds.map(([key,label])=>opt(key,label,timeline.kind)).join('')}</select>
    <input class="select" type="date" id="feed-day" value="${E(timeline.day)}" aria-label="${uiT('Day in WIB','Tanggal WIB')}">
    <button class="smalllink" data-feed="clear">${uiT('Reset','Atur ulang')}</button></div>
    ${missing?`<p class="missing-source">${I('circle-alert',16)} ${uiT(`Unavailable or hidden saved messages (${missing})`,`Pesan tersimpan yang tidak tersedia atau tersembunyi (${missing})`)}</p>`:''}
    <div id="feed-results">${feedResults(list)}</div></section>`;
}
function updateFeed(){
  const list=savedList(timeline.list);
  if(list&&$('#feed-results'))$('#feed-results').innerHTML=feedResults(list);
}
document.addEventListener('input',e=>{
  if(e.target.id!=='feed-search')return;
  timeline.query=e.target.value;
  timeline.limit=40;
  updateFeed();
});
document.addEventListener('change',e=>{
  if(!['feed-kind','feed-day'].includes(e.target.id))return;
  timeline[e.target.id==='feed-kind'?'kind':'day']=e.target.value;
  timeline.limit=40;
  updateFeed();
});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-feed]');
  if(!b)return;
  const list=savedList(timeline.list),key=b.dataset.feed;
  if(!list)return;
  if(key==='clear'){resetTimeline(list.id);render();return}
  if(key==='more'){timeline.limit+=40;updateFeed();return}
  if(key==='taskFromSaved'||key==='taskFromFiltered'){
    const refs=key==='taskFromFiltered'
      ?filteredEvents(list).filter(r=>r.manual).map(r=>({chat:r.c.id,mid:r.m.id}))
      :(list.saved||[]).filter(evidenceMessage);
    if(!refs.length||!requireEditor())return;
    const sources=[...new Set(refs.map(ref=>ref.chat))];
    addTask(sources.length===1?sources[0]:'',list.name,{evidence:refs,choosePrimary:sources.length>1});
    return;
  }
  const row=b.closest('[data-mid]'),c=chat(row.dataset.cid);
  const m=c&&selectedMessage(c,row.dataset.mid);
  if(!m||m.revoked){updateFeed();return}
  if(key==='source')navigateToChat(c.id,m.id);
  if(key==='preview'&&can(c,'media'))openMedia(c,m);
  if(key==='task'&&requireEditor())addTask(c.id,(m.text||m.file?.name||'').slice(0,160),{messageIds:[m.id]});
  if(key==='remove'&&requireEditor()){
    const before=list.saved;
    list.saved=before.filter(r=>r.chat!==c.id||r.mid!==m.id);
    refresh(uiT('Removed from saved messages','Dihapus dari pesan tersimpan'),()=>{list.saved=before});
  }
});
