const preferredTheme=window.matchMedia?.('(prefers-color-scheme: dark)');
const APPEARANCE_THEMES={dark:'Gelap',light:'Terang',system:'Ikuti sistem'};
function resolvedTheme(){
  const preference=D.prefs.theme||'dark';
  return preference==='system'?(preferredTheme?.matches?'dark':'light'):preference;
}
function applyTheme(){
  const theme=resolvedTheme();
  document.documentElement.dataset.theme=theme;
  const color=document.querySelector('meta[name="theme-color"]');
  document.documentElement.dataset.accent=D.prefs.accent||'green';
  if(color&&window.getComputedStyle)color.content=window.getComputedStyle(document.documentElement).getPropertyValue('--ui-chrome').trim();
}
preferredTheme?.addEventListener?.('change',()=>{if(D.prefs.theme==='system')applyTheme()});
function appearanceSettings(){
  const value=D.prefs.theme||'dark';
  const tiles=Object.entries(APPEARANCE_THEMES).map(([key,label])=>`<button type="button" class="theme-item ${key===value?'chosen':''}" aria-pressed="${key===value}" ${wbAct('theme',key)}>
    <span class="theme-sample ${key}" aria-hidden="true"><i></i><i></i></span><b>${label}</b>${key===value?I('check',15):''}</button>`).join('');
  return `<section class="record feature-panel">${languageSelect()}<h2>Tema</h2><div class="theme-grid">${tiles}</div>
    <label class="field">${uiT('Accent color','Warna aksen')}<select id="theme-accent">${[['green',uiT('Green','Hijau')],['blue',uiT('Blue','Biru')],['violet',uiT('Violet','Ungu')]].map(([id,label])=>opt(id,label,D.prefs.accent||'green')).join('')}</select></label><h2>Penulisan pesan</h2>
    <div class="feature-row"><div><b>Enter untuk mengirim</b><small>Saat dimatikan, Enter membuat baris baru. Gunakan tombol Kirim atau Ctrl/⌘+Enter untuk mengirim.</small></div>
    <button role="switch" type="button" class="switch ${D.prefs.enterSend!==false?'on':''}" aria-checked="${D.prefs.enterSend!==false}" aria-label="Enter untuk mengirim" ${wbAct('toggleEnterSend')}><i></i></button></div></section>`;
}
function dataBackupSettings(){
  const isMgr=canManageWorkspace();
  const warn=!isMgr?UI.callout({tone:'amber',icon:'lock-keyhole',title:uiT('Read-only workspace data','Data ruang kerja baca-saja'),text:uiT('Only Head Admin or Supervisor can import, reset, or clear workspace data.','Hanya Head Admin atau Supervisor yang dapat mengimpor, mengatur ulang, atau mengosongkan data ruang kerja.')}):'';
  const acts=btn('download','Ekspor cadangan JSON','exportWorkspace')+
    (isMgr?btn('upload','Impor cadangan JSON','importWorkspace')+btn('rotate-ccw','Atur ulang demo','resetDemo')+btn('trash-2',uiT('Delete all conversations','Hapus semua percakapan'),'clearWorkspace','','danger'):'');
  return warn+`<section class="record feature-panel">
    ${cardTitle('download',uiT('Workspace backup & reset','Cadangan & reset ruang kerja'),uiT('Export, import, or reset local prototype data.','Ekspor, impor, atau atur ulang data prototipe lokal.'))}
    ${storageMeta()}
    <div class="tools-line wrap">${acts}</div>
  </section>`;
}
function setTheme(id){
  if(!Object.hasOwn(APPEARANCE_THEMES,id))return;
  D.prefs.theme=id;applyTheme();refresh();
}
function editAccount(id){
  if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can manage accounts','Hanya Head Admin atau Supervisor yang dapat mengelola akun'));return;}
  const a=D.accounts.find(item=>item.id===id);
  if(!a)return;
  UI.accountFormModal(a);
}
function editTask(id){
  const t=D.tasks.find(task=>task.id===id);
  if(!t)return;
  showModal('Ubah tugas',form('taskEdit',field('Pekerjaan yang perlu dilakukan','text',t.text)+
    selField('Percakapan terkait','chat',[['','Tugas pribadi'],...chatChoices()],t.chat)+
    selField('Penanggung jawab','owner',staffList(),t.owner)+
    field('Tenggat · WIB','due',t.due,'datetime-local')+
    taskMessagePicker(t.chat,t.messageIds||[],t.setId||''),'Simpan tugas',id));
}
function editContact(id){
  const c=chat(id);
  if(!c||c.group)return;
  showModal('Ubah kontak',form('contactEdit',field('Nama kontak','name',c.name)+field('Nomor WhatsApp','phone',c.phone,'tel',false)+
    selField('Tahap hubungan','rel',REL,c.rel)+
    `<label class="ui-inline-toggle"><input type="checkbox" name="vip" ${c.vip?'checked':''}><span><b>${uiT('VIP customer','Pelanggan VIP')}</b><small>${uiT('Highlight this contact with an amber VIP badge in Details and Contacts.','Tandai kontak ini dengan lencana VIP di Detail dan Kontak.')}</small></span></label>`,'Simpan kontak',c.id));
}
function saveProductSettings(kind,id,data,formEl){
  if(kind==='accountEdit'||kind==='accountCreate'){
    if(!canManageWorkspace()){notify(uiT('Only Head Admin or Supervisor can manage accounts','Hanya Head Admin atau Supervisor yang dapat mengelola akun'));return;}
    ensureGovernance();
    if(!data.name){modalError(uiT('Enter an account display name','Masukkan nama tampilan akun'));return;}
    if(D.accounts.some(item=>item.id!==id&&item.name.toLowerCase()===data.name.toLowerCase())){
      modalError('Nama akun sudah digunakan');return;
    }
    const fd=formEl?new FormData(formEl):null;
    const picked=fd?fd.getAll('allowedStaff'):[];
    const heads=D.team.filter(m=>m.role==='head_admin').map(m=>m.name);
    const allowedStaff=[...new Set([...heads,...picked])];
    const allowCrossReply=Boolean(formEl?.querySelector('[name="allowCrossReply"]')?.checked);
    const provider=data.provider==='cloud'?'cloud':'qr';
    const phone=(data.phone||'').trim()||'+62 812-0000-0199';
    if(kind==='accountCreate'){
      const newAcc={id:makeId(),name:data.name,phone,icon:data.icon||'headset',tone:data.tone||'fern',provider,online:false,authState:'pending',lastSync:'Pending authorization',allowedStaff,allowCrossReply};
      D.accounts.push(newAcc);
      save();render();
      UI.connectAccountModal(newAcc,true);
      return;
    }
    const a=D.accounts.find(item=>item.id===id);
    if(!a)return;
    Object.assign(a,{name:data.name,phone,icon:data.icon,tone:data.tone,provider,allowedStaff,allowCrossReply});
    done(uiT('Account & access updated','Akun & akses diperbarui'));return;
  }
  if(kind==='taskEdit'){
    const t=D.tasks.find(item=>item.id===id);
    if(!t)return;
    if(!data.text||!data.due){modalError(uiT('Fill in task title and due time','Isi pekerjaan dan tenggat waktu'));return;}
    const fd=formEl?new FormData(formEl):null;
    const msgIds=fd?[...new Set(fd.getAll('messageIds').map(v=>String(v).trim()).filter(Boolean))]:[];
    // Editing an assignee must not drop references hidden for this operator.
    const source=chat(t.chat);
    if(source&&data.chat===t.chat){
      for(const mid of t.messageIds||[])if(!selectedMessage(source,mid)&&!msgIds.includes(mid))msgIds.push(mid);
    }
    Object.assign(t,{text:data.text,chat:data.chat,owner:data.owner,due:data.due});
    if(data.chat&&msgIds.length)t.messageIds=msgIds;else delete t.messageIds;
    if(data.chat&&data.setId)t.setId=data.setId;else delete t.setId;
    forgetEditor();done('Tugas diperbarui');return;
  }
  if(kind==='contactEdit'){
    const c=chat(id);
    if(!c||c.group||!REL.includes(data.rel))return;
    if(!data.name){modalError(uiT('Enter contact name','Masukkan nama kontak'));return;}
    const vip=Boolean(formEl?.querySelector('[name="vip"]')?.checked);
    Object.assign(c,{name:data.name,phone:data.phone,rel:data.rel,vip});
    done('Kontak diperbarui');
  }
}
document.addEventListener('change',e=>{
  if(e.target.id!=='theme-accent'||!['green','blue','violet'].includes(e.target.value))return;
  D.prefs.accent=e.target.value;applyTheme();save();
});
