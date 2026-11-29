import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  LayoutDashboard,
  CheckSquare,
  FolderKanban,
  CalendarDays,
  Users,
  ChartNoAxesCombined,
  Settings,
  ChevronDown,
  Search,
  Bell,
  Plus,
  ArrowUpRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  SlidersHorizontal,
  Check,
  Clock,
  Flag,
  ChevronsLeft,
  HelpCircle,
  Zap,
  X,
  LayoutGrid,
  List,
  Trash2,
  LogIn,
  Command,
  Sun,
  MessageSquare,
} from "lucide-react";
import Brand from "./Brand";
const initialTasks = [
  {
    id: 1,
    title: "Finalize homepage explorations",
    project: "Website redesign",
    priority: "High",
    status: "In progress",
    date: "Today",
    person: "JD",
  },
  {
    id: 2,
    title: "Review mobile app wireframes",
    project: "Mobile application",
    priority: "Medium",
    status: "To do",
    date: "Today",
    person: "AM",
  },
  {
    id: 3,
    title: "Update design system components",
    project: "Design system",
    priority: "High",
    status: "In review",
    date: "Today",
    person: "SK",
  },
  {
    id: 4,
    title: "Prepare Q3 marketing brief",
    project: "Marketing campaign",
    priority: "Low",
    status: "Completed",
    date: "Tomorrow",
    person: "JD",
  },
];
const projects = [
  {
    name: "Website redesign",
    category: "Design · 12 tasks",
    progress: 68,
    color: "violet",
    icon: "W",
  },
  {
    name: "Mobile application",
    category: "Product · 18 tasks",
    progress: 42,
    color: "cyan",
    icon: "M",
  },
  {
    name: "Design system",
    category: "Design · 24 tasks",
    progress: 85,
    color: "orange",
    icon: "D",
  },
];
const sections = [
  [
    "Workspace",
    [
      [LayoutDashboard, "Overview"],
      [CheckSquare, "My Tasks"],
      [FolderKanban, "Projects"],
      [CalendarDays, "Calendar"],
      [Users, "Team"],
      [ChartNoAxesCombined, "Analytics"],
    ],
  ],
  [
    "Preferences",
    [
      [Settings, "Settings"],
      [HelpCircle, "Help & support"],
    ],
  ],
] as const;
export default function Workspace() {
  const [page, setPage] = useState("Overview"),
    [tasks, setTasks] = useState(initialTasks),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("All tasks"),
    [view, setView] = useState("List"),
    [modal, setModal] = useState(false),
    [selected, setSelected] = useState<number | null>(null),
    [title, setTitle] = useState(""),
    [priority, setPriority] = useState("Medium"),
    [project, setProject] = useState("Website redesign"),
    [notice, setNotice] = useState(false),
    [collapsed, setCollapsed] = useState(false),
    [month, setMonth] = useState(new Date()),
    [range, setRange] = useState("This week"),
    [draftStatus, setDraftStatus] = useState("To do"),
    [taskDate, setTaskDate] = useState("Today");
  useEffect(() => {
    if (!modal) return;
    const previous = document.activeElement as HTMLElement | null;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModal(false);
      if (e.key === "Tab") {
        const elements = document.querySelectorAll<HTMLElement>(
          ".nx-modal button,.nx-modal input,.nx-modal select",
        );
        const first = elements[0],
          last = elements[elements.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("keydown", close);
      previous?.focus();
    };
  }, [modal]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document
          .querySelector<HTMLInputElement>(".nx-global-search input")
          ?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  const nav = (p: string) => {
    setPage(p);
    setSearch("");
    setFilter("All tasks");
  };
  const update = (id: number, status: string) =>
    setTasks(tasks.map((t) => (t.id === id ? { ...t, status } : t)));
  const filtered = tasks.filter(
    (t) =>
      `${t.title} ${t.project}`.toLowerCase().includes(search.toLowerCase()) &&
      (filter === "All tasks" || t.status === filter),
  );
  const active = tasks.find((t) => t.id === selected);
  const today = new Date();
  function save(e: React.FormEvent) {
    e.preventDefault();
    if (selected) {
      setTasks(
        tasks.map((t) =>
          t.id === selected
            ? { ...t, title, priority, project, date: taskDate, status: draftStatus }
            : t,
        ),
      );
    } else
      setTasks([
        ...tasks,
        {
          id: Date.now(),
          title,
          project,
          priority,
          status: "To do",
          date: taskDate,
          person: "JD",
        },
      ]);
    setModal(false);
    setSelected(null);
    setTitle("");
  }
  const open = (id?: number) => {
    const t = tasks.find((t) => t.id === id);
    setSelected(id || null);
    setTitle(t?.title || "");
    setPriority(t?.priority || "Medium");
    setProject(t?.project || projects[0].name);
    setTaskDate(t?.date || "Today");
    setDraftStatus(t?.status || "To do");
    setModal(true);
  };
  const taskTable = (
    <div className="nx-task-table">
      {filtered.length === 0 ? (
        <div className="nx-empty">
          <CheckSquare />
          <h3>A little space for your next big thing.</h3>
          <p>No tasks match this view.</p>
          <button onClick={() => open()} className="nx-button">
            Create a task
          </button>
        </div>
      ) : (
        filtered.map((t) => (
          <div className="nx-task-row" key={t.id}>
            <button
              aria-label={`Mark ${t.title} ${t.status === "Completed" ? "incomplete" : "complete"}`}
              className={`nx-check ${t.status === "Completed" ? "checked" : ""}`}
              onClick={() =>
                update(t.id, t.status === "Completed" ? "To do" : "Completed")
              }
            >
              {t.status === "Completed" && <Check size={12} />}
            </button>
            <button
              className={`nx-task-title ${t.status === "Completed" ? "done" : ""}`}
              onClick={() => open(t.id)}
            >
              {t.title}
              <small>
                <i
                  className={`nx-dot ${t.project.includes("Mobile") ? "cyan" : ""}`}
                />
                {t.project}
              </small>
            </button>
            <span className={`nx-badge ${t.priority.toLowerCase()}`}>
              <Flag size={10} />
              {t.priority}
            </span>
            <span
              className={`nx-status ${t.status.replace(" ", "-").toLowerCase()}`}
            >
              <i />
              {t.status}
            </span>
            <span className="nx-due">
              <CalendarDays size={12} />
              {t.date}
            </span>
            <span className="nx-avatar small">{t.person}</span>
            <button
              className="nx-icon"
              aria-label="Edit task"
              onClick={() => open(t.id)}
            >
              <Ellipsis size={16} />
            </button>
          </div>
        ))
      )}
    </div>
  );
  return (
    <div className={`nx-app ${collapsed ? "is-collapsed" : ""}`}>
      <aside className="nx-sidebar">
        <Link to="/" aria-label="NEXORA home">
          <Brand />
        </Link>
        <button className="nx-workspace" onClick={() => setNotice(!notice)}>
          <span className="nx-workspace-icon">S</span>
          <span>
            Studio workspace<small>Demonstration workspace</small>
          </span>
          <ChevronDown size={14} />
        </button>
        <div className="nx-nav-label">WORKSPACE</div>
        <nav>
          {sections[0][1].map(([Icon, label]) => (
            <button
              key={label}
              aria-label={label}
              title={label}
              className={`nx-nav-item ${page === label ? "selected" : ""}`}
              onClick={() => nav(label)}
            >
              <Icon size={18} />
              <span>{label}</span>
              {label === "My Tasks" && (
                <small>
                  {tasks.filter((t) => t.status !== "Completed").length}
                </small>
              )}
              {label === "Overview" && <span className="nx-active-dot" />}
            </button>
          ))}
        </nav>
        <div className="nx-nav-label project-label">
          YOUR PROJECTS{" "}
          <button
            className="nx-icon"
            aria-label="View projects"
            onClick={() => nav("Projects")}
          >
            <Plus size={13} />
          </button>
        </div>
        <nav>
          {projects.map((p, i) => (
            <button
              className="nx-nav-item project-nav"
              key={p.name}
              onClick={() => {
                nav("Projects");
                setSearch(p.name);
              }}
            >
              <i className={`nx-dot ${["", "cyan", "orange"][i]}`} />
              <span>{p.name}</span>
            </button>
          ))}
        </nav>
        <div className="nx-sidebar-bottom">
          <div className="nx-upgrade">
            <span>
              <Zap size={17} /> Make room for more.
            </span>
            <p>
              Your next chapter starts with
              <br />a little more possibility.
            </p>
            <Link to="/signup">
              Explore NEXORA Pro <ArrowUpRight size={13} />
            </Link>
          </div>
          {sections[1][1].map(([Icon, label]) => (
            <button
              className={`nx-nav-item ${page === label ? "selected" : ""}`}
              key={label}
              aria-label={label}
              title={label}
              onClick={() => nav(label)}
            >
              <Icon size={17} />
              <span>{label}</span>
            </button>
          ))}
          <button className="nx-user" onClick={() => nav("Settings")}>
            <span className="nx-avatar">JD</span>
            <span>
              Jamie Davis<small>Demo member</small>
            </span>
            <ChevronsLeft
              size={15}
              onClick={(e) => {
                e.stopPropagation();
                setCollapsed(!collapsed);
              }}
            />
          </button>
        </div>
      </aside>
      <div className="nx-main">
        <header className="nx-topbar">
          <div className="nx-breadcrumb">
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="nx-icon"
              aria-label="Toggle sidebar"
            >
              <LayoutGrid size={16} />
            </button>
            <span>Workspace</span>
            <ChevronRight size={12} />
            <strong>{page}</strong>
          </div>
          <label className="nx-global-search">
            <Search size={15} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your workspace..."
            />
            <kbd>⌘ K</kbd>
          </label>
          <div className="nx-top-actions">
            <span className="nx-demo-pill">DEMO WORKSPACE</span>
            <button
              className="nx-icon notification"
              onClick={() => setNotice(!notice)}
              aria-label="Notifications"
            >
              <Bell size={18} />
              <i />
            </button>
            <span className="nx-divider" />
            <Link to="/login" className="nx-avatar" aria-label="Sign in">
              JD
            </Link>
          </div>
          {notice && (
            <div className="nx-notification">
              <b>Your workspace, at a glance</b>
              <p>
                This is an interactive demo. Changes last until you refresh.
              </p>
              <Link to="/login">
                Sign in to your connected workspace <ArrowRight size={14} />
              </Link>
            </div>
          )}
        </header>
        <main className="nx-content">
          <label className="nx-mobile-search">
            <Search size={15} />
            <input
              aria-label="Search workspace"
              placeholder="Search tasks and projects…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <div className="nx-page-heading">
            <div>
              <div className="nx-eyebrow">
                <i /> YOUR SPACE TO DO GREAT THINGS
              </div>
              <h1>{page === "Overview" ? "Workspace overview" : page}</h1>
              <p>
                {page === "Overview"
                  ? "A little clarity. A lot of possibility. Let's make today count."
                  : "Less friction. More focus. Everything you need, together."}
              </p>
            </div>
            <div className="nx-heading-actions">
              <span className="nx-date">
                <CalendarDays size={14} />
                {today.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
              <button className="nx-button primary" onClick={() => open()}>
                <Plus size={16} />
                Create task
              </button>
            </div>
          </div>
          {page === "Overview" && (
            <>
              <section className="nx-welcome">
                <img
                  src="/images/productivity.png"
                  alt="Floating violet glass checklist and productivity objects"
                />
                <div>
                  <span className="nx-eyebrow">
                    <Sun size={12} /> LET'S FIND YOUR FLOW
                  </span>
                  <h2>
                    Good {today.getHours() < 12 ? "morning" : "afternoon"},
                    Jamie <span className="nx-greeting-dot" />{" "}
                  </h2>
                  <p>
                    Big ideas start with small steps.
                    <br />
                    You have{" "}
                    <strong>
                      {
                        tasks.filter(
                          (t) => t.status !== "Completed" && t.date === "Today",
                        ).length
                      }{" "}
                      tasks
                    </strong>{" "}
                    to move forward today. You've got this.
                  </p>
                  <button className="nx-button" onClick={() => nav("My Tasks")}>
                    Let's get started <ArrowRight size={14} />
                  </button>
                </div>
                <span className="nx-hero-label">
                  YOUR WORK. YOUR FLOW. YOUR MOMENTUM.
                </span>
              </section>
              <section className="nx-stats">
                {[
                  [
                    CheckSquare,
                    "Total tasks",
                    tasks.length,
                    "Across your workspace",
                    "violet",
                  ],
                  [
                    Check,
                    "Completed",
                    tasks.filter((t) => t.status === "Completed").length,
                    "One step closer",
                    "green",
                  ],
                  [
                    Clock,
                    "In progress",
                    tasks.filter((t) => t.status === "In progress").length,
                    "Keep the momentum",
                    "cyan",
                  ],
                  [
                    Flag,
                    "To do",
                    tasks.filter((t) => t.status === "To do").length,
                    "Ready when you are",
                    "orange",
                  ],
                  [
                    FolderKanban,
                    "Active projects",
                    3,
                    "Ideas in motion",
                    "pink",
                  ],
                ].map(([Icon, label, value, caption, color]: any) => (
                  <article key={label} className="nx-stat">
                    <div>
                      <span>{label}</span>
                      <span className={`nx-stat-icon ${color}`}>
                        <Icon size={15} />
                      </span>
                    </div>
                    <strong>
                      {value}
                      <svg viewBox="0 0 90 30" className={color}>
                        <path
                          d="M0 27 10 23 20 25 32 15 42 19 54 10 66 14 78 4 90 7"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        />
                      </svg>
                    </strong>
                    <small>{caption}</small>
                  </article>
                ))}
              </section>
            </>
          )}
          {(page === "Overview" || page === "My Tasks") && (
            <div className={page === "Overview" ? "nx-dashboard-grid" : ""}>
              <section className="nx-panel nx-tasks">
                <div className="nx-panel-heading">
                  <h3>
                    {page === "Overview"
                      ? "Today's tasks"
                      : "Your task workspace"}{" "}
                    <span className="nx-count">{tasks.length}</span>
                  </h3>
                  <button
                    onClick={() =>
                      page === "Overview" ? nav("My Tasks") : open()
                    }
                    className="nx-text-button"
                  >
                    {page === "Overview" ? "View all" : "Add task"}{" "}
                    <ArrowUpRight size={13} />
                  </button>
                </div>
                <div className="nx-toolbar">
                  <div className="nx-tabs">
                    {["All tasks", "To do", "In progress", "Completed"].map(
                      (f) => (
                        <button
                          className={filter === f ? "active" : ""}
                          key={f}
                          onClick={() => setFilter(f)}
                        >
                          {f}
                        </button>
                      ),
                    )}
                  </div>
                  <button
                    className="nx-icon"
                    aria-label="Toggle list and board view"
                    onClick={() => setView(view === "List" ? "Board" : "List")}
                  >
                    {view === "List" ? (
                      <LayoutGrid size={14} />
                    ) : (
                      <List size={14} />
                    )}
                  </button>
                </div>
                {view === "List" ? (
                  taskTable
                ) : (
                  <div className="nx-board">
                    {["To do", "In progress", "In review", "Completed"].map(
                      (s) => (
                        <div
                          key={s}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) =>
                            update(
                              Number(e.dataTransfer.getData("text/plain")),
                              s,
                            )
                          }
                        >
                          <h4>{s}</h4>
                          {filtered
                            .filter((t) => t.status === s)
                            .map((t) => (
                              <button
                                key={t.id}
                                draggable
                                onDragStart={(e) =>
                                  e.dataTransfer.setData(
                                    "text/plain",
                                    String(t.id),
                                  )
                                }
                                onClick={() => open(t.id)}
                                className="nx-board-card"
                              >
                                {t.title}
                                <small>{t.project}</small>
                                <span
                                  className={`nx-badge ${t.priority.toLowerCase()}`}
                                >
                                  {t.priority}
                                </span>
                              </button>
                            ))}
                        </div>
                      ),
                    )}
                  </div>
                )}
                <button className="nx-add-task" onClick={() => open()}>
                  <Plus size={14} />
                  Add a new task <kbd>↵</kbd>
                </button>
              </section>
              {page === "Overview" && (
                <section className="nx-panel nx-productivity">
                  <div className="nx-panel-heading">
                    <h3>Productivity</h3>
                    <select
                      aria-label="Productivity period"
                      value={range}
                      onChange={(e) => setRange(e.target.value)}
                    >
                      <option>This week</option>
                      <option>This month</option>
                    </select>
                  </div>
                  <div className="nx-chart-summary">
                    <strong>
                      {range === "This week" ? "24" : "86"}
                      <span>tasks completed</span>
                    </strong>
                    <span className="nx-chart-trend">
                      Demo data <ArrowUpRight size={13} />
                    </span>
                  </div>
                  <div className="nx-chart">
                    <div className="nx-chart-y">
                      <span>30</span>
                      <span>20</span>
                      <span>10</span>
                      <span>0</span>
                    </div>
                    <div className="nx-bars">
                      {(range === "This week"
                        ? [36, 58, 44, 76, 61, 90, 49]
                        : [56, 78, 84, 66, 91, 60, 79]
                      ).map((n, i) => (
                        <div key={i}>
                          <span
                            title={`${n}% — demonstration`}
                            style={{ height: `${n}%` }}
                          >
                            <i />
                          </span>
                          <small>
                            {["M", "T", "W", "T", "F", "S", "S"][i]}
                          </small>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="nx-chart-footer">
                    <i className="nx-dot" /> Completed tasks{" "}
                    <span>Sample weekly activity</span>
                  </div>
                </section>
              )}
            </div>
          )}
          {(page === "Overview" || page === "Projects") && (
            <div className="nx-project-section">
              <div className="nx-section-heading">
                <h3>
                  Recent projects <span className="nx-count">3</span>
                </h3>
                <button
                  className="nx-text-button"
                  onClick={() =>
                    nav(page === "Overview" ? "Projects" : "My Tasks")
                  }
                >
                  {page === "Overview" ? "All projects" : "View project tasks"}
                  <ArrowRight size={13} />
                </button>
              </div>
              <div className="nx-project-grid">
                {projects
                  .filter((p) =>
                    p.name.toLowerCase().includes(search.toLowerCase()),
                  )
                  .map((p, i) => (
                    <button
                      className="nx-panel nx-project"
                      key={p.name}
                      onClick={() => {
                        nav("My Tasks");
                        setSearch(
                          p.name === "Website redesign"
                            ? "homepage"
                            : p.name === "Mobile application"
                              ? "mobile"
                              : "design",
                        );
                      }}
                    >
                      <div className="nx-project-top">
                        <span className={`nx-project-icon ${p.color}`}>
                          <FolderKanban size={22} />
                        </span>
                        <span className="nx-project-state">
                          <i />
                          In progress
                        </span>
                        <Ellipsis size={17} />
                      </div>
                      <h3>{p.name}</h3>
                      <p>{p.category}</p>
                      <div className="nx-project-progress">
                        <span>Progress</span>
                        <b>{p.progress}%</b>
                      </div>
                      <div className="nx-progress">
                        <i
                          style={{ width: `${p.progress}%` }}
                          className={p.color}
                        />
                      </div>
                      <div className="nx-project-footer">
                        <div className="nx-avatar-stack">
                          {["JD", "AM", "SK"].slice(0, i + 2).map((a) => (
                            <span className="nx-avatar small" key={a}>
                              {a}
                            </span>
                          ))}
                          <small>+{i + 1}</small>
                        </div>
                        <span>
                          <CalendarDays size={12} />
                          Demonstration
                        </span>
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          )}
          {page === "Calendar" && (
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
                      setMonth(
                        new Date(month.getFullYear(), month.getMonth() - 1),
                      )
                    }
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    className="nx-button"
                    onClick={() => setMonth(new Date())}
                  >
                    Today
                  </button>
                  <button
                    className="nx-icon"
                    aria-label="Next month"
                    onClick={() =>
                      setMonth(
                        new Date(month.getFullYear(), month.getMonth() + 1),
                      )
                    }
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
              <div className="nx-calendar-grid">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                  <b key={d}>{d}</b>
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
                    <div key={`blank${i}`} />
                  ),
                )}
                {Array.from(
                  {
                    length: new Date(
                      month.getFullYear(),
                      month.getMonth() + 1,
                      0,
                    ).getDate(),
                  },
                  (_, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        setTaskDate(
                          new Date(
                            month.getFullYear(),
                            month.getMonth(),
                            i + 1,
                          ).toLocaleDateString(),
                        );
                        setSelected(null);
                        setTitle("");
                        setModal(true);
                      }}
                      className={
                        i + 1 === today.getDate() &&
                        month.getMonth() === today.getMonth()
                          ? "today"
                          : ""
                      }
                    >
                      {i + 1}
                      {tasks
                        .filter(
                          (t) =>
                            t.date ===
                              new Date(
                                month.getFullYear(),
                                month.getMonth(),
                                i + 1,
                              ).toLocaleDateString() ||
                            (t.date === "Today" &&
                              i + 1 === today.getDate() &&
                              month.getMonth() === today.getMonth()),
                        )
                        .map((t) => (
                          <small key={t.id}>{t.title}</small>
                        ))}
                    </button>
                  ),
                )}
              </div>
            </section>
          )}
          {page === "Team" && (
            <section>
              <div className="nx-info">
                Demonstration members. Manage real invitations and permissions
                in your signed-in workspace.
              </div>
              <div className="nx-project-grid">
                {["Jamie Davis", "Alex Morgan", "Sarah Kim"].map((n, i) => (
                  <article className="nx-panel nx-member" key={n}>
                    <span className="nx-avatar">{["JD", "AM", "SK"][i]}</span>
                    <h3>{n}</h3>
                    <p>
                      {
                        [
                          "Product designer",
                          "Product manager",
                          "Frontend engineer",
                        ][i]
                      }
                    </p>
                    <span className="nx-badge low">Demo member</span>
                    <p>
                      {
                        tasks.filter((t) => t.person === ["JD", "AM", "SK"][i])
                          .length
                      }{" "}
                      assigned tasks
                    </p>
                  </article>
                ))}
              </div>
            </section>
          )}
          {page === "Analytics" && (
            <section className="nx-panel nx-analytics">
              <div className="nx-panel-heading">
                <h3>Task status distribution</h3>
                <span className="nx-demo-pill">CURRENT DEMO SESSION</span>
              </div>
              <div className="nx-analytics-content">
                <div
                  className="nx-ring"
                  style={{
                    background: `conic-gradient(var(--nx-accent) ${(tasks.filter((t) => t.status === "Completed").length / Math.max(tasks.length, 1)) * 100}%,var(--nx-elevated) 0)`,
                  }}
                >
                  <div>
                    <strong>
                      {Math.round(
                        (tasks.filter((t) => t.status === "Completed").length /
                          Math.max(tasks.length, 1)) *
                          100,
                      )}
                      %
                    </strong>
                    <span>completed</span>
                  </div>
                </div>
                <div>
                  {["To do", "In progress", "In review", "Completed"].map(
                    (s) => (
                      <div className="nx-metric" key={s}>
                        <span>{s}</span>
                        <b>{tasks.filter((t) => t.status === s).length}</b>
                      </div>
                    ),
                  )}
                </div>
              </div>
            </section>
          )}
          {page === "Settings" && (
            <section className="nx-panel nx-settings">
              <h3>A workspace that feels like you.</h3>
              <p>You're exploring NEXORA in demonstration mode.</p>
              <div className="nx-metric">
                <span>Appearance</span>
                <span className="nx-badge">Midnight violet</span>
              </div>
              <div className="nx-metric">
                <span>Account, security & notifications</span>
                <Link to="/login" className="nx-text-button">
                  Sign in to manage <ArrowRight size={14} />
                </Link>
              </div>
              <div className="nx-info">
                Demo changes are temporary and are not saved to an account.
              </div>
            </section>
          )}
          {page === "Help & support" && (
            <section className="nx-panel nx-settings">
              <h3>Find your momentum.</h3>
              <p>
                Use My Tasks to create, edit, complete or delete a demo task.
                Switch to board view to drag tasks between stages, or edit a
                task to change its status with a keyboard.
              </p>
              <p>
                Your existing workspace is available after signing in. Demo
                content is never mixed with live records.
              </p>
              <Link className="nx-button primary" to="/login">
                <LogIn size={16} />
                Sign in to your workspace
              </Link>
            </section>
          )}
          <footer className="nx-footer">
            <span>
              <i /> All systems in flow{" "}
              <span className="nx-footer-separator">/</span> Interactive demo ·
              not connected to live data
            </span>
            <span>
              Designed for a little more momentum. <Zap size={11} />
            </span>
          </footer>
        </main>
      </div>
      {modal && (
        <div className="nx-modal-backdrop" onClick={() => setModal(false)}>
          <section
            className="nx-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-heading"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="nx-panel-heading">
              <h3 id="task-heading">
                {active ? "Task details" : "Make your next move."}
              </h3>
              <button
                className="nx-icon"
                aria-label="Close dialog"
                onClick={() => setModal(false)}
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={save}>
              <label>
                Task title
                <input
                  autoFocus
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="What would you like to get done?"
                />
              </label>
              <label>
                Project
                <select
                  value={project}
                  onChange={(e) => setProject(e.target.value)}
                >
                  {projects.map((p) => (
                    <option key={p.name}>{p.name}</option>
                  ))}
                </select>
              </label>
              <div className="nx-form-grid">
                <label>
                  Priority
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                  >
                    {["Low", "Medium", "High"].map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Due date
                  <input
                    value={taskDate}
                    onChange={(e) => setTaskDate(e.target.value)}
                    placeholder="Today or date"
                  />
                </label>
              </div>
              {active && (
                <label>
                  Status
                  <select
                    value={draftStatus}
                    onChange={(e) => setDraftStatus(e.target.value)}
                  >
                    {["To do", "In progress", "In review", "Completed"].map(
                      (s) => (
                        <option key={s}>{s}</option>
                      ),
                    )}
                  </select>
                </label>
              )}
              <p className="nx-form-note">
                Demo task · changes are kept only for this session.
              </p>
              <div className="nx-modal-actions">
                {active && (
                  <button
                    type="button"
                    className="nx-icon danger"
                    aria-label="Delete task"
                    onClick={() => {
                      setTasks(tasks.filter((t) => t.id !== active.id));
                      setModal(false);
                    }}
                  >
                    <Trash2 size={18} />
                  </button>
                )}
                <button
                  type="button"
                  className="nx-button"
                  onClick={() => setModal(false)}
                >
                  Cancel
                </button>
                <button className="nx-button primary" type="submit">
                  {active ? "Save changes" : "Create task"}
                  <ArrowRight size={14} />
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
