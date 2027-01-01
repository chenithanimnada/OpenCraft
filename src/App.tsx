import {useCallback,useEffect,useMemo,useRef,useState,type CSSProperties} from "react";
import {supabase,isSupabaseConfigured} from "@/lib/supabase";
import {AuthScreen} from "@/components/AuthScreen";
import {BrandMark} from "@/components/BrandMark";
import {DocumentEditor} from "@/components/DocumentEditor";
import {DocumentsOverview} from "@/components/DocumentsOverview";
import {CalendarView} from "@/components/CalendarView";
import {TasksView} from "@/components/TasksView";
import {SettingsView, type SettingsTab} from "@/components/SettingsView";
import {TemplatesView} from "@/components/TemplatesView";
import {TagsView} from "@/components/TagsView";
import {ConnectionsView} from "@/components/ConnectionsView";
import {HomeView} from "@/components/HomeView";
import {QuickOpen} from "@/components/QuickOpen";
import {DailyNoteTasks} from "@/components/DailyNoteTasks";
import {DocumentStylePanel,defaultDocumentStyle,type DocumentStyle} from "@/components/DocumentStylePanel";
import {PublishedPageView} from "@/components/PublishedPageView";
import {AgentPanel} from "@/components/AgentPanel";
import {GetOpenCraftView} from "@/components/GetOpenCraftView";
import {LLMLab} from "@/components/LLMLab";
import {extractTags,rewriteTagOccurrences} from "@/lib/tags";
import {AttachmentsPanel,InviteDialog} from "@/components/WorkspaceDialogs";
import {Activity, Bell, BookOpen, BrainCircuit, CalendarDays, Check, CheckCheck, ChevronDown, ChevronRight, Download, FileJson, FileText, Folder, Grid2X2, Home, Inbox, LayoutGrid, List, LogOut, Menu, Mic, Moon, PanelRight, Plus, Printer, Search, Settings2, Share2, Sparkles, Star, Sun, Tag, Users, X, Zap} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Card} from "@/components/ui/card";
import {Input} from "@/components/ui/input";
import {Separator} from "@/components/ui/separator";
import {Popover,PopoverContent,PopoverTrigger} from "@/components/ui/popover";
import {Avatar,AvatarFallback} from "@/components/ui/avatar";

