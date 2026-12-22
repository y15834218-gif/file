import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { KanbanBoard } from "@/components/kanban-board";
import { ProjectDialog } from "@/components/project-dialog";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { deleteProject, getBoard } from "@/lib/taskflow/api";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import type { BoardData, Task } from "@/lib/taskflow/types";

export const Route = createFileRoute("/app/projects/$projectId")({
  head: () => ({ meta: [{ title: "Board · TaskFlow" }] }),
  component: ProjectPage,
});

function ProjectPage() {
  const { projectId } = Route.useParams();
  const { user } = useCurrentUserState();
  const navigate = useNavigate();
  const [board, setBoard] = useState<BoardData | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    getBoard({ data: projectId })
      .then((next) => {
        if (!next) {
          setBoard(null);
          setMissing(true);
        } else {
          setBoard(next);
          setMissing(false);
        }
        setLoading(false);
      })
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : "Could not load this board");
        setLoading(false);
      });
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, projectId]);

  if (loading) return <div className="h-80 animate-pulse rounded-[1.75rem] bg-bg-2" />;
  if (error) {
    return (
      <div>
        <p className="text-sm">{error}</p>
        <Button className="mt-3" variant="secondary" onClick={load}>
          Try again
        </Button>
      </div>
    );
  }
  if (missing || !board) {
    return (
      <div className="lift rounded-[1.75rem] bg-surface p-8">
        <h1 className="font-display text-3xl">This board is gone</h1>
        <p className="mt-2 text-sm text-muted">It may have been deleted, or it belongs to another account.</p>
        <Button asChild className="mt-4">
          <Link to="/app">Back to dashboard</Link>
        </Button>
      </div>
    );
  }

  const setTasks = (tasks: Task[]) => setBoard({ ...board, tasks });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/app" className="text-sm text-muted hover:text-fg">
            All projects
          </Link>
          <h1 className="font-display mt-1 text-4xl">{board.project.name}</h1>
          {board.project.description ? (
            <p className="mt-2 max-w-2xl text-sm text-muted">{board.project.description}</p>
          ) : null}
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setEditing(true)}>
            Edit
          </Button>
          <Button variant="ghost" onClick={() => setConfirmDelete(true)}>
            Delete
          </Button>
        </div>
      </div>
      <KanbanBoard
        projectId={board.project.id}
        tasks={board.tasks}
        onTasks={setTasks}
        onReload={load}
      />
      <ProjectDialog
        open={editing}
        onOpenChange={setEditing}
        project={board.project}
        onSaved={(project) => setBoard({ ...board, project })}
      />
      <Dialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this project?"
        description="The board and every task on it will be removed."
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
            Keep it
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              void deleteProject({ data: { id: board.project.id } })
                .then(() => navigate({ to: "/app" }))
                .catch((reason: unknown) => {
                  toast.error(reason instanceof Error ? reason.message : "Could not delete");
                });
            }}
          >
            Delete project
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
