const LIST_COLORS={green:['Hijau','var(--fern)'],blue:['Biru','var(--blue)'],amber:['Kuning','var(--amber)'],rose:['Merah muda','var(--rose)'],slate:['Abu-abu','var(--muted)']};
const GROUPABLE_NAV=['inbox','contacts','lists'];
const collectionState={select:false,ids:new Set(),focused:'',filter:'',memberSearch:''};

function loadCollections(){
  if(Array.isArray(D.collections))return;
  D.collections=[
    {id:'shipping',name:'Pengiriman',color:'green',members:['c0','c1','c4']},
    {id:'follow-up',name:'Tindak lanjut',color:'amber',members:['c0','c3','c6']}
  ];
}
function savedList(id){return D.collections.find(list=>list.id===id)}
function listChatIds(list){
  if(!list)return null;
  const ids=new Set(list.members);
  for(const ref of list.saved||[]){
    if(ids.has(ref.chat))continue;
    const c=chat(ref.chat);
    if(c&&selectedMessage(c,ref.mid))ids.add(c.id);
  }
  return [...ids];
}
function setListMembers(list,ids){
  const now=Date.now(),prior=new Set(list.members),times=list.memberSavedAt||{};
  list.members=[...new Set(ids)];
  list.memberSavedAt=Object.fromEntries(list.members.filter(id=>!prior.has(id)||times[id]).map(id=>[id,prior.has(id)?times[id]:now]));
  list.updatedAt=now;
}
function listChats(list){return list.members.map(chat).filter(Boolean)}
function listCounts(list){
  const sources=list.members.length, saved=list.saved?.length||0;
  return uiT(`${sources} automatic ${sources===1?'source':'sources'} · ${saved} saved ${saved===1?'message':'messages'}`,
    `${sources} sumber otomatis · ${saved} pesan tersimpan`);
}
function listColor(list){return (LIST_COLORS[list.color]||LIST_COLORS.green)[1]}
function listDot(list){return '<i class="collection-dot" style="--collection-color:'+listColor(list)+'"></i>'}
function selectedChats(){return [...collectionState.ids].map(chat).filter(Boolean)}
function selectionMode(){return collectionState.select&&GROUPABLE_NAV.includes(U.page)}
function collectionButton(icon,label,key,id='',style='secondary'){
  return '<button type="button" class="btn '+style+'" '+wbAct('col:'+key,id)+'>'+I(icon,15)+E(label)+'</button>';
}
function selectionToggle(){
  return wbBtn(selectionMode()?'x':'square-check',selectionMode()?'Selesai memilih':'Pilih beberapa', 'col:toggle','',selectionMode()?'selection-active':'');
}
function selectInput(c){
  return '<input type="checkbox" class="collection-check" data-select-id="'+E(c.id)+'" aria-label="Pilih '+E(c.name)+'" '+(collectionState.ids.has(c.id)?'checked':'')+'>';
}
function selectionToolbar(source){
  if(!selectionMode())return '';
  const count=selectedChats().length;
  const inboxBulk=source==='inbox'&&count?
    collectionButton('check-check','Dibaca','bulkRead')+
    collectionButton('user-round','Admin','bulkAssign')+
    collectionButton('circle-dot','Status','bulkStatus')+
    collectionButton('archive','Arsip','bulkArchive'):'';
  return `<div class="selection-toolbar" data-selection-for="${source}" aria-label="Tindakan pilihan">
    <div><b aria-live="polite">${count} dipilih</b><button type="button" class="smalllink" ${wbAct('col:selectAll',source)}>Pilih hasil</button></div>
    <div>${count?collectionButton('folder','Ke daftar','addSelected','','primary'):''}${inboxBulk}${count?collectionButton('users-round','Buat grup','selectedGroup'):''}</div>
  </div>`;
}
function listSwitcher(inInbox=true){
  const current=savedList(collectionState.filter);
  const label=current
    ? uiT('Filter by saved list: '+current.name,'Filter daftar tersimpan: '+current.name)
    : uiT('Filter by saved list','Filter daftar tersimpan');
  return `<button type="button" class="list-switch ${current?'is-filtered':''}" aria-haspopup="menu" aria-expanded="false" aria-label="${E(label)}" title="${E(label)}" ${wbAct('col:filterMenu')}>
    ${inInbox?'':current?listDot(current):I('list-filter',15)}
    ${!inInbox?`<span>${E(current?.name||uiT('All saved lists','Semua daftar tersimpan'))}</span>`:''}
    ${I('chevron-down',inInbox?16:12)}</button>`
}
function collectionMembersHtml(current){
  const query=collectionState.memberSearch.trim().toLowerCase();
  const members=current?listChats(current).filter(c=>!query||c.name.toLowerCase().includes(query)):[];
  const en=D.prefs.language!=='id';
  return members.map(c=>`<div class="collection-record">
    ${selectionMode()?selectInput(c):''}<button type="button" class="cellname" ${action('linkedChat',c.id)}>${who(c,30)}<span><b>${E(c.name)}</b><small>${E(c.group?(en?'Group':'Grup'):account(c.acc).name)}${Number.isFinite(current.memberSavedAt?.[c.id])?` · ${en?'Added':'Ditambahkan'} · ${E(whenText(current.memberSavedAt[c.id]))}`:''}</small></span></button>
    ${wbBtn('x','Keluarkan '+c.name+' dari daftar','col:remove',c.id)}</div>`).join('')||empty('folder','Belum ada hasil');
}
function collectionPage(){
  const current=savedList(collectionState.focused)||D.collections[0];
  const en=D.prefs.language!=='id';
  const rail=D.collections.map(list=>`<button type="button" class="collection-tab ${current?.id===list.id?'current':''}" ${wbAct('col:choose',list.id)}>${listDot(list)}<span>${E(list.name)}</span><small>${list.members.length+(list.saved?.length||0)}</small></button>`).join('');
  const metaParts=current?[listCounts(current), ...(current.rule?.word?[current.rule.word]:[]), ...(current.rule?.kind?[current.rule.kind==='image'?uiT('Images','Gambar'):uiT('Documents','Dokumen')]:[])]:[];
  if(current&&Number.isFinite(current.createdAt))metaParts.push((en?'Created · ':'Dibuat · ')+whenText(current.createdAt));
  if(current&&Number.isFinite(current.updatedAt))metaParts.push((en?'Updated · ':'Diperbarui · ')+whenText(current.updatedAt));
  const detail=current?`<section class="record collection-detail"><div class="line"><h2>${E(current.name)}</h2>${collectionButton('pen-line','Atur daftar','edit',current.id)}</div>
    <small>${E(metaParts.join(' · '))}</small>
    <div class="tools-line">${isViewer()?'':collectionButton('plus',uiT('Add source chats','Tambah chat sumber'),'members',current.id,'primary')}${listChatIds(current).length?collectionButton('message-circle','Buka di inbox','open',current.id):''}</div>
    <details class="feed-sources" ${selectionMode()?'open':''}><summary>${uiT('Source chats','Chat sumber')} (${current.members.length})</summary>
    <label class="searchfield compact">${I('search',15)}<input id="collection-search" aria-label="Cari anggota daftar" placeholder="Cari anggota…" value="${E(collectionState.memberSearch)}"></label>
    ${selectionToolbar('lists')}<div id="collection-members">${collectionMembersHtml(current)}</div>
    ${collectionButton('square-check',selectionMode()?'Selesai memilih':'Pilih beberapa','toggle')}</details>
    ${listTimeline(current)}</section>`:
    empty('folder','Belum ada daftar','Buat daftar untuk mengelompokkan percakapan dan kontak.');
  return wrap(heading('Daftar tersimpan',uiT('Group messages, files and tasks by day across accounts.','Kelompokkan pesan, berkas dan tugas lintas akun per hari.'),collectionButton('plus','Daftar baru','new','','primary')),
    `<div class="collection-layout"><nav class="collection-tabs" aria-label="Daftar tersimpan">${rail}</nav>${detail}</div>`);
}
function editList(list,selected=false){
  const id=list?.id||'';
  const fields=field('Nama daftar','name',list?.name||'')+
    selField('Warna','color',Object.entries(LIST_COLORS).map(([key,[label]])=>[key,label]),list?.color||'green')+
    '<p class="dialog-copy">'+uiT('Automatically include matching messages from source chats. Leave filters empty for all messages. Manually saved messages always appear.','Otomatis sertakan pesan yang cocok dari chat sumber. Kosongkan filter untuk semua pesan. Pesan yang disimpan manual selalu muncul.')+'</p>'+
    field(uiT('Text or file name · separate alternatives with commas','Teks atau nama file · pisahkan dengan koma'),'word',list?.rule?.word||'','text',false)+
    selField(uiT('Include','Sertakan'),'kindFilter',[['',uiT('All messages','Semua pesan')],['image',uiT('Images','Gambar')],['document',uiT('Documents','Dokumen')]],list?.rule?.kind||'')+
    `<input type="hidden" name="selected" value="${selected?'yes':'no'}">`+
    (list?collectionButton('trash-2','Hapus daftar','confirmDelete',list.id,'danger'):selected?`<p class="dialog-copy">${selectedChats().length} pilihan akan ditambahkan ke daftar.</p>`:'');
  showModal(list?'Atur daftar':'Daftar baru',form('collection',fields,'Simpan daftar',id));
}
function openList(id){
  const list=savedList(id);
  if(id&&!list)return;
  closeModal();closePopup();
  collectionState.filter=id;
  if(U.page==='contacts'){render();return;}
  const ids=listChatIds(list);
  if(ids&&!ids.includes(U.chat)){
    U.chat=ids.find(mid=>chat(mid)&&!archived(chat(mid)))||'';
    U.compose=active()?.delivery||'Balasan';
    desk.messageEdit=null;picking=null;
  }
  U.work='team';U.acc='all';U.q='';U.tab='Semua';U.mobile='list';
  go('inbox');
}
function collectionFilterMenu(anchor){
  const label=uiT('Saved lists','Daftar tersimpan');
  actionMenu(anchor,'collection-filter',label,[[label,[
    ['all-lists','layers-3',uiT('No list filter','Tanpa filter daftar'),()=>openList(''),!collectionState.filter?I('check',15):''],
    ...D.collections.map(list=>[list.id,'folder',list.name,()=>openList(list.id),collectionState.filter===list.id?I('check',15):''])
  ]],['',[
    ...(collectionState.filter?[['timeline','calendar-clock',uiT('View by day','Lihat per hari'),()=>openTimeline(collectionState.filter)]]:[]),
    ...(!isViewer()?[['new-list','plus',uiT('New saved list','Daftar baru'),()=>editList()]]:[]),
    ['manage-lists','folder',uiT('Manage saved lists','Kelola daftar'),()=>go('lists')]]]],'list-picker');
}
function collectionMembers(list){
  if(!list)return;
  const fields=`<fieldset class="collection-members-edit"><legend>Anggota daftar</legend>
    ${D.chats.map(c=>`<label><input type="checkbox" name="member" value="${E(c.id)}" ${list.members.includes(c.id)?'checked':''}><span>${E(c.name)}<small>${E(account(c.acc).name)}${c.group?' · Grup':''}</small></span></label>`).join('')}
    </fieldset>`;
  showModal('Anggota · '+list.name,form('collectionMembers',fields,'Simpan anggota',list.id));
}
function showSelectedLists(){
  if(!selectedChats().length)return;
  const choices=D.collections.map(list=>collectionButton('folder',list.name,'saveTo',list.id)).join('');
  showModal('Tambahkan '+selectedChats().length+' pilihan ke daftar',
    '<div class="collection-picker">'+choices+collectionButton('plus','Daftar baru','newFromSelected','','primary')+'</div>');
}
function selectedGroup(){
  const rows=selectedChats(),acct=rows[0]?.acc;
  if(rows.length<2||rows.some(c=>c.group||c.acc!==acct)){
    showModal('Buat grup dari pilihan','<p>Pilih minimal dua kontak pribadi dari akun WhatsApp yang sama.</p>');return;
  }
  if(!account(acct).online){notify('Sambungkan sesi akun '+account(acct).name+' terlebih dahulu');return}
  if(!hasFeature('groups',acct)){notify('Pengelolaan grup mati untuk akun '+account(acct).name);return}
  const participants=rows.map(c=>`<span class="member-pill">${who(c,22)}${E(c.name)}</span>`).join('');
  openCreator(uiT('New group','Grup baru'),'collectionGroup',
    field('Nama grup','name')+field('Deskripsi (opsional)','description','','area',false)+
    `<p class="dialog-copy">${E(account(acct).name)} · ${rows.length} peserta</p><div class="member-pills">${participants}</div>`,'Buat grup',acct);
}
function finishSelection(text,undoFn=null){
  collectionState.select=false;
  collectionState.ids.clear();
  done(text,undoFn);
}
function bulkRows(source){
  if(source==='contacts')return contactRecords();
  if(source==='lists'){
    const current=savedList(collectionState.focused)||D.collections[0];
    const q=collectionState.memberSearch.trim().toLowerCase();
    return current?listChats(current).filter(c=>!q||c.name.toLowerCase().includes(q)):[];
  }
  return filtered();
}
function runCollection(key,id,anchor){
  if(!['toggle','selectRow','selectAll','filterMenu','choose','open'].includes(key)&&!requireEditor())return;
  switch(key){
    case 'toggle':
      collectionState.select=!collectionState.select;
      if(!collectionState.select)collectionState.ids.clear();
      render();break;
    case 'selectRow':
      if(collectionState.ids.has(id))collectionState.ids.delete(id);
      else if(chat(id))collectionState.ids.add(id);
      render();break;
    case 'selectAll':
      bulkRows(id).forEach(c=>collectionState.ids.add(c.id));render();break;
    case 'bulkRead':{
      const rows=selectedChats();if(!rows.length)return;
      const prev=rows.map(c=>[c.id,c.unread]);
      rows.forEach(c=>{c.unread=0});
      finishSelection(rows.length+' percakapan ditandai sudah dibaca',()=>{prev.forEach(([cid,u])=>{const x=chat(cid);if(x)x.unread=u})});
      break;
    }
    case 'bulkArchive':{
      const rows=selectedChats();if(!rows.length)return;
      const prev=rows.map(c=>[c.id,Boolean(c.archived)]),prevChat=U.chat;
      rows.forEach(c=>{c.archived=true});
      if(rows.some(c=>c.id===U.chat))U.chat=filtered()[0]?.id||'';
      finishSelection(rows.length+' percakapan diarsipkan',()=>{prev.forEach(([cid,a])=>{const x=chat(cid);if(x)x.archived=a});U.chat=prevChat});
      break;
    }
    case 'bulkAssign':{
      const rows=selectedChats();if(!rows.length)return;
      const options=staffList().map(name=>{
        const blocked=rows.filter(c=>ownerChangeError(c,name));
        const summary=blocked.length?uiT(`${blocked.length} selected chats cannot be assigned`,
          `${blocked.length} chat terpilih tidak dapat ditugaskan`):'';
        return UI.pickerRow({leading:I('user-round',17),title:name,subtitle:summary,
          disabled:Boolean(blocked.length),attrs:wbAct('col:applyAssign',name)});
      });
      showModal('Tugaskan '+rows.length+' percakapan',UI.pickerList(options));
      break;
    }
    case 'applyAssign':{
      const rows=selectedChats();if(!rows.length||!staffList().includes(id))return;
      const blocked=rows.find(c=>ownerChangeError(c,id));
      if(blocked){modalError(blocked.name+' · '+ownerChangeError(blocked,id));return}
      const prev=rows.map(c=>[c.id,c.owner]);
      rows.forEach(c=>{c.owner=id;log(c,'Ditugaskan ke '+id)});
      finishSelection(rows.length+' percakapan ditugaskan ke '+id,()=>{prev.forEach(([cid,o])=>{const x=chat(cid);if(x)x.owner=o})});
      break;
    }
    case 'bulkStatus':{
      const rows=selectedChats();if(!rows.length)return;
      showModal('Ubah status '+rows.length+' percakapan',STATUS.map(s=>`<button type="button" class="choice" ${wbAct('col:applyStatus',s)}>${I('circle-dot',17)}<span class="grow"><b>${E(s)}</b></span></button>`).join(''));
      break;
    }
    case 'applyStatus':{
      const rows=selectedChats();if(!rows.length)return;
      const prev=rows.map(c=>[c.id,c.status]);
      rows.forEach(c=>{c.status=id;log(c,'Status diubah ke '+id)});
      finishSelection('Status '+rows.length+' percakapan diperbarui',()=>{prev.forEach(([cid,s])=>{const x=chat(cid);if(x)x.status=s})});
      break;
    }
    case 'filterMenu':collectionFilterMenu(anchor);break;
    case 'choose':collectionState.focused=id;collectionState.memberSearch='';render();break;
    case 'open':openList(id);break;
    case 'edit':editList(savedList(id));break;
    case 'new':editList();break;
    case 'newFromSelected':editList(null,true);break;
    case 'members':collectionMembers(savedList(id));break;
    case 'addSelected':showSelectedLists();break;
    case 'selectedGroup':selectedGroup();break;
    case 'saveTo': {
      const list=savedList(id);
      if(!list)return;
      setListMembers(list,[...list.members,...collectionState.ids]);
      collectionState.focused=list.id;
      finishSelection('Ditambahkan ke '+list.name);break;
    }
    case 'remove': {
      const list=savedList(collectionState.focused)||D.collections[0];
      if(list){
        const prevMembers=[...list.members];
        setListMembers(list,list.members.filter(member=>member!==id));
        collectionState.ids.delete(id);
        refresh('Anggota dikeluarkan dari daftar',()=>{setListMembers(list,prevMembers)});
      }break;
    }
    case 'confirmDelete': {
      const list=savedList(id);
      if(list)showModal(uiT('Delete list','Hapus daftar'),`<form id="workspace-form" data-kind="collectionDelete" data-id="${E(id)}"><p>${uiT(`Delete list <b>${E(list.name)}</b>? Conversations and contacts inside will not be deleted.`,`Hapus daftar <b>${E(list.name)}</b>? Percakapan dan kontak tetap tersedia.`)}</p><div class="formfoot">${btn('',uiT('Cancel','Batal'),'close')}<button class="btn danger" type="submit">${I('trash-2',15)}${uiT('Delete list','Hapus daftar')}</button></div></form>`);
      break;
    }
  }
}
function saveCollection(formNode,data){
  const {kind,id}=formNode.dataset;
  const current=savedList(id);
  if(!requireEditor())return;
  if(kind==='collectionMessages'){saveListMessages(formNode,data);return}
  if(kind==='collectionDelete'){
    if(!current)return;
    const idx=D.collections.findIndex(list=>list.id===id);
    const removed=D.collections[idx],prevFilter=collectionState.filter;
    D.collections=D.collections.filter(list=>list.id!==id);
    if(collectionState.filter===id)collectionState.filter='';
    collectionState.focused='';
    done('Daftar dihapus',()=>{D.collections.splice(Math.min(idx,D.collections.length),0,removed);collectionState.filter=prevFilter;collectionState.focused=removed.id});
    return;
  }
  if(kind==='collectionMembers'){
    if(!current)return;
    setListMembers(current,new FormData(formNode).getAll('member').filter(member=>chat(member)));
    done('Anggota daftar disimpan');return;
  }
  if(kind==='collectionGroup'){
    const rows=selectedChats();
    if(!data.name){formError(formNode,uiT('Enter a group name','Masukkan nama grup'));return}
    if(!account(id).online||!hasFeature('groups',id)||rows.length<2||rows.some(c=>c.group||c.acc!==id)){
      formError(formNode,uiT('Check the account connection, group permissions, and selected contacts','Periksa sesi akun, izin grup, dan pilihan kontak'));return;
    }
    const members=rows.map(c=>({name:c.name,phone:c.phone,chat:c.id}));
    collectionState.select=false;
    collectionState.ids.clear();
    createDemoGroup(id,data.name,data.description,members);
    return;
  }
  if(!data.name||!Object.hasOwn(LIST_COLORS,data.color))return;
  if(D.collections.some(list=>list.id!==id&&list.name.toLowerCase()===data.name.toLowerCase())){
    modalError('Nama daftar sudah dipakai');return;
  }
  const list=current||{id:makeId(),createdAt:Date.now(),members:[]};
  resetTimeline(list.id);
  list.rule={word:data.word||'',kind:data.kindFilter||''};
  Object.assign(list,{name:data.name,color:data.color,updatedAt:Date.now()});
  if(!current)D.collections.push(list);
  collectionState.focused=list.id;
  if(data.selected==='yes'){
    setListMembers(list,[...collectionState.ids]);
    finishSelection('Daftar dibuat dan pilihan ditambahkan');
  }else done('Daftar disimpan');
}

document.addEventListener('change',event=>{
  const id=event.target.dataset.selectId;
  if(!id||!chat(id))return;
  if(event.target.checked)collectionState.ids.add(id);
  else collectionState.ids.delete(id);
  render();
  [...document.querySelectorAll('[data-select-id]')].find(e=>e.dataset.selectId===id)?.focus({preventScroll:true});
});
document.addEventListener('input',event=>{
  if(event.target.id!=='collection-search')return;
  collectionState.memberSearch=event.target.value;
  const current=savedList(collectionState.focused)||D.collections[0];
  const box=$('#collection-members');
  if(box&&current)box.innerHTML=collectionMembersHtml(current);
});
