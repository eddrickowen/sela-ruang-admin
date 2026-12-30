function messageRow(id){
  return [...document.querySelectorAll('[data-msg]')].find(row=>row.dataset.msg===id);
}

function actionMenu(anchor,type,label,sections,style='',headerHtml='',point=null){
  if(!point&&popupOpenFor(anchor,type)){closePopup(true);return}
  const actions=new Map();
  const markup=sections.filter(([,items])=>items.length).map(([title,items])=>{
    const entries=items.map(([key,icon,text,run,tail='',disabled=false])=>{
      if(!disabled)actions.set(key,{run});
      return popupItem(icon,text,key,tail,disabled);
    }).join('');
    return '<div class="pop-group">'+(title?'<span>'+E(title)+'</span>':'')+entries+'</div>';
  }).join('');
  mountPopup(anchor,type,label,headerHtml+markup,actions,style,point);
}

function accountFilter(anchor=$('.account-switch')){
  if(!anchor||U.page!=='inbox'||(U.mobile==='thread'&&window.matchMedia?.('(max-width: 640px)').matches)){
    U.mobile='list';
    go('inbox');
    anchor=$('.account-switch');
  }
  if(!anchor)return;
  const done=I('check',15);
  const options=[['all','layers-3','Semua akun'],...D.accounts.map(a=>[a.id,a.icon,a.name])];
  actionMenu(anchor,'accounts','Akun WhatsApp',[['',options.map(([id,icon,name])=>[
    id,icon,name,()=>runAction('filterAccount',id),id===U.acc?done:''
  ])]],'account-popup');
}

function showAttachmentMenu(c,anchor=$('[data-w="attachmentDropdown"]')){
  if(!anchor||!c)return;
  const options=[
    ['media','image','Foto, video, audio & dokumen','addMedia'],
    ['media','smile','Stiker WebP','addMedia','sticker'],
    ['shares','contact','Kontak','shareContact'],
    ['shares','compass','Lokasi','shareLocation'],
    ['polls','list-checks','Jajak pendapat','poll']
  ];
  actionMenu(anchor,'attachments','Lampirkan atau bagikan',[['',options.filter(([flag])=>can(c,flag)).map(([,icon,text,key,id])=>[
    key+(id||''),icon,text,()=>whatsCommand(key,id,c)
  ]).concat([['schedule','calendar-clock',uiT('Schedule message','Jadwalkan pesan'),()=>scheduleEditor(c)]])]],'attachment-popup');
}

function msgMenu(c,id,anchor,point=null){
  const m=c&&selectedMessage(c,id);
  if(!m)return;
  if(!anchor){
    closeModal();
    showThreadOnlyIfNeeded();
    anchor=messageRow(id)?.querySelector('.message-dropdown');
  }
  if(!anchor)return;
  const wa=(flag,key,icon,label)=>can(c,flag)?[[key,icon,label,()=>whatsCommand(key,m.id,c)]]:[];
  const selection=readMessageSelection(c,id);
  const sela=(action,icon,label)=>[action,icon,label,()=>{
    U.selectedText=selection;
    runAction(action,id);
  }];
  const pinned=c.pins.some(p=>p.mid===id&&p.text===selection);
  if(isViewer()){
    actionMenu(anchor,'message','Tindakan pesan',[
      ['Sela',[sela('newNote','lock-keyhole','Catatan internal'),sela('askSelected','sparkles','Tanya AI')]]
    ],'message-popup','',point);
    return;
  }
  if(desk.taskSource&&!desk.taskSource.reply){
    const label=uiT('Open chat to reply','Buka chat untuk membalas');
    actionMenu(anchor,'message',label,[['',[
      ['quote','corner-down-left',label,()=>can(c,'quotes')?whatsCommand('quote',m.id,c):startSourceReply(c)],
      ['save-list','folder',uiT('Save to list','Simpan ke daftar'),()=>saveMessagesDialog(c,new Set([id]))]
    ]]],'message-popup','',point);
    return;
  }
  const standard=[
    ...wa('quotes','quote','corner-down-left','Balas'),
    ...wa('reactions','react','smile','Beri reaksi'),
    ...(forwardable(m)&&D.chats.some(other=>other.id!==c.id&&other.acc===c.acc)?wa('forward','forward','move-right','Teruskan'):[]),
    ...wa('reactions','starMessage','star',m.starred?'Hapus bintang':'Bintangi pesan'),
    ...(editable(m)?wa('edit','editMessage','pen-line','Edit pesan'):[]),
    ...wa('edit','deleteMessage','trash-2','Hapus pesan')
  ];
  actionMenu(anchor,'message','Tindakan pesan',[
    ['',standard],
    ['Sela',[
      ...(can(c,'quotes')?[['schedule-reply','calendar-clock',uiT('Schedule reply','Jadwalkan balasan'),()=>scheduleEditor(c,m.id)]]:[]),
      ['save-list','folder',uiT('Save to list','Simpan ke daftar'),()=>saveMessagesDialog(c,new Set([id]))],
      ['select-set','square-check',uiT('Select messages','Pilih pesan'),()=>startPicking(c,null,id)],
      sela('askSelected','sparkles','Tanya AI'),
      sela('pinMessage','pin',pinned?'Lepas pin kutipan':'Pin kutipan'),
      sela('taskFromMsg','calendar-check-2','Buat tugas dari pesan')
    ]]
  ],'message-popup','',point);
}

