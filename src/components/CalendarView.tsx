import {useState, type FormEvent} from "react";
import {Check, ChevronUp, FilePlus2, Plus} from "lucide-react";

export type CalendarTask = {
  id: string;
  title: string;
  done: boolean;
  date: string;
  dueDate?: string;
  deadlineDate?: string;
  calendarDate?: string;
};
export type CalendarNote = {
  id: string;
  title: string;
  dateKey: string;
};

type Props = {
  tasks: CalendarTask[];
  dailyNotes: CalendarNote[];
  onToggleTask: (id: string) => void;
  onAddTask: (title: string, dateKey: string) => void;
  onCreateDailyNote: (dateKey: string) => void;
  onOpenTask: (id:string)=>void;
};

function dateKey(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}
function addCalendarDays(date: Date, amount: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}
function taskCalendarDate(task: CalendarTask, today: Date): string | undefined {
  if (task.dueDate) return task.dueDate;
  if (task.date === "Today") return dateKey(today);
  if (task.date === "Tomorrow") return dateKey(addCalendarDays(today, 1));
  const match = task.date.match(/^([A-Za-z]{3,9})\s+(\d{1,2})(?:,\s*(\d{4}))?$/);
  if (!match) return undefined;
  const parsed = new Date(match[1] + " " + match[2] + " " + (match[3] || today.getFullYear()) + " 12:00:00");
  return Number.isNaN(parsed.getTime()) ? undefined : dateKey(parsed);
}

function DayRow({date, tasks, notes, showTasks, showDailyNotes, onToggleTask, onAddTask, onCreateDailyNote, onOpenTask}: {
  date: Date;
  tasks: CalendarTask[];
  notes: CalendarNote[];
  showTasks: boolean;
  showDailyNotes: boolean;
  onToggleTask: (id: string) => void;
  onAddTask: (title: string, dateKey: string) => void;
  onCreateDailyNote: (dateKey: string) => void;
  onOpenTask:(id:string)=>void;
}) {
  const [addingTask, setAddingTask] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const key = dateKey(date);
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const isToday = key === dateKey(today);
  const isTomorrow = key === dateKey(tomorrow);
  const monthLabel = new Intl.DateTimeFormat("en", {month:"short"}).format(date);
  const year = date.getFullYear() !== today.getFullYear() ? `, ${date.getFullYear()}` : "";
  const label = `${monthLabel} ${date.getDate()}${year}`;
  const weekday = new Intl.DateTimeFormat("en", {weekday:"long"}).format(date);
  const dayNotes = notes.filter(note => note.dateKey === key);

  function submitTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = taskTitle.trim();
    if (!clean) return;
    onAddTask(clean, key);
    setTaskTitle("");
    setAddingTask(false);
  }

  return (
    <section className={"calendar-date-row" + (isToday ? " calendar-date-row-today" : "")}>
      <div className="calendar-date-panel">
        <b>{label}</b>
        {isToday && <strong>Today</strong>}
        {isTomorrow && <strong>Tomorrow</strong>}
        <span>{weekday}</span>
      </div>
      <div className="calendar-date-content">
        {showTasks && tasks.map(task => (
          <div className={"calendar-task-entry" + (task.done ? " is-complete" : "")} key={task.id}>
            <button type="button" className="calendar-task-checkbox" aria-label={task.done?"Mark task incomplete":"Mark task complete"} onClick={() => onToggleTask(task.id)}>{task.done && <Check size={11}/>}</button>
            <button type="button" className="calendar-task-title" onClick={()=>onOpenTask(task.id)}>{task.title}</button>
            {task.deadlineDate&&task.deadlineDate===key&&<small className="calendar-task-deadline">Deadline</small>}
            {task.calendarDate===key&&<small className="calendar-task-deadline">Scheduled</small>}
          </div>
        ))}
        {showDailyNotes && dayNotes.map(note => (
          <button type="button" className="calendar-note-entry" key={note.id} onClick={() => onCreateDailyNote(key)}>
            <FilePlus2 size={14}/><span>{note.title}</span>
          </button>
        ))}
        {addingTask && (
          <form className="calendar-task-composer" onSubmit={submitTask}>
            <input autoFocus value={taskTitle} onChange={event => setTaskTitle(event.target.value)} placeholder="Task title" aria-label="Task title"/>
            <button type="submit" disabled={!taskTitle.trim()}>Add</button>
            <button type="button" className="calendar-task-cancel" onClick={() => {setAddingTask(false);setTaskTitle("");}}>Cancel</button>
          </form>
        )}
        <div className="calendar-row-actions">
          <button type="button" className="calendar-inline-action" onClick={() => setAddingTask(true)}><Plus size={13}/> Add Task</button>
          <button type="button" className="calendar-inline-action" onClick={() => onCreateDailyNote(key)}><FilePlus2 size={13}/> Create Daily Note</button>
        </div>
      </div>
    </section>
  );
}

