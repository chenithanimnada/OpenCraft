import {ArrowRight,CalendarDays,CheckCheck,Clock3,FileText,Plus,Star} from "lucide-react";
import {Button} from "@/components/ui/button";

type HomeDocument={id:string;title:string;folder:string;emoji:string;excerpt:string;favorite?:boolean;dailyNoteDate?:string};
type HomeTask={id:string;title:string;done:boolean;dueDate?:string;deadlineDate?:string};
type Props={
 name:string;
 documents:HomeDocument[];
 tasks:HomeTask[];
 onOpenDocument:(id:string)=>void;
 onCreateDocument:()=>void;
 onOpenToday:()=>void;
 onOpenTasks:()=>void;
 onOpenCalendar:()=>void;
};

function localDateKey(date:Date){return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");}

export function HomeView({name,documents,tasks,onOpenDocument,onCreateDocument,onOpenToday,onOpenTasks,onOpenCalendar}:Props){
 const now=new Date();
 const todayKey=localDateKey(now);
 const greeting=now.getHours()<12?"Good morning":now.getHours()<18?"Good afternoon":"Good evening";
 const dateLabel=new Intl.DateTimeFormat("en",{weekday:"long",month:"long",day:"numeric"}).format(now);
 const recent=documents.filter(doc=>!doc.dailyNoteDate).slice(0,5);
 const starred=documents.filter(doc=>doc.favorite).slice(0,4);
 const todayTasks=tasks.filter(task=>!task.done&&((!!task.dueDate&&task.dueDate<=todayKey)||(!!task.deadlineDate&&task.deadlineDate<=todayKey))).slice(0,4);

 return <section className="home-view">
  <header className="home-heading">
   <div><span className="home-date">{dateLabel}</span><h1>{greeting}, {name.split(" ")[0]||"there"}</h1><p>What would you like to work on?</p></div>
   <Button onClick={onCreateDocument}><Plus size={15}/> New Document</Button>
  </header>

  <section className="home-today-card">
   <div className="home-today-icon"><CalendarDays size={19}/></div>
   <div className="home-today-copy"><span>DAILY NOTE</span><strong>Today</strong><small>Capture thoughts, plans and tasks for the day.</small></div>
   <Button variant="outline" onClick={onOpenToday}>Open Daily Note <ArrowRight size={14}/></Button>
  </section>

  <div className="home-quick-actions">
   <button type="button" onClick={onCreateDocument}><span className="home-action-icon blue"><FileText size={17}/></span><span><b>New document</b><small>Start with a blank page</small></span><Plus size={14}/></button>
   <button type="button" onClick={onOpenTasks}><span className="home-action-icon violet"><CheckCheck size={17}/></span><span><b>Tasks</b><small>See what needs doing</small></span><ArrowRight size={14}/></button>
   <button type="button" onClick={onOpenCalendar}><span className="home-action-icon amber"><CalendarDays size={17}/></span><span><b>Calendar</b><small>Plan your days</small></span><ArrowRight size={14}/></button>
  </div>

  <div className="home-content-grid">
   <section className="home-section">
    <header><div><h2>Recent</h2><p>Pick up where you left off</p></div></header>
    {recent.length? <div className="home-document-list">{recent.map(doc=><button type="button" key={doc.id} onClick={()=>onOpenDocument(doc.id)}><span className="home-document-emoji">{doc.emoji||"📄"}</span><span className="home-document-copy"><b>{doc.title}</b><small>{doc.folder||"Unsorted"}</small></span><ArrowRight size={14}/></button>)}</div>:<p className="home-empty">Your recent documents will appear here.</p>}
   </section>
   <div className="home-side-sections">
    {starred.length>0&&<section className="home-section"><header><div><h2>Starred</h2><p>Quick access</p></div><Star size={15}/></header><div className="home-mini-list">{starred.map(doc=><button type="button" key={doc.id} onClick={()=>onOpenDocument(doc.id)}><span>{doc.emoji||"📄"}</span><b>{doc.title}</b><ArrowRight size={13}/></button>)}</div></section>}
    <section className="home-section"><header><div><h2>Today’s tasks</h2><p>{todayTasks.length?todayTasks.length+" remaining":"Your day is clear"}</p></div><button type="button" className="home-section-link" onClick={onOpenTasks}>View all <ArrowRight size={13}/></button></header>
     {todayTasks.length?<div className="home-mini-list">{todayTasks.map(task=><div className="home-task-preview" key={task.id}><span className="home-task-dot"/><b>{task.title}</b></div>)}</div>:<p className="home-empty">Tasks scheduled for today show up here.</p>}
    </section>
   </div>
  </div>
 </section>;
}
