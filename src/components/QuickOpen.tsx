import {useEffect,useMemo,useState,type KeyboardEvent} from "react";
import {BookOpen,BrainCircuit,CalendarDays,CheckCheck,FileText,Folder,Grid2X2,Search,Settings2,Star,Tag,Users,Zap} from "lucide-react";
import type {LucideIcon} from "lucide-react";

type Page="Home"|"All Docs"|"Tasks"|"Calendar"|"Connections"|"LLM Lab"|"Shared with Me"|"Templates"|"Starred"|"Unsorted"|"Tags"|"Settings";
type QuickDocument={id:string;title:string;folder:string;isTemplate?:boolean;dailyNoteDate?:string};
type QuickTask={id:string;title:string;done:boolean;dueDate?:string;deadlineDate?:string};
type Item={id:string;title:string;detail:string;group:"Views"|"Documents"|"Tasks";Icon:LucideIcon;action:()=>void};
type Props={documents:QuickDocument[];tasks?:QuickTask[];onNavigate:(page:Page)=>void;onOpenDocument:(id:string)=>void;onOpenTask?:(id:string)=>void;onOpenToday:()=>void;onClose:()=>void};

export function QuickOpen({documents,tasks=[],onNavigate,onOpenDocument,onOpenTask,onOpenToday,onClose}:Props){
 const [query,setQuery]=useState("");
 const [activeIndex,setActiveIndex]=useState(0);
 const items=useMemo<Item[]>(()=>{
  const pages:{page:Page;title:string;detail:string;Icon:LucideIcon}[]=[
   {page:"Home",title:"Home",detail:"Your start page",Icon:Grid2X2},
   {page:"All Docs",title:"All Docs",detail:"Browse your documents",Icon:FileText},
   {page:"Tasks",title:"Tasks",detail:"Inbox, Today, Upcoming and All",Icon:CheckCheck},
   {page:"Calendar",title:"Calendar",detail:"Daily notes and scheduled tasks",Icon:CalendarDays},
   {page:"Starred",title:"Starred",detail:"Your starred documents and folders",Icon:Star},
   {page:"Shared with Me",title:"Shared with Me",detail:"Documents shared with you",Icon:Users},
   {page:"Templates",title:"My Templates",detail:"Reusable document templates",Icon:BookOpen},
   {page:"Unsorted",title:"Unsorted",detail:"Documents without a folder",Icon:Folder},
   {page:"Tags",title:"All Tags",detail:"Browse tags",Icon:Tag},
   {page:"Connections",title:"Connections",detail:"Connect your apps",Icon:Zap},
   {page:"LLM Lab",title:"LLM Lab",detail:"Explore how language models work",Icon:BrainCircuit},
   {page:"Settings",title:"Settings",detail:"Workspace and account settings",Icon:Settings2}
  ];
  const views:Item[]=pages.map(item=>({id:"view:"+item.page,title:item.title,detail:item.detail,group:"Views",Icon:item.Icon,action:()=>onNavigate(item.page)}));
  views.unshift({id:"daily:today",title:"Today's Daily Note",detail:"Open or create today's note",group:"Views",Icon:CalendarDays,action:onOpenToday});
  const docs:Item[]=documents.filter(doc=>!doc.isTemplate).map(doc=>({id:"doc:"+doc.id,title:doc.title,detail:doc.dailyNoteDate?"Daily Note · "+doc.dailyNoteDate:doc.folder||"Unsorted",group:"Documents",Icon:doc.dailyNoteDate?CalendarDays:FileText,action:()=>onOpenDocument(doc.id)}));
  const taskItems:Item[]=tasks.map(task=>({id:"task:"+task.id,title:task.title,detail:[task.done?"Completed":"Task",task.dueDate?("Scheduled "+task.dueDate):"",task.deadlineDate?("Deadline "+task.deadlineDate):""].filter(Boolean).join(" · "),group:"Tasks",Icon:CheckCheck,action:()=>onOpenTask?.(task.id)}));
  return [...views,...docs,...taskItems];
 },[documents,tasks,onNavigate,onOpenDocument,onOpenTask,onOpenToday]);
 const filtered=useMemo(()=>{const value=query.trim().toLowerCase();return (value?items.filter(item=>(item.title+" "+item.detail).toLowerCase().includes(value)):items).slice(0,30);},[items,query]);
 useEffect(()=>setActiveIndex(0),[query]);
 const choose=(index:number)=>{const item=filtered[index];if(!item)return;item.action();onClose();};
 const handleKeyDown=(event:KeyboardEvent<HTMLInputElement>)=>{
  if(event.key==="ArrowDown"){event.preventDefault();setActiveIndex(index=>Math.min(index+1,Math.max(0,filtered.length-1)));}
  else if(event.key==="ArrowUp"){event.preventDefault();setActiveIndex(index=>Math.max(0,index-1));}
  else if(event.key==="Enter"){event.preventDefault();choose(activeIndex);}
  else if(event.key==="Escape"){event.preventDefault();onClose();}
 };
 let lastGroup="";
 return <div className="quick-open-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)onClose();}}>
  <section className="quick-open-dialog" role="dialog" aria-modal="true" aria-label="Quick Open">
   <label className="quick-open-search"><Search size={18}/><input autoFocus value={query} onChange={event=>setQuery(event.target.value)} onKeyDown={handleKeyDown} placeholder="Search documents, tasks or go to…" aria-label="Search documents, tasks or go to"/></label>
   <div className="quick-open-results" role="listbox" aria-label="Quick Open results">
    {filtered.map((item,index)=>{const showGroup=lastGroup!==item.group;lastGroup=item.group;return <div key={item.id}>{showGroup&&<div className="quick-open-group-label">{item.group}</div>}<button type="button" role="option" aria-selected={activeIndex===index} className={"quick-open-result"+(activeIndex===index?" is-active":"")} onMouseEnter={()=>setActiveIndex(index)} onClick={()=>choose(index)}><span className="quick-open-result-icon"><item.Icon size={16}/></span><span className="quick-open-result-copy"><strong>{item.title}</strong><small>{item.detail}</small></span>{item.group==="Views"&&<span className="quick-open-result-hint">Go to</span>}</button></div>;})}
    {filtered.length===0&&<div className="quick-open-empty">No results</div>}
   </div>
   <footer className="quick-open-footer"><span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span><span><kbd>↵</kbd> Open</span><span><kbd>Esc</kbd> Close</span></footer>
  </section>
 </div>;
}
