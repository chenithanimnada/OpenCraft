(() => {
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const STORAGE = "opencraft.workspace.v1";
  let activeBlock = null;
  let saveTimer = null;
  let pages = [];
  const starter = () => ({id:"welcome",title:"Welcome to OpenCraft",subtitle:"A thoughtful space for your notes, plans and ideas.",icon:"✳",html:$("#editor").innerHTML,updated:Date.now(),favorite:false});
  const readCurrent = () => ({id:$("#docTitle").dataset.id||"welcome",title:$("#docTitle").innerText.trim()||"Untitled",subtitle:$("#docSubtitle").innerText,icon:$("#emojiButton").innerText,html:$("#editor").innerHTML,updated:Date.now(),favorite:false});
  function load(){
    try{pages=JSON.parse(localStorage.getItem(STORAGE)||"[]")}catch{pages=[]}
    if(!pages.length){pages=[starter()];persist()}
    renderRecent();
    openPage(pages[0].id,false);
  }
  function persist(){localStorage.setItem(STORAGE,JSON.stringify(pages));renderRecent()}
  function saveCurrent(){
    const page=readCurrent(),i=pages.findIndex(p=>p.id===page.id);
    if(i<0)pages.unshift(page);else pages[i]={...pages[i],...page};
    $("#saveStatus").classList.add("saving");$("#saveStatus").lastChild.textContent=" Saving…";
    clearTimeout(saveTimer);saveTimer=setTimeout(()=>{persist();$("#saveStatus").classList.remove("saving");$("#saveStatus").innerHTML="<i></i> Saved"},450);
  }
  function openPage(id,save=true){
    if(save)saveCurrent();
    const p=pages.find(x=>x.id===id);if(!p)return;
    $("#docTitle").dataset.id=p.id;$("#docTitle").innerText=p.title;$("#docSubtitle").innerText=p.subtitle||"";
    $("#emojiButton").innerText=p.icon||"✳";$("#editor").innerHTML=p.html||"";
    $("#breadcrumbTitle").textContent=p.title;$("#docDate").textContent=new Date(p.updated).toLocaleDateString(undefined,{month:"short",day:"numeric"});
    $$(".recent-item").forEach(b=>b.classList.toggle("selected",b.dataset.id===id));
  }
  function renderRecent(){
    const root=$("#recentList");root.innerHTML="";
    pages.slice().sort((a,b)=>b.updated-a.updated).slice(0,12).forEach(p=>{
      const b=document.createElement("button");b.className="recent-item";b.dataset.id=p.id;
      const icon=document.createElement("span");icon.textContent=p.icon||"¶";
      const label=document.createElement("span");label.textContent=p.title;
      b.append(icon,label);b.addEventListener("click",()=>openPage(p.id));root.append(b);
    });
  }
  function newPage(){
    saveCurrent();const id="doc-"+Date.now();
    const p={id,title:"Untitled",subtitle:"",icon:"✳",html:'<div class="editor-block paragraph empty-block" data-type="paragraph"><div class="block-handle">⠿</div><div class="block-content" contenteditable="true" data-placeholder="Start writing..."></div></div>',updated:Date.now()};
    pages.unshift(p);persist();openPage(id,false);$("#docTitle").focus();$("#docTitle").select();
  }
  function toast(message){const t=$("#toast");t.textContent=message;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),1900)}
  function hideSlash(){$("#slashMenu").hidden=true}
  function showSlash(block){
    activeBlock=block;const menu=$("#slashMenu"),r=block.getBoundingClientRect();
    menu.style.left=Math.min(r.left,innerWidth-275)+"px";menu.style.top=Math.min(r.bottom+5,innerHeight-350)+"px";menu.hidden=false;
  }
  function insertBlock(type){
    if(!activeBlock)return;const old=activeBlock,content=old.querySelector(".block-content");
    const block=document.createElement("div");block.className="editor-block "+type;block.dataset.type=type;
    const handle=document.createElement("div");handle.className="block-handle";handle.textContent="⠿";block.append(handle);
    if(type==="checklist"){const cb=document.createElement("input");cb.type="checkbox";block.append(cb)}
    if(type==="divider"){block.classList.add("divider")}else{
      const text=document.createElement("div");text.className="block-content";text.contentEditable="true";
      text.dataset.placeholder=type==="paragraph"?"Type '/' for commands, or just start writing...":"Write something...";
      block.append(text);
    }
    old.replaceWith(block);if(type!=="divider")block.querySelector(".block-content").focus();hideSlash();saveCurrent();
  }
  $("#newDoc").addEventListener("click",newPage);
  $("#sidebarToggle").addEventListener("click",()=>$("#sidebar").classList.toggle("collapsed"));
  $("#docTitle").addEventListener("input",()=>{const title=$("#docTitle").innerText.trim()||"Untitled";$("#breadcrumbTitle").textContent=title;saveCurrent()});
  $("#docSubtitle").addEventListener("input",saveCurrent);
  $("#editor").addEventListener("input",e=>{if(e.target.matches("[contenteditable=true]"))saveCurrent()});
  $("#editor").addEventListener("change",e=>{if(e.target.matches('input[type="checkbox"]'))saveCurrent()});
  $("#editor").addEventListener("keydown",e=>{
    if(e.target.matches(".block-content")&&e.key==="/"&&e.target.innerText.trim()===""){e.preventDefault();showSlash(e.target.closest(".editor-block"))}
    if(e.target.matches(".block-content")&&e.key==="Enter"&&!e.shiftKey){
      const block=e.target.closest(".editor-block");
      if(block?.classList.contains("heading")||block?.classList.contains("subheading")){e.preventDefault();const n=document.createElement("div");n.className="editor-block paragraph";n.dataset.type="paragraph";n.innerHTML='<div class="block-handle">⠿</div><div class="block-content" contenteditable="true"></div>';block.after(n);n.querySelector(".block-content").focus()}
    }
  });
  $("#slashMenu").addEventListener("click",e=>{const b=e.target.closest("[data-block]");if(b)insertBlock(b.dataset.block)});
  document.addEventListener("keydown",e=>{if(e.key==="Escape")hideSlash();if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="n"){e.preventDefault();newPage()}});
  document.addEventListener("click",e=>{if(!e.target.closest("#slashMenu")&&!e.target.closest(".block-content"))hideSlash()});
  $("#addFolder").addEventListener("click",()=>{const name=prompt("Folder name");if(!name?.trim())return;const b=document.createElement("button");b.className="nav-item folder-item";b.innerHTML='<span class="nav-icon">▱</span>';b.append(document.createTextNode(name.trim()));$("#folderList").append(b);toast("Folder created in this session")});
  $("#shareButton").addEventListener("click",()=>toast("Sharing will be available when accounts are connected."));
  $("#addCover").addEventListener("click",()=>toast("Cover images are coming soon."));
  $("#emojiButton").addEventListener("click",()=>{const icon=prompt("Choose a page icon",$("#emojiButton").innerText);if(icon!==null){$("#emojiButton").innerText=icon.slice(0,4);saveCurrent()}});
  $("#docOptions").addEventListener("click",()=>{const p=readCurrent();const action=prompt("Document options: type 'favorite' to toggle favorite, or 'delete' to delete this document.");if(action==="delete"&&pages.length>1){if(confirm("Delete this document?")){pages=pages.filter(x=>x.id!==p.id);persist();openPage(pages[0].id,false)}}else if(action==="favorite"){const x=pages.find(x=>x.id===p.id);x.favorite=!x.favorite;persist();toast(x.favorite?"Added to favorites":"Removed from favorites")}});
  $$(".nav-item[data-view]").forEach(b=>b.addEventListener("click",()=>{$$(".nav-item[data-view]").forEach(x=>x.classList.remove("active"));b.classList.add("active");if(b.dataset.view==="favorites"){const fav=pages.filter(p=>p.favorite);toast(fav.length?fav.map(p=>p.title).join(", "):"No favorites yet")}else if(b.dataset.view==="today")toast("Daily notes are coming soon");else if(b.dataset.view==="shared")toast("No shared documents yet");else toast("Showing all documents")}));
  $("#profileButton").addEventListener("click",()=>toast("Account sign-in will be added in the next stage."));
  load();
})();