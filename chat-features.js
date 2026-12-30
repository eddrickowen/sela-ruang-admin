const CHAT_FEATURES = {
  organize: ['Pin & arsip chat', 'Sematkan chat ke atas dan pisahkan percakapan yang diarsipkan.'],
  favorites: ['Favorit & tandai belum dibaca', 'Atur daftar dan pengingat pribadi di Sela.'],
  quotes: ['Balas dengan kutipan', 'Kutip pesan dari percakapan yang sedang dibuka.'],
  reactions: ['Reaksi & bintang pesan', 'Tambahkan emoji atau simpan pesan berbintang.'],
  forward: ['Teruskan pesan', 'Teruskan teks atau lampiran ke chat dalam akun pengirim yang sama.'],
  edit: ['Edit & hapus pesan', 'Edit pesan Anda hingga 15 menit. Pilih cakupan saat menghapus.'],
  media: ['Lampiran & media', 'Kirim atau buka foto, video, audio, stiker, dan dokumen.'],
  shares: ['Kontak & lokasi', 'Bagikan kartu kontak atau satu titik lokasi.'],
  polls: ['Jajak pendapat', 'Buat pertanyaan dengan dua hingga lima pilihan.'],
  disappearing: ['Pesan sementara', 'Atur masa tampil pesan baru 24 jam, 7 hari, atau 90 hari.'],
  groups: ['Pengelolaan grup', 'Buat grup serta kelola nama, deskripsi, dan peserta saat akun menjadi admin.']
};
const hasFeature = (key, accountId) => {
  const defaults = D.prefs.whatsapp?.defaults || {};
  const override = D.prefs.whatsapp?.accounts?.[accountId]?.[key];
  return override ?? defaults[key] ?? true;
};
const can = (c, key) => Boolean(c && hasFeature(key,c.acc));
const featureAny = key => D.accounts.some(a => (U.acc === 'all' || a.id === U.acc) && hasFeature(key,a.id));
const archived = c => can(c,'organize') && c.archived;
const isPinned = c => can(c,'organize') && c.chatPinned;
const featureState = {account:'all'};
const FEATURE_GROUPS=[
  ['Kotak masuk & daftar',['organize','favorites','groups']],
  ['Pesan & keamanan',['quotes','reactions','forward','edit','disappearing']],
  ['Media & berbagi',['media','shares','polls']]
];
function featureSettings() {
  const id = featureState.account;
  const isMgr = canManageWorkspace();
  const dis = isMgr ? '' : ' disabled';
  const overrides = D.prefs.whatsapp?.accounts?.[id] || {};
  const description = id === 'all' ? 'Pengaturan ini dipakai oleh akun yang mengikuti default.' : 'Pilih Ikuti default untuk memakai pengaturan workspace.';
  const warn = !isMgr ? UI.callout({tone:'amber',icon:'lock-keyhole',title:uiT('Read-only feature settings','Pengaturan fitur baca-saja'),text:uiT('Only Head Admin or Supervisor can change WhatsApp feature toggles.','Hanya Head Admin atau Supervisor yang dapat mengubah fitur WhatsApp.')}) : '';
  const rowHtml=key=>{
    const [name,desc]=CHAT_FEATURES[key];
    const enabled = hasFeature(key,id);
    const control = id === 'all'
      ? '<button type="button" class="switch '+(enabled?'on':'')+'" role="switch" aria-label="'+E(name)+'" aria-checked="'+enabled+'" '+wbAct('featureToggle',key)+dis+'><i></i></button>'
      : '<select class="select" aria-label="'+E(name)+'" data-feature="'+key+'"'+dis+'>' + opt('inherit','Ikuti default ('+(hasFeature(key,'all')?'aktif':'mati')+')',overrides[key]===undefined?'inherit':String(overrides[key])) + opt('true','Aktif',String(overrides[key])) + opt('false','Mati',String(overrides[key])) + '</select>';
    return '<div class="feature-row"><div><b>'+E(name)+'</b><small>'+E(desc)+'</small></div>'+control+'</div>';
  };
  return warn + '<section class="record feature-panel">' + cardTitle('sliders-horizontal','Fitur WhatsApp',description) +
    '<label class="field">Cakupan pengaturan<select id="feature-scope">' + opt('all','Default workspace',id) +
    D.accounts.map(a=>opt(a.id,a.name,id)).join('') + '</select></label>' +
    FEATURE_GROUPS.map(([groupName,keys])=>'<div class="feature-group"><h3>'+E(groupName)+'</h3><div class="feature-list">'+keys.map(rowHtml).join('')+'</div></div>').join('') +
    '<small>Perubahan berlaku di menu, toolbar, dan palet perintah. Data demo tetap tersimpan.</small></section>';
}
function setFeature(key, value) {
  if (!canManageWorkspace()) { notify(uiT('Only Head Admin or Supervisor can change WhatsApp features','Hanya Head Admin atau Supervisor yang dapat mengubah fitur WhatsApp')); return; }
  if (!CHAT_FEATURES[key]) return;
  D.prefs.whatsapp ||= {defaults:{},accounts:{}};
  const id=featureState.account;
  if (id==='all') D.prefs.whatsapp.defaults[key]=value;
  else {
    const overrides=D.prefs.whatsapp.accounts[id] ||= {};
    if(value===undefined) delete overrides[key];
    else overrides[key]=value;
  }
  if ((U.tab==='Arsip'&&!featureAny('organize')) || (U.tab==='Favorit'&&!featureAny('favorites'))) U.tab='Semua';
  refresh();
  const selector=id==='all'?'[data-w="featureToggle"][data-id="'+key+'"]':'[data-feature="'+key+'"]';
  $(selector)?.focus();
}
function inboxTabs() {
  return ['Semua','Belum dibaca',...(featureAny('favorites')?['Favorit']:[]),'Grup'];
}
function chatVisible(c) {
  return (U.acc==='all'||c.acc===U.acc)&&matchesInboxTab(c,U.tab);
}
function matchesInboxTab(c,tab) {
  if(tab==='Arsip') return Boolean(archived(c));
  if(archived(c)) return false;
  if(tab==='Belum dibaca') return Boolean(c.unread);
  if(tab==='Favorit') return can(c,'favorites') && Boolean(c.favorite ?? c.star);
  if(tab==='Grup') return c.group;
  return true;
}
const isExpired = m => Boolean(m.expiresAt && m.expiresAt<=Date.now());
const hiddenForMe=m=>m.hiddenFor?.includes(D.team?.find(person=>person.name===D.prefs.activeAdmin)?.id);
const visibleMessages = c => c.messages.filter(m=>!m.removed&&!isExpired(m)&&!hiddenForMe(m));
const expiryForChat = c => c.disappearSeconds ? {expiresAt:Date.now()+c.disappearSeconds*1000} : {};
const TEMPORARY_TIMERS = [['0','Mati'],['86400','24 jam'],['604800','7 hari'],['7776000','90 hari']];
function pruneExpired() {
  let changed=false;
  for(const c of D.chats){
    const expired=new Set(c.messages.filter(isExpired).map(m=>m.id));
    if(!expired.size)continue;
    c.messages=c.messages.map(m=>expired.has(m.id)?{id:m.id,kind:m.kind,time:m.time,removed:true,text:''}:m);
    c.pins=c.pins.filter(p=>!expired.has(p.mid));
    if(expired.has(c.replyTo))delete c.replyTo;
    changed=true;
  }
  if(changed)save();
  return changed;
}
const quotedText = m => m.removed||isExpired(m)||hiddenForMe(m)?uiT('Message unavailable','Pesan tidak tersedia'):m.revoked?'Pesan telah dihapus':m.text||m.file?.name||m.share?.label||'Lampiran';
const ownerLabel = (c,m) => m.kind==='out'?'Anda':c.name;
function pushDemoMessage(c,fields) {
  const record={id:makeId(),kind:'out',by:currentAdmin(),time:clockNow(),sentAt:Date.now(),text:'',...expiryForChat(c),...fields};
  c.messages.push(record);
  c.time=record.time;
  return record;
}
const editable = m => m.kind==='out' && (m.text || m.file?.type?.startsWith('image/')) && !m.share &&
  Number.isFinite(m.sentAt) && Date.now()-m.sentAt<15*60*1000;
