# workIT data model

workIT organises work in small companies: projects, tasks with instructions, a Kanban board, time tracking, a daily plan and a manager dashboard. The tools of this MCP server act as the agent account, so they see and may change only what that user may.

## Entities

| Entity | Main fields | Relations |
|---|---|---|
| User | id, name, email, role | member of projects (ProjectMember), manages projects, assigned tasks, time entries, daily to-dos |
| Project | id, name, description, status, startDate, endDate, managerId | one manager (User), members, tasks |
| ProjectMember | userId, projectId (unique pair) | links a User to a Project |
| Task | id, title, description, instructions, status, priority, deadline, projectId, assignedToId, createdById | belongs to one Project, assigned to at most one User, created by a User, has time entries |
| TimeEntry | startTime, endTime, duration (minutes), userId, taskId | time a User worked on a Task |
| DailyTodo | title, date, completed, userId, taskId?, projectId? | personal daily plan of a User |

## Values and labels

The API stores enum values and returns Slovenian labels.

| Field | Value → label |
|---|---|
| Task status | TODO → Za opraviti, IN_PROGRESS → V teku, DONE → Opravljeno |
| Task priority | LOW → Nizka, MEDIUM → Srednja, HIGH → Visoka |
| Project status | PLANNING → Načrtovanje, IN_PROGRESS → V teku, COMPLETED → Zaključeno |
| User role | EMPLOYEE → Zaposleni, PROJECT_MANAGER → Vodja projekta, COMPANY_MANAGER → Vodja podjetja |

- A task has two ids: `taskId` (database id, used by `update_task_status`) and `code` (`WIT-001`, shown in the UI).
- Project progress = share of its tasks with status DONE, in %; a project without tasks has 0 %.

## Permission rules (checked by the backend)

- An employee sees the projects they are a member of and the tasks of those projects. A project manager also sees the projects they manage; a company manager sees everything.
- Only the user a task is assigned to can change its status (all roles); an unassigned task cannot be moved.
- A task that does not exist or is not visible returns 404, a task assigned to someone else returns 403.
- The status order on the Kanban board is free: any status can change to any other.

## Kanban meaning

- TODO (Za opraviti): not started. IN_PROGRESS (V teku): being worked on. DONE (Opravljeno): finished; counts toward project progress.
