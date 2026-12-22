-- TaskFlow: projects, tasks, activity, and profiles. user_id is text to match Better Auth.

create table if not exists projects (
  id text primary key,
  user_id text not null,
  name text not null,
  description text not null default '',
  color text not null default 'pine',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_user_updated_idx on projects (user_id, updated_at desc);

create table if not exists tasks (
  id text primary key,
  user_id text not null,
  project_id text not null references projects (id) on delete cascade,
  title text not null,
  description text not null default '',
  status text not null default 'todo',
  priority text not null default 'medium',
  due_date date,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tasks_status_chk check (status in ('todo', 'doing', 'done')),
  constraint tasks_priority_chk check (priority in ('low', 'medium', 'high'))
);

create index if not exists tasks_board_idx on tasks (user_id, project_id, status, position);

create table if not exists activity (
  id text primary key,
  user_id text not null,
  project_id text,
  kind text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create index if not exists activity_user_created_idx on activity (user_id, created_at desc);

create table if not exists profiles (
  user_id text primary key,
  display_name text not null default '',
  role_title text not null default '',
  bio text not null default '',
  updated_at timestamptz not null default now()
);
