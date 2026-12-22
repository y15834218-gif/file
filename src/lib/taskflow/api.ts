import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";
import {
  profileSchema,
  projectWriteSchema,
  reorderSchema,
  taskWriteSchema,
} from "@/lib/taskflow/schemas";
import type {
  ActivityItem,
  BoardData,
  DashboardData,
  Profile,
  Project,
  ProjectColor,
  ProjectSummary,
  Stats,
  Task,
  TaskPriority,
  TaskStatus,
} from "@/lib/taskflow/types";
import { PROJECT_COLORS, TASK_PRIORITIES, TASK_STATUSES } from "@/lib/taskflow/types";

type Sql = Awaited<ReturnType<typeof import("@/lib/db").getSql>>;

async function sql(): Promise<Sql> {
  const { getSql } = await import("@/lib/db");
  return getSql();
}

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new Error(result.error.issues[0]?.message ?? "Invalid input");
  }
  return result.data;
}

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date().toISOString();
}

function dateOnly(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value === "string") return value.slice(0, 10);
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return null;
}

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function asStatus(value: string): TaskStatus {
  return TASK_STATUSES.includes(value as TaskStatus) ? (value as TaskStatus) : "todo";
}

function asPriority(value: string): TaskPriority {
  return TASK_PRIORITIES.includes(value as TaskPriority) ? (value as TaskPriority) : "medium";
}

function asColor(value: string): ProjectColor {
  return PROJECT_COLORS.includes(value as ProjectColor) ? (value as ProjectColor) : "pine";
}

type ProjectRow = {
  id: string;
  name: string;
  description: string;
  color: string;
  created_at: unknown;
  updated_at: unknown;
  task_count?: unknown;
  done_count?: unknown;
};

type TaskRow = {
  id: string;
  project_id: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  due_date: unknown;
  position: unknown;
  created_at: unknown;
  updated_at: unknown;
};

function mapProject(row: ProjectRow): Project {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    color: asColor(row.color),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

function mapSummary(row: ProjectRow): ProjectSummary {
  return {
    ...mapProject(row),
    taskCount: num(row.task_count),
    doneCount: num(row.done_count),
  };
}

function mapTask(row: TaskRow): Task {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    description: row.description,
    status: asStatus(row.status),
    priority: asPriority(row.priority),
    dueDate: dateOnly(row.due_date),
    position: num(row.position),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

async function logActivity(
  db: Sql,
  userId: string,
  projectId: string | null,
  kind: string,
  message: string,
) {
  await db`
    insert into activity (id, user_id, project_id, kind, message)
    values (${crypto.randomUUID()}, ${userId}, ${projectId}, ${kind}, ${message})
  `;
}

async function touchProject(db: Sql, userId: string, projectId: string) {
  await db`
    update projects set updated_at = now()
    where id = ${projectId} and user_id = ${userId}
  `;
}

const STATUS_WORD: Record<TaskStatus, string> = {
  todo: "To do",
  doing: "In progress",
  done: "Done",
};

export const getDashboard = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<DashboardData> => {
    const db = await sql();
    const userId = context.userId;
    const [projectRows, activityRows, statRows] = await Promise.all([
      db<ProjectRow>`
        select
          p.id, p.name, p.description, p.color, p.created_at, p.updated_at,
          count(t.id)::int as task_count,
          count(t.id) filter (where t.status = 'done')::int as done_count
        from projects p
        left join tasks t on t.project_id = p.id and t.user_id = p.user_id
        where p.user_id = ${userId}
        group by p.id, p.name, p.description, p.color, p.created_at, p.updated_at
        order by p.updated_at desc
      `,
      db<{ id: string; project_id: string | null; kind: string; message: string; created_at: unknown }>`
        select id, project_id, kind, message, created_at
        from activity
        where user_id = ${userId}
        order by created_at desc
        limit 8
      `,
      db<{ open_tasks: unknown; done_tasks: unknown; due_soon: unknown }>`
        select
          count(*) filter (where status <> 'done')::int as open_tasks,
          count(*) filter (where status = 'done')::int as done_tasks,
          count(*) filter (
            where status <> 'done'
              and due_date is not null
              and due_date <= current_date + 3
          )::int as due_soon
        from tasks
        where user_id = ${userId}
      `,
    ]);
    const stats: Stats = {
      projects: projectRows.length,
      openTasks: num(statRows[0]?.open_tasks),
      doneTasks: num(statRows[0]?.done_tasks),
      dueSoon: num(statRows[0]?.due_soon),
    };
    const activity: ActivityItem[] = activityRows.map((row) => ({
      id: row.id,
      projectId: row.project_id,
      kind: row.kind,
      message: row.message,
      createdAt: iso(row.created_at),
    }));
    return { projects: projectRows.map(mapSummary), activity, stats };
  });

export const createProject = createServerFn({ method: "POST" })
  .validator((input: unknown) => parse(projectWriteSchema, input))
  .middleware([authMiddleware])
  .handler(async ({ context, data }): Promise<Project> => {
    const db = await sql();
    const id = crypto.randomUUID();
    const rows = await db<ProjectRow>`
      insert into projects (id, user_id, name, description, color)
      values (${id}, ${context.userId}, ${data.name}, ${data.description}, ${data.color})
      returning id, name, description, color, created_at, updated_at
    `;
    const project = mapProject(rows[0]);
    await logActivity(db, context.userId, project.id, "created_project", `Created ${project.name}`);
    return project;
  });

export const updateProject = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    parse(projectWriteSchema.extend({ id: z.string().min(1) }), input),
  )
  .middleware([authMiddleware])
  .handler(async ({ context, data }): Promise<Project> => {
    const db = await sql();
    const rows = await db<ProjectRow>`
      update projects
      set name = ${data.name},
          description = ${data.description},
          color = ${data.color},
          updated_at = now()
      where id = ${data.id} and user_id = ${context.userId}
      returning id, name, description, color, created_at, updated_at
    `;
    if (!rows[0]) throw new Error("Project not found");
    const project = mapProject(rows[0]);
    await logActivity(db, context.userId, project.id, "updated_project", `Updated ${project.name}`);
    return project;
  });

