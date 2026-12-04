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
    <label class="field">Accent color<select id="theme-accent">${[['green','Green'],['blue','Blue'],['violet','Violet']].map(([id,label])=>opt(id,label,D.prefs.accent||'green')).join('')}</select></label><h2>Penulisan pesan</h2>
    <div class="feature-row"><div><b>Enter untuk mengirim</b><small>Saat dimatikan, Enter membuat baris baru. Gunakan tombol Kirim atau Ctrl/⌘+Enter untuk mengirim.</small></div>
    <button role="switch" type="button" class="switch ${D.prefs.enterSend!==false?'on':''}" aria-checked="${D.prefs.enterSend!==false}" aria-label="Enter untuk mengirim" ${wbAct('toggleEnterSend')}><i></i></button></div>
    <h2>Cadangan & data tim</h2>
    ${storageMeta()}
    <div class="tools-line wrap">${btn('download','Ekspor cadangan JSON','exportWorkspace')}${btn('upload','Impor cadangan JSON','importWorkspace')}${btn('rotate-ccw','Atur ulang demo','resetDemo')}${btn('trash-2','Kosongkan data demo','clearWorkspace','','danger')}</div></section>`;
}
function setTheme(id){
  if(!Object.hasOwn(APPEARANCE_THEMES,id))return;
  D.prefs.theme=id;applyTheme();refresh();
}
function editAccount(id){
  const a=D.accounts.find(item=>item.id===id);
  if(!a)return;
  showModal('Ubah akun',form('accountEdit',field('Nama tampilan','name',a.name)+
    selField('Jenis akun','icon',[['headset','Layanan pelanggan'],['warehouse','Gudang'],['shopping-bag','Penjualan']],a.icon)+
    selField('Warna penanda','tone',[['fern','Hijau'],['blue','Biru'],['violet','Ungu'],['amber','Kuning'],['rose','Merah muda']],a.tone),
    'Simpan akun',a.id));
}
function editTask(id){
  const t=D.tasks.find(task=>task.id===id);
  if(!t)return;
  showModal('Ubah tugas',form('taskEdit',field('Pekerjaan yang perlu dilakukan','text',t.text)+
    selField('Percakapan terkait','chat',[['','Tugas pribadi'],...chatChoices()],t.chat)+
    selField('Penanggung jawab','owner',staffList(),t.owner)+
    field('Tenggat · WIB','due',t.due,'datetime-local'),'Simpan tugas',id));
}
function editContact(id){
  const c=chat(id);
  if(!c||c.group)return;
  showModal('Ubah kontak',form('contactEdit',field('Nama kontak','name',c.name)+field('Nomor WhatsApp','phone',c.phone,'tel',false)+
    selField('Tahap hubungan','rel',REL,c.rel),'Simpan kontak',c.id));
}
function saveProductSettings(kind,id,data){
  if(kind==='accountEdit'){
    const a=D.accounts.find(item=>item.id===id);
    if(!a||!data.name)return;
    if(D.accounts.some(item=>item.id!==id&&item.name.toLowerCase()===data.name.toLowerCase())){
      modalError('Nama akun sudah digunakan');return;
    }
    Object.assign(a,{name:data.name,icon:data.icon,tone:data.tone});
    done('Akun diperbarui');return;
  }
  if(kind==='taskEdit'){
    const t=D.tasks.find(item=>item.id===id);
    if(!t||!data.text||!data.due)return;
    Object.assign(t,{text:data.text,chat:data.chat,owner:data.owner,due:data.due});
    done('Tugas diperbarui');return;
  }
  if(kind==='contactEdit'){
    const c=chat(id);
    if(!c||c.group||!data.name||!REL.includes(data.rel))return;
    Object.assign(c,{name:data.name,phone:data.phone,rel:data.rel});
    done('Kontak diperbarui');
  }
}
document.addEventListener('change',e=>{
  if(e.target.id!=='theme-accent'||!['green','blue','violet'].includes(e.target.value))return;
  D.prefs.accent=e.target.value;applyTheme();save();
});
