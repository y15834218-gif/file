import { z } from "zod";
import { PROJECT_COLORS, TASK_PRIORITIES, TASK_STATUSES } from "@/lib/taskflow/types";

const dateField = z
  .string()
  .trim()
  .refine((value) => value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value), "Use a real date");

export const projectWriteSchema = z.object({
  name: z.string().trim().min(1, "Name the project").max(80, "Keep the name under 80 characters"),
  description: z.string().trim().max(400, "Keep the description under 400 characters"),
  color: z.enum(PROJECT_COLORS),
});

export const taskWriteSchema = z.object({
  title: z.string().trim().min(1, "Give the task a title").max(140, "Keep the title under 140 characters"),
  description: z.string().trim().max(2000, "Keep the note under 2000 characters"),
  priority: z.enum(TASK_PRIORITIES),
  status: z.enum(TASK_STATUSES),
  dueDate: dateField,
});

export const reorderSchema = z.object({
  projectId: z.string().min(1),
  taskId: z.string().min(1),
  status: z.enum(TASK_STATUSES),
  orderedIds: z.array(z.string().min(1)).min(1).max(300),
});

export const profileSchema = z.object({
  displayName: z.string().trim().max(80, "Keep the name under 80 characters"),
  roleTitle: z.string().trim().max(80, "Keep the role under 80 characters"),
  bio: z.string().trim().max(400, "Keep the bio under 400 characters"),
});

export const credentialsSchema = z.object({
  name: z.string().trim().min(1, "Add your name").max(80).optional(),
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(8, "Use at least 8 characters").max(128),
});

export type ProjectWrite = z.infer<typeof projectWriteSchema>;
export type TaskWrite = z.infer<typeof taskWriteSchema>;
export type ProfileWrite = z.infer<typeof profileSchema>;

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Check the form and try again";
}

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !out[key]) out[key] = issue.message;
  }
  return out;
}
