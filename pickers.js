// Keep single-step choices at the control that opened them.
function openCompactPicker(anchor,kind,c){
  if(!['assign','changeStatus','emoji','quick'].includes(kind))return false;
  if(popupOpenFor(anchor,kind)){closePopup(true);return true}
  const check=selected=>selected?I('check',16):'';
  if(kind==='assign'||kind==='changeStatus'){
    const owner=kind==='assign';
    const heading=owner?uiT('Chat owner','Pemilik chat'):uiT('Status','Status');
    const values=owner?staffList():STATUS;
    const options=values.map((value,i)=>{
      const error=owner&&ownerChangeError(c,value);
      const hint=error?'<small>'+E(uiT('Unavailable','Tidak tersedia'))+'</small>':
        check(value===(owner?c.owner:c.status));
      return [String(i),owner?'user-round':'circle-dot',value,
        ()=>runAction(owner?'setOwner':'setStatus',value),hint,Boolean(error)];
    });
    const groups=[[heading,options]];
    if(owner){
      const pending=D.handovers.find(h=>!h.done&&h.chat===c.id);
      groups.push([uiT('Tasks keep their owners','Pemilik tugas tetap'),[
        ['handover','repeat-2',pending?uiT('View handover','Lihat serah terima'):uiT('Request handover','Ajukan serah terima'),
          ()=>pending?runAction('showShift',pending.id):runAction('newShift',c.id)]
      ]]);
    }
    const help=owner?'<p class="owner-picker-help">'+E(uiT('A chat owner needs access to reply from this number.','Pemilik chat perlu akses untuk membalas dari nomor ini.'))+'</p>':'';
    actionMenu(anchor,kind,heading,groups,'field-picker',help);
    return true;
  }
  if(kind==='emoji'){
    const choices=['🙏','😊','👍','📦','✨','💚','✅','👋'];
    const options=choices.map(emoji=>[emoji,'',emoji,()=>{
      const input=$('#composer');
      if(!input)return;
      input.setRangeText(emoji,input.selectionStart,input.selectionEnd,'end');
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.focus({preventScroll:true});
    }]);
    actionMenu(anchor,kind,uiT('Insert emoji','Sisipkan emoji'),[['',options]],'emoji-picker');
    return true;
  }
  const snippets=D.snippets.map((s,i)=>[
    String(i),'',s.key,()=>runAction('useSnippet',s.key),
    '<small class="snippet-example">'+E(fillText(c,s.text,s.key))+'</small>'
  ]);
  const heading=uiT('Quick replies','Balasan cepat');
  actionMenu(anchor,kind,heading,[[heading,snippets],['',[
    ['manage','settings-2',uiT('Manage shortcuts','Kelola pintasan'),()=>runAction('settingsTab','Autofill')]
  ]]],'snippet-picker');
  return true;
}
