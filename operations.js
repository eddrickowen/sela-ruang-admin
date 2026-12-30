PAGES.ops=['Operasi tim','clipboard-list'];
const OPTABS=['Kasus & retur','Insiden','Impor pesanan','Media','Mutu & rutin'];
const seedOps={cases:[{id:'K-104',title:'Konfirmasi pengiriman Nadia',chats:['c0','c4'],owner:STAFF[0],status:'Ditangani',kind:'Pengiriman',note:'Gudang menyiapkan label. CS menunggu resi.'},{id:'K-105',title:'Penukaran ukuran Maya',chats:['c9'],owner:STAFF[1],status:'Perlu persetujuan',kind:'Retur',note:'Minta foto barang dan bukti pesanan.'}],inc:[],ratings:[],routines:[],media:[]};D.ops||=structuredClone(seedOps);if(!OPTABS.includes(U.opsTab))U.opsTab=OPTABS[0];

function parseCSVLine(line,delim){
  const out=[];let cur='',inQ=false;
  for(let i=0;i<line.length;i++){
    const ch=line[i];
    if(inQ){if(ch==='"'&&line[i+1]==='"'){cur+='"';i++}else if(ch==='"')inQ=false;else cur+=ch}
    else{if(ch==='"')inQ=true;else if(ch===delim){out.push(cur.trim());cur=''}else cur+=ch}
  }
  out.push(cur.trim());
  return out;
}
function mapCSVHeader(cols){
  const aliases={
    account:['akun','account','channel','rekening'],
    contact:['kontak','contact','nama','name','pelanggan','customer'],
    order:['pesanan','order','no_pesanan','order_id','resi'],
    phone:['telepon','phone','hp','wa','whatsapp','nomor'],
    tags:['label','labels','tag','tags'],
    status:['status'],
    owner:['admin','owner','pic','penanggung jawab'],
    rel:['tahap','stage','rel','hubungan']
  };
  const map={};
  cols.forEach((c,idx)=>{
    const k=c.replace(/^\uFEFF/,'').trim().toLowerCase();
    for(const [field,names] of Object.entries(aliases)){
      if(names.includes(k)&&map[field]===undefined)map[field]=idx;
    }
  });
  return map;
}
function downloadTextFile(filename,content,mime='text/plain;charset=utf-8'){
  const blob=new Blob([content],{type:mime});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function opsPage(){let content='';const tab=U.opsTab;
if(tab===OPTABS[0])content=`<div class="stack">${D.ops.cases.map(k=>`<section class="record"><div class="line">${cardTitle('briefcase-business',k.title,k.id+' · '+k.owner)}${pill(k.status,tagTone(k.status))}</div><p>${E(k.note)}</p><div class="tools-line">${k.chats.map(id=>chat(id)?btn('message-circle',chat(id).name,'linkedChat',id):'').join('')}</div><div class="line">${pill(k.kind,'neutral')}<span class="tools-line">${obtn('pen-line','Kelola kasus','case',k.id)}${obtn('trash-2','Hapus','deleteCase',k.id,'danger')}</span></div></section>`).join('')||empty('briefcase-business','Belum ada kasus operasional')}</div>`;
if(tab===OPTABS[1])content=D.ops.inc.length?`<div class="stack">${D.ops.inc.map(i=>`<section class="record">${cardTitle('flag',i.title,i.chats.length+' percakapan terkait')}<p>${E(i.note)}</p><div class="tools-line">${i.chats.map(id=>chat(id)?btn('message-circle',chat(id).name,'linkedChat',id):'').join('')}</div><div class="tools-line">${obtn('pen-line','Perbarui insiden','incident',i.id)}${obtn('trash-2','Hapus','deleteIncident',i.id,'danger')}</div></section>`).join('')}</div>`:`<div class="record">${cardTitle('flag','Insiden bersama','Koordinasi satu masalah yang memengaruhi beberapa pelanggan.')}<p>Pilih kasus terdampak dan tulis pembaruan sekali. Catatan internal akan muncul di setiap percakapan terkait.</p><div>${obtn('plus','Catat insiden','incident')}</div></div>`;
if(tab===OPTABS[2])content=`<div class="record">${cardTitle('clipboard-list','Impor pesanan & kontak CSV','Unggah file CSV atau tempel data. Mendukung kolom akun, kontak, pesanan, telepon, label, status, dan admin.')}<div class="tools-line">${obtn('upload','Unggah file CSV','csvUpload')}${obtn('download','Unduh template CSV','csvTemplate')}</div><label class="field">Data CSV (mendukung koma atau titik koma)<textarea id="csv-input" rows="6">${E(U.csvText??'akun,kontak,pesanan,telepon,label\nCS Utama,Nadia Putri,NS-1042,+62 812-0000-4821,Pengiriman\nPenjualan,Aisyah Rahma,NS-1088,+62 813-0000-2211,Penjualan')}</textarea></label><label class="schedule-condition"><input type="checkbox" id="csv-create-missing" ${U.csvCreate!==false?'checked':''}>Buat kontak/percakapan baru otomatis jika belum ada</label><div class="tools-line">${obtn('play','Pratinjau impor','csvPreview', '', 'primary')}</div><div id="csv-result"></div></div>`;
if(tab===OPTABS[3]){
  const hasLabel=Boolean(chat('c0')&&selectedMessage(chat('c0'),'demo-label'));
  const hasReceipt=Boolean(chat('c1')&&selectedMessage(chat('c1'),'demo-receipt'));
  content=D.chats.length?`<div class="stack"><div class="record"><div class="line">${cardTitle('package','Periksa label pengiriman','Contoh hasil pembacaan label untuk ditinjau admin.')}${pill('Demo lokal','neutral')}</div><p>${uiT('Sample tracking JNE 010123456789 detected on shipping label for order #NS-1042. Review and confirm before saving to team notes and verified order status.','Resi contoh JNE 010123456789 terdeteksi pada label pesanan NS-1042. Periksa dan koreksi sebelum menyimpannya sebagai catatan tim dan status resi pesanan.')}</p><div class="tools-line wrap">${obtn('square-pen','Periksa hasil OCR demo','ocr')}${hasLabel?`<button type="button" class="btn secondary" ${wbAct('jumpOpen','c0|demo-label')}>${I('image',15)} ${uiT('Label photo','Foto label')}</button>`:''}${hasReceipt?`<button type="button" class="btn secondary" ${wbAct('jumpOpen','c1|demo-receipt')}>${I('file-text',15)} ${uiT('Receipt PDF','PDF resi')}</button>`:''}</div></div><div class="record"><div class="line">${cardTitle('audio-lines','Pesan suara pelanggan','Transkrip simulasi · 00.18')}${pill('Demo lokal','neutral')}</div><p>“Kak, saya minta dikabari kalau barang sudah dijemput kurir sore ini.”</p><div class="tools-line">${obtn('calendar-check-2','Ubah kutipan menjadi tugas','voiceTask')}</div></div></div>`:empty('image','Belum ada percakapan','Buat percakapan baru terlebih dahulu untuk menggunakan alat media.');
}
if(tab===OPTABS[4])content=`<div class="stack"><div class="record">${cardTitle('clipboard-check','Pemeriksaan mutu','Tinjau kasus selesai dan catat perbaikan SOP.')}<div>${obtn('plus','Tinjau kasus','review')}</div>${D.ops.ratings.map((r,idx)=>`<div class="line"><span>${chat(r.chat)?`<button type="button" class="textlink" ${action('linkedChat',r.chat)}>${E(chat(r.chat).name)}</button>`:'Percakapan'} · ${pill(r.score,r.score==='Sesuai SOP'?'fern':'amber')} · ${E(r.note)}</span>${obtn('trash-2','Hapus','deleteReview',String(idx),'danger')}</div>`).join('')}</div><div class="record">${cardTitle('calendar-check-2','Agenda rutin','Jadwal kerja mingguan tim.')}<div>${obtn('plus','Tambah agenda rutin','routine')}</div>${D.ops.routines.map(r=>`<div class="line"><span>${E(r.title)} · ${E(formatDate(r.next))}</span><span class="tools-line">${obtn('check','Selesaikan minggu ini','finishRoutine',r.id)}${obtn('trash-2','Hapus','deleteRoutine',r.id,'danger')}</span></div>`).join('')}</div></div>`;
return wrap(heading('Operasi tim','Kasus lintas akun, koordinasi gudang, dan pemeriksaan pekerjaan.',tab===OPTABS[0]?obtn('plus','Buat kasus','case','','primary'):tab===OPTABS[1]?obtn('plus','Catat insiden','incident','','primary'):''),`<div class="subbar"><div class="seg wrap">${OPTABS.map(t=>`<button type="button" class="${t===tab?'on':''}" data-op="tab" data-id="${E(t)}">${E(t)}</button>`).join('')}</div></div>`+content)}
function obtn(ic,text,key,id='',style='secondary'){const cls=style===true?'primary':style===false?'secondary':style;return `<button type="button" class="btn ${cls}" data-op="${key}" data-id="${E(id)}">${I(ic,15)}${E(text)}</button>`}
function checks(ids){return `<fieldset class="casechecks"><legend>Percakapan terkait</legend>${D.chats.map(c=>`<label><input type="checkbox" name="related" value="${E(c.id)}" ${ids.includes(c.id)?'checked':''}>${E(c.name)} · ${E(account(c.acc).name)}</label>`).join('')}</fieldset>`}
function operation(key,id){
if(!['tab','csvTemplate','case','incident'].includes(key)&&!requireEditor())return;
switch(key){
case 'tab':U.opsTab=id;saveUIState();render();break;
case 'case':{const k=D.ops.cases.find(r=>r.id===id);showModal('Kasus operasional',form('opCase',field('Judul kasus','title',k?.title)+selField('Jenis','kind',['Pengiriman','Komplain','Retur','Pembayaran','Lainnya'],k?.kind)+selField('Status','status',[...STATUS,'Perlu persetujuan','Disetujui','Ditolak'],k?.status)+selField('Penanggung jawab','owner',staffList(),k?.owner)+field('Catatan dan bukti keputusan','note',k?.note,'area')+checks(k?.chats||[]),'Simpan kasus',id));break}
case 'deleteCase':{
  const idx=D.ops.cases.findIndex(x=>x.id===id);if(idx<0)return;
  const removed=D.ops.cases[idx];
  D.ops.cases.splice(idx,1);
  refresh('Kasus dihapus',()=>{D.ops.cases.splice(Math.min(idx,D.ops.cases.length),0,removed)});
  break;
}
case 'incident':{const i=D.ops.inc.find(r=>r.id===id);showModal('Insiden lintas pelanggan',form('opIncident',field('Nama insiden','title',i?.title)+field('Pembaruan internal','note',i?.note,'area')+checks(i?.chats||[]),'Simpan pembaruan',id));break}
case 'deleteIncident':{
  const idx=D.ops.inc.findIndex(x=>x.id===id);if(idx<0)return;
  const removed=D.ops.inc[idx];
  D.ops.inc.splice(idx,1);
  refresh('Insiden dihapus',()=>{D.ops.inc.splice(Math.min(idx,D.ops.inc.length),0,removed)});
  break;
}
case 'csvTemplate':{downloadTextFile('sela-import-template.csv','akun,kontak,pesanan,telepon,label,status,admin\nCS Utama,Nadia Putri,NS-1042,+62 812-0000-4821,Pengiriman,Ditangani,Alya Ramadhan\nPenjualan,Aisyah Rahma,NS-1088,+62 813-0000-2211,Penjualan,Baru,Rani Wulandari\n','text/csv;charset=utf-8');notify('Template CSV diunduh');break}
case 'csvUpload':{
  const picker=document.createElement('input');picker.type='file';picker.accept='.csv,text/csv,text/plain';
  picker.onchange=async()=>{
    const file=picker.files?.[0];if(!file)return;
    try{
      const text=await file.text();
      U.csvText=text;
      const box=$('#csv-input');if(box)box.value=text;
      operation('csvPreview','');
      notify('File CSV dimuat: '+file.name);
    }catch{notify('Gagal membaca file CSV')}
  };
  picker.click();break;
}
case 'csvPreview':{
  U.csv=[];const res=$('#csv-result');if(res)res.innerHTML='';
  const rawText=($('#csv-input')?.value||'').replace(/^\uFEFF/,'').trim();
  U.csvText=rawText;
  U.csvCreate=$('#csv-create-missing')?.checked!==false;
  const lines=rawText.split(/\r?\n/).filter(l=>l.trim());
  if(lines.length<2){notify('Masukkan header dan minimal satu baris data CSV');return}
  const delim=lines[0].includes(';')&&!lines[0].includes(',')?';':',';
  const headerCols=parseCSVLine(lines[0],delim);
  const map=mapCSVHeader(headerCols);
  if(map.account===undefined||map.contact===undefined||(map.order===undefined&&map.phone===undefined)){
    notify('Header wajib memuat akun/account, kontak/contact, dan pesanan/order (atau telepon/phone)');return;
  }
  const seen=new Set();
  const knownStaff=staffList();
  U.csv=lines.slice(1).map(line=>{
    const parts=parseCSVLine(line,delim);
    const accName=parts[map.account]||'';
    const name=parts[map.contact]||'';
    const order=(map.order!==undefined?parts[map.order]:'').replace(/^#/,'');
    const phone=map.phone!==undefined?parts[map.phone]:'';
    const tags=map.tags!==undefined?parts[map.tags].split(/[;|]/).map(s=>s.trim()).filter(Boolean):[];
    const status=map.status!==undefined&&STATUS.includes(parts[map.status])?parts[map.status]:'';
    const rawOwner=map.owner!==undefined?(parts[map.owner]||'').trim():'';
    const matchedOwner=rawOwner?knownStaff.find(s=>s.toLowerCase()===rawOwner.toLowerCase())||rawOwner:'';
    const rel=map.rel!==undefined&&REL.includes(parts[map.rel])?parts[map.rel]:'';
    const acct=D.accounts.find(a=>a.name.toLowerCase()===accName.toLowerCase());
    if(!name||!acct)return {name:name||'(tanpa nama)',order,accName,state:!acct?'Akun tidak ditemukan':'Nama kontak kosong'};
    const key=acct.id+'|'+name.toLowerCase();
    if(seen.has(key))return {name,order,accId:acct.id,state:'Duplikat'};
    seen.add(key);
    const existing=D.chats.find(c=>c.acc===acct.id&&c.name.toLowerCase()===name.toLowerCase());
    if(existing){
      const changed=(order&&existing.order!==order)||(phone&&existing.phone!==phone)||tags.some(t=>!existing.tags.includes(t))||(status&&existing.status!==status)||(matchedOwner&&existing.owner!==matchedOwner)||(rel&&existing.rel!==rel);
      return {cid:existing.id,accId:acct.id,name:existing.name,order,phone,tags,status,owner:matchedOwner,rel,state:changed?'Siap diperbarui':'Sudah cocok'};
    }
    return {cid:null,accId:acct.id,name,order,phone,tags,status,owner:matchedOwner,rel,state:U.csvCreate?'Kontak baru':'Kontak belum ada'};
  });
  const readyCount=U.csv.filter(r=>r.state==='Siap diperbarui'||r.state==='Kontak baru').length;
  if(res)res.innerHTML=`<div class="stack">${U.csv.map(r=>`<div class="line"><span>${E(r.name)}${r.order?' · #'+E(r.order):''}${r.phone?' · '+E(r.phone):''}${r.owner?' · '+E(r.owner):''}</span>${pill(r.state,r.state==='Siap diperbarui'?'fern':r.state==='Kontak baru'?'blue':'neutral')}</div>`).join('')}${readyCount?obtn('check','Terapkan '+readyCount+' baris valid','csvApply','','primary'):'<small>Tidak ada baris baru untuk diterapkan.</small>'}</div>`;
  break;
}
case 'csvApply':{
  if(isViewer()){notify(uiT('Viewer role is read-only','Peran pemantau hanya baca'));return}
  const rows=(U.csv||[]).filter(r=>r.state==='Siap diperbarui'||r.state==='Kontak baru');
  if(!rows.length){notify('Tidak ada baris valid untuk diterapkan');return}
  staffList();
  let updated=0,created=0,ownersSkipped=0;
  rows.forEach(r=>{
    if(r.owner&&r.owner!=='Belum ditugaskan'&&!D.staff.some(s=>s.toLowerCase()===r.owner.toLowerCase())){
      D.staff.push(r.owner);
      if(!D.team?.some(m=>m.name.toLowerCase()===r.owner.toLowerCase())){
        D.team||=[];
        D.team.push({name:r.owner,role:'agent'});
      }
    }
    if(r.cid){
      const c=chat(r.cid);if(!c)return;
      if(r.order)c.order=r.order;
      if(r.phone)c.phone=r.phone;
      if(r.tags.length){c.tags=[...new Set([...r.tags,...c.tags])];c.tag=c.tags[0]}
      if(r.status)c.status=r.status;
      if(r.owner){
        if(ownerChangeError(c,r.owner))ownersSkipped++;
        else c.owner=r.owner;
      }
      if(r.rel)c.rel=r.rel;
      log(c,'Data diimpor dari CSV'+(r.order?' · #'+r.order:''));
      updated++;
    }else{
      const tagList=r.tags.length?r.tags:['Umum'];
      const x={id:makeId(),createdAt:Date.now(),name:r.name,img:'initial',acc:r.accId,time:clockNow(),tag:tagList[0],status:r.status||'Baru',unread:0,group:false,star:false,vip:false,owner:UNASSIGNED,rel:r.rel||'Prospek',phone:r.phone||'',order:r.order||'',tags:tagList,draft:'',aiMode:'Bantu admin',notes:[],pins:[],log:[{text:'Kontak diimpor dari CSV',at:Date.now(),time:clockNow()}],messages:[]};
      if(r.owner){
        if(ownerChangeError(x,r.owner))ownersSkipped++;
        else x.owner=r.owner;
      }
      D.chats.unshift(x);
      created++;
    }
  });
  ensureGovernance();
  U.csv=[];
  const skipped=ownersSkipped?uiT(` · ${ownersSkipped} owner changes skipped due to access or pending handover`,
    ` · ${ownersSkipped} perubahan pemilik dilewati karena akses atau serah terima`):'';
  refresh(uiT(`${updated} updated, ${created} contacts added`,`${updated} diperbarui, ${created} kontak baru ditambahkan`)+skipped);
  break;
}
case 'ocr':{
  if(!D.chats.length){notify('Belum ada percakapan');return}
  showModal('Koreksi resi contoh',form('opOCR',selField('Percakapan','chat',chatChoices(),chat('c0')?'c0':D.chats[0].id)+field('Kurir','courier','JNE')+field('Nomor resi','resi','010123456789'),'Simpan hasil pemeriksaan'));
  break;
}
case 'voiceTask':{
  const target=chat('c0')?.id||D.chats[0]?.id||'';
  addTask(target);modal.querySelector('[name=text]').value='Kabari pelanggan saat paket dijemput kurir';break;
}
case 'review':{const rows=D.chats.filter(c=>c.status==='Selesai');if(!rows.length){notify('Belum ada kasus selesai untuk ditinjau');return}showModal('Tinjau mutu kasus',form('opReview',selField('Percakapan selesai','chat',rows.map(c=>[c.id,c.name]))+selField('Hasil pemeriksaan','score',['Sesuai SOP','Perlu perbaikan'])+field('Catatan supervisor','note','','area'),'Simpan ulasan'));break}
case 'deleteReview':{
  const idx=Number(id);if(!Number.isInteger(idx)||idx<0||idx>=D.ops.ratings.length)return;
  const removed=D.ops.ratings[idx];
  D.ops.ratings.splice(idx,1);
  refresh('Ulasan mutu dihapus',()=>{D.ops.ratings.splice(Math.min(idx,D.ops.ratings.length),0,removed)});
  break;
}
case 'routine':showModal('Agenda mingguan',form('opRoutine',field('Pekerjaan rutin','title')+field('Jadwal pertama · WIB','next',localInput(Date.now()+3600000),'datetime-local'),'Simpan agenda'));break;
case 'finishRoutine':{
  const r=D.ops.routines.find(r=>r.id===id);if(!r)return;
  const base=r.next&&!Number.isNaN(Date.parse(r.next+'Z'))?new Date(r.next+'Z'):new Date(Date.now()+7*86400000);
  base.setUTCDate(base.getUTCDate()+7);r.next=base.toISOString().slice(0,16);
  refresh('Kejadian ini selesai. Jadwal maju satu minggu.');break;
}
case 'deleteRoutine':{
  const idx=D.ops.routines.findIndex(x=>x.id===id);if(idx<0)return;
  const removed=D.ops.routines[idx];
  D.ops.routines.splice(idx,1);
  refresh('Agenda rutin dihapus',()=>{D.ops.routines.splice(Math.min(idx,D.ops.routines.length),0,removed)});
  break;
}
}}
document.addEventListener('click',e=>{const el=e.target.closest('[data-op]');if(el)operation(el.dataset.op,el.dataset.id||'')});
document.addEventListener('input',e=>{if(e.target.id==='csv-input'){U.csv=[];U.csvText=e.target.value;const preview=$('#csv-result');if(preview)preview.innerHTML=''}});
document.addEventListener('change',e=>{if(e.target.id==='csv-create-missing'){U.csvCreate=e.target.checked;if(U.csv?.length)operation('csvPreview','')}});
document.addEventListener('submit',e=>{const f=e.target;if(f.id!=='workspace-form'||!f.dataset.kind.startsWith('op'))return;e.preventDefault();clearModalError();const data=new FormData(f),r=Object.fromEntries(data),id=f.dataset.id,kind=f.dataset.kind;if(kind==='opCase'||kind==='opIncident'){const ids=data.getAll('related');if(!ids.length){modalError('Pilih minimal satu percakapan');return}const arr=kind==='opCase'?D.ops.cases:D.ops.inc;let item=arr.find(x=>x.id===id);const prevChats=item?[...item.chats]:[];const isNew=!item;if(!item){item={id:kind==='opCase'?'K-'+makeId().slice(0,6):makeId()};arr.unshift(item)}Object.assign(item,{title:r.title,note:r.note,chats:ids,...(kind==='opCase'?{owner:r.owner,kind:r.kind,status:r.status}:{})});ids.forEach(cid=>{const c=chat(cid);if(!c)return;if(isNew||!prevChats.includes(cid)){log(c,(kind==='opCase'?'Kasus':'Insiden')+' · '+r.title);if(kind==='opIncident')c.notes.unshift({id:makeId(),createdAt:Date.now(),after:visibleMessages(c).at(-1)?.id,text:r.title+' · '+r.note,who:currentAdmin(),time:clockNow()})}})}else if(kind==='opOCR'){const c=chat(r.chat);if(c){c.tracking={courier:r.courier.trim(),number:r.resi.trim(),verified:true};c.notes.unshift({id:makeId(),createdAt:Date.now(),after:visibleMessages(c).at(-1)?.id,text:`Resi dikonfirmasi: ${r.courier} ${r.resi}`,who:currentAdmin(),time:clockNow()});log(c,'Resi diverifikasi · '+r.courier+' '+r.resi)}}else if(kind==='opReview')D.ops.ratings.unshift(r);else if(kind==='opRoutine')D.ops.routines.unshift({...r,id:makeId()});done('Perubahan operasional tersimpan')});
