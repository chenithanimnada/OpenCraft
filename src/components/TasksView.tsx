import {useMemo,useState,type FormEvent} from "react";
import {AlignLeft,CalendarDays,List,MoreHorizontal,Plus,Repeat2,Share2,X} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Checkbox} from "@/components/ui/checkbox";
import {Tabs,TabsList,TabsTrigger} from "@/components/ui/tabs";
import {DropdownMenu,DropdownMenuCheckboxItem,DropdownMenuContent,DropdownMenuLabel,DropdownMenuSeparator,DropdownMenuTrigger} from "@/components/ui/dropdown-menu";
type RepeatFrequency="daily"|"weekly"|"monthly"|"yearly";
type Task={id:string;title:string;done:boolean;date:string;dueDate?:string;deadlineDate?:string;reminderAt?:string;repeatRule?:{frequency:RepeatFrequency;interval:number};documentId?:string};
type TaskTab="Inbox"|"Today"|"Upcoming"|"All";type Density="compact"|"expanded";
type Props={tasks:Task[];onToggleTask:(id:string)=>void;onAddTask:(title:string,dueDate?:string)=>void;onUpdateTask:(id:string,patch:Partial<Task>)=>void};
function localDateKey(date:Date){return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");}
function addDays(date:Date,amount:number){const next=new Date(date);next.setDate(next.getDate()+amount);return next;}
function getTaskDate(task:Task,today:Date){if(task.dueDate)return task.dueDate;if(task.deadlineDate)return task.deadlineDate;if(task.date==="Today")return localDateKey(today);if(task.date==="Tomorrow")return localDateKey(addDays(today,1));return undefined;}
function formatTaskDate(value:string,todayKey:string,tomorrowKey:string){if(value===todayKey)return "Today";if(value===tomorrowKey)return "Tomorrow";return new Intl.DateTimeFormat("en",{weekday:"short",month:"short",day:"numeric"}).format(new Date(value+"T12:00:00"));}
function dateTimeLocalValue(value?:string){if(!value)return "";const date=new Date(value);if(Number.isNaN(date.getTime()))return "";return localDateKey(date)+"T"+String(date.getHours()).padStart(2,"0")+":"+String(date.getMinutes()).padStart(2,"0");}
function groupTitle(value:string,todayKey:string,tomorrowKey:string){if(value==="Inbox"||value==="Scheduled")return value;if(value===todayKey)return "Today";if(value===tomorrowKey)return "Tomorrow";return new Intl.DateTimeFormat("en",{weekday:"long",month:"long",day:"numeric"}).format(new Date(value+"T12:00:00"));}
export function TasksView({tasks,onToggleTask,onAddTask,onUpdateTask}:Props){
 const today=new Date(),todayKey=localDateKey(today),tomorrowKey=localDateKey(addDays(today,1));
 const [tab,setTab]=useState<TaskTab>(()=>{const saved=localStorage.getItem("oc-tasks-tab");return saved==="Inbox"||saved==="Today"||saved==="Upcoming"?saved:saved==="All"||saved==="All Tasks"?"All":"Upcoming";});
 const [density,setDensity]=useState<Density>(()=>localStorage.getItem("oc-tasks-density")==="expanded"?"expanded":"compact");
 const [showScheduled,setShowScheduled]=useState(()=>localStorage.getItem("oc-tasks-show-scheduled")!=="false");
 const [showCompleted,setShowCompleted]=useState(()=>localStorage.getItem("oc-tasks-show-completed")==="true");
 const [addingTask,setAddingTask]=useState(false),[taskTitle,setTaskTitle]=useState(""),[taskDate,setTaskDate]=useState("");
 const datedTasks=useMemo(()=>tasks.map(task=>({...task,resolvedDate:getTaskDate(task,today)})),[tasks,todayKey]);
 const visibleTasks=useMemo(()=>datedTasks.filter(task=>{if(!showCompleted&&task.done)return false;if(tab==="Inbox")return !task.resolvedDate;if(tab==="Today")return (!!task.resolvedDate&&task.resolvedDate<=todayKey)||!!task.deadlineDate&&task.deadlineDate<=todayKey;if(tab==="Upcoming")return !!task.resolvedDate&&task.resolvedDate>todayKey&&(!task.deadlineDate||task.deadlineDate>todayKey);return showScheduled||!task.resolvedDate;}),[datedTasks,tab,showCompleted,showScheduled,todayKey]);
 const groupedTasks=useMemo(()=>{if(tab==="Upcoming"){const groups=new Map<string,typeof visibleTasks>();visibleTasks.forEach(task=>{const key=task.resolvedDate||"";groups.set(key,[...(groups.get(key)||[]),task]);});return [...groups.entries()].sort(([a],[b])=>a.localeCompare(b));}if(tab==="All"){const inbox=visibleTasks.filter(task=>!task.resolvedDate),scheduled=visibleTasks.filter(task=>!!task.resolvedDate);const groups:[string,typeof visibleTasks][]=[];if(inbox.length)groups.push(["Inbox",inbox]);if(scheduled.length)groups.push(["Scheduled",scheduled]);return groups;}return [["",visibleTasks] as [string,typeof visibleTasks]];},[visibleTasks,tab]);
 function changeTab(value:string){setTab(value as TaskTab);localStorage.setItem("oc-tasks-tab",value);setAddingTask(false);setTaskTitle("");setTaskDate("");}
 function changeDensity(next:Density){setDensity(next);localStorage.setItem("oc-tasks-density",next);}
 function openComposer(){setTaskTitle("");setTaskDate(tab==="Today"?todayKey:tab==="Upcoming"?tomorrowKey:"");setAddingTask(true);}
 function submitTask(event:FormEvent<HTMLFormElement>){event.preventDefault();const title=taskTitle.trim();if(!title)return;onAddTask(title,taskDate||undefined);setTaskTitle("");setTaskDate("");setAddingTask(false);}
 const emptyCopy=tab==="Today"?"You are all done for today!":tab==="Upcoming"?"No scheduled tasks. Add dates to tasks to keep things on track.":tab==="Inbox"?"Your inbox is empty.":"No tasks yet.";
 return <section className="tasks-view">
  <div className="tasks-page-heading"><h1>Tasks</h1><Button onClick={openComposer}><Plus size={14}/> Add Task</Button></div>
  <div className="tasks-toolbar"><Tabs value={tab} onValueChange={changeTab}><TabsList className="tasks-tabs-list"><TabsTrigger value="Inbox" className="tasks-tab-trigger">Inbox</TabsTrigger><TabsTrigger value="Today" className="tasks-tab-trigger">Today</TabsTrigger><TabsTrigger value="Upcoming" className="tasks-tab-trigger">Upcoming</TabsTrigger><TabsTrigger value="All" className="tasks-tab-trigger">All</TabsTrigger></TabsList></Tabs>
   <div className="tasks-view-controls"><button type="button" className={"tasks-view-control"+(density==="compact"?" is-selected":"")} aria-label="Compact" aria-pressed={density==="compact"} title="Compact" onClick={()=>changeDensity("compact")}><List size={16}/></button><button type="button" className={"tasks-view-control"+(density==="expanded"?" is-selected":"")} aria-label="Expanded" aria-pressed={density==="expanded"} title="Expanded" onClick={()=>changeDensity("expanded")}><AlignLeft size={16}/></button>
    <DropdownMenu><DropdownMenuTrigger asChild><button type="button" className="tasks-view-control" aria-label="More Options" title="More Options"><MoreHorizontal size={17}/></button></DropdownMenuTrigger><DropdownMenuContent className="tasks-options-menu"><DropdownMenuLabel>View Options</DropdownMenuLabel><DropdownMenuCheckboxItem checked={showScheduled} onCheckedChange={value=>{setShowScheduled(value);localStorage.setItem("oc-tasks-show-scheduled",String(value));}}>Show Scheduled Tasks</DropdownMenuCheckboxItem><DropdownMenuCheckboxItem checked={showCompleted} onCheckedChange={value=>{setShowCompleted(value);localStorage.setItem("oc-tasks-show-completed",String(value));}}>View Completed Tasks</DropdownMenuCheckboxItem><DropdownMenuSeparator/><DropdownMenuCheckboxItem checked={density==="expanded"} onCheckedChange={value=>changeDensity(value?"expanded":"compact")}>Expanded Display</DropdownMenuCheckboxItem></DropdownMenuContent></DropdownMenu>
   </div>
  </div>
  {addingTask&&<form className="tasks-new-form" onSubmit={submitTask}><input autoFocus value={taskTitle} onChange={event=>setTaskTitle(event.target.value)} placeholder="Task title" aria-label="Task title"/><label className="tasks-date-input" title="Schedule task"><CalendarDays size={14}/><input type="date" value={taskDate} onChange={event=>setTaskDate(event.target.value)} aria-label="Schedule task"/></label><Button type="submit" size="sm" disabled={!taskTitle.trim()}>Add</Button><button type="button" className="tasks-cancel" aria-label="Cancel" onClick={()=>setAddingTask(false)}><X size={15}/></button></form>}
  {visibleTasks.length===0?<div className="tasks-empty-state"><p>{emptyCopy}</p><Button type="button" className="tasks-add-button" onClick={openComposer}><Plus size={14}/>Add Task</Button></div>:<div className={"tasks-list "+density}>
   {groupedTasks.map(([group,rows])=><section className="tasks-group" key={group||tab}>{group&&<h2 className="tasks-group-heading">{groupTitle(group,todayKey,tomorrowKey)}</h2>}
    {rows.map(task=><div className={"craft-task-row "+density+(task.done?" is-complete":"")} key={task.id}>
     <Checkbox checked={task.done} onCheckedChange={()=>onToggleTask(task.id)} aria-label={task.done?"Mark task incomplete":"Mark task complete"}/>
     <div className="craft-task-copy"><span className="craft-task-title">{task.title}</span><div className="craft-task-meta">{task.resolvedDate&&<span>{formatTaskDate(task.resolvedDate,todayKey,tomorrowKey)}</span>}{task.deadlineDate&&<span className="task-deadline-label">Deadline · {formatTaskDate(task.deadlineDate,todayKey,tomorrowKey)}</span>}{task.repeatRule&&<span><Repeat2 size={11}/> {task.repeatRule.frequency}</span>}{task.reminderAt&&<span><CalendarDays size={11}/> Reminder set</span>}</div></div>
     <a className="task-whatsapp-share" href={"https://wa.me/?text="+encodeURIComponent("OpenCraft task: "+task.title+(task.dueDate?"\nDue: "+task.dueDate:""))} target="_blank" rel="noopener noreferrer" title="Share task in WhatsApp" aria-label={"Share "+task.title+" in WhatsApp"}><Share2 size={14}/></a>\n     <details className="task-details"><summary title="Edit task dates" aria-label={"Edit dates for "+task.title}><CalendarDays size={14}/></summary><div className="task-details-popover">
      <label>Scheduled date<input type="date" value={task.dueDate||""} onChange={event=>onUpdateTask(task.id,{dueDate:event.target.value||undefined})}/></label>
      <label>Deadline<input type="date" value={task.deadlineDate||""} onChange={event=>onUpdateTask(task.id,{deadlineDate:event.target.value||undefined})}/></label>
      <label>Reminder<input type="datetime-local" value={dateTimeLocalValue(task.reminderAt)} onChange={event=>{const value=event.target.value;onUpdateTask(task.id,{reminderAt:value?new Date(value).toISOString():undefined});}}/></label>
      <label>Repeat<select value={task.repeatRule?.frequency||""} onChange={event=>{const frequency=event.target.value as RepeatFrequency|"";onUpdateTask(task.id,{repeatRule:frequency?{frequency,interval:task.repeatRule?.interval||1}:undefined});}}><option value="">Does not repeat</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></label>
      {task.repeatRule&&<label>Every<input type="number" min="1" max="99" value={task.repeatRule.interval||1} onChange={event=>onUpdateTask(task.id,{repeatRule:{...task.repeatRule!,interval:Math.max(1,Number(event.target.value)||1)}})}/></label>}
      {task.repeatRule&&!task.dueDate&&<small>Add a scheduled date to generate the next occurrence when completed.</small>}
     </div></details>
    </div>)}</section>)}
   <button type="button" className="tasks-add-inline" onClick={openComposer}><Plus size={14}/>Add Task</button>
  </div>}
 </section>;
}
