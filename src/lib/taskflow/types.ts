export const TASK_STATUSES = ["todo", "doing", "done"] as const;
export const TASK_PRIORITIES = ["low", "medium", "high"] as const;
export const PROJECT_COLORS = ["pine", "clay", "ink"] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export type ProjectColor = (typeof PROJECT_COLORS)[number];

export type Project = {
  id: string;
  name: string;
  description: string;
  color: ProjectColor;
  createdAt: string;
  updatedAt: string;
};

export type ProjectSummary = Project & {
  taskCount: number;
  doneCount: number;
};

export type Task = {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
};

export type ActivityItem = {
  id: string;
  projectId: string | null;
  kind: string;
  message: string;
  createdAt: string;
};

export type Profile = {
  displayName: string;
  roleTitle: string;
  bio: string;
};

export type Stats = {
  projects: number;
  openTasks: number;
  doneTasks: number;
  dueSoon: number;
};

export type DashboardData = {
  projects: ProjectSummary[];
  activity: ActivityItem[];
  stats: Stats;
};

export type BoardData = {
  project: Project;
  tasks: Task[];
};

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "To do",
  doing: "In progress",
  done: "Done",
};

export const PRIORITY_LABEL: Record<TaskPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

export const COLOR_LABEL: Record<ProjectColor, string> = {
  pine: "Pine",
  clay: "Clay",
  ink: "Ink",
};
