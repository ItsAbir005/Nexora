import { workspacePath } from "../nexora/navigation";
import { useContext, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Bell,
  ChevronRight,
  Search,
  Settings,
  LogOut,
  CheckCheck,
  X,
} from "lucide-react";
import { GlobleContext } from "../../context/GlobleContext";
export default function Navbar() {
  const c = useContext(GlobleContext);
  const location = useLocation();
  const [panel, setPanel] = useState("");
  const [query, setQuery] = useState("");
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
  if (!c) return null;
  const {
    user,
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    logout,
  } = c;
  const role = user?.role.toLowerCase();
  const name = user?.firstName || user?.name || "Member";
  const destinations = [
    ["Dashboard", "dashboard"],
    ["Projects", "project"],
    ["Settings", "profile"],
  ];
  return (
    <header className="nx-topbar">
      <div className="nx-breadcrumb">
        <span>NEXORA</span>
        <ChevronRight size={12} />
        <strong>
          {location.pathname.split("/").at(-1)?.replaceAll("-", " ")}
        </strong>
      </div>
      <label className="nx-global-search">
        <Search size={15} />
        <input
          placeholder="Find a workspace page…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPanel("search");
          }}
        />
      </label>
      <div className="nx-top-actions">
        <button
          className="nx-icon notification"
          aria-label="Notifications"
          onClick={() =>
            setPanel(panel === "notifications" ? "" : "notifications")
          }
        >
          <Bell size={18} />
          {unreadCount > 0 && <i />}
        </button>
        <button
          className="nx-avatar"
          aria-label="Profile menu"
          onClick={() => setPanel(panel === "profile" ? "" : "profile")}
        >
          {name.slice(0, 2).toUpperCase()}
        </button>
      </div>
      {panel && (
        <div className="nx-notification">
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <b>
              {panel === "notifications"
                ? "Notifications"
                : panel === "profile"
                  ? name
                  : "Workspace pages"}
            </b>
            <button
              className="nx-icon"
              aria-label="Close menu"
              onClick={() => setPanel("")}
            >
              <X size={14} />
            </button>
          </div>
          {panel === "notifications" ? (
            <>
              <button className="nx-text-button" onClick={markAllAsRead}>
                <CheckCheck size={13} />
                Mark all as read
              </button>
              {notifications.length ? (
                notifications.map((n) => (
                  <button
                    className="nx-notification-item"
                    key={n.id}
                    onClick={() => markAsRead(n.id)}
                  >
                    <b>
                      {!n.read ? "• " : ""}
                      {n.title}
                    </b>
                    <p>{n.message}</p>
                  </button>
                ))
              ) : (
                <p>
                  You're all caught up. New workspace updates will appear here.
                </p>
              )}
            </>
          ) : panel === "profile" ? (
            <>
              <Link
                to={workspacePath(role || "employee", "profile")}
                onClick={() => setPanel("")}
              >
                <Settings size={14} />
                Account & security
              </Link>
              <button
                className="nx-text-button"
                style={{ marginTop: 20 }}
                onClick={logout}
              >
                <LogOut size={14} />
                Sign out
              </button>
            </>
          ) : (
            destinations
              .filter(([label]) =>
                label.toLowerCase().includes(query.toLowerCase()),
              )
              .map(([label, path]) => (
                <Link
                  style={{ padding: "12px 0" }}
                  key={path}
                  to={workspacePath(role || "employee", path)}
                  onClick={() => {
                    setPanel("");
                    setQuery("");
                  }}
                >
                  {label}
                  <ChevronRight size={14} />
                </Link>
              ))
          )}
        </div>
      )}
    </header>
  );
}