export const deleteProject = createServerFn({ method: "POST" })
  .validator((input: unknown) => parse(z.object({ id: z.string().min(1) }), input))
  .middleware([authMiddleware])
  .handler(async ({ context, data }): Promise<{ id: string }> => {
    const db = await sql();
    const existing = await db<{ name: string }>`
      select name from projects where id = ${data.id} and user_id = ${context.userId}
    `;
    if (!existing[0]) throw new Error("Project not found");
    await logActivity(db, context.userId, data.id, "deleted_project", `Deleted ${existing[0].name}`);
    await db`delete from projects where id = ${data.id} and user_id = ${context.userId}`;
    return { id: data.id };
  });

export const seedSample = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ projectId: string }> => {
    const db = await sql();
    const userId = context.userId;
    const projectId = crypto.randomUUID();
    await db`
      insert into projects (id, user_id, name, description, color)
      values (
        ${projectId},
        ${userId},
        ${"Studio case study"},
        ${"A sample board so the line is easy to feel. Delete it whenever you want."},
        ${"pine"}
      )
    `;
    const samples: Array<{ title: string; status: TaskStatus; priority: TaskPriority; due: string | null }> = [
      { title: "Write the case study opener", status: "todo", priority: "high", due: null },
      { title: "Collect two peer notes", status: "todo", priority: "medium", due: null },
      { title: "Capture the board in motion", status: "doing", priority: "medium", due: null },
      { title: "Tighten the landing type", status: "doing", priority: "low", due: null },
      { title: "Publish the public story", status: "done", priority: "high", due: null },
    ];
    for (let i = 0; i < samples.length; i += 1) {
      const sample = samples[i];
      await db`
        insert into tasks (id, user_id, project_id, title, description, status, priority, due_date, position)
        values (
          ${crypto.randomUUID()},
          ${userId},
          ${projectId},
          ${sample.title},
          ${""},
          ${sample.status},
          ${sample.priority},
          ${sample.due},
          ${i}
        )
      `;
    }
    await logActivity(db, userId, projectId, "created_project", "Created Studio case study");
    return { projectId };
  });

