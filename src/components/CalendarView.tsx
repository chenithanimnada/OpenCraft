import {useState} from "react";
import {CalendarDays, ChevronLeft, ChevronRight, FilePlus2, Plus, Check} from "lucide-react";

export type CalendarTask = {
  id: string;
  title: string;
  done: boolean;
  date: string;
  dueDate?: string;
};

type Day = { date: Date; key: string };

type Props = {
  tasks: CalendarTask[];
  onToggleTask: (id: string) => void;
  onAddTask: (title: string, dateKey: string) => void;
  onCreateDailyNote: (dateKey: string) => void;
};

function dateKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function DayAgenda({day, tasks, onToggleTask, onAddTask, onCreateDailyNote}: {
  day: Day;
  tasks: CalendarTask[];
  onToggleTask: (id: string) => void;
  onAddTask: (title: string, dateKey: string) => void;
  onCreateDailyNote: (dateKey: string) => void;
}) {
  const [composing, setComposing] = useState(false);
  const [title, setTitle] = useState("");
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const isToday = day.key === dateKey(today);
  const isTomorrow = day.key === dateKey(tomorrow);
  const weekday = new Intl.DateTimeFormat("en", {weekday:"short"}).format(day.date);
  const month = new Intl.DateTimeFormat("en", {month:"short"}).format(day.date);

  function submit() {
    const clean = title.trim();
    if (!clean) return;
    onAddTask(clean, day.key);
    setTitle("");
    setComposing(false);
  }

  return (
    <section className={"agenda-day" + (isToday ? " is-today" : "")}>
      <div className="agenda-date">
        <div className="agenda-date-number">{day.date.getDate()}</div>
        <div className="agenda-date-copy">
          <b>{isToday ? "Today" : isTomorrow ? "Tomorrow" : weekday}</b>
          <span>{weekday} · {month}</span>
        </div>
      </div>
      <div className="agenda-day-content">
        <div className="agenda-day-topline">
          <span>{new Intl.DateTimeFormat("en", {weekday:"long", month:"long", day:"numeric"}).format(day.date)}</span>
          <div className="agenda-day-actions">
            <button type="button" className="agenda-action" onClick={() => setComposing(v => !v)}>
              <Plus size={15}/> Add task
            </button>
            <button type="button" className="agenda-action agenda-note-action" onClick={() => onCreateDailyNote(day.key)}>
              <FilePlus2 size={14}/> Daily note
            </button>
          </div>
        </div>
        {composing && (
          <form className="agenda-task-composer" onSubmit={e => {e.preventDefault(); submit();}}>
            <input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="Write a task…" aria-label="Task title"/>
            <button type="submit" disabled={!title.trim()}>Add</button>
            <button type="button" className="agenda-cancel" onClick={() => {setComposing(false);setTitle("");}}>Cancel</button>
          </form>
        )}
        {tasks.length > 0 ? (
          <div className="agenda-task-list">
            {tasks.map(task => (
              <button type="button" key={task.id} className={"agenda-task" + (task.done ? " is-done" : "")} onClick={() => onToggleTask(task.id)}>
                <span className="agenda-task-check">{task.done && <Check size={12}/>}</span>
                <span>{task.title}</span>
              </button>
            ))}
          </div>
        ) : !composing ? (
          <div className="agenda-empty">Nothing planned</div>
        ) : null}
      </div>
    </section>
  );
}

export function CalendarView({tasks, onToggleTask, onAddTask, onCreateDailyNote}: Props) {
  const [rangeOffset, setRangeOffset] = useState(0);
  const start = new Date();
  start.setHours(12, 0, 0, 0);
  start.setDate(start.getDate() + rangeOffset * 7);
  const days: Day[] = Array.from({length: 7}, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return {date, key:dateKey(date)};
  });
  const rangeLabel = days[0].date.getMonth() === days[6].date.getMonth()
    ? `${new Intl.DateTimeFormat("en", {month:"long"}).format(days[0].date)} ${days[0].date.getDate()}–${days[6].date.getDate()}, ${days[6].date.getFullYear()}`
    : `${new Intl.DateTimeFormat("en", {month:"short", day:"numeric"}).format(days[0].date)} – ${new Intl.DateTimeFormat("en", {month:"short", day:"numeric", year:"numeric"}).format(days[6].date)}`;

  return (
    <section className="calendar-view">
      <div className="page-heading calendar-page-heading">
        <div><h1>Calendar</h1><p>Plan your days and keep tasks close to your notes.</p></div>
        <div className="calendar-range-controls">
          <button type="button" className="calendar-today-button" onClick={() => setRangeOffset(0)}>Today</button>
          <button type="button" className="calendar-arrow" aria-label="Previous 7 days" onClick={() => setRangeOffset(v => v - 1)}><ChevronLeft size={17}/></button>
          <button type="button" className="calendar-arrow" aria-label="Next 7 days" onClick={() => setRangeOffset(v => v + 1)}><ChevronRight size={17}/></button>
        </div>
      </div>
      <div className="calendar-range-label"><CalendarDays size={16}/>{rangeLabel}</div>
      <div className="calendar-agenda">
        {days.map(day => {
          const actualToday = dateKey(new Date());
          const tomorrowDate = new Date();
          tomorrowDate.setDate(tomorrowDate.getDate() + 1);
          const actualTomorrow = dateKey(tomorrowDate);
          const dayTasks = tasks.filter(task =>
            task.dueDate === day.key ||
            (!task.dueDate && ((day.key === actualToday && task.date === "Today") || (day.key === actualTomorrow && task.date === "Tomorrow")))
          );
          return <DayAgenda key={day.key} day={day} tasks={dayTasks} onToggleTask={onToggleTask} onAddTask={onAddTask} onCreateDailyNote={onCreateDailyNote}/>;
        })}
      </div>
      <div className="calendar-more-controls">
        <button type="button" onClick={() => setRangeOffset(v => v - 1)}><ChevronLeft size={14}/> Previous days</button>
        <button type="button" onClick={() => setRangeOffset(v => v + 1)}>Next days <ChevronRight size={14}/></button>
      </div>
    </section>
  );
}
