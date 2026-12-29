
-- Keep read policies separate from editor write policies to avoid duplicate permissive SELECT checks.
drop policy if exists "workspace members can view workspaces" on public.workspaces;
create policy "workspace members can view workspaces" on public.workspaces
  for select to authenticated using (private.is_workspace_member(id));
drop policy if exists "authenticated users can create workspaces" on public.workspaces;
create policy "authenticated users can create workspaces" on public.workspaces
  for insert to authenticated with check ((select auth.uid()) = created_by);
drop policy if exists "workspace admins can update workspaces" on public.workspaces;
create policy "workspace admins can update workspaces" on public.workspaces
  for update to authenticated
  using (exists(select 1 from public.workspace_members m where m.workspace_id=id and m.user_id=(select auth.uid()) and m.role in ('owner','admin')))
  with check (exists(select 1 from public.workspace_members m where m.workspace_id=id and m.user_id=(select auth.uid()) and m.role in ('owner','admin')));

drop policy if exists "members can view folders" on public.folders;
drop policy if exists "editors can manage folders" on public.folders;
create policy "members can view folders" on public.folders for select to authenticated using (private.is_workspace_member(workspace_id));
create policy "editors can insert folders" on public.folders for insert to authenticated
  with check (exists(select 1 from public.workspace_members m where m.workspace_id=folders.workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','editor')));
create policy "editors can update folders" on public.folders for update to authenticated
  using (exists(select 1 from public.workspace_members m where m.workspace_id=folders.workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','editor')))
  with check (exists(select 1 from public.workspace_members m where m.workspace_id=folders.workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','editor')));
create policy "editors can delete folders" on public.folders for delete to authenticated
  using (exists(select 1 from public.workspace_members m where m.workspace_id=folders.workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','editor')));

drop policy if exists "members can view documents" on public.documents;
drop policy if exists "editors can manage documents" on public.documents;
create policy "members can view documents" on public.documents for select to authenticated using (private.is_workspace_member(workspace_id));
create policy "editors can insert documents" on public.documents for insert to authenticated
  with check (exists(select 1 from public.workspace_members m where m.workspace_id=documents.workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','editor')));
create policy "editors can update documents" on public.documents for update to authenticated
  using (exists(select 1 from public.workspace_members m where m.workspace_id=documents.workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','editor')))
  with check (exists(select 1 from public.workspace_members m where m.workspace_id=documents.workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','editor')));
create policy "editors can delete documents" on public.documents for delete to authenticated
  using (exists(select 1 from public.workspace_members m where m.workspace_id=documents.workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','editor')));

drop policy if exists "members can view blocks" on public.document_blocks;
drop policy if exists "editors can manage blocks" on public.document_blocks;
create policy "members can view blocks" on public.document_blocks for select to authenticated
  using (exists(select 1 from public.documents d where d.id=document_id and private.is_workspace_member(d.workspace_id)));
create policy "editors can insert blocks" on public.document_blocks for insert to authenticated
  with check (exists(select 1 from public.documents d join public.workspace_members m on m.workspace_id=d.workspace_id where d.id=document_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','editor')));
create policy "editors can update blocks" on public.document_blocks for update to authenticated
  using (exists(select 1 from public.documents d join public.workspace_members m on m.workspace_id=d.workspace_id where d.id=document_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','editor')))
  with check (exists(select 1 from public.documents d join public.workspace_members m on m.workspace_id=d.workspace_id where d.id=document_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','editor')));
create policy "editors can delete blocks" on public.document_blocks for delete to authenticated
  using (exists(select 1 from public.documents d join public.workspace_members m on m.workspace_id=d.workspace_id where d.id=document_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','editor')));

drop policy if exists "members can view tasks" on public.tasks;
drop policy if exists "editors can manage tasks" on public.tasks;
create policy "members can view tasks" on public.tasks for select to authenticated using (private.is_workspace_member(workspace_id));
create policy "editors can insert tasks" on public.tasks for insert to authenticated
  with check (exists(select 1 from public.workspace_members m where m.workspace_id=tasks.workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','editor')));
create policy "editors can update tasks" on public.tasks for update to authenticated
  using (exists(select 1 from public.workspace_members m where m.workspace_id=tasks.workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','editor')))
  with check (exists(select 1 from public.workspace_members m where m.workspace_id=tasks.workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','editor')));
create policy "editors can delete tasks" on public.tasks for delete to authenticated
  using (exists(select 1 from public.workspace_members m where m.workspace_id=tasks.workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','editor')));

drop policy if exists "users can view own notifications" on public.notifications;
drop policy if exists "users can update own notifications" on public.notifications;
create policy "users can view own notifications" on public.notifications for select to authenticated using (recipient_id=(select auth.uid()));
create policy "users can update own notifications" on public.notifications for update to authenticated
  using (recipient_id=(select auth.uid())) with check (recipient_id=(select auth.uid()));

drop policy if exists "users can view own notification preferences" on public.notification_preferences;
drop policy if exists "users can insert own notification preferences" on public.notification_preferences;
drop policy if exists "users can update own notification preferences" on public.notification_preferences;
create policy "users can view own notification preferences" on public.notification_preferences for select to authenticated using (user_id=(select auth.uid()));
create policy "users can insert own notification preferences" on public.notification_preferences for insert to authenticated with check (user_id=(select auth.uid()));
create policy "users can update own notification preferences" on public.notification_preferences for update to authenticated
  using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
