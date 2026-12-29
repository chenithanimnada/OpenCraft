(() => {
  "use strict";
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => Array.from(root.querySelectorAll(s));
  const STORE = "opencraft.workspace.v2";
  const now = new Date();
  const isoDate = d => [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  const uid = prefix => (prefix || "item") + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2,7);
  const escapeHTML = value => String(value == null ? "" : value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const dateLabel = value => value ? new Date(value + "T12:00:00").toLocaleDateString(undefined,{month:"short",day:"numeric"}) : "";
  const defaultPage = () => ({
    id:"welcome",title:"Welcome to OpenCraft",subtitle:"A calm place for your notes, plans and ideas.",icon:"✳",folder:"Getting started",favorite:false,
    updated:Date.now(),blocks:[
      {id:uid("b"),type:"paragraph",text:"Welcome! This is your workspace. Write freely, collect ideas, and keep your plans in one place."},
      {id:uid("b"),type:"heading",text:"A place for everything"},
      {id:uid("b"),type:"paragraph",text:"Create documents, organize them into folders, and keep track of the things you need to do."},
      {id:uid("b"),type:"checklist",text:"Create your first document",checked:false},
      {id:uid("b"),type:"checklist",text:"Try the slash command menu",checked:false},
      {id:uid("b"),type:"checklist",text:"Explore Tasks and Calendar",checked:false},
      {id:uid("b"),type:"paragraph",text:"Tip: type / on an empty line to add a heading, checklist, quote, callout, or divider."}
    ]
  });
  const emptyData = () => ({pages:[defaultPage()],folders:["Getting started","Projects","Personal"],tasks:[],connections:[],settings:{theme:"light",density:"comfortable",accent:"violet",glass:72}});
  function loadData(){
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || "null");
      if(saved && Array.isArray(saved.pages) && saved.settings) {
        const defaults = emptyData();
        return Object.assign(defaults,saved,{pages:saved.pages.length?saved.pages:defaults.pages});
      }
    } catch(e) { console.warn("OpenCraft storage could not be read",e); }
    return emptyData();
  }
  const state = loadData();
  let view = "all", activePageId = state.pages[0].id, settingsTab = "Appearance", taskFilter = "Inbox";
  let calendarCursor = new Date(now.getFullYear(),now.getMonth(),1), slashBlockId = null, toastTimer = null;
  const page = () => state.pages.find(p => p.id === activePageId) || state.pages[0];
  function save(){
    try {
      localStorage.setItem(STORE,JSON.stringify(state));
      const status=$("#saveStatus");
      if(status){status.classList.remove("saving");status.innerHTML="<i></i> Saved locally";}
      renderSidebar();
    } catch(e) { toast("Could not save: browser storage may be full."); }
  }
  let saveTimeout;
  function queueSave(){
    const status=$("#saveStatus");
    if(status){status.classList.add("saving");status.innerHTML="<i></i> Saving";}
    clearTimeout(saveTimeout);
    saveTimeout=setTimeout(save,350);
  }
  function toast(message){
    const el=$("#toast");el.textContent=message;el.classList.add("show");
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2200);
  }
  function renderSidebar(){
    $("#folderNav").innerHTML=state.folders.map(f=>'<button class="nav-item folder-nav-item" data-folder="'+escapeHTML(f)+'"><span class="nav-icon">▱</span>'+escapeHTML(f)+'</button>').join("");
    const recent=state.pages.slice().sort((a,b)=>b.updated-a.updated).slice(0,9);
    $("#recentNav").innerHTML=recent.map(p=>'<button class="recent-item '+(p.id===activePageId&&view==="editor"?"selected":"")+'" data-open-page="'+escapeHTML(p.id)+'"><span class="recent-symbol">'+escapeHTML(p.icon||"¶")+'</span><span class="recent-title">'+escapeHTML(p.title||"Untitled")+'</span></button>').join("");
    $$(".nav-item[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
  }
  function setView(next){
    view=next;
    if(next==="editor" && !page()) activePageId=state.pages[0].id;
    render();
  }
  function setCrumb(text){$("#breadcrumbTitle").textContent=text;}
  function render(){
    renderSidebar();
    if(view==="editor") renderEditor();
    else if(view==="all") renderAll();
    else if(view==="tasks") renderTasks();
    else if(view==="calendar") renderCalendar();
    else if(view==="connections") renderConnections();
    else if(view==="settings") renderSettings();
    else if(view==="favorites") renderFavorites();
    else if(view==="shared") renderShared();
    else if(view==="templates") renderTemplates();
    else if(view==="tags") renderTags();
    else if(view==="folder") renderFolder(viewFolder);
  }
  let viewFolder="";
  function pageCard(p){
    const description=p.subtitle || (p.blocks||[]).find(b=>b.text)?.text || "An empty document";
    return '<article class="doc-card" data-open-page="'+escapeHTML(p.id)+'"><div class="doc-card-top"><span class="doc-card-icon">'+escapeHTML(p.icon||"¶")+'</span><button class="card-more" data-action="page-menu" data-id="'+escapeHTML(p.id)+'" aria-label="Document options">···</button></div><h3>'+escapeHTML(p.title||"Untitled")+'</h3><p>'+escapeHTML(description)+'</p><div class="doc-card-meta"><span>'+escapeHTML(p.folder||"No folder")+'</span><i class="dot"></i><span>Edited '+new Date(p.updated).toLocaleDateString(undefined,{month:"short",day:"numeric"})+'</span></div></article>';
  }
  function heading(eyebrow,title,description,actions){
    return '<div class="page-heading"><div><div class="eyebrow">'+eyebrow+'</div><h1>'+title+'</h1>'+(description?'<p>'+description+'</p>':"")+'</div>'+(actions?'<div class="heading-actions">'+actions+'</div>':"")+'</div>';
  }
  function renderAll(){
    setCrumb("All documents");
    const sorted=state.pages.slice().sort((a,b)=>b.updated-a.updated);
    $("#viewRoot").innerHTML='<section class="view-page">'+heading("YOUR WORKSPACE","All documents","Everything you are working on, gathered in one place.",'<button class="button primary" data-action="new-page">＋ New document</button>')+'<div class="filter-row"><div class="search-field" style="width:min(290px,100%)"><span>⌕</span><input id="docSearch" placeholder="Search documents..."></div><div class="segmented"><button class="active" data-doc-mode="grid">Grid</button><button data-doc-mode="list">List</button></div></div><div class="doc-grid" id="docGrid">'+sorted.map(pageCard).join("")+'</div></section>';
    $("#docSearch").addEventListener("input",e=>{
      const q=e.target.value.toLowerCase();
      $("#docGrid").innerHTML=sorted.filter(p=>(p.title+" "+p.subtitle+" "+(p.blocks||[]).map(b=>b.text).join(" ")).toLowerCase().includes(q)).map(pageCard).join("") || '<div class="empty-state"><div class="empty-icon">⌕</div><h2>No matching documents</h2><p>Try another search term.</p></div>';
    });
  }
  function renderEditor(){
    const p=page();if(!p){setView("all");return}
    setCrumb(p.title||"Untitled");
    const blocks=(p.blocks||[]).map((b,i)=>{
      const type=b.type||"paragraph";
      if(type==="divider") return '<div class="editor-block divider" data-block-id="'+escapeHTML(b.id)+'"><span class="block-handle">⠿</span></div>';
      const check=type==="checklist"?'<input type="checkbox" data-check-block="'+escapeHTML(b.id)+'" '+(b.checked?"checked":"")+' aria-label="Complete checklist item">':"";
      return '<div class="editor-block '+escapeHTML(type)+'" data-block-id="'+escapeHTML(b.id)+'"><span class="block-handle">⠿</span>'+check+'<div class="block-text" contenteditable="true" spellcheck="true" data-placeholder="'+(type==="paragraph"?"Write something or type / for blocks...":"Write something...")+'">'+escapeHTML(b.text||"")+'</div></div>';
    }).join("");
    $("#viewRoot").innerHTML='<section class="editor-page"><div class="editor-topline"><div class="editor-topline-left"><span>▱</span><span>'+escapeHTML(p.folder||"No folder")+'</span><span>·</span><span>Edited '+new Date(p.updated).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"})+'</span></div><div><button data-action="toggle-favorite" title="Favorite">'+(p.favorite?"★":"☆")+'</button> <button data-action="page-menu" data-id="'+escapeHTML(p.id)+'">···</button></div></div><div class="editor-layout"><article class="editor-paper"><div class="editor-cover"><button data-action="cover">＋ Change cover</button></div><div class="editor-title-row"><button class="editor-icon" data-action="change-icon">'+escapeHTML(p.icon||"✳")+'</button><h1 class="editor-title" contenteditable="true" data-field="title" spellcheck="false">'+escapeHTML(p.title||"Untitled")+'</h1></div><div class="editor-subtitle" contenteditable="true" data-field="subtitle" data-placeholder="Add a subtitle...">'+escapeHTML(p.subtitle||"")+'</div><div class="editor-blocks" id="editorBlocks">'+blocks+'<div class="editor-block paragraph" data-block-id="new-block"><span class="block-handle">⠿</span><div class="block-text" contenteditable="true" data-placeholder="Type / for commands, or just start writing..."></div></div></div><div class="editor-footer"><span>Keep your thoughts close.</span><span>OpenCraft · Independent workspace</span></div></article>'+renderInspector()+'</div><div class="slash-menu" id="slashMenu" hidden><div class="slash-label">INSERT A BLOCK</div><button data-insert="paragraph"><b>¶</b> Text</button><button data-insert="heading"><b>H</b> Heading</button><button data-insert="subheading"><b>H₂</b> Subheading</button><button data-insert="checklist"><b>☑</b> To-do</button><button data-insert="bullet"><b>•</b> Bulleted list</button><button data-insert="numbered"><b>1.</b> Numbered list</button><button data-insert="quote"><b>“</b> Quote</button><button data-insert="callout"><b>▧</b> Callout</button><button data-insert="divider"><b>―</b> Divider</button></div></section>';
  }
  function renderInspector(){
    let body="";
    if(inspectorTab==="Insert") body='<h3>BUILD YOUR DOCUMENT</h3><button class="inspector-item" data-insert="paragraph"><span>¶</span> Text block</button><button class="inspector-item" data-insert="heading"><span>H</span> Heading</button><button class="inspector-item" data-insert="checklist"><span>☑</span> To-do list</button><button class="inspector-item" data-insert="bullet"><span>•</span> Bulleted list</button><button class="inspector-item" data-insert="quote"><span>“</span> Quote</button><button class="inspector-item" data-insert="callout"><span>▧</span> Callout</button><button class="inspector-item" data-insert="divider"><span>―</span> Divider</button><p class="inspector-note">More content types—images, tables and embeds—will be added in a later stage.</p>';
    else if(inspectorTab==="Format") body='<h3>TEXT FORMATTING</h3><div class="format-grid"><button class="inspector-item" data-format="bold"><span><b>B</b></span> Bold</button><button class="inspector-item" data-format="italic"><span><i>I</i></span> Italic</button><button class="inspector-item" data-format="underline"><span><u>U</u></span> Underline</button><button class="inspector-item" data-format="strikeThrough"><span><s>S</s></span> Strikethrough</button></div><p class="inspector-note">Select text in the document before applying formatting.</p>';
    else if(inspectorTab==="Style") body='<h3>PAGE STYLE</h3><p class="inspector-note">Choose a page accent. This affects OpenCraft UI highlights, not just this document.</p><div class="inspector-color"><button class="color-dot" style="background:#8177c7" data-accent="violet"></button><button class="color-dot" style="background:#5c91a2" data-accent="blue"></button><button class="color-dot" style="background:#6e9a7d" data-accent="green"></button><button class="color-dot" style="background:#c18c65" data-accent="amber"></button><button class="color-dot" style="background:#bf777d" data-accent="rose"></button></div><button class="inspector-item" data-action="settings"><span>⚙</span> More appearance settings</button>';
    else body='<h3>DOCUMENT INFO</h3><div class="inspector-note">Created in your local workspace. Your changes are saved in this browser.</div><div class="setting-row"><div><strong>Word count</strong></div><strong>'+((page().blocks||[]).map(b=>b.text||"").join(" ").trim().split(/\s+/).filter(Boolean).length)+'</strong></div><div class="setting-row"><div><strong>Folder</strong></div><strong>'+escapeHTML(page().folder||"—")+'</strong></div><button class="inspector-item" data-action="move-page"><span>▱</span> Move to folder</button><button class="inspector-item" data-action="toggle-favorite"><span>☆</span> '+(page().favorite?"Remove favorite":"Add to favorites")+'</button>';
    return '<aside class="inspector"><div class="inspector-tabs">'+["Insert","Format","Style","Info"].map(t=>'<button class="'+(inspectorTab===t?"active":"")+'" data-inspector="'+t+'">'+t+'</button>').join("")+'</div><div class="inspector-body">'+body+'</div></aside>';
  }
  let inspectorTab="Insert";
  function renderFavorites(){
    setCrumb("Favorites");
    const list=state.pages.filter(p=>p.favorite);
    $("#viewRoot").innerHTML='<section class="view-page">'+heading("YOUR LIBRARY","Favorites","Keep the documents you return to most close.")+(list.length?'<div class="doc-grid">'+list.map(pageCard).join("")+'</div>':'<div class="empty-state"><div class="empty-icon">☆</div><h2>No favorites yet</h2><p>Open a document and mark it as a favorite to keep it here.</p></div>')+'</section>';
  }
  function renderFolder(name){
    setCrumb(name);
    const list=state.pages.filter(p=>p.folder===name);
    $("#viewRoot").innerHTML='<section class="view-page">'+heading("FOLDER","▱ "+escapeHTML(name),"Documents saved in this folder.",'<button class="button primary" data-action="new-page">＋ New document</button>')+(list.length?'<div class="doc-grid">'+list.map(pageCard).join("")+'</div>':'<div class="empty-state"><div class="empty-icon">▱</div><h2>This folder is empty</h2><p>Create a document and move it here when you are ready.</p><button class="button primary" data-action="new-page">Create document</button></div>')+'</section>';
  }
  function renderShared(){
    setCrumb("Shared with me");
    $("#viewRoot").innerHTML='<section class="view-page">'+heading("COLLABORATION","Shared with me","Documents other people share with you will appear here.")+'<div class="empty-state"><div class="empty-icon">♧</div><h2>Nothing shared with you yet</h2><p>Sharing and invitations will become available when OpenCraft accounts and sync are implemented.</p></div></section>';
  }
  function renderTemplates(){
    setCrumb("Templates");
    const templates=[["Meeting notes","A focused space for decisions and action items.","▤"],["Weekly plan","Plan the week ahead and reflect on progress.","▦"],["Project brief","Bring goals, milestones and context together.","◇"],["Reading notes","Capture ideas, quotes and questions.","⌁"]];
    $("#viewRoot").innerHTML='<section class="view-page">'+heading("START WITH A PATTERN","Templates","A few useful starting points for your next document.")+'<div class="doc-grid">'+templates.map((t,i)=>'<article class="doc-card" data-template="'+i+'"><div class="doc-card-top"><span class="doc-card-icon">'+t[2]+'</span><span class="card-more">↗</span></div><h3>'+t[0]+'</h3><p>'+t[1]+'</p><div class="doc-card-meta">OpenCraft template</div></article>').join("")+'</div></section>';
  }
  function renderTags(){
    setCrumb("Tags");
    $("#viewRoot").innerHTML='<section class="view-page">'+heading("YOUR LIBRARY","Tags","Use tags to group documents across folders.")+'<div class="empty-state"><div class="empty-icon">#</div><h2>No tags created</h2><p>Tagging is planned for a future update. Your folders and favorites are available now.</p></div></section>';
  }
  function taskList(tasks){
    if(!tasks.length) return '<div class="empty-state"><div class="empty-icon">☑</div><h2>All clear</h2><p>No tasks in this view. Add a task above to keep track of what needs to get done.</p></div>';
    return '<div class="task-list">'+tasks.map(t=>'<div class="task-row '+(t.done?"done":"")+'"><input class="task-check" type="checkbox" data-task-check="'+escapeHTML(t.id)+'" '+(t.done?"checked":"")+' aria-label="Complete task"><div class="task-copy"><strong>'+escapeHTML(t.title)+'</strong><small>'+(t.due?dateLabel(t.due):"No due date")+'</small></div>'+(t.due?'<span class="task-date">'+dateLabel(t.due)+'</span>':"")+'<button class="quiet-icon" data-action="delete-task" data-id="'+escapeHTML(t.id)+'" aria-label="Delete task">×</button></div>').join("")+'</div>';
  }
  function filteredTasks(){
    const today=isoDate(new Date());
    return state.tasks.filter(t=>{
      if(taskFilter==="Inbox")return !t.done&&!t.due;
      if(taskFilter==="Today")return t.due===today&&!t.done;
      if(taskFilter==="Upcoming")return !!t.due&&t.due>today&&!t.done;
      return true;
    }).sort((a,b)=>(a.due||"9999").localeCompare(b.due||"9999"));
  }
  function renderTasks(){
    setCrumb("Tasks");
    const filters=["Inbox","Today","Upcoming","All tasks"];
    const counts={"Inbox":state.tasks.filter(t=>!t.done&&!t.due).length,"Today":state.tasks.filter(t=>t.due===isoDate(new Date())&&!t.done).length,"Upcoming":state.tasks.filter(t=>t.due>isoDate(new Date())&&!t.done).length,"All tasks":state.tasks.length};
    $("#viewRoot").innerHTML='<section class="view-page">'+heading("GET THINGS DONE","Tasks","A clear view of what needs your attention.")+'<form class="task-composer" id="taskForm"><input id="taskInput" required maxlength="160" placeholder="Add a task and press Enter..."><input id="taskDue" type="date" aria-label="Due date" style="max-width:145px"><button class="button primary" type="submit">＋ Add task</button></form><div class="filter-row"><div class="segmented">'+filters.map(f=>'<button class="'+(taskFilter===f?"active":"")+'" data-task-filter="'+f+'">'+f+' <span style="opacity:.6">'+counts[f]+'</span></button>').join("")+'</div><span class="eyebrow" style="margin:0">LOCAL TASKS</span></div><div id="taskResults">'+taskList(filteredTasks())+'</div></section>';
  }
  function renderCalendar(){
    setCrumb("Calendar");
    const y=calendarCursor.getFullYear(),m=calendarCursor.getMonth();
    const monthName=calendarCursor.toLocaleDateString(undefined,{month:"long",year:"numeric"});
    const first=new Date(y,m,1),start=new Date(y,m,1-first.getDay());
    const days=Array.from({length:42},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);return d});
    const cells=days.map(d=>{
      const key=isoDate(d),events=state.tasks.filter(t=>t.due===key&&!t.done);
      return '<button class="calendar-day '+(d.getMonth()!==m?"other-month ":"")+(key===isoDate(new Date())?"today ":"")+(events.length?"has-event":"")+'" data-calendar-date="'+key+'"><span class="day-number">'+d.getDate()+'</span>'+events.slice(0,2).map(t=>'<span class="day-event">'+escapeHTML(t.title)+'</span>').join("")+(events.length>2?'<span class="day-event">+'+(events.length-2)+' more</span>':"")+'</button>';
    }).join("");
    $("#viewRoot").innerHTML='<section class="view-page">'+heading("PLAN YOUR TIME","Calendar","A simple month view for tasks with due dates.",'<button class="button" data-action="calendar-today">Today</button>')+'<div class="filter-row"><div class="calendar-toolbar"><button class="button" data-action="calendar-prev">‹</button><button class="button" data-action="calendar-next">›</button><h2>'+monthName+'</h2></div><span class="eyebrow" style="margin:0">SELECT A DAY TO ADD A TASK</span></div><div class="calendar-grid">'+["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=>'<div class="calendar-weekday">'+d+'</div>').join("")+cells+'</div><p class="inspector-note" style="margin-top:13px">Calendar entries are currently tasks with due dates. Dedicated events and calendar syncing are planned.</p></section>';
  }
  function renderConnections(){
    setCrumb("Connections");
    const mcp=state.connections.filter(c=>c.kind==="MCP"),api=state.connections.filter(c=>c.kind==="API");
    $("#viewRoot").innerHTML='<section class="view-page">'+heading("EXTEND YOUR WORKSPACE","Connections","Connect tools and services to make your workspace more useful.")+'<div class="connection-grid"><article class="connection-card"><div class="connection-card-head"><span class="connection-symbol">⌘</span><span class="eyebrow">AI ACCESS</span></div><h2>MCP connections</h2><p>Give compatible AI tools a controlled way to work with your OpenCraft documents. External access is not active in this local prototype.</p><button class="button" data-action="add-connection" data-kind="MCP">＋ Add MCP connection</button></article><article class="connection-card"><div class="connection-card-head"><span class="connection-symbol">↔</span><span class="eyebrow">WORKFLOWS</span></div><h2>API connections</h2><p>Keep the details of services and workflow integrations together. Live API credentials and requests are not stored by this prototype.</p><button class="button" data-action="add-connection" data-kind="API">＋ Add API connection</button></article></div><div class="eyebrow" style="margin:25px 0 11px">YOUR CONNECTIONS</div>'+(state.connections.length?'<div class="integration-list">'+state.connections.map(c=>'<div class="integration-row"><span class="integration-mark">'+(c.kind==="MCP"?"⌘":"↔")+'</span><div><strong>'+escapeHTML(c.name)+'</strong><small>'+c.kind+' · Saved locally</small></div><span class="status-pill">Not connected</span><button class="quiet-icon" data-action="delete-connection" data-id="'+escapeHTML(c.id)+'">×</button></div>').join("")+'</div>':'<div class="empty-state" style="min-height:190px"><div class="empty-icon">⌘</div><h2>No connections yet</h2><p>Your MCP and API connection records will appear here.</p></div>')+'</section>';
  }
  function renderSettings(){
    setCrumb("Settings");
    const tabs=["Appearance","General","Space","Language","Advanced"];
    let content="";
    if(settingsTab==="Appearance") content='<h2>Appearance</h2><p>Make OpenCraft feel comfortable to work in. Changes are saved in this browser.</p><div class="setting-row"><div><strong>Theme</strong><small>Choose the workspace appearance.</small></div><div class="theme-options">'+["light","dark","system"].map(t=>'<button class="theme-option '+(state.settings.theme===t?"active":"")+'" data-theme="'+t+'"><span class="theme-swatch"></span>'+t.charAt(0).toUpperCase()+t.slice(1)+'</button>').join("")+'</div></div><div class="setting-row"><div><strong>Interface density</strong><small>Control the spacing of workspace elements.</small></div><select data-setting="density"><option value="comfortable" '+(state.settings.density==="comfortable"?"selected":"")+'>Comfortable</option><option value="compact" '+(state.settings.density==="compact"?"selected":"")+'>Compact</option></select></div><div class="setting-row"><div><strong>Glass intensity</strong><small>Adjust the translucency of floating surfaces.</small></div><input type="range" min="20" max="100" value="'+state.settings.glass+'" data-setting="glass"></div><div class="setting-row"><div><strong>Accent color</strong><small>Used for selection and small highlights.</small></div><div class="inspector-color"><button class="color-dot" style="background:#8177c7" data-accent="violet"></button><button class="color-dot" style="background:#5c91a2" data-accent="blue"></button><button class="color-dot" style="background:#6e9a7d" data-accent="green"></button><button class="color-dot" style="background:#c18c65" data-accent="amber"></button><button class="color-dot" style="background:#bf777d" data-accent="rose"></button></div></div>';
    else if(settingsTab==="General") content='<h2>General</h2><p>Basic preferences for this OpenCraft workspace.</p><div class="setting-row"><div><strong>Workspace name</strong><small>The name shown in the sidebar.</small></div><input style="width:170px" value="OpenCraft" disabled></div><div class="setting-row"><div><strong>Save location</strong><small>Documents are stored in this browser.</small></div><strong>This device</strong></div><div class="setting-row"><div><strong>Autosave</strong><small>Changes save automatically as you work.</small></div><strong>On</strong></div>';
    else if(settingsTab==="Space") content='<h2>Space settings</h2><p>Manage the current personal space.</p><div class="setting-row"><div><strong>Space name</strong><small>Visible in the workspace switcher.</small></div><strong>OpenCraft</strong></div><div class="setting-row"><div><strong>Folders</strong><small>Organize documents into sections.</small></div><strong>'+state.folders.length+'</strong></div><div class="setting-row"><div><strong>Documents</strong><small>Saved in this browser.</small></div><strong>'+state.pages.length+'</strong></div>';
    else if(settingsTab==="Language") content='<h2>Language</h2><p>Choose the language used for the interface.</p><div class="setting-row"><div><strong>Display language</strong><small>More languages can be added later.</small></div><select disabled><option>English</option></select></div>';
    else content='<h2>Advanced</h2><p>Data tools and experimental features.</p><div class="setting-row"><div><strong>Export workspace</strong><small>Download your documents, folders and tasks as JSON.</small></div><button class="button" data-action="export">Export data</button></div><div class="setting-row"><div><strong>Import workspace</strong><small>Restore an OpenCraft JSON backup.</small></div><button class="button" data-action="import">Choose file</button></div><div class="setting-row"><div><strong>Reset local data</strong><small>Delete this browser&#39;s OpenCraft workspace.</small></div><button class="button danger" data-action="reset">Reset data</button></div>';
    $("#viewRoot").innerHTML='<section class="view-page">'+heading("PREFERENCES","Settings","Configure your workspace and how it behaves.")+'<div class="settings-layout"><nav class="settings-nav">'+tabs.map(t=>'<button class="'+(settingsTab===t?"active":"")+'" data-settings-tab="'+t+'">'+t+'</button>').join("")+'</nav><div class="settings-content">'+content+'</div></div></section>';
  }
  function applyTheme(){
    $("#appShell").classList.toggle("theme-dark",state.settings.theme==="dark");
    document.documentElement.style.setProperty("--accent",({violet:"#8177c7",blue:"#5c91a2",green:"#6e9a7d",amber:"#c18c65",rose:"#bf777d"})[state.settings.accent]||"#8177c7");
    document.documentElement.style.setProperty("--glass-opacity",String((state.settings.glass||72)/100));
    document.body.classList.toggle("compact",state.settings.density==="compact");
  }
  function newPage(title,blocks){
    const p={id:uid("doc"),title:title||"Untitled",subtitle:"",icon:"✳",folder:state.folders[0]||"",favorite:false,updated:Date.now(),blocks:blocks||[{id:uid("b"),type:"paragraph",text:""}]};
    state.pages.unshift(p);activePageId=p.id;save();setView("editor");
    setTimeout(()=>{const el=$('[data-field="title"]');if(el){el.focus();document.execCommand("selectAll",false,null)}},30);
  }
  function insertBlock(type,targetId){
    const p=page();if(!p)return;
    const arr=p.blocks||(p.blocks=[]);const idx=arr.findIndex(b=>b.id===targetId);
    if(idx>=0 && arr[idx].text===""){arr[idx].type=type;if(type==="divider")arr[idx].text="";}
    else arr.splice(idx+1,0,{id:uid("b"),type:type,text:"",checked:false});
    p.updated=Date.now();save();renderEditor();
    const candidate=$$('.editor-block .block-text').find(el=>el.closest(".editor-block")?.dataset.blockId=== (idx>=0&&arr[idx].type===type?arr[idx].id:arr[Math.min(idx+1,arr.length-1)].id));
    if(candidate)candidate.focus();
  }
  function openModal(title,description,fields,submitLabel,onSubmit){
    const root=$("#overlayRoot");
    root.innerHTML='<div class="modal-backdrop" data-modal-backdrop><div class="modal" role="dialog" aria-modal="true"><div class="modal-head"><h2>'+escapeHTML(title)+'</h2><button class="modal-close" data-action="close-modal">×</button></div><p>'+escapeHTML(description||"")+'</p>'+fields+'<div class="modal-actions"><button class="button" data-action="close-modal">Cancel</button><button class="button primary" id="modalSubmit">'+escapeHTML(submitLabel||"Save")+'</button></div></div></div>';
    $("#modalSubmit").addEventListener("click",()=>{if(onSubmit()!==false)root.innerHTML="";});
    const first=$("input,textarea,select",root);if(first)first.focus();
  }
  function addTask(title,due){
    if(!title.trim())return;
    state.tasks.unshift({id:uid("task"),title:title.trim(),due:due||"",done:false,created:Date.now()});
    save();render();
  }
  function applyTemplate(index){
    const choices=[
      ["Meeting notes",[{type:"heading",text:"Attendees"},{type:"paragraph",text:""},{type:"heading",text:"Agenda"},{type:"bullet",text:""},{type:"heading",text:"Notes"},{type:"paragraph",text:""},{type:"heading",text:"Action items"},{type:"checklist",text:""}]],
      ["Weekly plan",[{type:"heading",text:"This week's focus"},{type:"checklist",text:""},{type:"heading",text:"Priorities"},{type:"numbered",text:""},{type:"heading",text:"Notes"},{type:"paragraph",text:""}]],
      ["Project brief",[{type:"heading",text:"Overview"},{type:"paragraph",text:""},{type:"heading",text:"Goals"},{type:"bullet",text:""},{type:"heading",text:"Milestones"},{type:"checklist",text:""},{type:"heading",text:"Open questions"},{type:"paragraph",text:""}]],
      ["Reading notes",[{type:"heading",text:"Key ideas"},{type:"bullet",text:""},{type:"heading",text:"Quotes"},{type:"quote",text:""},{type:"heading",text:"My thoughts"},{type:"paragraph",text:""}]]
    ];
    const t=choices[index];if(!t)return;
    newPage(t[0],t[1].map(b=>({id:uid("b"),text:b.text,type:b.type,checked:false})));
  }
  function showSearch(){
    openModal("Search your workspace","Search document titles, text and task names.",'<input id="globalSearch" placeholder="Search OpenCraft..."><div id="searchResults" style="margin-top:10px"></div>',"Close",()=>true);
    const input=$("#globalSearch"),results=$("#searchResults");
    input.addEventListener("input",()=>{
      const q=input.value.trim().toLowerCase();
      if(!q){results.innerHTML="";return}
      const docs=state.pages.filter(p=>(p.title+" "+p.subtitle+" "+(p.blocks||[]).map(b=>b.text).join(" ")).toLowerCase().includes(q)).slice(0,6);
      const tasks=state.tasks.filter(t=>t.title.toLowerCase().includes(q)).slice(0,4);
      results.innerHTML=(docs.map(p=>'<button class="inspector-item" data-open-page="'+escapeHTML(p.id)+'"><span>'+escapeHTML(p.icon||"¶")+'</span>'+escapeHTML(p.title)+'</button>').join("")+tasks.map(t=>'<div class="inspector-note">☑ '+escapeHTML(t.title)+'</div>').join("")) || '<div class="inspector-note">No results found.</div>';
    });
  }
  function handleClick(e){
    const action=e.target.closest("[data-action]");
    const viewBtn=e.target.closest("[data-view]");
    const folder=e.target.closest("[data-folder]");
    const open=e.target.closest("[data-open-page]");
    const insert=e.target.closest("[data-insert]");
    const ins=e.target.closest("[data-inspector]");
    const setTab=e.target.closest("[data-settings-tab]");
    const accent=e.target.closest("[data-accent]");
    const docMode=e.target.closest("[data-doc-mode]");
    const filter=e.target.closest("[data-task-filter]");
    const calDate=e.target.closest("[data-calendar-date]");
    if(open){activePageId=open.dataset.openPage;setView("editor");return}
    if(folder){viewFolder=folder.dataset.folder;setView("folder");return}
    if(viewBtn){setView(viewBtn.dataset.view);return}
    if(insert){insertBlock(insert.dataset.insert,slashBlockId);$("#slashMenu")?.setAttribute("hidden","");return}
    if(ins){inspectorTab=ins.dataset.inspector;renderEditor();return}
    if(setTab){settingsTab=setTab.dataset.settingsTab;renderSettings();return}
    if(accent){state.settings.accent=accent.dataset.accent;applyTheme();save();if(view==="editor")renderEditor();else renderSettings();return}
    if(docMode){const list=$("#docGrid");const isList=docMode.dataset.docMode==="list";list.style.gridTemplateColumns=isList?"1fr":"";$$("[data-doc-mode]").forEach(b=>b.classList.toggle("active",b===docMode));return}
    if(filter){taskFilter=filter.dataset.taskFilter;renderTasks();return}
    if(calDate){const date=calDate.dataset.calendarDate;openModal("Add a task",dateLabel(date),'<label for="calendarTaskTitle">Task</label><input id="calendarTaskTitle" placeholder="What needs to get done?" maxlength="160">',"Add task",()=>{const v=$("#calendarTaskTitle").value; if(!v.trim()){toast("Enter a task name.");return false}addTask(v,date);return true});return}
    if(!action)return;
    switch(action.dataset.action){
      case "toggle-sidebar":$("#sidebar").classList.toggle("collapsed");break;
      case "new-page":newPage();break;
      case "settings":settingsTab="Appearance";setView("settings");break;
      case "search":showSearch();break;
      case "toggle-favorite":page().favorite=!page().favorite;page().updated=Date.now();save();renderEditor();toast(page().favorite?"Added to favorites":"Removed from favorites");break;
      case "change-icon":openModal("Page icon","Choose a short emoji or symbol.",'<input id="iconValue" maxlength="4" value="'+escapeHTML(page().icon||"✳")+'">',"Save icon",()=>{page().icon=$("#iconValue").value||"✳";save();renderEditor();return true});break;
      case "cover":toast("Cover image support is planned for a future update.");break;
      case "new-folder":openModal("Create a folder","Folders help keep related documents together.",'<label for="folderName">Folder name</label><input id="folderName" maxlength="50" placeholder="e.g. Work">',"Create folder",()=>{const v=$("#folderName").value.trim();if(!v){toast("Enter a folder name.");return false}if(state.folders.includes(v)){toast("That folder already exists.");return false}state.folders.push(v);save();render();return true});break;
      case "add-connection":const kind=action.dataset.kind;openModal("Add "+kind+" connection","Save a label for a future integration. This does not connect to an external service.",'<label for="connectionName">Connection name</label><input id="connectionName" maxlength="60" placeholder="e.g. My automation">',"Save connection",()=>{const v=$("#connectionName").value.trim();if(!v){toast("Enter a name.");return false}state.connections.push({id:uid("connection"),kind,name:v});save();renderConnections();return true});break;
      case "delete-connection":state.connections=state.connections.filter(c=>c.id!==action.dataset.id);save();renderConnections();break;
      case "delete-task":state.tasks=state.tasks.filter(t=>t.id!==action.dataset.id);save();renderTasks();break;
      case "page-menu":const id=action.dataset.id||page().id;openModal("Document options","Manage this document.",'<button class="inspector-item" id="favoritePage">☆ '+(state.pages.find(p=>p.id===id)?.favorite?"Remove from favorites":"Add to favorites")+'</button><button class="inspector-item" id="movePage">▱ Move to folder</button><button class="inspector-item" id="deletePage" style="color:#b14f4d">× Delete document</button>',"Done",()=>true);$("#favoritePage").onclick=()=>{const p=state.pages.find(x=>x.id===id);p.favorite=!p.favorite;save();$("#overlayRoot").innerHTML="";render()};$("#movePage").onclick=()=>{const p=state.pages.find(x=>x.id===id);openModal("Move to folder","Choose where this document belongs.",'<select id="moveFolder">'+state.folders.map(f=>'<option '+(p.folder===f?"selected":"")+'>'+escapeHTML(f)+'</option>').join("")+'</select>',"Move",()=>{p.folder=$("#moveFolder").value;save();render();return true})};$("#deletePage").onclick=()=>{if(state.pages.length===1){toast("Keep at least one document in your workspace.");return}state.pages=state.pages.filter(p=>p.id!==id);activePageId=state.pages[0].id;$("#overlayRoot").innerHTML="";save();setView("all")};break;
      case "calendar-prev":calendarCursor=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth()-1,1);renderCalendar();break;
      case "calendar-next":calendarCursor=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth()+1,1);renderCalendar();break;
      case "calendar-today":calendarCursor=new Date(now.getFullYear(),now.getMonth(),1);renderCalendar();break;
      case "export":exportData();break;
      case "import":importData();break;
      case "reset":if(confirm("Delete all OpenCraft documents, folders, tasks and settings from this browser?")){localStorage.removeItem(STORE);location.reload()}break;
      case "close-modal":$("#overlayRoot").innerHTML="";break;
      case "help":toast("Help and documentation will be added as OpenCraft develops.");break;
      case "workspace-menu":toast("Workspace switching will be available when multiple spaces are supported.");break;
      case "recent-menu":toast("Recent documents are listed below.");break;
      case "move-page":const p=page();openModal("Move document","Choose a folder.",'<select id="moveFolder">'+state.folders.map(f=>'<option>'+escapeHTML(f)+'</option>').join("")+'</select>',"Move",()=>{p.folder=$("#moveFolder").value;save();renderEditor();return true});break;
    }
  }
  function exportData(){
    const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="opencraft-backup.json";a.click();URL.revokeObjectURL(url);toast("Workspace export created.");
  }
  function importData(){
    const input=document.createElement("input");input.type="file";input.accept="application/json";
    input.onchange=()=>{const file=input.files&&input.files[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const data=JSON.parse(reader.result);if(!Array.isArray(data.pages)||!data.settings)throw new Error("Invalid backup");if(confirm("Replace this browser's workspace with the selected backup?")){localStorage.setItem(STORE,JSON.stringify(data));location.reload()}}catch(e){toast("That file is not a valid OpenCraft backup.")}};reader.readAsText(file)};
    input.click();
  }
  document.addEventListener("click",handleClick);
  document.addEventListener("click",e=>{if(e.target.matches("[data-modal-backdrop]"))$("#overlayRoot").innerHTML=""});
  document.addEventListener("input",e=>{
    const field=e.target.dataset.field;
    if(field==="title"){page().title=e.target.innerText.trim()||"Untitled";page().updated=Date.now();$("#breadcrumbTitle").textContent=page().title;queueSave()}
    else if(field==="subtitle"){page().subtitle=e.target.innerText;page().updated=Date.now();queueSave()}
    else if(e.target.matches(".block-text")&&e.target.closest("[data-block-id]")){
      const id=e.target.closest("[data-block-id]").dataset.blockId;
      if(id==="new-block"){const p=page();const text=e.target.innerText;p.blocks.push({id:uid("b"),type:"paragraph",text});e.target.closest("[data-block-id]").dataset.blockId=p.blocks[p.blocks.length-1].id;}
      const block=page().blocks.find(b=>b.id===id);if(block){block.text=e.target.innerText;page().updated=Date.now();queueSave()}
    }
    if(e.target.id==="taskInput"){}
  });
  document.addEventListener("change",e=>{
    if(e.target.matches("[data-check-block]")){const b=page().blocks.find(x=>x.id===e.target.dataset.checkBlock);if(b){b.checked=e.target.checked;queueSave()}}
    if(e.target.matches("[data-task-check]")){const t=state.tasks.find(x=>x.id===e.target.dataset.taskCheck);if(t){t.done=e.target.checked;save();renderTasks()}}
    if(e.target.matches("[data-setting]")){const key=e.target.dataset.setting;state.settings[key]=key==="glass"?Number(e.target.value):e.target.value;applyTheme();save()}
  });
  document.addEventListener("submit",e=>{
    if(e.target.id==="taskForm"){e.preventDefault();addTask($("#taskInput").value,$("#taskDue").value);return}
  });
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"){$("#overlayRoot").innerHTML="";const menu=$("#slashMenu");if(menu)menu.hidden=true}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="n"){e.preventDefault();newPage()}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();showSearch()}
    if(e.target.matches(".block-text")&&e.key==="/"&&e.target.innerText.trim()===""){
      e.preventDefault();slashBlockId=e.target.closest("[data-block-id]").dataset.blockId;
      const menu=$("#slashMenu");const rect=e.target.getBoundingClientRect();menu.style.left=Math.min(rect.left,innerWidth-265)+"px";menu.style.top=Math.min(rect.bottom+6,innerHeight-380)+"px";menu.hidden=false;
    }
    if(e.target.matches(".block-text")&&e.key==="Enter"&&!e.shiftKey){
      const block=e.target.closest(".editor-block");
      if(block&&["heading","subheading"].some(c=>block.classList.contains(c))){
        e.preventDefault();const p=page(),idx=p.blocks.findIndex(b=>b.id===block.dataset.blockId);p.blocks.splice(idx+1,0,{id:uid("b"),type:"paragraph",text:""});renderEditor();const next=$$('.editor-block')[idx+1]?.querySelector(".block-text");if(next)next.focus();save();
      }
    }
  });
  document.addEventListener("click",e=>{
    const menu=$("#slashMenu");
    if(menu&&!menu.hidden&&!e.target.closest("#slashMenu"))menu.hidden=true;
  });
  applyTheme();render();
})();