export const getBoard = createServerFn({ method: "GET" })
  .validator((input: unknown) => parse(z.string().min(1), input))
  .middleware([authMiddleware])
  .handler(async ({ context, data: projectId }): Promise<BoardData | null> => {
    const db = await sql();
    const projects = await db<ProjectRow>`
      select id, name, description, color, created_at, updated_at
      from projects
      where id = ${projectId} and user_id = ${context.userId}
    `;
    if (!projects[0]) return null;
    const tasks = await db<TaskRow>`
      select id, project_id, title, description, status, priority, due_date, position, created_at, updated_at
      from tasks
      where project_id = ${projectId} and user_id = ${context.userId}
      order by position asc, created_at asc
    `;
    return { project: mapProject(projects[0]), tasks: tasks.map(mapTask) };
  });

async function nextPosition(db: Sql, userId: string, projectId: string, status: TaskStatus) {
  const rows = await db<{ next: unknown }>`
    select coalesce(max(position), -1) + 1 as next
    from tasks
    where user_id = ${userId} and project_id = ${projectId} and status = ${status}
  `;
  return num(rows[0]?.next);
}

export const createTask = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    parse(taskWriteSchema.extend({ projectId: z.string().min(1) }), input),
  )
  .middleware([authMiddleware])
  .handler(async ({ context, data }): Promise<Task> => {
    const db = await sql();
    const owned = await db<{ id: string }>`
      select id from projects where id = ${data.projectId} and user_id = ${context.userId}
    `;
    if (!owned[0]) throw new Error("Project not found");
    const position = await nextPosition(db, context.userId, data.projectId, data.status);
    const due = data.dueDate === "" ? null : data.dueDate;
    const rows = await db<TaskRow>`
      insert into tasks (
        id, user_id, project_id, title, description, status, priority, due_date, position
      )
      values (
        ${crypto.randomUUID()},
        ${context.userId},
        ${data.projectId},
        ${data.title},
        ${data.description},
        ${data.status},
        ${data.priority},
        ${due},
        ${position}
      )
      returning id, project_id, title, description, status, priority, due_date, position, created_at, updated_at
    `;
    await touchProject(db, context.userId, data.projectId);
    await logActivity(db, context.userId, data.projectId, "created_task", `Added ${data.title}`);
    return mapTask(rows[0]);
  });

export const updateTask = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    parse(taskWriteSchema.extend({ id: z.string().min(1), projectId: z.string().min(1) }), input),
  )
  .middleware([authMiddleware])
  .handler(async ({ context, data }): Promise<Task> => {
    const db = await sql();
    const current = await db<{ status: string }>`
      select status from tasks
      where id = ${data.id} and project_id = ${data.projectId} and user_id = ${context.userId}
    `;
    if (!current[0]) throw new Error("Task not found");
    const statusChanged = current[0].status !== data.status;
    const position = statusChanged
      ? await nextPosition(db, context.userId, data.projectId, data.status)
      : null;
    const due = data.dueDate === "" ? null : data.dueDate;
    const rows = statusChanged
      ? await db<TaskRow>`
          update tasks
          set title = ${data.title},
              description = ${data.description},
              status = ${data.status},
              priority = ${data.priority},
              due_date = ${due},
              position = ${position},
              updated_at = now()
          where id = ${data.id} and project_id = ${data.projectId} and user_id = ${context.userId}
          returning id, project_id, title, description, status, priority, due_date, position, created_at, updated_at
        `
      : await db<TaskRow>`
          update tasks
          set title = ${data.title},
              description = ${data.description},
              status = ${data.status},
              priority = ${data.priority},
              due_date = ${due},
              updated_at = now()
          where id = ${data.id} and project_id = ${data.projectId} and user_id = ${context.userId}
          returning id, project_id, title, description, status, priority, due_date, position, created_at, updated_at
        `;
    if (!rows[0]) throw new Error("Task not found");
    await touchProject(db, context.userId, data.projectId);
    const verb = statusChanged ? `Moved ${data.title} to ${STATUS_WORD[data.status]}` : `Updated ${data.title}`;
    await logActivity(db, context.userId, data.projectId, statusChanged ? "moved_task" : "updated_task", verb);
    return mapTask(rows[0]);
  });

