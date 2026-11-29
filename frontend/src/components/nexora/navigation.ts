export function workspacePath(role: string, page: string) {
  const managerPaths: Record<string, string> = {
    project: "projectmanagement",
    tasks: "taskmanagement",
    profile: "profilemanagement",
    leave: "leavemanagement",
  };
  const path =
    role === "manager"
      ? managerPaths[page] || page
      : page === "tasks"
        ? "task"
        : page;
  return `/${role}/${path}`;
}
