import { Link, useNavigate } from "@tanstack/react-router";
import { formatDistanceToNow } from "date-fns";
import { motion, useReducedMotion } from "framer-motion";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ProjectDialog } from "@/components/project-dialog";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { deleteProject, getDashboard, seedSample } from "@/lib/taskflow/api";
import { cn } from "@/lib/cn";
import type { DashboardData, Project, ProjectColor } from "@/lib/taskflow/types";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

const BAR: Record<ProjectColor, string> = {
  pine: "bg-pine",
  clay: "bg-clay",
  ink: "bg-fg",
};

export function Dashboard() {
  const { user } = useCurrentUserState();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [removing, setRemoving] = useState<Project | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [query, setQuery] = useState("");

  const load = () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    getDashboard()
      .then((next) => {
        setData(next);
        setLoading(false);
      })
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : "Could not load your boards");
        setLoading(false);
      });
  };

  useEffect(() => {
    load();
    // Reload only when the signed-in person changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const visible = (data?.projects ?? []).filter((project) =>
    project.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const startSample = async () => {
    setSeeding(true);
    try {
      const { projectId } = await seedSample();
      await navigate({ to: "/app/projects/$projectId", params: { projectId } });
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Could not create a sample");
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-[0.16em] text-pine uppercase">Dashboard</p>
          <h1 className="font-display mt-1 text-4xl">Your boards</h1>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus className="size-4" />
          New project
        </Button>
      </div>

      {loading ? <StatSkeleton /> : null}
      {error ? (
        <div className="lift rounded-3xl bg-surface p-5">
          <p className="text-sm">{error}</p>
          <Button className="mt-3" variant="secondary" onClick={load}>
            Try again
          </Button>
        </div>
      ) : null}

      {data ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Progress">
            <Stat label="Projects" value={data.stats.projects} />
            <Stat label="Open tasks" value={data.stats.openTasks} />
            <Stat label="Finished" value={data.stats.doneTasks} />
            <Stat label="Due in 3 days" value={data.stats.dueSoon} warn={data.stats.dueSoon > 0} />
          </section>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-medium text-muted">Projects</h2>
                {data.projects.length > 0 ? (
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Filter projects"
                    aria-label="Filter projects"
                    className="h-11 w-full rounded-full border border-line bg-surface px-4 text-sm sm:w-56"
                  />
                ) : null}
              </div>
              {data.projects.length === 0 ? (
                <div className="lift rounded-[1.75rem] bg-surface px-5 py-10 text-center">
                  <h2 className="font-display text-3xl">Nothing on the line yet</h2>
                  <p className="mx-auto mt-2 max-w-md text-sm text-muted">
                    Start a blank project, or open a sample board with a few tasks already placed.
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    <Button onClick={() => setCreating(true)}>New project</Button>
                    <Button variant="secondary" onClick={() => void startSample()} disabled={seeding}>
                      {seeding ? "Setting up…" : "Open a sample board"}
                    </Button>
                  </div>
                </div>
              ) : visible.length === 0 ? (
                <p className="text-sm text-muted">No project uses that name.</p>
              ) : (
                <ul className="grid gap-3">
                  {visible.map((project) => {
                    const pct = project.taskCount === 0 ? 0 : Math.round((project.doneCount / project.taskCount) * 100);
                    return (
                      <li key={project.id} className="lift rounded-3xl bg-surface p-4">
                        <div className="flex items-start gap-3">
                          <span className={cn("mt-1 h-10 w-1.5 shrink-0 rounded-full", BAR[project.color])} />
                          <div className="min-w-0 flex-1">
                            <Link
                              to="/app/projects/$projectId"
                              params={{ projectId: project.id }}
                              className="font-display text-2xl leading-tight hover:text-pine"
                            >
                              {project.name}
                            </Link>
                            {project.description ? (
                              <p className="mt-1 line-clamp-2 text-sm text-muted">{project.description}</p>
                            ) : null}
                            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-bg-2">
                              <motion.div
                                className="h-full rounded-full bg-pine"
                                initial={false}
                                animate={{ width: `${pct}%` }}
                                transition={{ duration: reduce ? 0 : 0.45, ease: "easeOut" }}
                              />
                            </div>
                            <p className="mt-2 text-xs text-muted tabular-nums">
                              {project.doneCount} of {project.taskCount} done · {pct}%
                            </p>
                          </div>
                          <div className="flex shrink-0">
                            <button
                              type="button"
                              className="grid size-11 place-items-center rounded-full text-muted hover:bg-bg-2 hover:text-fg"
                              aria-label={`Edit ${project.name}`}
                              onClick={() => setEditing(project)}
                            >
                              <Pencil className="size-4" />
                            </button>
                            <button
                              type="button"
                              className="grid size-11 place-items-center rounded-full text-muted hover:bg-clay-soft hover:text-clay"
                              aria-label={`Delete ${project.name}`}
                              onClick={() => setRemoving(project)}
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <aside>
              <h2 className="text-sm font-medium text-muted">Recent activity</h2>
              {data.activity.length === 0 ? (
                <p className="mt-3 text-sm text-muted">Moves and edits will show up here.</p>
              ) : (
                <ol className="mt-3 space-y-3">
                  {data.activity.map((item) => (
                    <li key={item.id} className="border-l border-line pl-3">
                      <p className="text-sm">{item.message}</p>
                      <p className="text-xs text-muted">
                        {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </aside>
          </div>
        </>
      ) : null}

      <ProjectDialog
        open={creating || Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) {
            setCreating(false);
            setEditing(null);
          }
        }}
        project={editing}
        onSaved={() => load()}
      />

      <Dialog
        open={Boolean(removing)}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title="Delete this project?"
        description={removing ? `${removing.name} and its tasks will be removed.` : undefined}
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setRemoving(null)}>
            Keep it
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              if (!removing) return;
              const target = removing;
              setRemoving(null);
              void deleteProject({ data: { id: target.id } })
                .then(() => {
                  toast.success("Project deleted");
                  load();
                })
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

function Stat({ label, value, warn }: { label: string; value: number; warn?: boolean }) {
  return (
    <div className="lift rounded-3xl bg-surface px-4 py-4">
      <p className="text-xs text-muted">{label}</p>
      <p className={cn("mt-1 font-display text-4xl tabular-nums", warn && "text-clay")}>{value}</p>
    </div>
  );
}

function StatSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="h-24 animate-pulse rounded-3xl bg-bg-2" />
      ))}
    </div>
  );
}
