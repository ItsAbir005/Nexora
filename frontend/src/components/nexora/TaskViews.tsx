import { useState } from "react";
import axios from "axios";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flag,
  MessageSquare,
} from "lucide-react";

interface WorkspaceTask {
  id: string;
  title: string;
  description?: string;
  priority?: string;
  status: string;
  dueDate?: string;
  project?: { name: string };
  assignee?: { firstName: string; lastName?: string };
}
interface Props {
  tasks: WorkspaceTask[];
  mode: string;
  endpoint: string;
  method: "put" | "patch";
  onTaskChange: (task: WorkspaceTask) => void;
  onComments: (task: WorkspaceTask) => void;
}
// Only statuses supported by the existing database are offered in connected workspaces.
const statuses = [
  ["TODO", "To do"],
  ["IN_PROGRESS", "In progress"],
  ["COMPLETED", "Completed"],
];

export default function TaskViews({
  tasks,
  mode,
  endpoint,
  method,
  onTaskChange,
  onComments,
}: Props) {
  const [month, setMonth] = useState(new Date());
  const [error, setError] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  async function update(id: string, status: string) {
    if (
      pending ||
      !tasks.some((task) => task.id === id) ||
      !statuses.some(([value]) => value === status)
    )
      return;
    setPending(id);
    setError("");
    try {
      const { data } = await axios[method](
        `${endpoint}/${id}`,
        { status },
        { withCredentials: true },
      );
      onTaskChange(data.task);
    } catch (err) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message ||
              "Could not update this task. Please try again."
          : "Could not update this task.",
      );
    } finally {
      setPending(null);
    }
  }
  if (mode === "calendar") {
    const days = new Date(
      month.getFullYear(),
      month.getMonth() + 1,
      0,
    ).getDate();
    return (
      <section className="nx-panel nx-calendar">
        <div className="nx-panel-heading">
          <h3>
            {month.toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            })}
          </h3>
          <div className="nx-heading-actions">
            <button
              className="nx-icon"
              aria-label="Previous month"
              onClick={() =>
                setMonth(new Date(month.getFullYear(), month.getMonth() - 1))
              }
            >
              <ChevronLeft size={18} />
            </button>
            <button className="nx-button" onClick={() => setMonth(new Date())}>
              Today
            </button>
            <button
              className="nx-icon"
              aria-label="Next month"
              onClick={() =>
                setMonth(new Date(month.getFullYear(), month.getMonth() + 1))
              }
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
        <p className="nx-view-note">
          Your scheduled task deadlines. Select a task to open its discussion.
        </p>
        <div className="nx-calendar-grid">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
            <b key={day}>{day}</b>
          ))}
          {Array.from(
            {
              length: new Date(
                month.getFullYear(),
                month.getMonth(),
                1,
              ).getDay(),
            },
            (_, i) => (
              <div key={`blank-${i}`} />
            ),
          )}
          {Array.from({ length: days }, (_, i) => (
            <div key={i} className="nx-calendar-day">
              <span>{i + 1}</span>
              {tasks
                .filter((task) => {
                  if (!task.dueDate) return false;
                  const due = new Date(task.dueDate);
                  return (
                    due.getFullYear() === month.getFullYear() &&
                    due.getMonth() === month.getMonth() &&
                    due.getDate() === i + 1
                  );
                })
                .map((task) => (
                  <button
                    className="nx-calendar-task"
                    key={task.id}
                    onClick={() => onComments(task)}
                  >
                    {task.title}
                  </button>
                ))}
            </div>
          ))}
        </div>
        {!tasks.some((task) => task.dueDate) && (
          <p className="nx-view-note">
            No scheduled tasks in this view. Add a due date when creating a
            task.
          </p>
        )}
      </section>
    );
  }
  return (
    <section className="nx-panel">
      <div className="nx-panel-heading">
        <h3>Your task board</h3>
        <span className="nx-view-note">
          Drag to move · or use the status menu
        </span>
      </div>
      {error && (
        <div role="alert" className="nx-auth-error">
          {error}
        </div>
      )}
      <div className="nx-live-board">
        {statuses.map(([status, label]) => (
          <section
            key={status}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              void update(event.dataTransfer.getData("text/plain"), status);
            }}
          >
            <h4>
              <i className="nx-dot" />
              {label}
              <span className="nx-count">
                {tasks.filter((task) => task.status === status).length}
              </span>
            </h4>
            {tasks
              .filter((task) => task.status === status)
              .map((task) => (
                <article
                  className="nx-live-task"
                  draggable={!pending}
                  onDragStart={(event) =>
                    event.dataTransfer.setData("text/plain", task.id)
                  }
                  key={task.id}
                  aria-busy={pending === task.id}
                >
                  <span className={`nx-badge ${task.priority?.toLowerCase()}`}>
                    <Flag size={10} />
                    {task.priority || "No priority"}
                  </span>
                  <h3>{task.title}</h3>
                  <p>
                    {task.description ||
                      "Add context to keep everyone in the flow."}
                  </p>
                  {task.project && <small>{task.project.name}</small>}
                  <div className="nx-live-task-meta">
                    {task.dueDate && (
                      <span>
                        <CalendarDays size={12} />
                        {new Date(task.dueDate).toLocaleDateString()}
                      </span>
                    )}
                    <button
                      className="nx-icon"
                      aria-label={`Open discussion for ${task.title}`}
                      onClick={() => onComments(task)}
                    >
                      <MessageSquare size={14} />
                    </button>
                  </div>
                  <select
                    aria-label={`Status for ${task.title}`}
                    value={task.status}
                    disabled={!!pending}
                    onChange={(event) =>
                      void update(task.id, event.target.value)
                    }
                  >
                    {statuses.map(([value, text]) => (
                      <option value={value} key={value}>
                        {text}
                      </option>
                    ))}
                  </select>
                </article>
              ))}
            {!tasks.some((task) => task.status === status) && (
              <p className="nx-board-empty">A little room for what's next.</p>
            )}
          </section>
        ))}
      </div>
    </section>
  );
}
