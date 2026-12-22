import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { TaskDialog } from "@/components/task-dialog";
import { reorderTasks } from "@/lib/taskflow/api";
import { cn } from "@/lib/cn";
import {
  PRIORITY_LABEL,
  STATUS_LABEL,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from "@/lib/taskflow/types";

function todayIso() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function formatDue(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en", { month: "short", day: "numeric" });
}

function columnId(status: TaskStatus) {
  return `column:${status}`;
}

function statusFromId(id: string, tasks: Task[]): TaskStatus | null {
  if (id.startsWith("column:")) {
    const status = id.slice(7);
    return TASK_STATUSES.includes(status as TaskStatus) ? (status as TaskStatus) : null;
  }
  return tasks.find((task) => task.id === id)?.status ?? null;
}

export function KanbanBoard({
  projectId,
  tasks,
  onTasks,
  onReload,
}: {
  projectId: string;
  tasks: Task[];
  onTasks: (tasks: Task[]) => void;
  onReload: () => void;
}) {
  const [query, setQuery] = useState("");
  const [priority, setPriority] = useState<TaskPriority | "all">("all");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ open: boolean; task: Task | null; status: TaskStatus }>({
    open: false,
    task: null,
    status: "todo",
  });

  const filtering = query.trim() !== "" || priority !== "all";
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return tasks.filter((task) => {
      if (priority !== "all" && task.priority !== priority) return false;
      if (!needle) return true;
      return (
        task.title.toLowerCase().includes(needle) ||
        task.description.toLowerCase().includes(needle)
      );
    });
  }, [tasks, query, priority]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
  );

  const activeTask = tasks.find((task) => task.id === activeId) ?? null;

  const onDragStart = (event: DragStartEvent) => {
    if (filtering) return;
    setActiveId(String(event.active.id));
  };

  const onDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    if (filtering) return;
    const overId = event.over ? String(event.over.id) : null;
    if (!overId) return;
    const from = tasks.find((task) => task.id === String(event.active.id));
    const toStatus = statusFromId(overId, tasks);
    if (!from || !toStatus) return;

    const destination = tasks
      .filter((task) => task.status === toStatus && task.id !== from.id)
      .sort((a, b) => a.position - b.position);
    let index = destination.length;
    if (!overId.startsWith("column:")) {
      const overIndex = destination.findIndex((task) => task.id === overId);
      if (overIndex >= 0) index = overIndex;
    }
    const nextColumn = [
      ...destination.slice(0, index),
      { ...from, status: toStatus },
      ...destination.slice(index),
    ];
    const orderedIds = nextColumn.map((task) => task.id);
    const positionById = new Map(orderedIds.map((id, position) => [id, position]));
    const optimistic = tasks.map((task) => {
      if (task.id === from.id) {
        return { ...task, status: toStatus, position: positionById.get(task.id) ?? index };
      }
      if (task.status === toStatus && positionById.has(task.id)) {
        return { ...task, position: positionById.get(task.id) ?? task.position };
      }
      return task;
    });
    const unchanged =
      from.status === toStatus &&
      tasks
        .filter((task) => task.status === toStatus)
        .sort((a, b) => a.position - b.position)
        .map((task) => task.id)
        .join() === orderedIds.join();
    if (unchanged) return;
    onTasks(optimistic);
    void reorderTasks({
      data: { projectId, taskId: from.id, status: toStatus, orderedIds },
    }).catch((error: unknown) => {
      toast.error(error instanceof Error ? error.message : "Could not move that task");
      onReload();
    });
  };

  const upsert = (task: Task) => {
    const exists = tasks.some((item) => item.id === task.id);
    onTasks(exists ? tasks.map((item) => (item.id === task.id ? task : item)) : [...tasks, task]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="sr-only" htmlFor="task-search">
          Search tasks
        </label>
        <input
          id="task-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search tasks"
          className="h-11 w-full rounded-full border border-line bg-surface px-4 text-sm sm:max-w-xs"
        />
        <label className="sr-only" htmlFor="priority-filter">
          Filter by priority
        </label>
        <select
          id="priority-filter"
          value={priority}
          onChange={(event) => setPriority(event.target.value as TaskPriority | "all")}
          className="h-11 rounded-full border border-line bg-surface px-4 text-sm"
        >
          <option value="all">All priorities</option>
          {TASK_PRIORITIES.map((option) => (
            <option key={option} value={option}>
              {PRIORITY_LABEL[option]}
            </option>
          ))}
        </select>
        {filtering ? (
          <p className="text-sm text-muted">Drag is paused while a filter is on.</p>
        ) : null}
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <div className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory">
          {TASK_STATUSES.map((status) => {
            const columnTasks = visible
              .filter((task) => task.status === status)
              .sort((a, b) => a.position - b.position);
            return (
              <Column
                key={status}
                status={status}
                tasks={columnTasks}
                filtering={filtering}
                onAdd={() => setDialog({ open: true, task: null, status })}
                onEdit={(task) => setDialog({ open: true, task, status: task.status })}
              />
            );
          })}
        </div>
        <DragOverlay>
          {activeTask ? <TaskCard task={activeTask} overlay /> : null}
        </DragOverlay>
      </DndContext>

      {tasks.length > 0 && visible.length === 0 ? (
        <p className="text-sm text-muted">No tasks match that search.</p>
      ) : null}

      <TaskDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog((current) => ({ ...current, open }))}
        projectId={projectId}
        task={dialog.task}
        defaultStatus={dialog.status}
        onSaved={upsert}
        onDeleted={(id) => onTasks(tasks.filter((task) => task.id !== id))}
      />
    </div>
  );
}