let messageSelection=null;
document.addEventListener('selectionchange',()=>{
  const sel=window.getSelection();
  const start=sel?.anchorNode?.parentElement?.closest('.msgtext');
  const end=sel?.focusNode?.parentElement?.closest('.msgtext');
  const text=sel?.toString().trim();
  if(text&&start&&start===end){
    messageSelection={chat:U.chat,id:start.closest('[data-msg]').dataset.msg,text};
  }
});

function readMessageSelection(c,id){
  const m=selectedMessage(c,id);
  const sel=messageSelection;
  messageSelection=null;
  if(sel?.chat===c.id&&sel.id===id&&m.text.includes(sel.text))return sel.text;
  return quotedText(m);
}

const REACTION_CHOICES=[
  ['👍','Suka'],['❤️','Hati'],['😂','Tertawa'],['😮','Terkejut'],['😢','Sedih'],['🙏','Terima kasih']
];
function openReactionPicker(c,m,anchor=messageRow(m.id)?.querySelector('.message-reaction'),point=null){
  if(!anchor||!can(c,'reactions'))return;
  if(!point&&popupOpenFor(anchor,'reaction')){closePopup(true);return}
  const options=new Map();
  const rows=REACTION_CHOICES.map(([emoji,label],i)=>{
    const id=String(i);
    const selected=m.reaction===emoji;
    options.set(id,{run:()=>whatsCommand('applyReaction',m.id+'|'+emoji,c)});
    return `<button type="button" role="menuitemradio" aria-checked="${selected}" aria-label="${selected?'Hapus reaksi ':''}${label}" title="${label}" ${wbAct('popRun',id)}>${emoji}</button>`;
  }).join('');
  mountPopup(anchor,'reaction','Reaksi pesan',rows,options,'reaction-popup',point);
}

function currentMessageEdit(c){
  return c&&desk.messageEdit?.chat===c.id?desk.messageEdit:null;
}
function startMessageEdit(c,m){
  closeModal();
  showThreadOnlyIfNeeded();
  U.compose=c.delivery='Balasan';
  desk.messageEdit={chat:c.id,id:m.id,text:m.text};
  refreshComposer(c);
  const input=$('#composer');
  input?.setSelectionRange?.(input.value.length,input.value.length);
}
function cancelMessageEdit(){
  desk.messageEdit=null;
  if(active())refreshComposer(active());
}
function saveMessageEdit(c,text){
  const update=currentMessageEdit(c);
  if(!update)return;
  const m=selectedMessage(c,update.id);
  const check=canSendAs(account(m?.fromAcc||c.acc),c);
  if(!check.ok){notify(check.reason);return}
  if(!can(c,'edit')||!m||!editable(m)){cancelMessageEdit();notify('Pesan ini sudah tidak dapat diedit');return}
  if(!text&&!m.file){notify('Isi pesan sebelum menyimpan');return}
  m.text=text;
  m.edited=true;
  desk.messageEdit=null;
  save();
  updateMessage(c,m.id);
  refreshComposer(c);
}

