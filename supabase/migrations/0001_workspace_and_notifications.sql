-- OpenCraft core schema: workspaces, documents, tasks and notification foundations.
create extension if not exists pgcrypto;

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'My Space',
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','admin','editor','viewer')),
  joined_at timestamptz not null default now(),
  primary key (workspace_id,user_id)
);
create or replace function public.is_workspace_member(target_workspace uuid)
returns boolean
language sql stable security definer
set search_path = ''
as 'select exists(select 1 from public.workspace_members m where m.workspace_id=target_workspace and m.user_id=(select auth.uid()))';
revoke execute on function public.is_workspace_member(uuid) from public;
grant execute on function public.is_workspace_member(uuid) to authenticated;

create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  parent_id uuid references public.folders(id) on delete set null,
  name text not null,
  position numeric not null default 0,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  folder_id uuid references public.folders(id) on delete set null,
  title text not null default 'Untitled',
  icon text,
  content jsonb not null default '[]'::jsonb,
  is_favorite boolean not null default false,
  is_archived boolean not null default false,
  created_by uuid not null default auth.uid() references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists documents_workspace_updated_idx on public.documents(workspace_id,updated_at desc);
create index if not exists documents_folder_idx on public.documents(folder_id);
create table if not exists public.document_blocks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  parent_block_id uuid references public.document_blocks(id) on delete cascade,
  type text not null default 'paragraph',
  content jsonb not null default '{}'::jsonb,
  position numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists document_blocks_order_idx on public.document_blocks(document_id,position);
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  document_id uuid references public.documents(id) on delete set null,
  title text not null,
  notes text,
  due_at timestamptz,
  completed_at timestamptz,
  assigned_to uuid references auth.users(id) on delete set null,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tasks_workspace_due_idx on public.tasks(workspace_id,due_at);

-- In-app notification inbox. Push/email delivery is intentionally a later phase.
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  kind text not null check (kind in ('share','comment','mention','task_reminder','system')),
  title text not null,
  body text,
  target_type text,
  target_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_inbox_idx on public.notifications(recipient_id,created_at desc) where read_at is null;
create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  in_app_enabled boolean not null default true,
  browser_enabled boolean not null default false,
  email_enabled boolean not null default false,
  sharing_activity boolean not null default true,
  task_reminders boolean not null default true,
  product_updates boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.folders enable row level security;
alter table public.documents enable row level security;
alter table public.document_blocks enable row level security;
alter table public.tasks enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;

create policy "workspace members can view workspaces" on public.workspaces for select using (public.is_workspace_member(id));
create policy "authenticated users can create workspaces" on public.workspaces for insert with check (auth.uid()=created_by);
create policy "workspace admins can update workspaces" on public.workspaces for update using (exists(select 1 from public.workspace_members m where m.workspace_id=id and m.user_id=auth.uid() and m.role in ('owner','admin')));
create policy "members can view workspace members" on public.workspace_members for select using (public.is_workspace_member(workspace_id));
create policy "members can view folders" on public.folders for select using (public.is_workspace_member(workspace_id));
create policy "editors can manage folders" on public.folders for all using (exists(select 1 from public.workspace_members m where m.workspace_id=folders.workspace_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))) with check (exists(select 1 from public.workspace_members m where m.workspace_id=folders.workspace_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor')));
create policy "members can view documents" on public.documents for select using (public.is_workspace_member(workspace_id));
create policy "editors can manage documents" on public.documents for all using (exists(select 1 from public.workspace_members m where m.workspace_id=documents.workspace_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))) with check (exists(select 1 from public.workspace_members m where m.workspace_id=documents.workspace_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor')));
create policy "members can view blocks" on public.document_blocks for select using (exists(select 1 from public.documents d where d.id=document_id and public.is_workspace_member(d.workspace_id)));
create policy "editors can manage blocks" on public.document_blocks for all using (exists(select 1 from public.documents d join public.workspace_members m on m.workspace_id=d.workspace_id where d.id=document_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))) with check (exists(select 1 from public.documents d join public.workspace_members m on m.workspace_id=d.workspace_id where d.id=document_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor')));
create policy "members can view tasks" on public.tasks for select using (public.is_workspace_member(workspace_id));
create policy "editors can manage tasks" on public.tasks for all using (exists(select 1 from public.workspace_members m where m.workspace_id=tasks.workspace_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor'))) with check (exists(select 1 from public.workspace_members m where m.workspace_id=tasks.workspace_id and m.user_id=auth.uid() and m.role in ('owner','admin','editor')));
create policy "users can view own notifications" on public.notifications for select using (recipient_id=auth.uid());
create policy "users can update own notifications" on public.notifications for update using (recipient_id=auth.uid()) with check (recipient_id=auth.uid());
create policy "users can view own notification preferences" on public.notification_preferences for select using (user_id=auth.uid());
create policy "users can insert own notification preferences" on public.notification_preferences for insert with check (user_id=auth.uid());
create policy "users can update own notification preferences" on public.notification_preferences for update using (user_id=auth.uid()) with check (user_id=auth.uid());

-- Provisioning trigger: each new account receives a private personal workspace and preference row.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $fn$
declare new_workspace uuid;
begin
  insert into public.workspaces(name,created_by) values ('My Space',new.id) returning id into new_workspace;
  insert into public.workspace_members(workspace_id,user_id,role) values (new_workspace,new.id,'owner');
  insert into public.notification_preferences(user_id) values (new.id);
  return new;
end;
$fn$;
revoke execute on function public.handle_new_user() from public;
drop trigger if exists on_auth_user_created_opencraft on auth.users;
create trigger on_auth_user_created_opencraft after insert on auth.users for each row execute procedure public.handle_new_user();


-- Explicit Data API grants; RLS remains the row-level security boundary.
grant select, insert, update on public.workspaces to authenticated;
grant select on public.workspace_members to authenticated;
grant select, insert, update, delete on public.folders to authenticated;
grant select, insert, update, delete on public.documents to authenticated;
grant select, insert, update, delete on public.document_blocks to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, update on public.notifications to authenticated;
grant select, insert, update on public.notification_preferences to authenticated;
