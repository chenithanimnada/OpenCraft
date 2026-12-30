import {useState,type FormEvent} from "react";
import {CalendarDays,CheckCircle2,Plus} from "lucide-react";
type NoteTask={id:string;title:string;done:boolean;deadlineDate?:string};
type Props={dateKey:string;tasks:NoteTask[];onToggleTask:(id:string)=>void;onAddTask:(title:string,dateKey:string)=>void};
function formatDate(value:string){return new Intl.DateTimeFormat("en",{month:"short",day:"numeric"}).format(new Date(value+"T12:00:00"));}
export function DailyNoteTasks({dateKey,tasks,onToggleTask,onAddTask}:Props){
 const [adding,setAdding]=useState(false),[title,setTitle]=useState("");
 function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();const clean=title.trim();if(!clean)return;onAddTask(clean,dateKey);setTitle("");setAdding(false);}
 return <section className="daily-note-tasks"><header><div className="daily-note-tasks-icon"><CheckCircle2 size={15}/></div><div><b>Tasks</b><small>{tasks.filter(task=>!task.done).length} remaining</small></div><button type="button" onClick={()=>setAdding(value=>!value)}><Plus size={14}/> Add</button></header>
  {tasks.length?<div className="daily-note-task-list">{tasks.map(task=><div className={"daily-note-task"+(task.done?" is-complete":"")} key={task.id}><input type="checkbox" checked={task.done} onChange={()=>onToggleTask(task.id)} aria-label={task.done?"Mark task incomplete":"Mark task complete"}/><span>{task.title}</span>{task.deadlineDate&&<small>Due {formatDate(task.deadlineDate)}</small>}</div>)}</div>:<p className="daily-note-tasks-empty">Keep the day moving. Add a task to this note.</p>}
  {adding&&<form className="daily-note-task-form" onSubmit={submit}><input autoFocus value={title} onChange={event=>setTitle(event.target.value)} placeholder="Add a task…" aria-label="New task"/><button type="submit" disabled={!title.trim()}>Add task</button></form>}
  <span className="daily-note-task-foot"><CalendarDays size={11}/> Tasks stay in sync with Calendar and Tasks.</span>
 </section>;
}
