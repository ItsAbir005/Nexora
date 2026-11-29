import { workspacePath } from "../components/nexora/navigation";
import { useContext, useState } from "react";
import { NavLink, Link } from "react-router-dom";
import {
  LayoutDashboard,
  CheckSquare,
  FolderKanban,
  Users,
  Settings,
  UserPlus,
  Building2,
  CalendarDays,
  LogOut,
  ChevronsLeft,
  ChevronRight,
  ArrowUpRight,
} from "lucide-react";
import { GlobleContext } from "../context/GlobleContext";
import Brand from "../components/nexora/Brand";
export default function MainSidebar() {
  const context = useContext(GlobleContext);
  const [collapsed, setCollapsed] = useState(false);
  if (!context?.user) return null;
  const { user, logout } = context;
  const role = user.role.toLowerCase();
  const name = user.firstName || user.name || "Your workspace";
  const items: any[] = [
    [LayoutDashboard, "Dashboard", "dashboard"],
    ...(role === "manager" || role === "employee"
      ? [[CheckSquare, "My Tasks", "tasks"]]
      : []),
    [FolderKanban, "Projects", "project"],
    ...(role === "admin" || role === "hr"
      ? [
          [Users, "Team", "employee"],
          [Building2, "Departments", "department"],
        ]
      : []),
    ...(role !== "admin" ? [[CalendarDays, "Leave requests", "leave"]] : []),
    ...(role === "admin" || role === "hr"
      ? [[UserPlus, "Invitations", "invite"]]
      : []),
    [Settings, "Settings", "profile"],
  ];
  return (
    <aside
      className={`nx-sidebar nx-live-sidebar ${collapsed ? "nx-mini" : ""}`}
    >
      <Link to="/">
        <Brand />
      </Link>
      <div className="nx-workspace">
        <span className="nx-workspace-icon">{name[0]}</span>
        <span>
          {name}
          <small>{user.role} workspace</small>
        </span>
      </div>
      <div className="nx-nav-label">YOUR WORKSPACE</div>
      <nav>
        {items.map(([Icon, label, path]) => (
          <NavLink
            key={path}
            title={label}
            to={workspacePath(role, path)}
            className={({ isActive }) =>
              `nx-nav-item ${isActive ? "selected" : ""}`
            }
          >
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="nx-sidebar-bottom">
        <Link to="/" className="nx-nav-item">
          <ArrowUpRight size={17} />
          <span>Explore NEXORA</span>
        </Link>
        <button className="nx-nav-item" onClick={logout}>
          <LogOut size={17} />
          <span>Sign out</span>
        </button>
        <button
          className="nx-user"
          onClick={() => setCollapsed(!collapsed)}
          aria-label="Toggle sidebar"
        >
          <span className="nx-avatar">{name.slice(0, 2).toUpperCase()}</span>
          <span>
            {name}
            <small>{user.email}</small>
          </span>
          {collapsed ? <ChevronRight size={14} /> : <ChevronsLeft size={14} />}
        </button>
      </div>
    </aside>
  );
}