const forwardable = m => !m.share && Boolean(m.text||m.file);
function chatSort(a,b) {
  return Number(Boolean(isPinned(b)))-Number(Boolean(isPinned(a))) ||
    Number(b.messages.at(-1)?.sentAt||0)-Number(a.messages.at(-1)?.sentAt||0);
}
function chatPreview(c) {
  const last=visibleMessages(c).at(-1);
  return last?(last.kind==='out'?(D.prefs.language==='id'?'Anda: ':'You: '):'')+quotedText(last):'Mulai percakapan';
}
function selectedMessage(c, id) { return visibleMessages(c).find(m=>m.id===id && !m.revoked); }
function chatFeatureCommands(c, add) {
  const include=(key,id,label,icon,value,aliases='')=>{
    if(!key || can(c,key)) add(id,label,'Percakapan',icon,()=>whatsCommand(id,value,c),aliases);
  };
  include('organize','pinChat',c.chatPinned?'Lepas pin chat':'Sematkan chat','pin',c.id);
  include('organize','archiveChat',archived(c)?'Keluarkan dari arsip':'Arsipkan chat',archived(c)?'archive-restore':'archive',c.id);
  include('favorites','favorite',(c.favorite??c.star)?'Hapus dari favorit':'Tambahkan ke favorit','star',c.id);
  if(!c.unread) include('favorites','markUnread','Tandai belum dibaca','circle-dot',c.id);
  else include('favorites','markRead','Tandai sudah dibaca','check-check',c.id);
  include(null,'find','Cari di percakapan','search',c.id,'cari pesan dalam chat');
  include('media','gallery','Media dan dokumen','image',c.id,'galeri dokumen foto video');
  if(can(c,'media')||can(c,'polls')||can(c,'shares')) include(null,'attachments','Lampirkan atau bagikan','paperclip',c.id,'lampiran polls lokasi kontak');
  if(!c.group||groupAdmin(c)) include('disappearing','temporary','Pesan sementara','clock-3',c.id,'durasi pesan hapus otomatis');
  if(c.group) include('groups','groupInfo','Info dan pengaturan grup','users-round',c.id,'peserta admin grup');
  if(visibleMessages(c).some(m=>m.starred&&!m.revoked)) include('reactions','starred','Pesan berbintang','star',c.id);
}
function chatChoice(icon,label,key,id='',description='',cls='') {
  return UI.pickerRow({leading:I(icon,17),title:label,subtitle:description,attrs:wbAct('wa:'+key,id),cls});
}
function quoteContent(c,m){
 return '<b>'+E(ownerLabel(c,m))+'</b><span>'+E(quotedText(m))+'</span>';
}
function replyStrip(c) {
  const m=(c.replyTo && can(c,'quotes'))?selectedMessage(c,c.replyTo):null;
  if(!m||U.compose==='Catatan') return '';
  return `<div class="composer-quote" aria-label="Sedang membalas"><button type="button" class="quote-jump" ${wbAct('wa:gotoMessage',m.id)} aria-label="Lihat pesan yang dibalas">${quoteContent(c,m)}</button>${wbBtn('x','Batalkan balasan ke pesan ini','wa:unquote')}</div>`;
}
function messageExtras(m,c) {
  let quote='';
  if(m.quote){
    const source=selectedMessage(c,m.quote.id);
    quote=source?`<button type="button" class="message-quote quote-jump" ${wbAct('wa:gotoMessage',source.id)} aria-label="Lihat pesan asli">${quoteContent(c,source)}</button>`:
      `<div class="message-quote"><b>${E(m.quote.who)}</b><span>${E(quotedText(c.messages.find(x=>x.id===m.quote.id)||m.quote))}</span></div>`;
  }
  const forwarded=m.forwarded?'<small class="forwarded">'+I('move-right',12)+' Diteruskan</small>':'';
  return forwarded+quote;
}
function shareBody(m) {
  const s=m.share;
  if(!s) return '';
  if(s.kind==='poll'){
    const votes=Array.isArray(s.votes)?s.votes:[];
    const total=votes.length;
    return '<div class="share-box poll-box"><b>'+I('list-checks',15)+' '+E(s.label)+'</b>'+
      s.items.map((label,idx)=>{
        const chosen=votes.includes(idx);
        const count=chosen?1:0;
        const pct=total?Math.round((count/total)*100):0;
        return '<button type="button" class="poll-option'+(chosen?' chosen':'')+'" aria-pressed="'+chosen+'" '+wbAct('wa:votePoll',m.id+'|'+idx)+'>'+
          '<span class="poll-row">'+I(chosen?'check-circle-2':'circle-dot',14)+'<span class="poll-label">'+E(label)+'</span><small class="poll-count">'+count+'</small></span>'+
          (total?'<span class="poll-bar"><i style="width:'+pct+'%"></i></span>':'')+
        '</button>';
      }).join('')+
      '<small class="poll-total">'+(total?total+' suara':'Ketuk pilihan untuk memilih')+'</small></div>';
  }
  if(s.kind==='location') return '<div class="share-box"><b>'+I('compass',16)+' '+E(s.label)+'</b><a href="https://www.openstreetmap.org/?mlat='+E(s.lat)+'&amp;mlon='+E(s.lon)+'#map=16/'+E(s.lat)+'/'+E(s.lon)+'" target="_blank" rel="noopener noreferrer">Buka peta · '+E(s.lat)+', '+E(s.lon)+'</a></div>';
  return '<div class="share-box contact-share"><b>'+I('contact',16)+' '+E(s.label)+'</b><span>'+E(s.phone)+'</span><div class="share-actions"><button type="button" class="share-btn" '+wbAct('wa:copyContact',m.id)+'>'+I('copy',13)+'Salin nomor</button><button type="button" class="share-btn primary-tint" '+wbAct('wa:chatContact',m.id)+'>'+I('message-circle',13)+'Buka chat</button></div></div>';
}
function messageFile(m,c,source) {
  if(!m.file) return '';
  if(!can(c,'media')) return '<small class="attachment-name">'+I('paperclip',13)+' '+E(m.file.name)+'</small>';
  const f=m.file;
  if(source?.type.startsWith('image/')){
    return '<button type="button" class="media-inline-card attachment-view" title="'+E(f.name)+'" '+wbAct('wa:openMedia',m.id)+'><img class="media-inline-img" alt="'+E(f.name)+'" src="'+E(source.src)+'" loading="lazy" decoding="async"></button>';
  }
  const preview=I(source?.type==='application/pdf'?'file-text':'paperclip',15);
  return '<button type="button" class="order-file attachment-view" '+wbAct('wa:openMedia',m.id)+'>'+preview+E(f.name)+'</button>';
}
function sendQuoted(c, message) {
  const source=can(c,'quotes')?selectedMessage(c,c.replyTo):null;
  if(source) message.quote={id:source.id,who:ownerLabel(c,source),text:quotedText(source)};
  return pushDemoMessage(c,message);
}
