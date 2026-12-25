'use strict';

function importPrep(data) {
  const batch=Prep.plan(data,profiles,book);
  const summary=batch.profiles.length+' new profiles · '+batch.reused+' reused · '+batch.encounters.length+' new encounters';
  if(!batch.profiles.length&&!batch.encounters.length) {
    $('error').textContent='These profiles are already in your library.';
    return;
  }
  const start=profiles.length;
  profiles.push(...batch.profiles);
  book.encounters.push(...batch.encounters);
  if(batch.encounters.length) enterFight(batch.encounters[0].id);
  else if(fight()) {save(true);modal.close();}
  else select(start,true);
  if($('notice').hidden) notify(summary);
}

function downloadJSON(data,filename) {
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=filename;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
function switcher(folder=null) {
  const demo=spellblade(),inFight=!!fight();
  const folders=Battle.folders(book,profiles);
  const selected=folder==null?'-2':String(folders.indexOf(folder));
  openPanel(inFight?'Add NPCs':'Profiles',
    '<div class="line"><label class="search">'+icon('search')+'<input type="search" aria-label="Search profiles" id="query" autofocus placeholder="Name, folder, role or action"></label><button id="create" class="gold">'+icon('plus')+'New</button></div>'+
    '<div class="line filters"><label><span class="sr">Filter profiles</span><select id="folderFilter"><option value="-2">All folders ('+profiles.length+')</option><option value="-1">Unfiled</option>'+
    folders.map((f,i)=>'<option value="'+i+'">'+esc(f)+'</option>').join('')+'</select></label>'+
    '<button id="manage" class="ghost">'+icon('book')+'Folders</button>'+
    (inFight?'<label class="copies">Copies<input id="copies" type="number" value="1" min="1" max="100" required></label>':'')+'</div>'+
    (inFight?'<p class="hint">Select a profile to add the chosen number of copies to '+esc(fight().name)+'. Each NPC starts with its own resources.</p>':'')+
    '<div id="roster"></div><div class="line footer"><button id="import" class="ghost">'+icon('upload')+'Import</button><button id="export" class="ghost">'+icon('download')+'Export all</button></div>'+
    '<input type="file" hidden accept=".json,application/json" id="file"><p class="hint">Profiles stay in this browser. Prep files reuse matching profiles. Standard imports add copies. Use Encounters → Backup for profiles and combat progress together.</p><p role="alert" id="error"></p>','wide');
  $('folderFilter').value=selected;
  const scope=()=>Number($('folderFilter').value);
  const target=()=>folders[scope()]||'';
  const invalid=()=>inFight&&!$('copies').reportValidity();
  function pick(index,added=false) {
    if(!inFight) return select(index,added);
    if(invalid()) return;
    try {addActors(index,Number($('copies').value));}
    catch(err) {if(added) save(true);$('error').textContent=err.message;}
  }
  if(!profiles.some(p=>p.name===demo.name)&&profiles.length<500) {
    $('roster').insertAdjacentHTML('afterend','<button id="demo" class="choose" title="Add this editable example to your profiles">'+identity(demo)+'<span>'+icon('plus')+'Try NPC</span></button>');
    $('demo').onclick=()=>{if(!invalid()){profiles.push(demo);pick(profiles.length-1,true);}};
  }
  function filter() {
    const q=Battle.lower($('query').value);
    if($('demo')) $('demo').hidden=scope()!==-2&&Battle.lower(target())!==Battle.lower(demo.folder)||!Battle.matches(demo,q)&&!'example npc'.includes(q);
    const list=profiles.map((p,i)=>({p,i})).filter(({p})=>
      (scope()===-2||Battle.lower(p.folder)===Battle.lower(target()))&&Battle.matches(p,q));
    if(folders.length) list.sort((a,b)=>a.p.folder.localeCompare(b.p.folder)||a.p.name.localeCompare(b.p.name));
    let prev=null;
    $('roster').innerHTML=list.map(({p,i})=>{
      const header=folders.length&&prev!==p.folder?'<div class="folderLabel">'+esc(p.folder||'Unfiled')+'</div>':'';
      prev=p.folder;
      return header+'<div class="line person"><button class="choose" data-index="'+i+'">'+identity(p)+
        (inFight?icon('plus'):i===active?icon('check'):'')+'</button><button class="square" data-edit="'+i+'" aria-label="Edit '+esc(p.name)+'">'+icon('pencil')+'</button></div>';
    }).join('')||(modal.querySelector('#demo:not([hidden])')?'':'<p>No matching profiles.</p>');
  }
  filter();
  $('query').oninput=$('folderFilter').onchange=filter;
  $('query').onkeydown=e=>{
    if(e.key==='Enter') {e.preventDefault();($('roster').querySelector('[data-index]')||modal.querySelector('#demo:not([hidden])'))?.click();}
  };
  $('roster').onclick=e=>{
    const b=e.target.closest('button');
    if(!b) return;
    if(b.dataset.index!=null) pick(+b.dataset.index);
    else editProfile(+b.dataset.edit);
  };
  $('manage').onclick=()=>manageFolders(target());
  $('create').onclick=()=>editProfile(-1,false,null,target());
  $('export').onclick=()=>download(profiles);
  $('import').onclick=()=>$('file').click();
  $('file').onchange=async e=>{
    const input=e.target,file=input.files[0],error=$('error');
    if(!file) return;
    try {
      if(file.size>5*1024*1024) throw Error('Import a JSON file up to 5 MB.');
      const payload=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
      if(!input.isConnected||!modal.open) return;
      if(payload?.format===Prep.format) return importPrep(payload);
      if(payload?.version===3) throw Error('Use Encounters → Import backup to include combat progress.');
      const data=Profiles.unpack(payload);
      if(!input.isConnected||!modal.open) return;
      if(profiles.length+data.length>500) throw Error('This would exceed 500 profiles.');
      const start=profiles.length;
      profiles.push(...data);
      if(inFight) {save(true);switcher();} else select(start,true);
    } catch(err) {error.textContent=err instanceof SyntaxError?'Choose a valid JSON profile file.':err.message;}
    input.value='';
  };
}

function manageFolders(initial='') {
  const names=Battle.folders(book,profiles);
  openPanel('Profile folders','<form id="folderForm"><div class="grid"><label>Folder<select id="oldFolder"><option value="-1">New folder</option>'+
    names.map((f,i)=>'<option value="'+i+'">'+esc(f)+'</option>').join('')+'</select></label>'+
    '<label>Folder name<input id="folderName" required maxlength="60" placeholder="e.g. Imperial guard"></label></div>'+
    '<p class="hint">Check profiles to move them here. Unchecking an existing member moves it to Unfiled. Removing a folder keeps all its NPCs.</p>'+
    '<label class="search">'+icon('search')+'<input type="search" id="memberSearch" placeholder="Filter profiles" aria-label="Filter members"></label>'+
    '<div id="members"></div><p id="error" role="alert"></p><div class="line footer"><button type="button" class="subtle" id="backFolders">Back</button>'+
    '<button type="button" class="square" title="Remove folder" aria-label="Remove folder" id="unfile">'+icon('trash')+'</button>'+
    '<button type="submit" class="gold">Save folder</button></div></form>','wide');
  const old=()=>names[Number($('oldFolder').value)]||'';
  const matches=p=>!!old()&&Battle.lower(p.folder)===Battle.lower(old());
  function populate() {
    $('folderName').value=old();
    $('unfile').hidden=!old();
    $('memberSearch').value='';
    $('members').innerHTML=profiles.map((p,i)=>'<label class="flag"><input type="checkbox" value="'+i+'" '+(matches(p)?'checked':'')+'>'+esc(p.name)+'<small>'+esc(p.folder||'Unfiled')+'</small></label>').join('');
  }
  $('memberSearch').oninput=()=>Array.from($('members').children).forEach((el,i)=>el.hidden=!Battle.matches(profiles[i],$('memberSearch').value));
  $('oldFolder').value=String(names.indexOf(initial));populate();
  $('oldFolder').onchange=populate;
  $('backFolders').onclick=()=>switcher();
  $('unfile').onclick=()=>{
    const from=old();
    question('Remove folder?','Move all profiles in '+from+' to Unfiled?','Remove folder',()=>{
      for(const p of profiles) if(Battle.lower(p.folder)===Battle.lower(from)) p.folder='';
      book.folders=names.filter(f=>f!==from);
      save(true);switcher();
    },()=>manageFolders(from));
  };
  $('folderForm').onsubmit=e=>{
    e.preventDefault();
    const name=$('folderName').value.trim();
    if(!name||names.some(f=>f!==old()&&Battle.lower(f)===Battle.lower(name))) {
      $('error').textContent='Choose a unique folder name.';return;
    }
    for(const input of $('members').querySelectorAll('input')) {
      const p=profiles[+input.value];
      if(input.checked) p.folder=name;
      else if(matches(p)) p.folder='';
    }
    book.folders=names.filter(f=>f!==old()).concat(name);
    save(true);switcher(name);
  };
}
