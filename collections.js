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
function setListMembers(list,ids){
  const now=Date.now(),prior=new Set(list.members),times=list.memberSavedAt||{};
  list.members=[...new Set(ids)];
  list.memberSavedAt=Object.fromEntries(list.members.filter(id=>!prior.has(id)||times[id]).map(id=>[id,prior.has(id)?times[id]:now]));
  list.updatedAt=now;
}
function listChats(list){return list.members.map(chat).filter(Boolean)}
function listCounts(list){const rows=listChats(list);const groups=rows.filter(c=>c.group).length;return (rows.length-groups)+' kontak · '+groups+' grup'}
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
  return `<div class="selection-toolbar" data-selection-for="${source}" aria-label="Tindakan pilihan">
    <div><b aria-live="polite">${count} dipilih</b><button type="button" class="smalllink" ${wbAct('col:selectAll',source)}>Pilih hasil</button></div>
    <div>${count?collectionButton('folder','Ke daftar','addSelected','','primary'):''}${count?collectionButton('users-round','Buat grup','selectedGroup'):''}</div>
  </div>`;
}
function listSwitcher(){
  const current=savedList(collectionState.filter);
  return `<button type="button" class="list-switch" aria-haspopup="menu" title="Filter daftar percakapan" ${wbAct('col:filterMenu')}>${current?listDot(current):I('folder',15)}<span>${E(current?.name||'Semua daftar')}</span>${I('chevron-down',13)}</button>`;
}
function collectionPage(){
  const current=savedList(collectionState.focused)||D.collections[0];
  const query=collectionState.memberSearch.trim().toLowerCase();
  const members=current?listChats(current).filter(c=>!query||c.name.toLowerCase().includes(query)):[];
  const rail=D.collections.map(list=>`<button type="button" class="collection-tab ${current?.id===list.id?'current':''}" ${wbAct('col:choose',list.id)}>${listDot(list)}<span>${E(list.name)}</span><small>${list.members.length}</small></button>`).join('');
  const records=members.map(c=>`<div class="collection-record">
    ${selectionMode()?selectInput(c):''}<button class="cellname" ${action('linkedChat',c.id)}>${who(c,30)}<span><b>${E(c.name)}</b><small>${E(c.group?'Grup':account(c.acc).name)} · Added · ${E(whenText(current.memberSavedAt?.[c.id]))}</small></span></button>
    ${wbBtn('x','Keluarkan '+c.name+' dari daftar','col:remove',c.id)}</div>`).join('');
  const detail=current?`<section class="record collection-detail"><div class="line"><h3>${E(current.name)}</h3>${collectionButton('pen-line','Atur daftar','edit',current.id)}</div>
    <small>${E(listCounts(current))} · Created · ${E(whenText(current.createdAt))} · Updated · ${E(whenText(current.updatedAt))}</small>
    <label class="searchfield compact">${I('search',15)}<input id="collection-search" aria-label="Cari anggota daftar" placeholder="Cari anggota…" value="${E(collectionState.memberSearch)}"></label>
    ${selectionToolbar('lists')}<div id="collection-members">${records||empty('folder','Belum ada hasil')}</div>
    <div class="tools-line">${collectionButton('plus','Tambah anggota','members',current.id,'primary')}${collectionButton('message-circle','Buka di inbox','open',current.id)}${collectionButton('square-check',selectionMode()?'Selesai memilih':'Pilih beberapa','toggle')}</div></section>`:
    empty('folder','Belum ada daftar','Buat daftar untuk mengelompokkan percakapan dan kontak.');
  return wrap(heading('Daftar','Kelompokkan percakapan dan kontak lintas akun.',collectionButton('plus','Daftar baru','new','','primary')),
    `<div class="collection-layout"><nav class="collection-tabs" aria-label="Daftar tersimpan">${rail}</nav>${detail}</div>`);
}
function editList(list,selected=false){
  const id=list?.id||'';
  const fields=field('Nama daftar','name',list?.name||'')+
    selField('Warna','color',Object.entries(LIST_COLORS).map(([key,[label]])=>[key,label]),list?.color||'green')+
    `<input type="hidden" name="selected" value="${selected?'yes':'no'}">`+
    (list?collectionButton('archive','Hapus daftar','confirmDelete',list.id,'secondary'):selected?`<p class="dialog-copy">${selectedChats().length} pilihan akan ditambahkan ke daftar.</p>`:'');
  showModal(list?'Atur daftar':'Daftar baru',form('collection',fields,'Simpan daftar',id));
}
function openList(id){
  const list=savedList(id);
  if(id&&!list)return;
  closeModal();closePopup();
  collectionState.filter=id;
  if(U.page==='contacts'){render();return;}
  if(list&&active()&&!list.members.includes(U.chat)){U.chat='';desk.messageEdit=null;}
  U.acc='all';U.q='';U.tab='Semua';U.mobile='list';
  go('inbox');
}
function collectionFilterMenu(anchor){
  actionMenu(anchor,'collection-filter','Filter daftar',[['Daftar',[
    ['all-lists','layers-3','Semua daftar',()=>openList(''),!collectionState.filter?I('check',15):''],
    ...D.collections.map(list=>[list.id,'folder',list.name,()=>openList(list.id),collectionState.filter===list.id?I('check',15):''])
  ]],['',[['manage-lists','settings-2','Kelola daftar',()=>go('lists')]]]]);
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
  showModal('Buat grup WhatsApp demo',form('collectionGroup',
    field('Nama grup','name')+field('Deskripsi (opsional)','description','','area',false)+
    `<p class="dialog-copy">${E(account(acct).name)} · ${rows.length} peserta</p><div class="member-pills">${participants}</div>`,'Buat grup',acct));
}
function finishSelection(text){
  collectionState.select=false;
  collectionState.ids.clear();
  done(text);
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
        setListMembers(list,list.members.filter(member=>member!==id));
        collectionState.ids.delete(id);
        refresh('Anggota dikeluarkan dari daftar');
      }break;
    }
    case 'confirmDelete': {
      const list=savedList(id);
      if(list)showModal('Hapus daftar',form('collectionDelete',`<p>Hapus daftar ${E(list.name)}? Percakapan dan kontak tetap tersedia.</p>`,'Hapus daftar',id));
      break;
    }
  }
}
function saveCollection(formNode,data){
  const {kind,id}=formNode.dataset;
  const current=savedList(id);
  if(kind==='collectionDelete'){
    if(!current)return;
    D.collections=D.collections.filter(list=>list.id!==id);
    if(collectionState.filter===id)collectionState.filter='';
    collectionState.focused='';
    done('Daftar dihapus');return;
  }
  if(kind==='collectionMembers'){
    if(!current)return;
    setListMembers(current,new FormData(formNode).getAll('member').filter(member=>chat(member)));
    done('Anggota daftar disimpan');return;
  }
  if(kind==='collectionGroup'){
    const rows=selectedChats();
    if(!data.name)return;
    if(!account(id).online||!hasFeature('groups',id)||rows.length<2||rows.some(c=>c.group||c.acc!==id)){
      notify('Periksa sesi akun, izin grup, dan pilihan kontak');return;
    }
    const members=rows.map(c=>({name:c.name,phone:c.phone,chat:c.id}));
    collectionState.select=false;
    collectionState.ids.clear();
    createDemoGroup(id,data.name,data.description,members);
    return;
  }
  if(!data.name||!Object.hasOwn(LIST_COLORS,data.color))return;
  if(D.collections.some(list=>list.id!==id&&list.name.toLowerCase()===data.name.toLowerCase())){
    notify('Nama daftar sudah dipakai');return;
  }
  const list=current||{id:makeId(),createdAt:Date.now(),members:[]};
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
  render();
  const input=$('#collection-search');
  input?.focus();
  input?.setSelectionRange?.(input.value.length,input.value.length);
});
