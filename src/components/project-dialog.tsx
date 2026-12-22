import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createProject, updateProject } from "@/lib/taskflow/api";
import { fieldErrors, projectWriteSchema } from "@/lib/taskflow/schemas";
import { COLOR_LABEL, PROJECT_COLORS, type Project, type ProjectColor } from "@/lib/taskflow/types";
import { cn } from "@/lib/cn";

const SWATCH: Record<ProjectColor, string> = {
  pine: "bg-pine",
  clay: "bg-clay",
  ink: "bg-fg",
};

export function ProjectDialog({
  open,
  onOpenChange,
  project,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project?: Project | null;
  onSaved: (project: Project) => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={project ? "Edit project" : "New project"}
      description="A project is a board. Tasks live on its line."
    >
      {open ? (
        <ProjectForm
          project={project}
          onCancel={() => onOpenChange(false)}
          onSaved={(next) => {
            onSaved(next);
            onOpenChange(false);
          }}
        />
      ) : null}
    </Dialog>
  );
}

function ProjectForm({
  project,
  onCancel,
  onSaved,
}: {
  project?: Project | null;
  onCancel: () => void;
  onSaved: (project: Project) => void;
}) {
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [color, setColor] = useState<ProjectColor>(project?.color ?? "pine");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  const submit = async () => {
    const parsed = projectWriteSchema.safeParse({ name, description, color });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const saved = project
        ? await updateProject({ data: { id: project.id, ...parsed.data } })
        : await createProject({ data: parsed.data });
      toast.success(project ? "Project updated" : "Project created");
      onSaved(saved);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the project");
    } finally {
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
        <Label htmlFor="project-name">Name</Label>
        <Input
          id="project-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Portfolio relaunch"
          autoFocus
        />
        {errors.name ? <p className="text-sm text-clay">{errors.name}</p> : null}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="project-description">Description</Label>
        <Textarea
          id="project-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="What does done look like?"
        />
        {errors.description ? <p className="text-sm text-clay">{errors.description}</p> : null}
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Accent</legend>
        <div className="flex gap-2">
          {PROJECT_COLORS.map((option) => (
            <label
              key={option}
              className={cn(
                "flex h-11 items-center gap-2 rounded-full border px-3 text-sm",
                color === option ? "border-pine bg-pine-soft" : "border-line",
              )}
            >
              <input
                type="radio"
                name="color"
                value={option}
                checked={color === option}
                onChange={() => setColor(option)}
                className="sr-only"
              />
              <span className={cn("size-3 rounded-full", SWATCH[option])} />
              {COLOR_LABEL[option]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" type="button" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : project ? "Save changes" : "Create project"}
        </Button>
      </div>
    </form>
  );
}