function Column({
  status,
  tasks,
  filtering,
  onAdd,
  onEdit,
}: {
  status: TaskStatus;
  tasks: Task[];
  filtering: boolean;
  onAdd: () => void;
  onEdit: (task: Task) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: columnId(status), disabled: filtering });
  return (
    <section
      className={cn(
        "flex w-[min(100%,20rem)] shrink-0 snap-start flex-col rounded-3xl bg-bg-2 p-2 sm:w-auto sm:min-w-72 sm:flex-1",
        isOver && "ring-2 ring-pine",
      )}
      aria-label={STATUS_LABEL[status]}
    >
      <header className="flex items-center justify-between px-2 py-2">
        <h2 className="text-sm font-medium">
          {STATUS_LABEL[status]}
          <span className="ml-2 tabular-nums text-muted">{tasks.length}</span>
        </h2>
        <button
          type="button"
          onClick={onAdd}
          className="grid size-11 place-items-center rounded-full text-muted hover:bg-surface hover:text-fg"
          aria-label={`Add a task to ${STATUS_LABEL[status]}`}
        >
          <Plus className="size-4" />
        </button>
      </header>
      <div ref={setNodeRef} className="flex min-h-40 flex-1 flex-col gap-2">
        <SortableContext items={tasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <SortableTask key={task.id} task={task} disabled={filtering} onEdit={() => onEdit(task)} />
          ))}
        </SortableContext>
        {tasks.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-muted">Nothing here yet.</p>
        ) : null}
      </div>
    </section>
  );
}

function SortableTask({
  task,
  disabled,
  onEdit,
}: {
  task: Task;
  disabled: boolean;
  onEdit: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };
  return (
    <div ref={setNodeRef} style={style} className={cn(isDragging && "opacity-40")}>
      <TaskCard
        task={task}
        onEdit={onEdit}
        handleProps={{ ...attributes, ...listeners }}
        dragDisabled={disabled}
      />
    </div>
  );
}

function TaskCard({
  task,
  onEdit,
  handleProps,
  dragDisabled,
  overlay,
}: {
  task: Task;
  onEdit?: () => void;
  handleProps?: Record<string, unknown>;
  dragDisabled?: boolean;
  overlay?: boolean;
}) {
  const overdue = Boolean(task.dueDate && task.status !== "done" && task.dueDate < todayIso());
  return (
    <article
      className={cn(
        "lift rounded-2xl bg-surface p-3",
        overlay && "shadow-pop rotate-1",
      )}
    >
      <div className="flex items-start gap-1">
        <button
          type="button"
          className="grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-bg-2 disabled:opacity-40"
          aria-label={`Drag ${task.title}`}
          disabled={dragDisabled}
          {...handleProps}
        >
          <GripVertical className="size-4" />
        </button>
        <button type="button" onClick={onEdit} className="min-w-0 flex-1 py-2 text-left">
          <p className="text-sm font-medium leading-snug">{task.title}</p>
          {task.description ? (
            <p className="mt-1 line-clamp-2 text-sm text-muted">{task.description}</p>
          ) : null}
          <p className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span
              className={cn(
                "rounded-full px-2 py-0.5",
                task.priority === "high" && "bg-clay-soft text-clay",
                task.priority === "medium" && "bg-pine-soft text-pine",
                task.priority === "low" && "bg-bg-2 text-muted",
              )}
            >
              {PRIORITY_LABEL[task.priority]}
            </span>
            {task.dueDate ? (
              <span className={cn("tabular-nums", overdue ? "text-clay" : "text-muted")}>
                {overdue ? "Due " : ""}
                {formatDue(task.dueDate)}
              </span>
            ) : null}
          </p>
        </button>
      </div>
    </article>
  );
}