type Page="Home"|"All Docs"|"Tasks"|"Calendar"|"Connections"|"LLM Lab"|"Shared with Me"|"Templates"|"Starred"|"Unsorted"|"Tags"|"Get OpenCraft"|"Settings"|"Profile";
type WorkspaceSummary={id:string;name:string;role:string};
type PublishedPageSummary={id:string;documentId:string;title:string;slug:string;isPublished:boolean;publishedAt:string};
type EditorCommand={id:string;action:"insert"|"format"|"insertText";value:string};
type Doc={id:string,title:string,folder:string,folderId?:string|null,emoji:string,excerpt:string,favorite?:boolean,isTemplate?:boolean,tagText?:string,dailyNoteDate?:string,style?:DocumentStyle};
type RepeatFrequency="daily"|"weekly"|"monthly"|"yearly";
type TaskRepeatRule={frequency:RepeatFrequency;interval:number};
type Task={id:string,title:string,done:boolean,date:string,dueDate?:string,deadlineDate?:string,reminderAt?:string,repeatRule?:TaskRepeatRule,documentId?:string};
type Notice={id:string,title:string,detail:string,read:boolean,taskId?:string};
function SidebarIcon({name: _name,Icon}:{name:string;Icon:any}){return <span className="nav-icon nav-icon-neutral" aria-hidden="true"><Icon size={15}/></span>}
const initialDocs:Doc[]=[{id:"a",title:"Getting Started",folder:"Personal",emoji:"✳️",excerpt:"Thoughts, plans and ideas."},{id:"b",title:"Ideas worth exploring",folder:"Projects",emoji:"💡",excerpt:"A collection of ideas."},{id:"c",title:"Reading list",folder:"Personal",emoji:"📚",excerpt:"Books to revisit."},{id:"d",title:"Quarterly goals",folder:"Planning",emoji:"🎯",excerpt:"Goals for the quarter."},{id:"e",title:"Project Atlas",folder:"Projects",emoji:"🪐",excerpt:"Project research and notes."},{id:"f",title:"Meeting notes",folder:"Work",emoji:"🗒️",excerpt:"Decisions and follow-ups."}];
function stored<T,>(key:string,fallback:T):T{try{return JSON.parse(localStorage.getItem(key)||"null")||fallback}catch{return fallback}}
function localDateKey(date:Date){return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-")}
function getDailyNoteDate(doc:Doc):string|undefined{if(doc.dailyNoteDate)return doc.dailyNoteDate;if(doc.emoji!=="📅")return undefined;const date=new Date(doc.title);return Number.isNaN(date.getTime())?undefined:localDateKey(date);}
function taskDateLabel(dateKey?:string){if(!dateKey)return "Inbox";const today=localDateKey(new Date()),tomorrowDate=new Date();tomorrowDate.setDate(tomorrowDate.getDate()+1);const tomorrow=localDateKey(tomorrowDate);if(dateKey===today)return "Today";if(dateKey===tomorrow)return "Tomorrow";return new Date(dateKey+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"});}
function nextRepeatDate(dateKey:string,rule:TaskRepeatRule){const [year,month,day]=dateKey.split("-").map(Number);const next=new Date(year,month-1,day,12);if(rule.frequency==="daily")next.setDate(next.getDate()+rule.interval);else if(rule.frequency==="weekly")next.setDate(next.getDate()+7*rule.interval);else if(rule.frequency==="monthly"){const originalDay=next.getDate();next.setDate(1);next.setMonth(next.getMonth()+rule.interval);const lastDay=new Date(next.getFullYear(),next.getMonth()+1,0).getDate();next.setDate(Math.min(originalDay,lastDay));}else{next.setFullYear(next.getFullYear()+rule.interval);if(next.getMonth()!==month-1)next.setDate(0);}return localDateKey(next);}
export default function App(){
 const [page,setPage]=useState<Page>("Home"),[docs,setDocs]=useState<Doc[]>(()=>stored("oc-docs",initialDocs)),[tasks,setTasks]=useState<Task[]>(()=>stored("oc-tasks",[])),[notices,setNotices]=useState<Notice[]>(()=>stored("oc-notices",[{id:"1",title:"Welcome to OpenCraft",detail:"Your new workspace is ready.",read:false},{id:"2",title:"Notifications are ready",detail:"Sharing and task alerts will appear here.",read:false}])),[active,setActive]=useState<string|null>(null),[query,setQuery]=useState(""),[view,setView]=useState<"grid"|"waterfall"|"list">("grid"),[newDoc,setNewDoc]=useState(false),[newDocKind,setNewDocKind]=useState<"document"|"template">("document"),[docName,setDocName]=useState(""),[content,setContent]=useState<Record<string,string>>(()=>stored("oc-content",{})),[inspector,setInspector]=useState("Style"),[showInspector,setShowInspector]=useState(true),[themeMode,setThemeMode]=useState<"system"|"light"|"dark">(()=>{const saved=localStorage.getItem("oc-theme-mode");return saved==="light"||saved==="dark"?saved:"system"}),[systemDark,setSystemDark]=useState(()=>window.matchMedia("(prefers-color-scheme: dark)").matches),[mobile,setMobile]=useState(false),[showInvite,setShowInvite]=useState(false),[folders,setFolders]=useState<{id:string;name:string}[]>(()=>stored("oc-folders",[])),[selectedFolder,setSelectedFolder]=useState<string|null>(null),[foldersExpanded,setFoldersExpanded]=useState(()=>localStorage.getItem("oc-folders-expanded")!=="false"),[settingsTab,setSettingsTab]=useState<SettingsTab>("Appearance & Sound"),[accentColor,setAccentColor]=useState(()=>localStorage.getItem("oc-accent-color")||"#668fbd");
 const [starredFolders,setStarredFolders]=useState<string[]>(()=>stored("oc-starred-folders",[]));
 const [showQuickOpen,setShowQuickOpen]=useState(false),[showNimAssistant,setShowNimAssistant]=useState(false),[voiceTypingHint,setVoiceTypingHint]=useState(false);
 const [selectedTaskId,setSelectedTaskId]=useState<string|null>(null);
 const routeReadyRef=useRef(false),skipRoutePushRef=useRef(false);
 const routeSnapshotRef=useRef<{page:Page;active:string|null}>({page,active});
 const [publicGuideRoute]=useState(()=>window.location.pathname==="/get-opencraft"||window.location.pathname==="/get-opencraft/");
 const [editorCommand,setEditorCommand]=useState<EditorCommand|null>(null);
 const [publicSlug]=useState<string|null>(()=>{const match=window.location.pathname.match(/^\/p\/([^/]+)\/?$/);if(!match)return null;try{return decodeURIComponent(match[1]);}catch{return null;}});
 const [pinnedTags,setPinnedTags]=useState<string[]>(()=>stored("oc-pinned-tags",[])),[selectedTag,setSelectedTag]=useState<string|null>(null),[tagsExpanded,setTagsExpanded]=useState(()=>localStorage.getItem("oc-tags-expanded")!=="false");
 const [tagsEnabled,setTagsEnabled]=useState(()=>stored("oc-tags-enabled",true)),[ignoreHexTags,setIgnoreHexTags]=useState(()=>stored("oc-tags-ignore-hex",true)),[ignoreNumberTags,setIgnoreNumberTags]=useState(()=>stored("oc-tags-ignore-numbers",true)),[ignoreList,setIgnoreList]=useState<string[]>(()=>stored("oc-tags-ignore-list",[]));
 const [authUser,setAuthUser]=useState<any>(null),[authLoading,setAuthLoading]=useState(true),[workspaceId,setWorkspaceId]=useState<string|null>(null),[spaces,setSpaces]=useState<WorkspaceSummary[]>([]),[publishedPages,setPublishedPages]=useState<PublishedPageSummary[]>([]),[profileName,setProfileName]=useState(""),[profileSaving,setProfileSaving]=useState(false),[profileMessage,setProfileMessage]=useState("");
 const [inAppEnabled,setInAppEnabled]=useState(()=>stored("oc-pref-inapp",true)),[browserEnabled,setBrowserEnabled]=useState(()=>stored("oc-pref-browser",false)),[emailEnabled,setEmailEnabled]=useState(()=>stored("oc-pref-email",false));
 const [taskSyncStatus,setTaskSyncStatus]=useState<"local"|"saving"|"synced"|"error">("local");
 const [taskSyncError,setTaskSyncError]=useState("");
 const taskSyncQueueRef=useRef<Promise<void>>(Promise.resolve());
 const taskRefreshQueueRef=useRef<Promise<void>>(Promise.resolve());
 const taskLocalVersionRef=useRef(0);
 const pendingTaskDeletesRef=useRef<string[]>([]);
 const pendingTaskUpsertsRef=useRef<string[]>([]);
 const [taskLiveStatus,setTaskLiveStatus]=useState<"connecting"|"connected"|"disconnected">("connecting");
 const persist=<T,>(key:string,value:T,fn:(v:T)=>void)=>{fn(value);localStorage.setItem(key,JSON.stringify(value))};
 const dark=themeMode==="system"?systemDark:themeMode==="dark";
 const toggleTheme=()=>{const next=dark?"light":"dark";setThemeMode(next);localStorage.setItem("oc-theme-mode",next)};
 useEffect(()=>{
  const next={page,active};
  if(!routeReadyRef.current){window.history.replaceState({...window.history.state,ocRoute:next},document.title,window.location.href);routeSnapshotRef.current=next;routeReadyRef.current=true;return;}
  if(skipRoutePushRef.current){skipRoutePushRef.current=false;routeSnapshotRef.current=next;return;}
  const previous=routeSnapshotRef.current;
  if(previous.page!==next.page||previous.active!==next.active){window.history.pushState({...window.history.state,ocRoute:next},document.title,window.location.href);routeSnapshotRef.current=next;}
 },[page,active]);
 useEffect(()=>{
  const onPopState=(event:PopStateEvent)=>{const route=event.state?.ocRoute as {page?:Page;active?:string|null}|undefined;const validPages:Page[]=["Home","All Docs","Tasks","Calendar","Connections","LLM Lab","Shared with Me","Templates","Starred","Unsorted","Tags","Get OpenCraft","Settings","Profile"];skipRoutePushRef.current=true;setPage(route?.page&&validPages.includes(route.page)?route.page:"Home");setActive(typeof route?.active==="string"?route.active:null);setSelectedTaskId(null);setMobile(false);setShowQuickOpen(false);setNewDoc(false);};
  window.addEventListener("popstate",onPopState);return()=>window.removeEventListener("popstate",onPopState);
 },[]);
 useEffect(()=>{if(page!=="Tasks")setSelectedTaskId(null);},[page]);
 useEffect(()=>{const media=window.matchMedia("(prefers-color-scheme: dark)");const update=(event:MediaQueryListEvent)=>setSystemDark(event.matches);setSystemDark(media.matches);media.addEventListener("change",update);return()=>media.removeEventListener("change",update);},[]);
 useEffect(()=>{const open=(event:KeyboardEvent)=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="k"){event.preventDefault();setShowQuickOpen(true);setMobile(false);}};window.addEventListener("keydown",open);return()=>window.removeEventListener("keydown",open);},[]);
 useEffect(()=>{document.documentElement.dataset.ocTheme=dark?"dark":"light";document.body.dataset.ocTheme=dark?"dark":"light";document.documentElement.style.colorScheme=dark?"dark":"light";return()=>{delete document.documentElement.dataset.ocTheme;delete document.body.dataset.ocTheme;document.documentElement.style.colorScheme="";};},[dark]);
 useEffect(()=>{if(!supabase){setAuthLoading(false);return;}const client=supabase;let alive=true;client.auth.getSession().then(({data})=>{if(alive){setAuthUser(data.session?.user??null);setAuthLoading(false);}});const {data:{subscription}}=client.auth.onAuthStateChange((_event,session)=>setAuthUser(session?.user??null));return()=>{alive=false;subscription.unsubscribe();};},[]);
 useEffect(()=>{if(authUser){setProfileName(authUser.user_metadata?.full_name||authUser.user_metadata?.name||authUser.email?.split("@")[0]||"");}},[authUser]);
 useEffect(()=>{if(!supabase||!authUser)return;const client=supabase;let alive=true;(async()=>{const inviteToken=new URLSearchParams(window.location.search).get("invite");if(inviteToken){const {error}=await client.rpc("accept_workspace_invite",{p_token:inviteToken});if(error)console.error("Invite acceptance failed",error);window.history.replaceState({...window.history.state},document.title,window.location.pathname);}const {data:membershipRows,error:memberError}=await client.from("workspace_members").select("workspace_id,role").eq("user_id",authUser.id);if(memberError||!membershipRows?.length){console.error("OpenCraft workspace lookup failed",memberError);setSpaces([]);setWorkspaceId(null);return;}const {data:workspaceRows,error:spaceError}=await client.from("workspaces").select("id,name").in("id",membershipRows.map((membership:any)=>membership.workspace_id)).order("created_at",{ascending:true});if(spaceError){console.error("OpenCraft spaces lookup failed",spaceError);return;}const nextSpaces:WorkspaceSummary[]=(membershipRows??[]).flatMap((membership:any)=>{const workspace=workspaceRows?.find((item:any)=>item.id===membership.workspace_id);return workspace?[{id:workspace.id,name:workspace.name,role:membership.role}]:[];});if(!alive)return;setSpaces(nextSpaces);const activeKey="oc-active-workspace:"+authUser.id;const savedId=localStorage.getItem(activeKey);const selectedSpace=nextSpaces.find(space=>space.id===workspaceId)??nextSpaces.find(space=>space.id===savedId)??nextSpaces[0];if(!selectedSpace){setDocs([]);setTasks([]);setFolders([]);setContent({});setPublishedPages([]);setWorkspaceId(null);return;}if(workspaceId!==selectedSpace.id){setDocs([]);setTasks([]);setFolders([]);setContent({});setPublishedPages([]);setWorkspaceId(selectedSpace.id);localStorage.setItem(activeKey,selectedSpace.id);return;}const wid=selectedSpace.id;const [docsResult,tasksResult,noticesResult,prefsResult,foldersResult,publishedResult]=await Promise.all([client.from("documents").select("*").eq("workspace_id",wid).eq("is_archived",false).order("updated_at",{ascending:false}),client.from("tasks").select("*").eq("workspace_id",wid).order("created_at",{ascending:false}),client.from("notifications").select("*").eq("recipient_id",authUser.id).order("created_at",{ascending:false}).limit(30),client.from("notification_preferences").select("*").eq("user_id",authUser.id).maybeSingle(),client.from("folders").select("id,name").eq("workspace_id",wid).order("position"),client.from("published_pages").select("id,document_id,title,slug,is_published,published_at").eq("workspace_id",wid).order("published_at",{ascending:false})]);if(!alive)return;
 const blockTextByDocument:Record<string,string>={};
 if(docsResult.data?.length){
  const {data:blockRows,error:blockError}=await client.from("document_blocks").select("document_id,content,position").in("document_id",docsResult.data.map((d:any)=>d.id)).order("position");
  if(blockError)console.error("Document tag text load failed",blockError);
  for(const row of blockRows??[]){const text=String((row.content as any)?.text??"");blockTextByDocument[row.document_id]=(blockTextByDocument[row.document_id]?(blockTextByDocument[row.document_id]+"\n"):"")+text;}
 }
 let folderRows=foldersResult.data??[];if(!folderRows.length){const localDocs=stored<Doc[]>("oc-docs:"+wid,[]);const names=[...new Set(localDocs.map(d=>d.folder).filter(Boolean))];if(names.length){const seededFolders=await client.from("folders").insert(names.map((name,i)=>({workspace_id:wid,name,position:i,created_by:authUser.id}))).select("id,name");if(seededFolders.data)folderRows=seededFolders.data;}}setFolders(folderRows);localStorage.setItem("oc-folders:"+wid,JSON.stringify(folderRows));if(docsResult.data){if(docsResult.data.length){const mappedDocs:Doc[]=docsResult.data.map((d:any)=>({id:d.id,title:d.title,folder:d.content?.is_template?"My Templates":folderRows.find(f=>f.id===d.folder_id)?.name||"Unsorted",folderId:d.content?.is_template?null:d.folder_id,emoji:d.icon||"📄",excerpt:d.content?.text||"",favorite:d.is_favorite,isTemplate:!!d.content?.is_template,tagText:blockTextByDocument[d.id]??d.content?.text??"",dailyNoteDate:d.content?.daily_note_date??undefined,style:d.content?.style?{...defaultDocumentStyle,...d.content.style}:undefined}));setDocs(mappedDocs);localStorage.setItem("oc-docs:"+wid,JSON.stringify(mappedDocs));const mappedContent=Object.fromEntries(docsResult.data.map((d:any)=>[d.id,d.content?.text||""]));setContent(mappedContent);localStorage.setItem("oc-content:"+wid,JSON.stringify(mappedContent));}else{const localDocs=stored<Doc[]>("oc-docs:"+wid,[]);if(localDocs.length){const seeded=localDocs.map(d=>({...d,id:crypto.randomUUID(),folderId:folderRows.find(f=>f.name===d.folder)?.id??null,excerpt:d.excerpt,tagText:d.tagText??d.excerpt}));setDocs(seeded);localStorage.setItem("oc-docs:"+wid,JSON.stringify(seeded));await client.from("documents").insert(seeded.map(d=>({id:d.id,workspace_id:wid,folder_id:d.folderId,title:d.title,icon:d.emoji,content:{text:d.excerpt,is_template:!!d.isTemplate,...(d.dailyNoteDate?{daily_note_date:d.dailyNoteDate}:{})},is_favorite:!!d.favorite,created_by:authUser.id,updated_by:authUser.id})));}else{setDocs([]);setContent({});}}}if(tasksResult.error){setTaskSyncStatus("error");setTaskSyncError("Could not load tasks from the workspace: "+tasksResult.error.message);}else if(tasksResult.data){
 const workspaceTaskKey="oc-tasks:"+wid;
 const legacyOwnerKey="oc-tasks-legacy-owner";
 const legacyOwner=localStorage.getItem(legacyOwnerKey);
 const mayImportLegacy=!legacyOwner;
 const legacyTasks=mayImportLegacy?stored<Task[]>("oc-tasks",[]):[];
 let localDeletes:string[]=[];
 try{const value=JSON.parse(localStorage.getItem("oc-task-deletes:"+wid)||"[]");if(Array.isArray(value))localDeletes=value.filter((id:any)=>typeof id==="string");}catch{}
 pendingTaskDeletesRef.current=[...new Set([...pendingTaskDeletesRef.current,...localDeletes])];
 const localTasks=stored<Task[]>(workspaceTaskKey,[]);
 const databaseTasks=tasksResult.data.filter((task:any)=>!pendingTaskDeletesRef.current.includes(task.id));
 let localUpsertIds:string[]=[];
 try{const value=JSON.parse(localStorage.getItem("oc-task-upserts:"+wid)||"[]");if(Array.isArray(value))localUpsertIds=value.filter((id:any)=>typeof id==="string");}catch{}
 pendingTaskUpsertsRef.current=[...new Set([...pendingTaskUpsertsRef.current,...localUpsertIds])];
 const localUpsertSet=new Set(pendingTaskUpsertsRef.current);
 const localById=new Map<string,Task>();
 const importCandidates=databaseTasks.length?[...localTasks.filter(task=>localUpsertSet.has(task.id)),...legacyTasks]:[...localTasks,...legacyTasks];
 importCandidates.forEach(task=>{if(task&&typeof task.id==="string"&&typeof task.title==="string"&&!localById.has(task.id))localById.set(task.id,task);});
 const databaseIds=new Set(databaseTasks.map((task:any)=>task.id));
 const pendingLocalTasks=[...localById.values()].filter(task=>localUpsertSet.has(task.id)&&!pendingTaskDeletesRef.current.includes(task.id));
 const missingLocalTasks=[...localById.values()].filter(task=>!databaseIds.has(task.id)&&!pendingTaskDeletesRef.current.includes(task.id));
 const uploadById=new Map<string,Task>();[...missingLocalTasks,...pendingLocalTasks].forEach(task=>uploadById.set(task.id,task));
 const uploadTasks=[...uploadById.values()];
 const toUpsert=uploadTasks.map(task=>({id:task.id,workspace_id:wid,title:task.title,completed_at:task.done?new Date().toISOString():null,due_at:task.dueDate?new Date(task.dueDate+"T12:00:00").toISOString():null,scheduled_at:task.dueDate??null,deadline_at:task.deadlineDate??null,reminder_at:task.reminderAt??null,repeat_rule:task.repeatRule??null,document_id:task.documentId??null}));
 let localImportError: any = null;
 if(toUpsert.length){const {error}=await client.from("tasks").upsert(toUpsert);localImportError=error;}
 if(!localImportError&&toUpsert.length){const uploadedIds=new Set(toUpsert.map((task:any)=>task.id));pendingTaskUpsertsRef.current=pendingTaskUpsertsRef.current.filter(id=>!uploadedIds.has(id));try{if(pendingTaskUpsertsRef.current.length)localStorage.setItem("oc-task-upserts:"+wid,JSON.stringify(pendingTaskUpsertsRef.current));else localStorage.removeItem("oc-task-upserts:"+wid);}catch{}}
 if(localImportError){setTaskSyncStatus("error");setTaskSyncError("Some tasks saved on this device could not be imported into the workspace: "+localImportError.message);}
 else if(pendingTaskDeletesRef.current.length){
  const deleteIds=[...pendingTaskDeletesRef.current];
  const {error}=await client.from("tasks").delete().eq("workspace_id",wid).in("id",deleteIds);
  if(error){setTaskSyncStatus("error");setTaskSyncError("Tasks marked for deletion are still waiting to sync: "+error.message);}
  else{pendingTaskDeletesRef.current=[];try{localStorage.removeItem("oc-task-deletes:"+wid);}catch{}}
 }
 const uploadedLocalIds=new Set(toUpsert.map((task:any)=>task.id));
 const allTaskRows=[...databaseTasks.filter((task:any)=>!uploadedLocalIds.has(task.id)),...toUpsert];
 const mappedTasks:Task[]=allTaskRows.map((task:any)=>{
  const scheduledDate=task.scheduled_at??task.dueDate??(task.due_at?localDateKey(new Date(task.due_at)):undefined);
  return {id:task.id,title:task.title,done:!!(task.completed_at??task.done),date:taskDateLabel(scheduledDate),dueDate:scheduledDate,deadlineDate:task.deadline_at??task.deadlineDate??undefined,reminderAt:task.reminder_at??task.reminderAt??undefined,repeatRule:task.repeat_rule??task.repeatRule??undefined,documentId:task.document_id??task.documentId??undefined};
 }).filter(task=>!pendingTaskDeletesRef.current.includes(task.id));
 setTasks(mappedTasks);
 try{localStorage.setItem(workspaceTaskKey,JSON.stringify(mappedTasks));}catch(error){console.warn("Workspace task cache update failed",error);}
 if(!localImportError&&!pendingTaskDeletesRef.current.length&&!pendingTaskUpsertsRef.current.length){
  setTaskSyncStatus("synced");setTaskSyncError("");
  if(legacyTasks.length){try{localStorage.setItem(legacyOwnerKey,authUser.id+":"+wid);}catch{}}
 }else if(!localImportError){
  setTaskSyncStatus("error");setTaskSyncError("Some task changes are still waiting to sync. Your local recovery copy has been kept; use Retry sync when the workspace is available.");
 }
}if(publishedResult.data)setPublishedPages(publishedResult.data.map((page:any)=>({id:page.id,documentId:page.document_id,title:page.title,slug:page.slug,isPublished:!!page.is_published,publishedAt:page.published_at})));else setPublishedPages([]);if(noticesResult.data){const remote=noticesResult.data.map((n:any)=>({id:n.id,title:n.title,detail:n.body||"",read:!!n.read_at,taskId:n.target_type==="task"?n.target_id:undefined}));const local=stored<Notice[]>("oc-notices:"+workspaceId,[]).filter(item=>item.id.startsWith("local-reminder-"));const remoteIds=new Set(remote.map((item:Notice)=>item.id));setNotices([...local.filter(item=>!remoteIds.has(item.id)),...remote].slice(0,50));}if(prefsResult.data){setInAppEnabled(prefsResult.data.in_app_enabled);setBrowserEnabled(prefsResult.data.browser_enabled);setEmailEnabled(prefsResult.data.email_enabled);}})();return()=>{alive=false;};},[authUser,workspaceId]);
 useEffect(()=>{const client=supabase;if(!client||!authUser||!inAppEnabled)return;const channel=client.channel("opencraft-notifications-"+authUser.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"notifications",filter:"recipient_id=eq."+authUser.id},payload=>{const n=payload.new as any;setNotices(v=>{const next=[{id:n.id,title:n.title,detail:n.body||"",read:!!n.read_at,taskId:n.target_type==="task"?n.target_id:undefined},...v.filter(item=>item.id!==n.id)].slice(0,50);try{localStorage.setItem(workspaceId?"oc-notices:"+workspaceId:"oc-notices",JSON.stringify(next));}catch{}return next;});if(browserEnabled&&"Notification" in window&&Notification.permission==="granted")new Notification(n.title,{body:n.body||"OpenCraft notification"});}).subscribe();return()=>{void client.removeChannel(channel);};},[authUser,workspaceId,inAppEnabled,browserEnabled]);
 useEffect(()=>{
  if(!inAppEnabled&&!browserEnabled)return;
  if(authLoading||(authUser&&!workspaceId))return;
  const firedKey="oc-fired-reminders:"+(workspaceId||"local");
  const checkReminders=()=>{
   let fired:string[]=[];try{const saved=JSON.parse(localStorage.getItem(firedKey)||"[]");if(Array.isArray(saved))fired=saved.filter((value:any)=>typeof value==="string");}catch{}
   const now=Date.now();
   for(const task of tasks){if(task.done||!task.reminderAt)continue;const timestamp=Date.parse(task.reminderAt);if(!Number.isFinite(timestamp)||timestamp>now)continue;const reminderKey=task.id+":"+task.reminderAt;if(fired.includes(reminderKey))continue;
    fired=[...fired,reminderKey].slice(-250);try{localStorage.setItem(firedKey,JSON.stringify(fired));}catch{}
    const title="Task reminder",detail=task.title;
    if(inAppEnabled)setNotices(current=>{const next=[{id:"local-reminder-"+reminderKey,title,detail,read:false,taskId:task.id},...current.filter(item=>item.id!=="local-reminder-"+reminderKey)].slice(0,50);try{localStorage.setItem(workspaceId?"oc-notices:"+workspaceId:"oc-notices",JSON.stringify(next));}catch{}return next;});
    if(browserEnabled&&"Notification" in window&&Notification.permission==="granted"){try{if("serviceWorker" in navigator){void navigator.serviceWorker.ready.then(registration=>registration.showNotification(title,{body:detail,tag:reminderKey})).catch(()=>new Notification(title,{body:detail,tag:reminderKey}));}else new Notification(title,{body:detail,tag:reminderKey});}catch(error){console.warn("Desktop reminder could not be shown",error);}}
   }
  };
  checkReminders();const timer=window.setInterval(checkReminders,30000);return()=>window.clearInterval(timer);
 },[tasks,inAppEnabled,browserEnabled,workspaceId,authUser,authLoading]);
 useEffect(()=>{
  const client=supabase;
  if(!client||!authUser||!workspaceId){setTaskLiveStatus("disconnected");return;}
  const wid=workspaceId;
  let alive=true;
  const refreshTasks=()=>{
   const refresh=taskRefreshQueueRef.current.catch(()=>undefined).then(async()=>{
    try{
     await taskSyncQueueRef.current.catch(()=>undefined);
     const version=taskLocalVersionRef.current;
     const {data,error}=await client.from("tasks").select("*").eq("workspace_id",wid).order("created_at",{ascending:false});
     if(!alive||version!==taskLocalVersionRef.current)return;
     if(error)throw error;
     let deletedIds:string[]=[];
     let pendingUpsertIds:string[]=[];
     try{const storedDeletes=JSON.parse(localStorage.getItem("oc-task-deletes:"+wid)||"[]");if(Array.isArray(storedDeletes))deletedIds=storedDeletes.filter((id:any)=>typeof id==="string");}catch{}
     try{const storedUpserts=JSON.parse(localStorage.getItem("oc-task-upserts:"+wid)||"[]");if(Array.isArray(storedUpserts))pendingUpsertIds=storedUpserts.filter((id:any)=>typeof id==="string");}catch{}
     pendingTaskDeletesRef.current=[...new Set([...pendingTaskDeletesRef.current,...deletedIds])];
     pendingTaskUpsertsRef.current=[...new Set([...pendingTaskUpsertsRef.current,...pendingUpsertIds])];
     let refreshedRows:any[]=[...(data??[])];
     if(pendingTaskUpsertsRef.current.length){
      const localCache=stored<Task[]>("oc-tasks:"+wid,[]);
      const pendingSet=new Set(pendingTaskUpsertsRef.current);
      const cacheById=new Map(localCache.filter(task=>pendingSet.has(task.id)).map(task=>[task.id,task]));
      for(const id of pendingTaskDeletesRef.current)cacheById.delete(id);
      const retryRows=[...cacheById.values()].map(task=>({id:task.id,workspace_id:wid,title:task.title,completed_at:task.done?new Date().toISOString():null,due_at:task.dueDate?new Date(task.dueDate+"T12:00:00").toISOString():null,scheduled_at:task.dueDate??null,deadline_at:task.deadlineDate??null,reminder_at:task.reminderAt??null,repeat_rule:task.repeatRule??null,document_id:task.documentId??null,updated_at:new Date().toISOString()}));
      const retryableIds=pendingTaskUpsertsRef.current.filter(id=>!pendingTaskDeletesRef.current.includes(id));
      if(cacheById.size!==retryableIds.length)throw new Error("Some unsynced task edits are missing from the local recovery cache. The app has kept the sync warning rather than replacing them with older database values.");
      if(retryRows.length){const {error:upsertError}=await client.from("tasks").upsert(retryRows);if(upsertError)throw upsertError;}
      if(version!==taskLocalVersionRef.current)return;
      const uploadedIds=new Set(retryRows.map(task=>task.id));
      pendingTaskUpsertsRef.current=pendingTaskUpsertsRef.current.filter(id=>!uploadedIds.has(id));
      try{if(pendingTaskUpsertsRef.current.length)localStorage.setItem("oc-task-upserts:"+wid,JSON.stringify(pendingTaskUpsertsRef.current));else localStorage.removeItem("oc-task-upserts:"+wid);}catch{}
      refreshedRows=[...refreshedRows.filter((task:any)=>!uploadedIds.has(task.id)),...retryRows];
     }
     const excludedIds=new Set(pendingTaskDeletesRef.current);
     if(pendingTaskDeletesRef.current.length){const {error:deleteError}=await client.from("tasks").delete().eq("workspace_id",wid).in("id",pendingTaskDeletesRef.current);if(deleteError)throw deleteError;pendingTaskDeletesRef.current=[];try{localStorage.removeItem("oc-task-deletes:"+wid);}catch{}}
     if(pendingTaskUpsertsRef.current.length)throw new Error("Task edits remain queued and have not been confirmed by the workspace.");
     const mappedTasks:Task[]=refreshedRows.filter((task:any)=>!excludedIds.has(task.id)).map((task:any)=>{
      const scheduledDate=task.scheduled_at??(task.due_at?localDateKey(new Date(task.due_at)):undefined);
      return {id:task.id,title:task.title,done:!!task.completed_at,date:taskDateLabel(scheduledDate),dueDate:scheduledDate,deadlineDate:task.deadline_at??undefined,reminderAt:task.reminder_at??undefined,repeatRule:task.repeat_rule??undefined,documentId:task.document_id??undefined};
     });
     setTasks(mappedTasks);
     try{localStorage.setItem("oc-tasks:"+wid,JSON.stringify(mappedTasks));}
     catch(storageError){console.error("Live task local cache update failed",storageError);}
   setTaskSyncStatus("synced");setTaskSyncError("");
    }catch(error){
     if(alive){setTaskSyncStatus("error");setTaskSyncError(error instanceof Error?"Live task refresh failed: "+error.message:"Live task refresh failed.");}
    }
   });
   taskRefreshQueueRef.current=refresh;
  };
  const channel=client.channel("workspace:"+wid,{config:{private:true}})
   .on("broadcast",{event:"task_changed"},(payload:any)=>{
    const change=payload?.payload??payload;
    if(change?.workspace_id!==wid)return;
    refreshTasks();
   })
   .subscribe((status)=>{
    if(!alive)return;
    if(status==="SUBSCRIBED"){setTaskLiveStatus("connected");refreshTasks();}
    else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT"||status==="CLOSED"){setTaskLiveStatus("disconnected");}
   });
  const onFocus=()=>refreshTasks();
  const onVisibility=()=>{if(document.visibilityState==="visible")refreshTasks();};
  window.addEventListener("focus",onFocus);
  document.addEventListener("visibilitychange",onVisibility);
  return()=>{
   alive=false;
   window.removeEventListener("focus",onFocus);
   document.removeEventListener("visibilitychange",onVisibility);
   void client.removeChannel(channel);
  };
 },[authUser,workspaceId]);
 const saveDocs=(v:Doc[])=>{persist(workspaceId?"oc-docs:"+workspaceId:"oc-docs",v,setDocs);if(supabase&&workspaceId){const rows=v.map(d=>({id:d.id,workspace_id:workspaceId,title:d.title,folder_id:d.folderId??null,icon:d.emoji,content:{text:content[d.id]??d.excerpt,is_template:!!d.isTemplate,...(d.dailyNoteDate?{daily_note_date:d.dailyNoteDate}:{}),...(d.style?{style:d.style}:{})},is_favorite:!!d.favorite,updated_by:authUser?.id,updated_at:new Date().toISOString()}));supabase.from("documents").upsert(rows).then(({error})=>{if(error)console.error("Document save failed",error);});}};
 const saveTasks=(v:Task[])=>{
  taskLocalVersionRef.current+=1;
  const storageKey=workspaceId?"oc-tasks:"+workspaceId:"oc-tasks";
  const nextIds=new Set(v.map(task=>task.id));
  const previousById=new Map(tasks.map(task=>[task.id,task]));
  const changedIds=v.filter(task=>{const previous=previousById.get(task.id);return !previous||JSON.stringify(previous)!==JSON.stringify(task);}).map(task=>task.id);
  const removedIds=tasks.filter(task=>!nextIds.has(task.id)).map(task=>task.id);
  pendingTaskDeletesRef.current=[...new Set([...pendingTaskDeletesRef.current,...removedIds])];
  pendingTaskUpsertsRef.current=[...new Set([...pendingTaskUpsertsRef.current,...changedIds])].filter(id=>nextIds.has(id));
  if(workspaceId){try{
   localStorage.setItem("oc-task-deletes:"+workspaceId,JSON.stringify(pendingTaskDeletesRef.current));
   if(pendingTaskUpsertsRef.current.length)localStorage.setItem("oc-task-upserts:"+workspaceId,JSON.stringify(pendingTaskUpsertsRef.current));else localStorage.removeItem("oc-task-upserts:"+workspaceId);
  }catch(error){console.warn("Task sync recovery markers could not be saved",error);}}
  setTasks(v);
  try{localStorage.setItem(storageKey,JSON.stringify(v));}catch(error){console.error("Local task save failed",error);setTaskSyncStatus("error");setTaskSyncError("Could not save tasks on this device. Browser storage may be full.");}
  if(!supabase||!workspaceId){setTaskSyncStatus("local");if(!supabase)setTaskSyncError("Tasks are stored on this device only. Configure Supabase to sync across devices.");return;}
  const client=supabase;
  const wid=workspaceId;
  const saveVersion=taskLocalVersionRef.current;
  const rows=v.map(task=>({id:task.id,workspace_id:wid,title:task.title,completed_at:task.done?new Date().toISOString():null,due_at:task.dueDate?new Date(task.dueDate+"T12:00:00").toISOString():null,scheduled_at:task.dueDate??null,deadline_at:task.deadlineDate??null,reminder_at:task.reminderAt??null,repeat_rule:task.repeatRule??null,document_id:task.documentId??null,updated_at:new Date().toISOString()}));
  setTaskSyncStatus("saving");setTaskSyncError("");
  const sync=taskSyncQueueRef.current.catch(()=>undefined).then(async()=>{
   if(rows.length){const {error}=await client.from("tasks").upsert(rows);if(error)throw error;}
   const deletedIds=[...pendingTaskDeletesRef.current];
   if(deletedIds.length){const {error}=await client.from("tasks").delete().eq("workspace_id",wid).in("id",deletedIds);if(error)throw error;pendingTaskDeletesRef.current=pendingTaskDeletesRef.current.filter(id=>!deletedIds.includes(id));try{if(pendingTaskDeletesRef.current.length)localStorage.setItem("oc-task-deletes:"+wid,JSON.stringify(pendingTaskDeletesRef.current));else localStorage.removeItem("oc-task-deletes:"+wid);}catch(storageError){console.warn("Task deletion recovery marker cleanup failed",storageError);}}
   if(saveVersion===taskLocalVersionRef.current){
    const uploadedIds=new Set(rows.map(task=>task.id));
    pendingTaskUpsertsRef.current=pendingTaskUpsertsRef.current.filter(id=>!uploadedIds.has(id));
    try{if(pendingTaskUpsertsRef.current.length)localStorage.setItem("oc-task-upserts:"+wid,JSON.stringify(pendingTaskUpsertsRef.current));else localStorage.removeItem("oc-task-upserts:"+wid);}catch{}
   }
   setTaskSyncStatus("synced");setTaskSyncError("");
  }).catch(error=>{
   console.error("Task workspace sync failed",error);
   setTaskSyncStatus("error");setTaskSyncError(error instanceof Error?error.message:"Task sync failed. Your latest changes remain on this device.");
  });
  taskSyncQueueRef.current=sync;
 };
 const saveNotices=(v:Notice[])=>{persist(workspaceId?"oc-notices:"+workspaceId:"oc-notices",v,setNotices);const client=supabase;if(client){v.forEach(n=>{if(n.id.length>10&&!n.id.startsWith("local-reminder-"))client.from("notifications").update({read_at:n.read?new Date().toISOString():null}).eq("id",n.id).then(({error})=>{if(error)console.error("Notification update failed",error);});});}};
 const sendEditorCommand=(action:"insert"|"format",value:string)=>setEditorCommand({id:crypto.randomUUID(),action,value});
 const current=docs.find(d=>d.id===active),unread=notices.filter(n=>!n.read).length;
 const currentSpace=spaces.find(space=>space.id===workspaceId);
 const publishableDocuments=docs.filter(doc=>!doc.isTemplate).map(doc=>({id:doc.id,title:doc.title}));
 const exportCurrentDocument=async(format:"markdown"|"json")=>{
  if(!current)return;
  let blocks:any[]=[];
  try{const saved=localStorage.getItem("oc-blocks:"+current.id);if(saved){const parsed=JSON.parse(saved);if(Array.isArray(parsed))blocks=parsed;}}catch(error){console.warn("Document export local block read failed",error);}
  if(!blocks.length&&supabase&&workspaceId){
    const {data,error}=await supabase.from("document_blocks").select("id,type,content,position").eq("document_id",current.id).order("position");
    if(error){console.error("Document export block read failed",error);}
    else blocks=(data??[]).map((block:any)=>({id:block.id,type:block.type,...(block.content??{})}));
  }
  if(!blocks.length){
    const textValue=content[current.id]??current.tagText??current.excerpt??"";
    blocks=textValue.split("\n").filter((line:string)=>line.length>0).map((text:string)=>({type:"paragraph",text}));
  }
  const filename=(current.title||"Untitled").normalize("NFKD").replace(/[^a-zA-Z0-9 -]/g,"").trim().replace(/\s+/g,"-").slice(0,64)||"untitled";
  if(format==="json"){
    const payload={format:"opencraft-document-v1",exportedAt:new Date().toISOString(),document:{id:current.id,title:current.title,style:current.style??defaultDocumentStyle},blocks};
    downloadFile(JSON.stringify(payload,null,2),filename+".opencraft.json","application/json");
    return;
  }
  let numbered=0;
  const markdown=blocks.map((block:any)=>{
    const textValue=String(block.text??"");
    let text=textValue;
    if(block.marks?.bold)text="**"+text+"**";
    if(block.marks?.italic)text="*"+text+"*";
    if(block.marks?.underline)text="<u>"+text+"</u>";
    if(block.type==="numbered")return String(++numbered)+". "+text;
    numbered=0;
    if(block.type==="heading1")return "# "+text;
    if(block.type==="heading2")return "## "+text;
    if(block.type==="bullet")return "- "+text;
    if(block.type==="checklist")return "- ["+(block.checked?"x":" ")+"] "+text;
    if(block.type==="quote")return "> "+text;
    if(block.type==="code")return "```\n"+text+"\n```";
    if(block.type==="divider")return "---";
    if(block.type==="image"){
      const url=String(block.imageUrl??"");
      try{const parsed=new URL(url);if(parsed.protocol==="https:"||parsed.protocol==="http:")return "!["+(String(block.imageAlt??"").replace(/\]/g,"\\]"))+"]("+url+")";}catch{}
      return "";
    }
    if(block.type==="collection"&&block.collection){
      const collection=block.collection,fields=collection.fields??[],rows=collection.rows??[];
      if(!fields.length)return "### "+String(collection.title??"Collection");
      const escapeCell=(value:unknown)=>String(value??"").replace(/\|/g,"\\|").replace(/\r?\n/g,"<br>");
      const header="| "+fields.map((field:any)=>escapeCell(field.name)).join(" | ")+" |";
      const divider="| "+fields.map(()=>"---").join(" | ")+" |";
      const body=rows.map((row:any)=>"| "+fields.map((field:any)=>escapeCell(row.values?.[field.id])).join(" | ")+" |");
      return [header,divider,...body].join("\n");
    }
    return text;
  }).filter(Boolean).join("\n\n");
  downloadFile("# "+current.title+"\n\n"+markdown,filename+".md","text/markdown;charset=utf-8");
};
const downloadFile=(value:string,filename:string,mime:string)=>{
  const blob=new Blob([value],{type:mime}),url=URL.createObjectURL(blob),anchor=document.createElement("a");
  anchor.href=url;anchor.download=filename;document.body.appendChild(anchor);anchor.click();anchor.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
};
 const currentDailyNoteDate=current?getDailyNoteDate(current):undefined;
 const currentNoteTasks=currentDailyNoteDate?tasks.filter(task=>task.documentId===current?.id||task.dueDate===currentDailyNoteDate||(currentDailyNoteDate===localDateKey(new Date())&&!task.done&&!!task.dueDate&&task.dueDate<currentDailyNoteDate)):[];
 const currentStyle=current?{...defaultDocumentStyle,...(current.style??{})}:defaultDocumentStyle;
 const displayName=profileName.trim()||authUser?.user_metadata?.full_name||authUser?.user_metadata?.name||authUser?.email?.split("@")[0]||"My profile";
 const profileInitials=displayName.split(/\s+/).slice(0,2).map((part:string)=>part[0]||"").join("").toUpperCase().slice(0,2)||"OC";
 const templateDocs=docs.filter(d=>d.isTemplate);
 const filtered=docs.filter(d=>!d.isTemplate&&(d.title+" "+d.excerpt).toLowerCase().includes(query.toLowerCase())&&(page!=="Starred"||d.favorite)&&(page!=="Unsorted"||!d.folder||d.folder==="Unsorted")&&(page==="Starred"||!selectedFolder||d.folder===selectedFolder));
 const tagSettings={ignoreHex:ignoreHexTags,ignoreNumbers:ignoreNumberTags,ignoreList};
 const allTagNames=useMemo(()=>{if(!tagsEnabled)return [];const found=new Set<string>();for(const doc of docs){if(doc.isTemplate)continue;const text=[doc.title,doc.tagText??content[doc.id]??doc.excerpt].join("\n");for(const tag of extractTags(text,tagSettings)){found.add(tag);const parent=tag.split("/",1)[0];if(tag.includes("/"))found.add(parent);}}return [...found].sort((x,y)=>x.localeCompare(y));},[docs,content,tagsEnabled,ignoreHexTags,ignoreNumberTags,ignoreList]);
 const taggedDocuments=useMemo(()=>{
  const documentCards=docs.filter(doc=>!doc.isTemplate).flatMap(doc=>{const text=[doc.title,doc.tagText??content[doc.id]??doc.excerpt].join("\\n");const tags=tagsEnabled?extractTags(text,tagSettings):[];return tags.length?[{id:doc.id,title:doc.title,folder:doc.folder,emoji:doc.emoji,excerpt:(doc.tagText??doc.excerpt??"").slice(0,180),tags,kind:"document" as const}]:[];});
  const taskCards=tasks.flatMap(task=>{const tags=tagsEnabled?extractTags(task.title,tagSettings):[];return tags.length?[{id:task.id,title:task.title,folder:"Tasks",emoji:"☑️",excerpt:task.date,tags,kind:"task" as const}]:[];});
  return [...documentCards,...taskCards];
 },[docs,tasks,content,tagsEnabled,ignoreHexTags,ignoreNumberTags,ignoreList]);
 const handleDocumentTextChange=useCallback((documentId:string,text:string)=>{setDocs(previous=>{const next=previous.map(doc=>doc.id===documentId?{...doc,tagText:text}:doc);localStorage.setItem(workspaceId?"oc-docs:"+workspaceId:"oc-docs",JSON.stringify(next));return next;});setContent(previous=>{const next={...previous,[documentId]:text};localStorage.setItem(workspaceId?"oc-content:"+workspaceId:"oc-content",JSON.stringify(next));return next;});},[workspaceId]);
 const togglePinnedTag=(tag:string)=>{const next=pinnedTags.includes(tag)?pinnedTags.filter(item=>item!==tag):[...pinnedTags,tag];setPinnedTags(next);localStorage.setItem("oc-pinned-tags",JSON.stringify(next));};
 const addIgnoreRule=(rule:string)=>{if(ignoreList.includes(rule))return;const next=[...ignoreList,rule];setIgnoreList(next);localStorage.setItem("oc-tags-ignore-list",JSON.stringify(next));};
 const removeIgnoreRule=(rule:string)=>{const next=ignoreList.filter(item=>item!==rule);setIgnoreList(next);localStorage.setItem("oc-tags-ignore-list",JSON.stringify(next));};
 const rewriteTagEverywhere=async(source:string,replacement:string|null)=>{
  const updatedDocs=docs.map(doc=>({...doc,title:rewriteTagOccurrences(doc.title,source,replacement),excerpt:rewriteTagOccurrences(doc.excerpt,source,replacement),tagText:rewriteTagOccurrences(doc.tagText??content[doc.id]??doc.excerpt,source,replacement)}));
  const changed=updatedDocs.filter((doc,index)=>doc.title!==docs[index].title||doc.excerpt!==docs[index].excerpt||doc.tagText!==docs[index].tagText);
  const updatedTasks=tasks.map(task=>({...task,title:rewriteTagOccurrences(task.title,source,replacement)}));
  const changedTasks=updatedTasks.filter((task,index)=>task.title!==tasks[index].title);
  persist(workspaceId?"oc-tasks:"+workspaceId:"oc-tasks",updatedTasks,setTasks);
  const nextContent={...content};for(const doc of updatedDocs){if(doc.tagText!==undefined)nextContent[doc.id]=doc.tagText;}
  persist(workspaceId?"oc-docs:"+workspaceId:"oc-docs",updatedDocs,setDocs);localStorage.setItem(workspaceId?"oc-content:"+workspaceId:"oc-content",JSON.stringify(nextContent));setContent(nextContent);
  if(supabase&&workspaceId&&changed.length){
   const ids=changed.map(doc=>doc.id);
   const {data:blockRows,error:blockError}=await supabase.from("document_blocks").select("id,document_id,content").in("document_id",ids);
   if(blockError)console.error("Tag update block lookup failed",blockError);
   for(const row of blockRows??[]){const blockContent=(row.content||{}) as Record<string,any>;const oldText=String(blockContent.text??"");const newText=rewriteTagOccurrences(oldText,source,replacement);if(newText!==oldText){const {error}=await supabase.from("document_blocks").update({content:{...blockContent,text:newText},updated_at:new Date().toISOString()}).eq("id",row.id);if(error)console.error("Tag occurrence update failed",error);}}
   for(const doc of changed){const text=doc.tagText??"";const {error}=await supabase.from("documents").update({title:doc.title,content:{text,is_template:!!doc.isTemplate},updated_at:new Date().toISOString()}).eq("id",doc.id);if(error)console.error("Tag document update failed",error);}
   for(const task of changedTasks){const {error}=await supabase.from("tasks").update({title:task.title,updated_at:new Date().toISOString()}).eq("id",task.id);if(error)console.error("Tag task update failed",error);}
  }
  const rewritePinned=(tag:string)=>tag===source?replacement:tag.startsWith(source+"/")?(replacement===null?null:replacement+tag.slice(source.length)):tag;
  const nextPinned=pinnedTags.map(rewritePinned).filter((tag):tag is string=>!!tag).filter((tag,index,all)=>all.indexOf(tag)===index);
  setPinnedTags(nextPinned);localStorage.setItem("oc-pinned-tags",JSON.stringify(nextPinned));
  setSelectedTag(current=>current===source?replacement:current?.startsWith(source+"/")?(replacement===null?null:replacement+current.slice(source.length)):current);
 };
 const dailyNotes=docs.flatMap(doc=>{const dateKey=getDailyNoteDate(doc);return dateKey?[{id:doc.id,title:doc.title,dateKey}]:[];});
 const nav=(p:Page,Icon:any,label?:string)=><button type="button" className={"nav-item "+(page===p&&!active?"active":"")} aria-current={page===p&&!active?"page":undefined} onClick={()=>{setPage(p);setSelectedFolder(null);setActive(null);setMobile(false)}}><SidebarIcon name={label??p} Icon={Icon}/>{label??p}</button>;
 const openNewDocument=()=>{setDocName("");setNewDocKind("document");setNewDoc(true);};
 const openNewTemplate=()=>{setDocName("");setNewDocKind("template");setNewDoc(true);};
 const closeNewDoc=()=>{setNewDoc(false);setNewDocKind("document");};
 const createDoc=()=>{const isTemplate=newDocKind==="template";const chosen=folders.find(f=>f.name===selectedFolder);const d:Doc={id:crypto.randomUUID(),title:docName.trim()||"Untitled",folder:isTemplate?"My Templates":selectedFolder||"Unsorted",folderId:isTemplate?null:chosen?.id??null,emoji:"📄",excerpt:"",isTemplate};saveDocs([d,...docs]);setContent(v=>({...v,[d.id]:""}));setActive(d.id);setPage(isTemplate?"Templates":"All Docs");setDocName("");closeNewDoc();};
 const createFromPreset=(title:string,text:string)=>{const d:Doc={id:crypto.randomUUID(),title,folder:"Unsorted",folderId:null,emoji:"📄",excerpt:text,isTemplate:false};setContent(v=>({...v,[d.id]:text}));saveDocs([d,...docs]);setActive(d.id);setPage("All Docs");setSelectedFolder(null);setQuery("");};
 const cloneTemplate=async(templateId:string,keepAsTemplate=false)=>{const template=docs.find(d=>d.id===templateId&&d.isTemplate);if(!template)return;const id=crypto.randomUUID();const text=content[template.id]??template.excerpt;const copy:Doc={...template,id,title:template.title,folder:keepAsTemplate?"My Templates":"Unsorted",folderId:null,favorite:false,isTemplate:keepAsTemplate};if(supabase&&workspaceId){const {data:blocks,error:blockError}=await supabase.from("document_blocks").select("type,content,position").eq("document_id",template.id).order("position");if(blockError)console.error("Template blocks load failed",blockError);const {error:docError}=await supabase.from("documents").insert({id,workspace_id:workspaceId,title:copy.title,folder_id:null,icon:copy.emoji,content:{text,is_template:keepAsTemplate},is_favorite:false,created_by:authUser?.id,updated_by:authUser?.id});if(docError){console.error("Template copy failed",docError);return;}if(blocks?.length){const {error}=await supabase.from("document_blocks").insert(blocks.map((block:any)=>({document_id:id,type:block.type,content:block.content,position:block.position})));if(error)console.error("Template block copy failed",error);}}setContent(v=>({...v,[id]:text}));saveDocs([copy,...docs]);setPage(keepAsTemplate?"Templates":"All Docs");setActive(id);setSelectedFolder(null);setQuery("");};
 const deleteTemplate=async(id:string)=>{const next=docs.filter(d=>d.id!==id);persist("oc-docs",next,setDocs);if(supabase&&workspaceId){const {error}=await supabase.from("documents").update({is_archived:true}).eq("id",id);if(error)console.error("Template archive failed",error);}if(active===id)setActive(null);};
 const toggleDocTemplate=(id:string)=>{const next=docs.map(d=>d.id===id?{...d,isTemplate:!d.isTemplate,folder:d.isTemplate?"Unsorted":"My Templates",folderId:null}:d);saveDocs(next);const becameTemplate=!!next.find(d=>d.id===id)?.isTemplate;if(becameTemplate)setPage("Templates");else setPage("All Docs");};
 const toggleFolderStar=(id:string)=>{const next=starredFolders.includes(id)?starredFolders.filter(value=>value!==id):[...starredFolders,id];setStarredFolders(next);localStorage.setItem("oc-starred-folders",JSON.stringify(next));};
 const switchWorkspace=(id:string)=>{if(!spaces.some(space=>space.id===id))return;if(authUser?.id)localStorage.setItem("oc-active-workspace:"+authUser.id,id);setWorkspaceId(id);setPage("Home");setActive(null);setSelectedFolder(null);setQuery("");setDocs([]);setTasks([]);setFolders([]);setContent({});setPublishedPages([]);};
 const createWorkspace=async(name:string):Promise<string|null>=>{const clean=name.trim();if(!clean)return "Enter a space name.";if(!supabase||!authUser)return "Sign in to create a space.";const {data,error}=await supabase.rpc("create_workspace",{p_name:clean});if(error)return error.message;const id=String(data??"");if(!id)return "The new space was not returned by the server.";const next=[...spaces.filter(space=>space.id!==id),{id,name:clean,role:"owner"}];setSpaces(next);localStorage.setItem("oc-active-workspace:"+authUser.id,id);setWorkspaceId(id);setActive(null);setSelectedFolder(null);setQuery("");setDocs([]);setTasks([]);setFolders([]);setContent({});return null;};
 const renameWorkspace=async(name:string):Promise<string|null>=>{const clean=name.trim();if(!clean)return "Enter a space name.";if(!supabase||!workspaceId)return "This space is not connected to a workspace.";const {error}=await supabase.from("workspaces").update({name:clean}).eq("id",workspaceId);if(error)return error.message;setSpaces(spaces.map(space=>space.id===workspaceId?{...space,name:clean}:space));return null;};
 const createFolder=async()=>{const name=window.prompt("New folder name");if(!name?.trim())return;const clean=name.trim();if(folders.some(f=>f.name.toLowerCase()===clean.toLowerCase()))return;if(supabase&&workspaceId){const {data,error}=await supabase.from("folders").insert({workspace_id:workspaceId,name:clean,position:folders.length,created_by:authUser?.id}).select("id,name").single();if(error){console.error("Folder create failed",error);return;}const next=[...folders,data];setFolders(next);localStorage.setItem(workspaceId?"oc-folders:"+workspaceId:"oc-folders",JSON.stringify(next));}else{const next=[...folders,{id:crypto.randomUUID(),name:clean}];setFolders(next);localStorage.setItem(workspaceId?"oc-folders:"+workspaceId:"oc-folders",JSON.stringify(next));}};
 const addTask=(title:string,dueDate?:string,documentId?:string)=>{saveTasks([{id:crypto.randomUUID(),title,done:false,date:taskDateLabel(dueDate),dueDate,documentId},...tasks]);};
 const saveAgentNote=(title:string,text:string,closeAssistant=true)=>{const id=crypto.randomUUID();const safeTitle=(title||"AI notes").trim().slice(0,80)||"AI notes";const note:Doc={id,title:safeTitle,folder:"Unsorted",folderId:null,emoji:"✨",excerpt:text.slice(0,180),tagText:text};const next=[note,...docs];persist(workspaceId?"oc-docs:"+workspaceId:"oc-docs",next,setDocs);const nextContent={...content,[id]:text};setContent(nextContent);localStorage.setItem(workspaceId?"oc-content:"+workspaceId:"oc-content",JSON.stringify(nextContent));if(supabase&&workspaceId&&authUser){supabase.from("documents").insert({id,workspace_id:workspaceId,folder_id:null,title:safeTitle,icon:"✨",content:{text,is_template:false},is_favorite:false,created_by:authUser.id,updated_by:authUser.id}).then(({error})=>{if(error)console.error("AI note save failed",error);});}setPage("All Docs");setSelectedFolder(null);setActive(id);setMobile(false);if(closeAssistant)setShowNimAssistant(false);};
 const addCalendarTask=(title:string,dateKey:string)=>addTask(title,dateKey);
 const openTask=(id:string)=>{setSelectedTaskId(id);setPage("Tasks");setActive(null);setSelectedFolder(null);setQuery("");setMobile(false);};
 const updateTask=(id:string,patch:Partial<Task>)=>saveTasks(tasks.map(task=>{if(task.id!==id)return task;const updated={...task,...patch};if(Object.prototype.hasOwnProperty.call(patch,"dueDate"))updated.date=taskDateLabel(patch.dueDate);return updated;}));
 const deleteTask=(id:string)=>saveTasks(tasks.filter(task=>task.id!==id));
 const retryTaskSync=()=>saveTasks(tasks);
 const toggleTask=(id:string)=>{const task=tasks.find(item=>item.id===id);if(!task)return;const nextDone=!task.done;const next=tasks.map(item=>item.id===id?{...item,done:nextDone}:item);if(nextDone&&task.repeatRule&&task.dueDate){const nextDate=nextRepeatDate(task.dueDate,task.repeatRule);next.unshift({...task,id:crypto.randomUUID(),done:false,date:taskDateLabel(nextDate),dueDate:nextDate,deadlineDate:task.deadlineDate?nextRepeatDate(task.deadlineDate,task.repeatRule):undefined,reminderAt:undefined,documentId:undefined});}saveTasks(next);};
 const createDailyNote=(dateKey:string)=>{const [year,month,day]=dateKey.split("-").map(Number);const date=new Date(year,month-1,day,12);const title=date.toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",year:"numeric"});const existing=docs.find(doc=>getDailyNoteDate(doc)===dateKey);if(existing){setPage("All Docs");setSelectedFolder(null);setQuery("");setActive(existing.id);setMobile(false);return;}const note:Doc={id:crypto.randomUUID(),title,folder:"Unsorted",folderId:null,emoji:"📅",excerpt:"",dailyNoteDate:dateKey};saveDocs([note,...docs]);setContent(v=>({...v,[note.id]:""}));setPage("All Docs");setSelectedFolder(null);setQuery("");setActive(note.id);setMobile(false);};
 const publishDocument=async(documentId:string):Promise<string|null>=>{
  if(!supabase||!workspaceId||!authUser)return "Sign in to publish a document.";
  const doc=docs.find(item=>item.id===documentId&&!item.isTemplate);
  if(!doc)return "Choose a document from this space.";
  const {data:blockRows,error:blockError}=await supabase.from("document_blocks").select("id,type,content,position").eq("document_id",documentId).order("position");
  if(blockError)return blockError.message;
  const rows=(blockRows??[]).map((block:any)=>({id:block.id,type:block.type,content:block.content??{},position:block.position}));
  const fallbackText=content[documentId]??doc.tagText??doc.excerpt??"";
  const blocks=rows.length?rows:fallbackText.split("\n").filter((line:string)=>line.length>0).map((text:string,index:number)=>({id:"snapshot-"+index,type:"paragraph",content:{text},position:index}));
  const existing=publishedPages.find(item=>item.documentId===documentId);
  const normalized=doc.title.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g,"");
  const baseSlug=normalized.replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,48)||"document";
  const slug=existing?.slug??(baseSlug+"-"+crypto.randomUUID().slice(0,6));
  const now=new Date().toISOString();
  const record={...(existing?{id:existing.id}:{}),workspace_id:workspaceId,document_id:documentId,title:doc.title,slug,content:{blocks,style:doc.style??defaultDocumentStyle},is_published:true,published_at:now,updated_at:now,created_by:authUser.id};
  const {data,error}=await supabase.from("published_pages").upsert(record,{onConflict:"workspace_id,document_id"}).select("id,document_id,title,slug,is_published,published_at").single();
  if(error)return error.message;
  const mapped:PublishedPageSummary={id:data.id,documentId:data.document_id,title:data.title,slug:data.slug,isPublished:data.is_published,publishedAt:data.published_at};
  setPublishedPages(current=>[mapped,...current.filter(item=>item.id!==mapped.id)]);
  return null;
 };
 const setPublishedStatus=async(id:string,isPublished:boolean):Promise<string|null>=>{
  if(!supabase)return "Publishing is unavailable while offline.";
  const {data,error}=await supabase.from("published_pages").update({is_published:isPublished,published_at:isPublished?new Date().toISOString():undefined,updated_at:new Date().toISOString()}).eq("id",id).select("id,document_id,title,slug,is_published,published_at").single();
  if(error)return error.message;
  setPublishedPages(current=>current.map(item=>item.id===id?{id:data.id,documentId:data.document_id,title:data.title,slug:data.slug,isPublished:data.is_published,publishedAt:data.published_at}:item));
  return null;
 };
 const deletePublishedPage=async(id:string):Promise<string|null>=>{
  if(!supabase)return "Publishing is unavailable while offline.";
  const {error}=await supabase.from("published_pages").delete().eq("id",id);
  if(error)return error.message;
  setPublishedPages(current=>current.filter(item=>item.id!==id));
  return null;
 };
 const saveProfile=async()=>{const clean=profileName.trim();if(!clean){setProfileMessage("Enter a display name.");return;}setProfileSaving(true);setProfileMessage("");if(supabase){const {data,error}=await supabase.auth.updateUser({data:{full_name:clean}});if(error){setProfileMessage(error.message);setProfileSaving(false);return;}if(data.user)setAuthUser(data.user);}setProfileMessage("Profile updated.");setProfileSaving(false);};
 if(publicSlug)return <PublishedPageView slug={publicSlug}/>;
 if(publicGuideRoute)return <GetOpenCraftView standalone/>;
 if(authLoading)return <div className="auth-shell"><div className="auth-loading">Opening your workspace…</div></div>;
 if(isSupabaseConfigured&&!authUser)return <AuthScreen dark={dark} onToggleTheme={toggleTheme}/>;
 return <div className={"app-shell "+(dark?"dark-mode":"")} style={{"--oc-primary":accentColor,"--oc-primary-hover":accentColor,"--color-primary":accentColor,"--accent-strong":accentColor,"--accent-soft":`color-mix(in srgb, ${accentColor} 14%, white)`,"--accent-soft-hover":`color-mix(in srgb, ${accentColor} 22%, white)`} as CSSProperties}>
 <aside className={"sidebar "+(mobile?"mobile-open":"")}><div className="brand-row"><BrandMark className="brand-mark" /><b className="brand-name">opencraft</b><button className="icon-button tiny"><ChevronDown size={14}/></button><button className="mobile-close icon-button" onClick={()=>setMobile(false)}><X size={17}/></button></div>
 <Popover><PopoverTrigger asChild><button type="button" className="space-switch"><span className="space-avatar">{(currentSpace?.name||"My Space").slice(0,1).toUpperCase()}</span><span><b>{currentSpace?.name||"My Space"}</b><small>{spaces.length} {spaces.length===1?"space":"spaces"}</small></span><ChevronDown size={14}/></button></PopoverTrigger><PopoverContent align="start" side="right" className="space-switch-popover"><div className="space-switch-heading">Switch space</div>{spaces.map(space=><button type="button" className={"space-switch-option"+(space.id===workspaceId?" selected":"")} key={space.id} onClick={()=>switchWorkspace(space.id)}><span className="space-option-avatar">{space.name.slice(0,1).toUpperCase()}</span><span><b>{space.name}</b><small>{space.role}</small></span>{space.id===workspaceId&&<Check size={14}/>}</button>)}<button type="button" className="space-switch-manage" onClick={()=>{setPage("Settings");setSettingsTab("My Spaces");setActive(null);setMobile(false);}}>Manage spaces <ChevronRight size={14}/></button></PopoverContent></Popover>
 <Button className="new-document" onClick={openNewDocument}><FileText size={16}/> New Document</Button>
 <div className="sidebar-scroll"><div className="sidebar-nav-group">{nav("Home",Home)}{nav("All Docs",LayoutGrid)}{nav("Tasks",CheckCheck)}{nav("Calendar",CalendarDays)}{nav("Connections",Zap)}{nav("LLM Lab",BrainCircuit)}</div><div className="sidebar-nav-divider"/><div className="sidebar-nav-group">{nav("Shared with Me",Users)}{nav("Templates",BookOpen,"My Templates")}{nav("Starred",Star)}</div><div className="sidebar-nav-divider"/><div className="nav-label folder-label"><button type="button" className="folder-section-toggle" aria-expanded={foldersExpanded} onClick={()=>{const next=!foldersExpanded;setFoldersExpanded(next);localStorage.setItem("oc-folders-expanded",String(next));}}><ChevronDown size={14}/><span>Folders</span></button><button type="button" className="folder-create" onClick={createFolder} title="Create folder" aria-label="Create folder">+</button></div>{foldersExpanded&&<div className="folder-list">{folders.map(f=><div key={f.id} className="folder-nav-row"><button className={"nav-item "+(selectedFolder===f.name?"active":"")} onClick={()=>{setPage("All Docs");setSelectedFolder(f.name);setQuery("");setActive(null)}}><SidebarIcon name={f.name} Icon={Folder}/><span>{f.name}</span></button><button type="button" className={"folder-star-toggle "+(starredFolders.includes(f.id)?"is-starred":"")} onClick={()=>toggleFolderStar(f.id)} aria-label={starredFolders.includes(f.id)?"Remove folder from Starred":"Add folder to Starred"} title={starredFolders.includes(f.id)?"Remove from Starred":"Add to Starred"}><Star size={13} fill={starredFolders.includes(f.id)?"currentColor":"none"}/></button></div>)}</div>}{nav("Unsorted",Inbox)}
 <div className="nav-label tag-sidebar-heading"><button type="button" className="folder-section-toggle" aria-expanded={tagsExpanded} onClick={()=>{setPage("Tags");setSelectedTag(null);setActive(null);setMobile(false);const next=!tagsExpanded;setTagsExpanded(next);localStorage.setItem("oc-tags-expanded",String(next));}}><ChevronDown size={14}/><span>Tags</span></button></div>
 {tagsExpanded&&(pinnedTags.length?pinnedTags.map(tag=><button key={tag} type="button" className={"nav-item pinned-tag-item "+(page==="Tags"&&selectedTag===tag?"active":"")} onClick={()=>{setPage("Tags");setSelectedTag(tag);setActive(null);setMobile(false);}}><SidebarIcon name="Tags" Icon={Tag}/><span>#{tag}</span></button>):<button type="button" className="tag-sidebar-empty" onClick={()=>{setPage("Tags");setSelectedTag(null);setMobile(false);}}>Pin your key tags for quick access</button>)}</div>{nav("Get OpenCraft",Download)}
 <div className="sidebar-bottom">{nav("Settings",Settings2)}<button type="button" className="nav-item" onClick={()=>window.open("https://github.com/chenithanimnada/OpenCraft/issues/new","_blank","noopener,noreferrer")}><SidebarIcon name="Help & feedback" Icon={Inbox}/>Help & feedback</button>{authUser&&<button className="nav-item" onClick={()=>supabase?.auth.signOut()}><SidebarIcon name="Sign out" Icon={LogOut}/>Sign out</button>}<button type="button" className="profile-row" onClick={()=>{setPage("Settings");setSettingsTab("Account Settings");setActive(null);setMobile(false);}}><Avatar><AvatarFallback>{profileInitials}</AvatarFallback></Avatar><span><b>{displayName}</b><small>{authUser?.email||"Open profile"}</small></span><ChevronRight size={16}/></button></div></aside>
 {mobile&&<button className="mobile-scrim" onClick={()=>setMobile(false)}/>}
 <main className="main-area"><header className="topbar"><div className="breadcrumbs"><button className="mobile-menu icon-button" onClick={()=>setMobile(true)}><Menu size={18}/></button><span className="topbar-current-tab">{active?current?.title:page==="All Docs"?"All Docs":page==="Templates"?"My Templates":page==="Tags"?(selectedTag?"#"+selectedTag:"All Tags"):page}</span><button className="topbar-new-tab" onClick={openNewDocument} aria-label="New document"><Plus size={15}/></button></div><div className="topbar-actions"><button type="button" className="top-search" onClick={()=>setShowQuickOpen(true)} aria-label="Open Quick Open"><Search size={15}/><span>Search docs, tasks or jump to…</span></button><Button variant="outline" size="sm" onClick={()=>setShowNimAssistant(true)}><Sparkles size={14}/> AI Agent</Button>
 <Popover><PopoverTrigger asChild><button className="icon-button notification-trigger" aria-label="Notifications"><Bell size={17}/>{unread>0&&<i>{unread}</i>}</button></PopoverTrigger><PopoverContent className="notification-popover"><div className="popover-heading"><div><b>Notifications</b><small>{unread?unread+" unread":"You're all caught up"}</small></div><button className="text-action" onClick={()=>saveNotices(notices.map(n=>({...n,read:true})))}>Mark all read</button></div><Separator className="my-2"/>{notices.map(n=><button key={n.id} className={"notice-row "+(n.read?"read":"")} onClick={()=>{saveNotices(notices.map(x=>x.id===n.id?{...x,read:true}:x));if(n.taskId)openTask(n.taskId);}}><span className="notice-icon"><Sparkles size={16}/></span><span><b>{n.title}</b><small>{n.detail}</small></span>{!n.read&&<i className="unread-dot"/>}</button>)}</PopoverContent></Popover><button type="button" className="icon-button theme-toggle" onClick={toggleTheme} aria-label={dark?"Switch to light mode":"Switch to dark mode"} title={dark?"Switch to light mode":"Switch to dark mode"}>{dark?<Sun size={17}/>:<Moon size={17}/>}</button><Button variant="outline" size="sm" className="share-button" onClick={()=>setShowInvite(true)}><Share2 size={14}/> Share</Button><button type="button" className="top-avatar-button" aria-label="Open profile" title="Profile" onClick={()=>{setPage("Settings");setSettingsTab("Account Settings");setActive(null);}}><Avatar className="top-avatar"><AvatarFallback>{profileInitials}</AvatarFallback></Avatar></button></div></header>
 <div className="content-scroll">
 {page==="Home"&&!active?<HomeView name={displayName} documents={docs.map(doc=>({...doc,dailyNoteDate:getDailyNoteDate(doc)}))} tasks={tasks} onOpenDocument={id=>setActive(id)} onCreateDocument={openNewDocument} onOpenToday={()=>createDailyNote(localDateKey(new Date()))} onOpenTasks={()=>setPage("Tasks")} onOpenCalendar={()=>setPage("Calendar")} onOpenTask={openTask}/>:active&&current?<div className="editor-layout"><section className="editor-main"><div className="editor-toolbar"><button type="button" className="text-action" onClick={()=>{if(window.history.state?.ocRoute)window.history.back();else{setPage("All Docs");setSelectedFolder(null);setActive(null);}}}>‹ Back</button><div className="toolbar-right">{navigator.userAgent.includes("Windows")&&<Button variant="outline" size="sm" title="Focus the editor, then press Windows + H to dictate" onClick={()=>{document.querySelector<HTMLTextAreaElement>(".document-paper textarea[data-block-id]")?.focus();setVoiceTypingHint(true);window.setTimeout(()=>setVoiceTypingHint(false),5000);}}><Mic size={14}/> Voice · Win+H</Button>}<Button variant="outline" size="sm" onClick={()=>setShowNimAssistant(true)}><Sparkles size={14}/> AI Assist</Button><Popover><PopoverTrigger asChild><Button variant="outline" size="sm"><Download size={14}/> Export</Button></PopoverTrigger><PopoverContent align="end" className="document-export-popover"><div className="document-export-heading">EXPORT DOCUMENT</div><button type="button" onClick={()=>void exportCurrentDocument("markdown")}><FileText size={15}/><span><b>Markdown</b><small>Download a .md file</small></span></button><button type="button" onClick={()=>void exportCurrentDocument("json")}><FileJson size={15}/><span><b>OpenCraft backup</b><small>Blocks and page style (.json)</small></span></button><button type="button" onClick={()=>window.print()}><Printer size={15}/><span><b>Print / Save as PDF</b><small>Open your browser’s print dialog</small></span></button><button type="button" onClick={async()=>{const textValue=content[current.id]??current.tagText??current.excerpt??"";const prompt=["Help me work with this document from OpenCraft. Be practical and concise.","Document title: "+current.title,"Document content:",textValue.slice(0,12000),textValue.length>12000?"[Document shortened to the first 12,000 characters.]":""].filter(Boolean).join("\n\n");const tab=window.open("https://chatgpt.com/","_blank");if(tab)tab.opener=null;try{await navigator.clipboard.writeText(prompt);window.alert("Document copied. Paste it into your ChatGPT conversation.");}catch{window.prompt("Copy this prompt into ChatGPT",prompt);}}}><Sparkles size={15}/><span><b>Continue in ChatGPT</b><small>Copy this page into your ChatGPT chat</small></span></button><button type="button" onClick={()=>{const textValue=content[current.id]??current.tagText??current.excerpt??"";const message="OpenCraft · "+current.title+"\n\n"+textValue.slice(0,3000);const tab=window.open("https://wa.me/?text="+encodeURIComponent(message),"_blank");if(tab)tab.opener=null;}}><Share2 size={15}/><span><b>Share in WhatsApp</b><small>Choose a chat and confirm Send</small></span></button></PopoverContent></Popover><Button variant="outline" size="sm" onClick={()=>setShowInvite(true)}><Share2 size={14}/> Share</Button><Button variant="ghost" size="icon" onClick={()=>setShowInspector(!showInspector)}><PanelRight size={17}/></Button></div></div><div className={"document-paper"+(currentStyle.background?" has-page-background":"")} style={{maxWidth:currentStyle.pageWidth==="narrow"?680:currentStyle.pageWidth==="wide"?1050:790,fontFamily:currentStyle.fontFamily==="serif"?"Georgia, Times New Roman, serif":currentStyle.fontFamily==="mono"?"ui-monospace, SFMono-Regular, Menlo, monospace":currentStyle.fontFamily==="rounded"?"ui-rounded, SF Pro Rounded, system-ui, sans-serif":"Inter, ui-sans-serif, system-ui, sans-serif",fontSize:currentStyle.fontSize==="small"?13:currentStyle.fontSize==="large"?16:14,color:currentStyle.textColor||"var(--text)",background:currentStyle.background||"transparent"}}>{voiceTypingHint&&<div className="voice-typing-hint" role="status">Editor focused. Press <kbd>Win</kbd> + <kbd>H</kbd> to start Windows voice typing.</div>}<div className="document-meta">{current.folder}　·　Edited just now</div><div className="doc-emoji">{current.emoji}</div><input className="document-title" value={current.title} onChange={e=>saveDocs(docs.map(d=>d.id===current.id?{...d,title:e.target.value}:d))}/>{currentDailyNoteDate&&<DailyNoteTasks dateKey={currentDailyNoteDate} tasks={currentNoteTasks} onToggleTask={toggleTask} onAddTask={(title,dateKey)=>addTask(title,dateKey,current.id)}/>}<DocumentEditor documentId={current.id} documentTitle={current.title} workspaceId={workspaceId} initialText={content[current.id]??current.excerpt} knownTags={allTagNames} onTextChange={handleDocumentTextChange} externalCommand={editorCommand} onOpenAiSettings={()=>{setPage("Settings");setSettingsTab("AI & Voice");}}/></div></section>{showInspector&&<aside className="inspector"><div className="inspector-tabs">{["Insert","Format","Style","Info"].map(t=><button className={inspector===t?"selected":""} onClick={()=>setInspector(t)} key={t}>{t}</button>)}</div>{inspector==="Insert"?<div className="inspector-body"><p className="inspector-caption">BASIC BLOCKS</p>{[["Text","paragraph"],["Heading 1","heading1"],["Heading 2","heading2"],["Checklist","checklist"],["Bulleted list","bullet"],["Numbered list","numbered"],["Quote","quote"],["Divider","divider"],["Image","image"],["Table","collection"],["Code block","code"]].map(([label,type])=><button type="button" className="insert-option" key={type} onClick={()=>sendEditorCommand("insert",type)}>{label}<Plus size={13}/></button>)}</div>:inspector==="Style"?<DocumentStylePanel value={currentStyle} onChange={style=>saveDocs(docs.map(d=>d.id===current.id?{...d,style}:d))}/>:<div className="inspector-body">{inspector==="Format"?<><p className="inspector-caption">BLOCK STYLE</p>{[["Text","paragraph"],["Heading 1","heading1"],["Heading 2","heading2"],["Bulleted list","bullet"],["Numbered list","numbered"],["Checklist","checklist"],["Quote","quote"],["Code","code"]].map(([label,type])=><button type="button" className="insert-option" key={type} onClick={()=>sendEditorCommand("format",type)}>{label}</button>)}<p className="inspector-caption">TEXT EMPHASIS</p>{["Bold","Italic","Underline","Alignment"].map(value=><button type="button" className="insert-option" key={value} onClick={()=>sendEditorCommand("format",value.toLowerCase())}>{value}</button>)}</>:<><p className="inspector-caption">INFO</p>{["Created today","Location: "+current.folder,"Document details"].map(t=><div className="insert-option info-row" key={t}>{t}</div>)}<button type="button" className="insert-option" onClick={()=>toggleDocTemplate(current.id)}>{current.isTemplate?"Move out of My Templates":"Move to My Templates"}</button>{workspaceId&&<AttachmentsPanel workspaceId={workspaceId} documentId={current.id}/>}</>}</div>}</aside>}</div>
 :page==="All Docs"||page==="Starred"||page==="Unsorted"?<DocumentsOverview title={page} docs={filtered} view={view} onViewChange={setView} onCreateDocument={openNewDocument} onCreateFolder={createFolder} onShowTemplates={()=>setPage("Templates")} onOpenDocument={setActive} onToggleFavorite={id=>saveDocs(docs.map(d=>d.id===id?{...d,favorite:!d.favorite}:d))} starredFolders={folders.filter(folder=>starredFolders.includes(folder.id))} onOpenFolder={name=>{setPage("All Docs");setSelectedFolder(name);setQuery("");setActive(null);setMobile(false);}}/>
 :page==="Tasks"?<TasksView tasks={tasks} onToggleTask={toggleTask} onAddTask={addTask} onUpdateTask={updateTask} onDeleteTask={deleteTask} syncStatus={taskSyncStatus} syncError={taskSyncError} onRetrySync={retryTaskSync} selectedTaskId={selectedTaskId} onClearSelectedTask={()=>setSelectedTaskId(null)} onSelectTask={setSelectedTaskId}/>
 :page==="Calendar"?<CalendarView tasks={tasks} dailyNotes={dailyNotes} onToggleTask={toggleTask} onAddTask={addCalendarTask} onCreateDailyNote={createDailyNote} onOpenTask={openTask}/>:page==="Templates"?<TemplatesView templates={templateDocs.map(d=>({id:d.id,title:d.title,emoji:d.emoji,excerpt:d.excerpt}))} onCreateTemplate={openNewTemplate} onOpenTemplate={id=>setActive(id)} onUseTemplate={id=>void cloneTemplate(id)} onDuplicateTemplate={id=>void cloneTemplate(id,true)} onMoveTemplate={toggleDocTemplate} onDeleteTemplate={id=>void deleteTemplate(id)} onCreateFromPreset={createFromPreset}/>:page==="Tags"?<TagsView tags={allTagNames} documents={taggedDocuments} pinnedTags={pinnedTags} selectedTag={selectedTag} onSelectTag={setSelectedTag} onOpenDocument={id=>{setPage("All Docs");setSelectedFolder(null);setActive(id);setMobile(false);}} onOpenTask={openTask} onTogglePinnedTag={togglePinnedTag} onRenameTag={(source,replacement)=>void rewriteTagEverywhere(source,replacement)} onDeleteTag={tag=>void rewriteTagEverywhere(tag,null)}/>:page==="Shared with Me"?<section className="shared-with-me-view"><div className="shared-with-me-icon"><Users size={24}/></div><h1>Shared with me</h1><p>Documents shared with your account will appear here.</p><Button variant="outline" onClick={()=>setShowInvite(true)}><Share2 size={14}/> Invite a collaborator</Button></section>:page==="Connections"?<ConnectionsView documents={docs.filter(d=>!d.isTemplate).map(d=>({id:d.id,title:d.title,text:content[d.id]??d.tagText??d.excerpt??""}))}/>:page==="LLM Lab"?<LLMLab/>
 :page==="Get OpenCraft"?<GetOpenCraftView/>
 :page==="Settings"?<SettingsView
 tab={settingsTab}
 onTabChange={setSettingsTab}
 themeMode={themeMode}
 onThemeChange={mode=>{setThemeMode(mode);localStorage.setItem("oc-theme-mode",mode);}}
 accentColor={accentColor}
 onAccentChange={value=>{setAccentColor(value);localStorage.setItem("oc-accent-color",value);}}
 inAppEnabled={inAppEnabled}
 browserEnabled={browserEnabled}
 emailEnabled={emailEnabled}
 onInAppChange={enabled=>{setInAppEnabled(enabled);localStorage.setItem("oc-pref-inapp",JSON.stringify(enabled));if(supabase&&authUser)supabase.from("notification_preferences").upsert({user_id:authUser.id,in_app_enabled:enabled}).then(({error})=>{if(error)console.error("Notification preference update failed",error);});}}
 onBrowserChange={async enabled=>{if(enabled&&"Notification" in window){const permission=await Notification.requestPermission();const granted=permission==="granted";setBrowserEnabled(granted);localStorage.setItem("oc-pref-browser",JSON.stringify(granted));if(supabase&&authUser)supabase.from("notification_preferences").upsert({user_id:authUser.id,browser_enabled:granted});}else{setBrowserEnabled(false);localStorage.setItem("oc-pref-browser","false");if(supabase&&authUser)supabase.from("notification_preferences").upsert({user_id:authUser.id,browser_enabled:false});}}}
 onEmailChange={enabled=>{setEmailEnabled(enabled);localStorage.setItem("oc-pref-email",JSON.stringify(enabled));if(supabase&&authUser)supabase.from("notification_preferences").upsert({user_id:authUser.id,email_enabled:enabled}).then(({error})=>{if(error)console.error("Notification preference update failed",error);});}}
 authUser={authUser}
 templateDocs={templateDocs.map(d=>({id:d.id,title:d.title,emoji:d.emoji}))}
 onCreateTemplate={openNewTemplate}
 onOpenTemplate={id=>{setActive(id);setPage("Templates");}}
 onUseTemplate={id=>void cloneTemplate(id)}
 onDuplicateTemplate={id=>void cloneTemplate(id,true)}
 onMoveTemplate={toggleDocTemplate}
 onDeleteTemplate={id=>void deleteTemplate(id)}
 onOpenProfile={()=>setPage("Profile")}
 onOpenConnections={()=>setPage("Connections")}
 onOpenTemplates={()=>setSettingsTab("Templates")}
 tagsEnabled={tagsEnabled}
 onTagsEnabledChange={enabled=>{setTagsEnabled(enabled);localStorage.setItem("oc-tags-enabled",JSON.stringify(enabled));}}
 ignoreHexTags={ignoreHexTags}
 onIgnoreHexTagsChange={enabled=>{setIgnoreHexTags(enabled);localStorage.setItem("oc-tags-ignore-hex",JSON.stringify(enabled));}}
 ignoreNumberTags={ignoreNumberTags}
 onIgnoreNumberTagsChange={enabled=>{setIgnoreNumberTags(enabled);localStorage.setItem("oc-tags-ignore-numbers",JSON.stringify(enabled));}}
 ignoreList={ignoreList}
 onAddIgnoreRule={addIgnoreRule}
 onRemoveIgnoreRule={removeIgnoreRule}
 onOpenInvite={()=>setShowInvite(true)}
 spaces={spaces}
 currentSpaceId={workspaceId}
 currentSpaceName={currentSpace?.name||"My Space"}
 currentSpaceRole={currentSpace?.role||"owner"}
 onSwitchSpace={switchWorkspace}
 onCreateSpace={createWorkspace}
 onRenameSpace={renameWorkspace}
 publishedPages={publishedPages}
 publishableDocuments={publishableDocuments}
 onPublishDocument={publishDocument}
 onSetPublishedStatus={setPublishedStatus}
 onDeletePublishedPage={deletePublishedPage}
 onCopyPublishedLink={slug=>navigator.clipboard.writeText(window.location.origin+"/p/"+encodeURIComponent(slug))}
/>
 :page==="Profile"?<section className="profile-view"><div className="page-heading"><div><h1>Profile</h1><p>Your personal account details.</p></div><Button variant="outline" onClick={()=>{setPage("Settings");setSettingsTab("Account Settings");}}>Account settings</Button></div><div className="profile-card"><div className="profile-card-header"><Avatar className="profile-large-avatar"><AvatarFallback>{profileInitials}</AvatarFallback></Avatar><div><h2>{displayName}</h2><p>{authUser?.email||"OpenCraft account"}</p></div></div><div className="profile-fields"><label>Display name<Input value={profileName} onChange={event=>{setProfileName(event.target.value);setProfileMessage("");}} placeholder="Your name"/></label><div className="profile-readonly-row"><span>Email address</span><b>{authUser?.email||"Not available"}</b></div><div className="profile-readonly-row"><span>Sign-in method</span><b>{authUser?.app_metadata?.provider==="google"?"Google":"Connected account"}</b></div><div className="profile-save-row"><Button onClick={saveProfile} disabled={profileSaving}>{profileSaving?"Saving…":"Save changes"}</Button><span role="status">{profileMessage}</span></div></div><div className="profile-card-footer"><Button variant="outline" onClick={()=>supabase?.auth.signOut()}><LogOut size={15}/> Sign out</Button></div></div></section>:<div className="empty-state"><Inbox size={28}/><b>{page}</b><span>This space is ready for the next part of OpenCraft.</span></div>}
 </div><footer className="statusbar"><span>● {taskSyncStatus==="error"?"Task sync needs attention":taskSyncStatus==="saving"?"Saving tasks…":taskSyncStatus==="synced"?"Workspace synced":workspaceId?"Workspace connection ready":"Local changes saved"}{workspaceId&&<small className="task-live-status">{taskLiveStatus==="connected"?" · Live task sync":taskLiveStatus==="connecting"?" · Connecting live sync":" · Live sync offline"}</small>}</span><span>OpenCraft　·　Early access</span></footer></main>
 {showInvite&&<InviteDialog workspaceId={workspaceId} onClose={()=>setShowInvite(false)}/>}{showNimAssistant&&<AgentPanel documentTitle={current?.title||""} documentText={current?(content[current.id]??current.tagText??current.excerpt??""):""} documents={docs.map(doc=>({id:doc.id,title:doc.title,text:content[doc.id]??doc.tagText??doc.excerpt??""}))} onClose={()=>setShowNimAssistant(false)} onOpenAiSettings={()=>{setShowNimAssistant(false);setPage("Settings");setSettingsTab("AI & Voice");}} onInsert={current?value=>{setEditorCommand({id:crypto.randomUUID(),action:"insertText",value});setShowNimAssistant(false);}:undefined} onCreateTask={(title,dueDate)=>addTask(title,dueDate,current?.id)} onSaveNote={saveAgentNote} onCreateDocument={(title,text)=>saveAgentNote(title,text,false)}/>}{showQuickOpen&&<QuickOpen documents={docs.map(doc=>({id:doc.id,title:doc.title,folder:doc.folder,isTemplate:doc.isTemplate,dailyNoteDate:getDailyNoteDate(doc)}))} tasks={tasks} onNavigate={target=>{setPage(target);setSelectedFolder(null);setActive(null);setQuery("");setMobile(false);}} onOpenDocument={id=>{setPage("All Docs");setSelectedFolder(null);setActive(id);setMobile(false);}} onOpenTask={openTask} onOpenToday={()=>createDailyNote(localDateKey(new Date()))} onClose={()=>setShowQuickOpen(false)}/>}{newDoc&&<div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&closeNewDoc()}><div className="new-doc-modal"><div className="modal-top"><div className="modal-icon"><FileText size={19}/></div><button className="icon-button" onClick={closeNewDoc}><X size={17}/></button></div><h2>{newDocKind==="template"?"New Template":"Create a document"}</h2><p>{newDocKind==="template"?"Create a reusable document template.":"Give your next idea a place to live."}</p><Input autoFocus value={docName} onChange={e=>setDocName(e.target.value)} onKeyDown={e=>e.key==="Enter"&&createDoc()} placeholder={newDocKind==="template"?"Template name":"Untitled document"}/><div className="modal-actions"><Button variant="ghost" onClick={closeNewDoc}>Cancel</Button><Button onClick={createDoc}>{newDocKind==="template"?"Create Template":"Create document"}</Button></div></div></div>}
 </div>
}