export const deleteTask = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    parse(z.object({ id: z.string().min(1), projectId: z.string().min(1) }), input),
  )
  .middleware([authMiddleware])
  .handler(async ({ context, data }): Promise<{ id: string }> => {
    const db = await sql();
    const rows = await db<{ title: string }>`
      delete from tasks
      where id = ${data.id} and project_id = ${data.projectId} and user_id = ${context.userId}
      returning title
    `;
    if (!rows[0]) throw new Error("Task not found");
    await touchProject(db, context.userId, data.projectId);
    await logActivity(db, context.userId, data.projectId, "deleted_task", `Removed ${rows[0].title}`);
    return { id: data.id };
  });

export const reorderTasks = createServerFn({ method: "POST" })
  .validator((input: unknown) => parse(reorderSchema, input))
  .middleware([authMiddleware])
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const db = await sql();
    if (!data.orderedIds.includes(data.taskId)) throw new Error("Task is missing from the column");
    const owned = await db<{ id: string }>`
      select id from projects where id = ${data.projectId} and user_id = ${context.userId}
    `;
    if (!owned[0]) throw new Error("Project not found");
    const before = await db<{ status: string; title: string }>`
      select status, title from tasks
      where id = ${data.taskId} and project_id = ${data.projectId} and user_id = ${context.userId}
    `;
    if (!before[0]) throw new Error("Task not found");
    for (let index = 0; index < data.orderedIds.length; index += 1) {
      const id = data.orderedIds[index];
      if (id === data.taskId) {
        const updated = await db<{ id: string }>`
          update tasks
          set status = ${data.status}, position = ${index}, updated_at = now()
          where id = ${id} and project_id = ${data.projectId} and user_id = ${context.userId}
          returning id
        `;
        if (!updated[0]) throw new Error("Task not found");
      } else {
        await db`
          update tasks
          set position = ${index}
          where id = ${id}
            and project_id = ${data.projectId}
            and user_id = ${context.userId}
            and status = ${data.status}
        `;
      }
    }
    await touchProject(db, context.userId, data.projectId);
    if (before[0].status !== data.status) {
      await logActivity(
        db,
        context.userId,
        data.projectId,
        "moved_task",
        `Moved ${before[0].title} to ${STATUS_WORD[data.status]}`,
      );
    }
    return { ok: true };
  });

export const getProfile = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ profile: Profile; stats: Stats }> => {
    const db = await sql();
    const userId = context.userId;
    const [profileRows, statRows, projectRows] = await Promise.all([
      db<{ display_name: string; role_title: string; bio: string }>`
        select display_name, role_title, bio from profiles where user_id = ${userId}
      `,
      db<{ open_tasks: unknown; done_tasks: unknown; due_soon: unknown }>`
        select
          count(*) filter (where status <> 'done')::int as open_tasks,
          count(*) filter (where status = 'done')::int as done_tasks,
          count(*) filter (
            where status <> 'done'
              and due_date is not null
              and due_date <= current_date + 3
          )::int as due_soon
        from tasks
        where user_id = ${userId}
      `,
      db<{ n: unknown }>`select count(*)::int as n from projects where user_id = ${userId}`,
    ]);
    const row = profileRows[0];
    return {
      profile: {
        displayName: row?.display_name ?? "",
        roleTitle: row?.role_title ?? "",
        bio: row?.bio ?? "",
      },
      stats: {
        projects: num(projectRows[0]?.n),
        openTasks: num(statRows[0]?.open_tasks),
        doneTasks: num(statRows[0]?.done_tasks),
        dueSoon: num(statRows[0]?.due_soon),
      },
    };
  });

export const saveProfile = createServerFn({ method: "POST" })
  .validator((input: unknown) => parse(profileSchema, input))
  .middleware([authMiddleware])
  .handler(async ({ context, data }): Promise<Profile> => {
    const db = await sql();
    const rows = await db<{ display_name: string; role_title: string; bio: string }>`
      insert into profiles (user_id, display_name, role_title, bio, updated_at)
      values (${context.userId}, ${data.displayName}, ${data.roleTitle}, ${data.bio}, now())
      on conflict (user_id) do update
      set display_name = excluded.display_name,
          role_title = excluded.role_title,
          bio = excluded.bio,
          updated_at = now()
      returning display_name, role_title, bio
    `;
    return {
      displayName: rows[0].display_name,
      roleTitle: rows[0].role_title,
      bio: rows[0].bio,
    };
  });
