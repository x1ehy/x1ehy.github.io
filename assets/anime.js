(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const labels = {watched:'看过', watching:'在看', plan:'想看', star:'神作'};
  const icons = {
    pencil:'<path d="M12 20h9M4 15 16.5 2.5a2.12 2.12 0 0 1 3 0l2 2a2.12 2.12 0 0 1 0 3L9 20l-6 1 1-6ZM14 5l5 5"/>',
    quote:'<path d="M21 13a5 5 0 0 1-5 5H9l-6 4V8a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5zM8 9h8m-8 4h5"/>',
    star:'<path d="m12 2 3 6.6 7 .9-5.1 5 1.2 7-6.1-3.3-6.1 3.3 1.2-7-5.1-5 7-.9Z"/>',
    more:'<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="4"/>',
    grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5"/>',
    plus:'<path d="M5 12h14M12 5v14"/>',
    shuffle:'<path d="M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2q3 0 5-4m4-5q2-3 5-3h2m-3-3 3 3-3 3"/>',
    settings:'<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',
    search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
    close:'<path d="m5 5 14 14M5 19 19 5"/>',
    arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
    external:'<path d="M5 19 19 5M6 5h13v13"/>'
  };
  function icon(target,key) {
    target.innerHTML = '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+icons[key]+'</svg>';
  }
  $$('[data-icon]').forEach(el => icon(el,el.dataset.icon));
  const el = (tag,cls,text) => {
    const node = document.createElement(tag);
    if(cls) node.className = cls;
    if(text) node.textContent = text;
    return node;
  };
  const storageKey = 'yanamixx:anime:v1';
  const tabs = $$('.tabs button');
  const list = $('#shelf-list'), query = $('#filter'), editor = $('#editor'), manager = $('#storage');
  const clean = s => s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu,'');
  const isMatch = (item,q) => [item.title,item.alias,item.name,item.year,item.note||''].some(t => clean(t).includes(q));
  const sameTitle = (x,y) => x.id===y.id || clean(x.title)===clean(y.title);
  let base = [], rows = [], current = 'watching', grid = false, undo = null, timer, startX, startY;
  let editing, selected, pending, controller, lastPick;
  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function warn(message){
    $('#notice').textContent=message;
    $('#notice').hidden=false;
  }
  function write(key,value) {
    try { localStorage.setItem(key,value); return true; }
    catch { warn('浏览器无法保存这次修改，请在离开前导出番单。'); return false; }
  }
  // A validated list can be shared as a plain JSON file. Allow only known cover sources.
  function sanitize(item) {
    if (!item || typeof item.title!=='string' || !clean(item.title) || item.title.length>140 ||
        !['watched','watching','plan'].includes(item.status) || typeof item.star!=='boolean' ||
        typeof item.id!=='string' || !/^(?:\d{1,10}|local-[a-z0-9-]{6,60})$/.test(item.id)) throw Error('条目格式有误');
    const safe = (key,len) => typeof item[key]==='string' ? item[key].trim().slice(0,len) : '';
    const image = safe('cover',250);
    if(image && image!=='../assets/posters/'+item.id+'.webp' &&
        !/^https:\/\/lain\.bgm\.tv\/(?:r\/\d+\/)?pic\/cover\/[a-z0-9/_-]+\.(?:jpe?g|png|webp)$/i.test(image)) throw Error('封面地址无效');
    const record={id:item.id,title:item.title.trim(),status:item.status,star:item.star,year:safe('year',4),type:safe('type',15),name:safe('name',180),alias:safe('alias',150),cover:image};
    if(item.note!=null){
      if(typeof item.note!=='string'||item.note.length>10000)throw Error('短评内容无效');
      record.note=item.note.trim();
    }
    return record;
  }
  function validate(data) {
    if(!Array.isArray(data)||data.length>4000) throw Error('需要番单 JSON 数组');
    const ids=new Set(), titles=new Set();
    return data.map(raw=>{
      const item=sanitize(raw), key=clean(item.title);
      if(ids.has(item.id)||titles.has(key)) throw Error('重复条目 '+item.title);
      ids.add(item.id); titles.add(key);
      return item;
    });
  }
  function persist(){
    const original = new Map(base.map(x=>[x.id,x]));
    const changed = rows.filter(x=>JSON.stringify(x)!==JSON.stringify(original.get(x.id)));
    const ids = new Set(rows.map(x=>x.id));
    const removed = base.filter(x=>!ids.has(x.id)).map(x=>x.id);
    const ok = write(storageKey,JSON.stringify({changed,removed}));
    $('#local-hint').textContent = !ok ? '修改仅在本次打开时有效。' : changed.length||removed.length ?
      '本机有修改，仅在当前浏览器生效。' : '修改仅保存在当前浏览器。';
    return ok;
  }
  function hydrate() {
    rows=base.slice();
    const saved=read(storageKey);
    if(!saved) return;
    try {
      const diff=JSON.parse(saved), changes=validate(diff.changed), deleted=new Set(diff.removed);
      const edits=new Map(changes.map(x=>[x.id,x]));
      const known=new Set(base.map(x=>x.id));
      const result=base.filter(x=>!deleted.has(x.id)).map(x=>({...x,...edits.get(x.id)}));
      const extra=changes.filter(x=>!known.has(x.id)&&!result.some(a=>sameTitle(a,x)));
      rows=validate([...extra,...result]);
      if(changes.length||deleted.size) $('#local-hint').textContent='本机有修改，仅在当前浏览器生效。';
    } catch { warn('未能读取本机修改，正在显示网站公开版。'); }
  }
  function poster(node,item,lazy=true) {
    const initial=el('span','initial',Array.from(item.title).slice(0,2).join(''));
    initial.setAttribute('aria-hidden','true');
    node.replaceChildren(initial);
    if(!item.cover)return;
    const img=el('img');
    img.alt=''; img.loading=lazy?'lazy':'eager';
    img.referrerPolicy='no-referrer';
    img.addEventListener('error',()=>img.remove(),{once:true});
    img.src=item.cover;
    node.append(img);
  }
  const meta = item => [item.year,item.type==='TV'?'TV 动画':item.type,labels[item.status]].filter(Boolean).join(' · ');
  function action(cls,label,actionName,iconName,text) {
    const node=el('button',cls,text);
    node.type='button'; node.dataset.action=actionName;
    node.setAttribute('aria-label',label);
    if(iconName) icon(node,iconName);
    return node;
  }
  function card(item,i) {
    const li=el('li','show-item'), info=el('div','show-data');
    li.dataset.id=item.id;
    const image=action('poster','查看 '+item.title,'edit');
    poster(image,item,i>5);
    const title=action('show-title',item.title,'edit',null,item.title);
    title.title=item.title;
    const buttons=el('div','buttons');
    const star=action('square star-btn',(item.star?'取消神作 ':'标为神作 ')+item.title,'star','star');
    star.setAttribute('aria-pressed',String(item.star));
    star.title=item.star?'取消神作':'标为神作';
    const more=action('square more-btn','管理 '+item.title,'edit','more');
    more.title='更改状态或移除';
    const advance=item.status!=='watched';
    const text={plan:'开始看',watching:'移至看过',watched:'查看详情'}[item.status];
    const quick=action('quick'+(advance?' advance':''),text+' '+item.title,advance?'next':'edit',null,text);
    buttons.append(star,more,quick);
    info.append(title);
    if(item.name && clean(item.name)!==clean(item.title)){
      info.append(el('p','native-name',item.name));
    }
    const note=action('note-link'+(item.note?' written':''),(item.note?'查看 comment · ':'写 comment · ')+item.title,'note');
    note.setAttribute('aria-haspopup','dialog');
    icon(note,item.note?'quote':'pencil');
    note.append(el('span','note-label','comment'));
    if(item.note){
      li.classList.add('has-note');
      note.append(el('span','note-preview',item.note));
    }
    info.append(el('p','meta',meta(item)),note,buttons);
    li.append(image,info);
    return li;
  }
  function render() {
    const term=query.value.trim(),q=clean(term);
    const active=term?rows.filter(x=>q && isMatch(x,q)):rows.filter(x=>current==='star'?x.star:x.status===current);
    for(const tab of tabs) {
      const on = tab.id===current;
      tab.setAttribute('aria-selected',String(on));
      tab.tabIndex=on?0:-1;
      tab.querySelector('b').textContent=rows.filter(x=>tab.id==='star'?x.star:x.status===tab.id).length;
    }
    $('#summary').textContent='Yanamixx 的 '+rows.length+' 部番剧';
    $('#results').setAttribute('aria-labelledby',current);
    $('#feedback').hidden=!term;
    $('#feedback').textContent=term?'全部分类中找到 '+active.length+' 部':'';
    $('#empty-list').hidden=!!active.length;
    if(!active.length) {
      const star=!term&&current==='star';
      $('#empty-list h2').textContent=term?'没有找到这部番':star?'哪一部值得一颗星？':'还没有「'+labels[current]+'」的番剧';
      $('#empty-list p').textContent=term?'换个关键词，或直接加入番单。':star?'轻点任意作品的星标，原来的观看状态会保留。':'添加一部番剧，或去其他分类更改状态。';
      $('#empty-list button').textContent=star?'去看过的番剧':'添加番剧';
    }
    list.classList.toggle('grid',grid);
    $('#layout').title=grid?'切换为列表':'切换为海报墙';
    $('#layout').setAttribute('aria-label',$('#layout').title);
    icon($('#layout'),grid?'list':'grid');
    list.replaceChildren(...active.map(card));
    window.dispatchEvent(new Event('resize'));
  }
  function changeTab(id,focus=false){
    if(!tabs.some(x=>x.id===id))return;
    current=id; query.value='';
    history.replaceState(null,'','#'+id);
    render();
    if(focus) $('#'+id).focus({preventScroll:true});
    if($('.tab-line').getBoundingClientRect().top<2) $('.tab-line').scrollIntoView({block:'start',behavior:'instant'});
  }
  function toast(message,previous) {
    clearTimeout(timer);
    undo=previous;
    $('.snack span').textContent=message;
    $('.snack button').hidden=!undo;
    $('.snack').hidden=false;
    timer=setTimeout(()=>{ $('.snack').hidden=true;undo=null; },6500);
  }
  function commit(next,message,tab) {
    const before={rows,current,term:query.value,top:scrollY};
    rows=next;
    const stored=persist();
    if(tab) changeTab(tab);
    else render();
    toast(stored?message:'未能保存到浏览器，请先导出备份',before);
  }
  $('.snack button').onclick=()=>{
    if(!undo)return;
    rows=undo.rows;
    persist();
    changeTab(undo.current);
    query.value=undo.term;render();
    scrollTo({top:undo.top,behavior:'instant'});
    toast('已撤销');
  };
  function selectTabFromHash(){
    const id=location.hash.slice(1);
    if(tabs.some(x=>x.id===id))current=id;
    render();
  }
  window.addEventListener('hashchange',selectTabFromHash);
  tabs.forEach((tab,i)=>{
    tab.onclick=()=>changeTab(tab.id);
    tab.onkeydown=e=>{
      const n={ArrowRight:(i+1)%4,ArrowLeft:(i+3)%4,Home:0,End:3}[e.key];
      if(n===undefined)return;
      e.preventDefault();changeTab(tabs[n].id,true);
    };
  });
  const results=$('#results');
  results.addEventListener('touchstart',e=>{
    startX=e.touches.length===1?e.touches[0].clientX:null;
    startY=e.touches[0].clientY;
  },{passive:true});
  results.addEventListener('touchend',e=>{
    if(startX===null||query.value||e.touches.length)return;
    const dx=e.changedTouches[0].clientX-startX,dy=e.changedTouches[0].clientY-startY;
    if(Math.abs(dx)<Math.max(70,Math.abs(dy)*2)||startX<24||startX>innerWidth-24)return;
    const target=tabs[tabs.findIndex(t=>t.id===current)+(dx<0?1:-1)];
    if(target)changeTab(target.id);
  },{passive:true});
  query.oninput=render;
  $('#layout').onclick=()=>{grid=!grid;write(storageKey+':grid',grid?'1':'0');render();};
  list.onclick=event=>{
    const target=event.target.closest('button');
    if(!target)return;
    const item=rows.find(x=>x.id===target.closest('li').dataset.id);
    if(!item)return;
    const act=target.dataset.action;
    if(act==='note')return openNote(item);
    if(act==='edit')return openItem(item);
    const updated={...item};
    if(act==='star')updated.star=!item.star;
    else updated.status=item.status==='plan'?'watching':'watched';
    const message=act==='star'?(updated.star?'已收进神作':'已取消神作'):'已移至「'+labels[updated.status]+'」';
    const restoreFocus=target.matches(':focus-visible');
    commit(rows.map(x=>x.id===item.id?updated:x),message);
    if(restoreFocus)(list.querySelector('[data-id="'+item.id+'"] .star-btn') || $('#'+current)).focus({preventScroll:true});
  };
  const noteDialog=$('#impression'), noteText=$('#note-text'), clearNote=$('#clear-note');
  let noteItem;
  function refreshNote(){
    $('#note-count').textContent=Array.from(noteText.value).length+' 字';
    clearNote.hidden=!noteItem.note;
    clearNote.textContent='删除短评';
    clearNote.dataset.confirm='';
    $('#note-error').textContent='';
    $('#save-note').disabled=!noteText.value.trim()||noteText.value.trim()===noteItem.note;
  }
  function openNote(item){
    noteItem=item;
    poster($('.note-show .poster'),item,false);
    $('#note-title').textContent=item.title;
    $('.note-show .meta').textContent=meta(item);
    noteText.value=item.note||'';
    refreshNote();
    noteDialog.showModal();
    noteDialog.scrollTop=0;
    if(!item.note) noteText.focus();
  }
  function saveNote(text){
    const latest=rows.find(x=>x.id===noteItem.id);
    if(!latest)return;
    if(text.length>10000){
      $('#note-error').textContent='短评过长，请缩短到 10,000 个字符以内。';
      return;
    }
    const updated={...latest,note:text};
    noteDialog.close();
    commit(rows.map(x=>x.id===updated.id?updated:x),text?'短评已保存到本机':'已删除短评');
    const link=list.querySelector('[data-id="'+updated.id+'"] .note-link');
    (link||query).focus({preventScroll:true});
  }
  noteText.addEventListener('input',refreshNote);
  noteText.addEventListener('keydown',event=>{
    if(event.key==='Enter' && (event.ctrlKey||event.metaKey) && !event.isComposing){
      event.preventDefault();
      if(!$('#save-note').disabled)$('#note-form').requestSubmit();
    }
  });
  $('#note-form').onsubmit=e=>{
    e.preventDefault();
    if(noteText.value.trim())saveNote(noteText.value.trim());
  };
  clearNote.onclick=()=>{
    if(clearNote.dataset.confirm)return saveNote('');
    clearNote.dataset.confirm='1';
    clearNote.textContent='确认删除短评？';
  };
  function canClose(dialog){
    return dialog!==noteDialog || noteText.value.trim()===(noteItem.note||'') || confirm('短评尚未保存，确定放弃修改吗？');
  }
  noteDialog.addEventListener('cancel',e=>{if(!canClose(noteDialog))e.preventDefault();});
  const titleField=$('#title-field'),editForm=$('#edit-form'), matches=$('#candidates');
  function resetSearch(){
    controller?.abort();controller=null;
    matches.replaceChildren();
    $('#lookup-msg').textContent='';
    $('#lookup-btn').disabled=false;
  }
  function displaySelection(item) {
    selected=item;
    resetSearch();
    $('.finder').hidden=!!item;
    $('.selection').hidden=!item;
    if(!item){ titleField.focus();return; }
    titleField.value=item.title;
    poster($('.selection .poster'),item,false);
    $('.selection h3').textContent=item.title;
    $('.selection .original').textContent=item.name===item.title?'':item.name;
    $('.selection .meta').textContent=[item.year,item.type].filter(Boolean).join(' · ');
    const source=$('.selection a');
    source.hidden=!/^\d+$/.test(item.id);
    if(source.hidden)source.removeAttribute('href');
    else source.href='https://bgm.tv/subject/'+item.id;
  }
  function openItem(item=null,title='',picked=false) {
    editing=item;
    editForm.reset();
    $('#editor-title').textContent=picked?'今晚就看这部？':item?'番剧详情':'添加番剧';
    $('#remove').hidden=!item;
    $('#remove').textContent='从番单移除';
    $('#remove').dataset.confirm='';
    $('#form-error').textContent='';
    $('#save').textContent=item?'保存修改':'加入番单';
    editForm.elements.status.value=item?.status||'plan';
    $('#favorite').checked=item?.star??false;
    titleField.value=item?.title||title;
    displaySelection(item);
    editor.showModal();
    if(!item)titleField.focus();
  }
  $('#add').onclick=()=>openItem(null,query.value.trim());
  $('#empty-list button').onclick=()=>current==='star'&&!query.value?changeTab('watched'):openItem(null,query.value.trim());
  $('#pick').onclick=()=>{
    const planned=rows.filter(x=>x.status==='plan');
    const options=planned.length?planned:rows.filter(x=>x.status==='watching');
    if(!options.length)return toast('先在想看或在看中添加一部番剧吧');
    const pool=options.length>1?options.filter(x=>x.id!==lastPick):options;
    const item=pool[Math.floor(Math.random()*pool.length)];
    lastPick=item.id;
    openItem(item,'',true);
  };
  $$('.sheet').forEach(dialog=>{
    dialog.querySelector('.close').onclick=()=>{if(canClose(dialog))dialog.close();};
    dialog.onclick=e=>{
      if(e.target!==dialog)return;
      const rect=dialog.getBoundingClientRect();
      if((e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)&&canClose(dialog))dialog.close();
    };
  });
  editor.addEventListener('close',resetSearch);
  $('#replace').onclick=()=>{displaySelection(null);titleField.select();};
  titleField.oninput=()=>{resetSearch();$('#form-error').textContent='';};
  titleField.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('#lookup-btn').click();}
  };
  $('#lookup-btn').onclick=async()=>{
    const term=titleField.value.trim();
    resetSearch(); $('#form-error').textContent='';
    if(!clean(term)){titleField.focus();$('#lookup-msg').textContent='请输入番名';return;}
    const request=new AbortController();controller=request;
    const timeout=setTimeout(()=>request.abort(),12000);
    $('#lookup-btn').disabled=true;
    $('#lookup-msg').textContent='正在搜索 Bangumi…';
    try {
      const res=await fetch('https://api.bgm.tv/v0/search/subjects?limit=10',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({keyword:term,filter:{type:[2]}}),
        signal:request.signal,referrerPolicy:'strict-origin'
      });
      if(!res.ok)throw Error('unavailable');
      const data=await res.json();
      if(controller!==request)return;
      for(const raw of data.data) {
        if(raw.nsfw)continue;
        const src=raw.images?.common||'';
        const entry={id:String(raw.id),title:raw.name_cn||raw.name,name:raw.name||'',alias:'',status:'plan',star:false,
          type:raw.platform||'',year:(raw.date||'').slice(0,4),cover:src};
        let item;
        try{item=sanitize(entry);}catch{continue;}
        const known=rows.find(x=>sameTitle(item,x)&&x.id!==editing?.id);
        const choice=el('button'), art=el('span','poster'), text=el('span','',item.title);
        choice.type='button';poster(art,item);
        text.append(el('small','',[item.year,item.type,known?'已收录 · '+labels[known.status]:''].filter(Boolean).join(' · ')));
        choice.append(art,text);
        choice.onclick=()=>{
          if(known){$('#form-error').textContent='已在「'+labels[known.status]+'」中收录 '+known.title;return;}
          displaySelection(item);
          $('#form-error').textContent='';
          editForm.querySelector('[name=status]:checked').focus();
        };
        matches.append(choice);
      }
      $('#lookup-msg').textContent=matches.childElementCount?'选择对应季度，也可以直接手动添加。':'未找到匹配，可直接手动添加。';
    } catch {
      if(controller===request)$('#lookup-msg').textContent='暂时无法获取封面，可直接填写番名添加。';
    } finally {
      clearTimeout(timeout);
      if(controller===request)$('#lookup-btn').disabled=false;
    }
  };
  editForm.onsubmit=e=>{
    e.preventDefault();
    const title=titleField.value.trim(), status=editForm.elements.status.value, star=$('#favorite').checked;
    if(!clean(title)){$('#form-error').textContent='请填写有效番名';return;}
    const identifier=editing?.id||'local-'+Date.now()+'-'+Math.random().toString(36).slice(2,9);
    const item=sanitize({...(selected||editing),id:selected?.id||identifier,title,status,star,note:editing?.note});
    const existing=rows.find(x=>x.id!==editing?.id&&sameTitle(item,x));
    if(existing){$('#form-error').textContent='已在「'+labels[existing.status]+'」中收录 '+existing.title;return;}
    const next=editing?rows.map(x=>x.id===editing.id?item:x):[item,...rows];
    editor.close();
    const tab=editing && (query.value||status===editing.status||current==='star'&&star)?null:status;
    commit(next,editing?'已保存修改':'已加入「'+labels[status]+'」',tab);
    if(!editing||tab){
      const target=list.querySelector('[data-id="'+item.id+'"]');
      (target||$('#results')).scrollIntoView({block:'start',behavior:'instant'});
    }
  };
  $('#remove').onclick=()=>{
    if(!editing)return;
    if(!$('#remove').dataset.confirm){
      $('#remove').dataset.confirm='yes';
      $('#remove').textContent='确认移除这部番剧？';return;
    }
    editor.close();
    commit(rows.filter(x=>x.id!==editing.id),'已从番单移除');
  };

  function serialize(includeNotes=true){
    const publicNotes=new Map(base.filter(x=>x.note).map(x=>[x.id,x.note]));
    const data=rows.map(row=>{
      const {note,...item}=row;
      const value=includeNotes?note:publicNotes.get(item.id);
      if(value)item.note=value;
      return '  '+JSON.stringify(item);
    });
    return '[\n'+data.join(',\n')+'\n]\n';
  }
  const manageMessage=msg=>{ $('#manage-info').textContent=msg; };
  $('#backup').onclick=$('#manage').onclick=()=>{
    $('#stats').textContent='共 '+rows.length+' 部，神作 '+rows.filter(x=>x.star).length+' 部，已写 '+rows.filter(x=>x.note).length+' 条短评。';
    $('#include-notes').checked=false;
    manageMessage('');
    $('#restore').textContent='恢复到网站公开版';
    $('#restore').dataset.confirm='';
    pending=null; $('#import-check').hidden=true;
    manager.showModal();
  };
  $('#export').onclick=()=>{
    const url=URL.createObjectURL(new Blob([serialize()],{type:'application/json'}));
    const a=el('a');a.href=url;a.download='library.json';
    manager.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
    manageMessage('已生成 library.json 备份，包含全部本机短评，请妥善保存。');
  };
  $('#copy').onclick=async()=>{
    const include=$('#include-notes').checked;
    try{
      await navigator.clipboard.writeText(serialize(include));
      manageMessage('已复制 '+rows.length+' 部。'+(include?'包含本机短评，提交后会公开。':'保留原有公开短评，未带上本机短评。'));
    }catch{manageMessage('当前浏览器不允许复制，请检查剪贴板权限。备份含全部短评，请勿直接公开。');}
  };
  $('#import').onclick=()=>$('#file').click();
  $('#file').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';
    if(!file)return;
    pending=null;$('#import-check').hidden=true;manageMessage('');
    try{
      if(file.size>4000000)throw Error('文件过大');
      pending=validate(JSON.parse(await file.text()));
      $('#import-check p').textContent='将用导入的 '+pending.length+' 部和 '+pending.filter(x=>x.note).length+' 条短评替换本机番单及短评。';
      $('#import-check').hidden=false;
    } catch{manageMessage('无法读取番单，请使用导出的 JSON，检查是否有重复作品或无效条目。');}
  };
  $('#confirm-import').onclick=()=>{
    if(!pending)return;
    manager.close();
    commit(pending,'已导入 '+pending.length+' 部',pending.some(x=>x.status===current)?current:pending[0]?.status||'watching');
  };
  $('#restore').onclick=()=>{
    if(!$('#restore').dataset.confirm){
      $('#restore').dataset.confirm='yes';
      $('#restore').textContent='确认用公开版覆盖本机番单和短评？';return;
    }
    manager.close();commit(base.slice(),'已恢复公开版','watching');
  };
  async function load() {
    try {
      const response=await fetch('./library.json',{cache:'no-cache'});
      if(!response.ok)throw Error('catalog');
      base=validate(await response.json());
      hydrate();
      grid=read(storageKey+':grid')==='1';
      selectTabFromHash();
      window.addEventListener('storage',e=>{if(e.key===storageKey&&!document.querySelector('dialog[open]')){hydrate();render();}});
    } catch {
      $('#feedback').textContent='番单暂时无法加载，请联网刷新或打开线上版。';
      const link=el('a','text-btn','打开线上番单');
      link.href='https://x1ehy.github.io/acg/';
      $('#feedback').append(link);
      $('#results').after($('#feedback'));
      $$('.tools button,.tabs button,#backup,#layout,#filter,#pick').forEach(x=>x.disabled=true);
    }
  }
  load();
})();