document.addEventListener('contextmenu',event=>{
  const row=event.target.closest('[data-msg]');
  if(!row||event.target.closest('a,input,textarea,select,[contenteditable="true"]'))return;
  const anchor=row.querySelector('.message-dropdown');
  if(anchor){
    event.preventDefault();
    msgMenu(active(),row.dataset.msg,anchor,{x:event.clientX,y:event.clientY});
  }
});

let touchAction=null;
let suppressTouchClick=null;
function resetChatGesture(){
  if(!touchAction)return;
  clearTimeout(touchAction.timer);
  touchAction.target.style.removeProperty('--swipe-offset');
  touchAction.target.classList.remove('is-swiping','swipe-ready');
  touchAction=null;
}

document.addEventListener('pointerdown',event=>{
  if(event.pointerType!=='touch'||event.isPrimary===false)return;
  const row=event.target.closest('.chatrow');
  const message=event.target.closest('[data-msg]');
  if(!row&&(!message||event.target.closest('button,a,input,textarea,select')))return;
  resetChatGesture();
  const target=row||message;
  const options=row?row.parentElement.querySelector('.rowmore'):target.querySelector('.message-dropdown');
  if(!options)return;
  const gesture={
    target,row,message,options,id:event.pointerId,x:event.clientX,y:event.clientY,
    swipe:false,pressed:false,canReply:!row&&can(active(),'quotes')
  };
  touchAction=gesture;
  gesture.timer=setTimeout(()=>{
    if(touchAction!==gesture||!target.isConnected)return;
    gesture.pressed=true;
    suppressTouchClick=target;
    if(row){
      openRowMenu(row.dataset.id,{x:gesture.x,y:gesture.y},options);
    }else msgMenu(active(),message.dataset.msg,options,{x:gesture.x,y:gesture.y});
  },510);
});

document.addEventListener('pointermove',event=>{
  const gesture=touchAction;
  if(!gesture||gesture.id!==event.pointerId||gesture.pressed)return;
  if(!gesture.target.isConnected){resetChatGesture();return}
  const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
  if(Math.abs(dx)<9&&Math.abs(dy)<9)return;
  clearTimeout(gesture.timer);
  if(!gesture.swipe&&(Math.abs(dy)>Math.abs(dx)||dx<0||!gesture.canReply)){resetChatGesture();return}
  gesture.swipe=true;
  gesture.target.classList.add('is-swiping');
  const drag=Math.max(0,dx);
  const distance=drag<=54?drag:54+Math.min(22,(drag-54)*.28);
  gesture.target.style.setProperty('--swipe-offset',distance+'px');
  gesture.target.classList.toggle('swipe-ready',drag>=50);
});

document.addEventListener('pointerup',event=>{
  const gesture=touchAction;
  if(!gesture||gesture.id!==event.pointerId)return;
  const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
  const reply=gesture.swipe&&dx>=50&&Math.abs(dy)<dx;
  if(gesture.swipe||gesture.pressed)suppressTouchClick=gesture.target;
  resetChatGesture();
  if(reply)whatsCommand('quote',gesture.message.dataset.msg);
  const suppressed=suppressTouchClick;
  setTimeout(()=>{if(suppressTouchClick===suppressed)suppressTouchClick=null},350);
});
document.addEventListener('pointercancel',event=>{
  if(touchAction?.id===event.pointerId)resetChatGesture();
});
document.addEventListener('click',event=>{
  if(suppressTouchClick?.contains(event.target)){
    suppressTouchClick=null;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
},true);