export function CalendarView({tasks, dailyNotes, onToggleTask, onAddTask, onCreateDailyNote, onOpenTask}: Props) {
  const [daysBefore, setDaysBefore] = useState(0);
  const [monthsShown, setMonthsShown] = useState(0);
  const [showDailyNotes, setShowDailyNotes] = useState(true);
  const [showTasks, setShowTasks] = useState(true);

  const today = new Date();
  today.setHours(12,0,0,0);
  const firstDate = new Date(today);
  firstDate.setDate(firstDate.getDate() - daysBefore);
  const finalEnd = new Date(today.getFullYear(), today.getMonth() + monthsShown + 1, 0, 12);
  const dates: Date[] = [];
  const cursor = new Date(firstDate);
  while (cursor <= finalEnd) {
    dates.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  };

  const datedTasks = tasks.map(task => ({...task, calendarDate:taskCalendarDate(task,today)}));
  const firstVisibleDate = dateKey(firstDate);
  const todayKey = dateKey(today);
  const ongoingTasks = datedTasks.filter(task => !task.calendarDate && !task.deadlineDate);

  return (
    <section className="calendar-view">
      <div className="calendar-title-row">
        <h1>Calendar</h1>
        <div className="calendar-filters" role="group" aria-label="Calendar filters">
          <button type="button" className={"calendar-filter" + (showDailyNotes ? " is-selected" : "")} aria-pressed={showDailyNotes} onClick={() => setShowDailyNotes(value => !value)}><i/>Daily Notes</button>
          <button type="button" className={"calendar-filter" + (showTasks ? " is-selected" : "")} aria-pressed={showTasks} onClick={() => setShowTasks(value => !value)}><i/>Tasks</button>
        </div>
      </div>

      <button type="button" className="calendar-load-previous" onClick={() => setDaysBefore(value => value + 7)}><ChevronUp size={13}/> Show Previous Days</button>

      {showTasks && ongoingTasks.length > 0 && (
        <section className="calendar-ongoing">
          <div className="calendar-ongoing-label">Ongoing</div>
          <div className="calendar-ongoing-items">
            {ongoingTasks.map(task => (
              <div className={"calendar-task-entry" + (task.done ? " is-complete" : "")} key={task.id}>
                <button type="button" className="calendar-task-checkbox" aria-label={task.done?"Mark task incomplete":"Mark task complete"} onClick={() => onToggleTask(task.id)}>{task.done && <Check size={11}/>}</button>
                <button type="button" className="calendar-task-title" onClick={()=>onOpenTask(task.id)}>{task.title}</button>
                {task.deadlineDate&&<small className="calendar-task-deadline">Deadline</small>}
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="calendar-date-list">
        {dates.map((date, index) => {
          const key = dateKey(date);
          const dayTasks = datedTasks.filter(task =>
            task.calendarDate === key ||
            task.deadlineDate === key ||
            (key === todayKey && !task.done && ((!!task.calendarDate && task.calendarDate < firstVisibleDate) || (!!task.deadlineDate && task.deadlineDate < firstVisibleDate)))
          );
          const monthStart = index === 0 || date.getDate() === 1;
          const monthTitle = new Intl.DateTimeFormat("en", {month:"long",year:"numeric"}).format(date);
          return (
            <div key={key}>
              {monthStart && index > 0 && <div className="calendar-month-divider">{monthTitle}</div>}
              <DayRow date={date} tasks={dayTasks} notes={dailyNotes} showTasks={showTasks} showDailyNotes={showDailyNotes} onToggleTask={onToggleTask} onAddTask={onAddTask} onCreateDailyNote={onCreateDailyNote} onOpenTask={onOpenTask}/>
            </div>
          );
        })}
      </div>

      <button type="button" className="calendar-load-next" onClick={() => setMonthsShown(value => value + 1)}>Show Next Month <span>↓</span></button>
    </section>
  );
}
