import { readFile } from "node:fs/promises";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { api, currentUserId } from "./api.js";

type Project = { id: string; name: string; description: string; status: string; progress: number; managerName: string; start: string; end: string; tasks: number };
type Task = { id: string; databaseId: number; projectId: string; title: string; description: string; instructions: string; project: string; status: string; priority: string; assigneeId: string | null; name: string; deadline: string; duration: string };
type Bootstrap = { projects: Project[]; tasks: Task[] };

const statusLabel = { TODO: "Za opraviti", IN_PROGRESS: "V teku", DONE: "Opravljeno" } as const;
const status = z.enum(["TODO", "IN_PROGRESS", "DONE"]);

function text(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

function error(reason: unknown) {
  return { isError: true, content: [{ type: "text" as const, text: reason instanceof Error ? reason.message : String(reason) }] };
}

function taskView(task: Task) {
  return {
    taskId: task.databaseId,
    code: task.id,
    title: task.title,
    projectId: Number(task.projectId),
    project: task.project,
    status: task.status,
    priority: task.priority,
    deadline: task.deadline,
    assignee: task.name,
    description: task.description,
    instructions: task.instructions,
  };
}

const server = new McpServer({ name: "workit", version: "1.0.0" });

server.registerTool(
  "list_projects",
  {
    title: "List projects",
    description: "Read the workIT projects the agent account can see (projects it is a member of): id, name, status, progress (share of finished tasks in %), manager, dates and number of tasks. Use the id as projectId in list_tasks.",
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async () => {
    try {
      const { projects } = await api<Bootstrap>("/bootstrap");
      return text(projects.map((project) => ({ id: Number(project.id), name: project.name, status: project.status, progress: project.progress, manager: project.managerName, start: project.start, end: project.end, tasks: project.tasks })));
    } catch (reason) {
      return error(reason);
    }
  },
);

server.registerTool(
  "list_tasks",
  {
    title: "List tasks",
    description: "Read the workIT tasks the agent account can see, with status, priority, deadline, assignee, description and work instructions. Optional filters: projectId (from list_projects), status, onlyMine (only tasks assigned to the agent account). taskId in the result is the id for update_task_status.",
    inputSchema: {
      projectId: z.number().int().positive().optional().describe("Project id from list_projects"),
      status: status.optional().describe("Only tasks with this status: TODO = Za opraviti, IN_PROGRESS = V teku, DONE = Opravljeno"),
      onlyMine: z.boolean().default(false).describe("true = only tasks assigned to the agent account"),
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ projectId, status: wanted, onlyMine }) => {
    try {
      const { projects, tasks } = await api<Bootstrap>("/bootstrap");
      if (projectId !== undefined && !projects.some((project) => project.id === String(projectId))) {
        return error(new Error(`Project ${projectId} does not exist or the agent account is not its member. Call list_projects for valid ids.`));
      }
      const userId = onlyMine ? await currentUserId() : undefined;
      return text(
        tasks
          .filter((task) => projectId === undefined || task.projectId === String(projectId))
          .filter((task) => !wanted || task.status === statusLabel[wanted])
          .filter((task) => !userId || task.assigneeId === userId)
          .map(taskView),
      );
    } catch (reason) {
      return error(reason);
    }
  },
);

server.registerTool(
  "update_task_status",
  {
    title: "Update task status",
    description: "Write: move a workIT task to another Kanban column by saving its new status (TODO = Za opraviti, IN_PROGRESS = V teku, DONE = Opravljeno). Only tasks assigned to the agent account can be changed; the backend rejects others. Returns the updated task.",
    inputSchema: {
      taskId: z.number().int().positive().describe("taskId of the task from list_tasks"),
      status: status.describe("New status"),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  async ({ taskId, status: next }) => {
    try {
      const task = await api<Task>(`/tasks/${taskId}/status`, { method: "PATCH", body: JSON.stringify({ status: next }) });
      return text(taskView(task));
    } catch (reason) {
      return error(reason);
    }
  },
);

server.registerResource(
  "data-model",
  "workit://data-model",
  {
    title: "workIT data model",
    description: "Entities, relations, statuses, labels and permission rules of workIT. Read it before using the workIT tools.",
    mimeType: "text/markdown",
  },
  async (uri) => ({
    contents: [{ uri: uri.href, mimeType: "text/markdown", text: await readFile(new URL("../data-model.md", import.meta.url), "utf8") }],
  }),
);

if (!process.env.WORKIT_EMAIL || !process.env.WORKIT_PASSWORD) {
  console.error("Set WORKIT_EMAIL and WORKIT_PASSWORD (the agent account) and optionally WORKIT_API_URL.");
  process.exit(1);
}

await server.connect(new StdioServerTransport());
