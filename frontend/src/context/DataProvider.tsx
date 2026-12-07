import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { apiRequest } from "../services/api";
import { useAuth } from "./AuthContext";
import { DataContext, emptyData } from "./DataContext";
import type { AppData } from "./DataContext";
import type { NewTask, Task } from "../types/ui";

const statusValue: Record<Task["status"], string> = { "Za opraviti": "TODO", "V teku": "IN_PROGRESS", "Opravljeno": "DONE" };
const priorityValue: Record<Task["priority"], string> = { "Nizka": "LOW", "Srednja": "MEDIUM", "Visoka": "HIGH" };

export default function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [data, setData] = useState<AppData>(emptyData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    if (!user) { setData(emptyData); return; }
    setLoading(true); setError("");
    try { setData(await apiRequest<AppData>("/bootstrap")); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Podatkov ni mogoče naložiti."); }
    finally { setLoading(false); }
  }, [user]);
  useEffect(() => { queueMicrotask(() => void refresh()); }, [refresh]);
  const value = useMemo(() => ({ data, loading, error, refresh, toggleDailyTask: async (id: number, done: boolean) => {
    setData((current) => ({ ...current, dailyTasks: current.dailyTasks.map((task) => task.id === id ? { ...task, done } : task) }));
    try { await apiRequest(`/daily-todos/${id}`, { method: "PATCH", body: JSON.stringify({ completed: done }) }); }
    catch (reason) { await refresh(); throw reason; }
  }, updateTaskStatus: async (databaseId: number, status: Task["status"]) => {
    setData((current) => ({ ...current, tasks: current.tasks.map((task) => task.databaseId === databaseId ? { ...task, status } : task) }));
    try { await apiRequest(`/tasks/${databaseId}/status`, { method: "PATCH", body: JSON.stringify({ status: statusValue[status] }) }); }
    catch (reason) { await refresh(); throw reason; }
  }, createTask: async (task: NewTask) => {
    const created = await apiRequest<Task>("/tasks", { method: "POST", body: JSON.stringify({ projectId: Number(task.projectId), title: task.title, description: task.description, instructions: task.instructions, deadline: task.deadline, assignedToId: Number(task.assigneeId), priority: priorityValue[task.priority], status: statusValue[task.status] }) });
    setData((current) => ({ ...current, tasks: [...current.tasks, created] }));
  } }), [data, loading, error, refresh]);
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
