import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createTask, deleteTask, updateTask } from "@/lib/taskflow/api";
import { fieldErrors, taskWriteSchema } from "@/lib/taskflow/schemas";
import {
  PRIORITY_LABEL,
  STATUS_LABEL,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from "@/lib/taskflow/types";

export function TaskDialog({
  open,
  onOpenChange,
  projectId,
  task,
  defaultStatus,
  onSaved,
  onDeleted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  task?: Task | null;
  defaultStatus: TaskStatus;
  onSaved: (task: Task) => void;
  onDeleted: (id: string) => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={task ? "Edit task" : "New task"}
      description="Priority, a due date, and where it sits on the line."
    >
      {open ? (
        <TaskForm
          projectId={projectId}
          task={task}
          defaultStatus={defaultStatus}
          onCancel={() => onOpenChange(false)}
          onSaved={(next) => {
            onSaved(next);
            onOpenChange(false);
          }}
          onDeleted={(id) => {
            onDeleted(id);
            onOpenChange(false);
          }}
        />
      ) : null}
    </Dialog>
  );
}

function TaskForm({
  projectId,
  task,
  defaultStatus,
  onCancel,
  onSaved,
  onDeleted,
}: {
  projectId: string;
  task?: Task | null;
  defaultStatus: TaskStatus;
  onCancel: () => void;
  onSaved: (task: Task) => void;
  onDeleted: (id: string) => void;
}) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? "medium");
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? defaultStatus);
  const [dueDate, setDueDate] = useState(task?.dueDate ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  const submit = async () => {
    const parsed = taskWriteSchema.safeParse({ title, description, priority, status, dueDate });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const saved = task
        ? await updateTask({ data: { id: task.id, projectId, ...parsed.data } })
        : await createTask({ data: { projectId, ...parsed.data } });
      toast.success(task ? "Task updated" : "Task added");
      onSaved(saved);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the task");
    } finally {
      setPending(false);
    }
  };

  const remove = async () => {
    if (!task) return;
    setPending(true);
    try {
      await deleteTask({ data: { id: task.id, projectId } });
      toast.success("Task removed");
      onDeleted(task.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove the task");
      setPending(false);
    }
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="task-title">Title</Label>
        <Input
          id="task-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Draft the opening paragraph"
          autoFocus
        />
        {errors.title ? <p className="text-sm text-clay">{errors.title}</p> : null}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="task-notes">Notes</Label>
        <Textarea
          id="task-notes"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Optional context"
        />
        {errors.description ? <p className="text-sm text-clay">{errors.description}</p> : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="task-status">Column</Label>
          <select
            id="task-status"
            value={status}
            onChange={(event) => setStatus(event.target.value as TaskStatus)}
            className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm"
          >
            {TASK_STATUSES.map((option) => (
              <option key={option} value={option}>
                {STATUS_LABEL[option]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="task-priority">Priority</Label>
          <select
            id="task-priority"
            value={priority}
            onChange={(event) => setPriority(event.target.value as TaskPriority)}
            className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm"
          >
            {TASK_PRIORITIES.map((option) => (
              <option key={option} value={option}>
                {PRIORITY_LABEL[option]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="task-due">Due</Label>
          <Input
            id="task-due"
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
          />
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 pt-1">
        {task ? (
          <Button variant="ghost" type="button" onClick={() => void remove()} disabled={pending}>
            Delete
          </Button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button variant="ghost" type="button" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : task ? "Save task" : "Add task"}
          </Button>
        </div>
      </div>
    </form>
  );
}
