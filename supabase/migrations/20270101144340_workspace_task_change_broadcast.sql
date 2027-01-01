drop policy if exists "Workspace members can receive task change broadcasts" on realtime.messages;
create policy "Workspace members can receive task change broadcasts"
on realtime.messages
for select
to authenticated
using (
  extension = 'broadcast'
  and exists (
    select 1
    from public.workspace_members as member
    where member.user_id = (select auth.uid())
      and member.workspace_id::text = split_part((select realtime.topic()), ':', 2)
  )
);

create or replace function private.broadcast_workspace_task_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  changed_workspace_id uuid;
  changed_task_id uuid;
begin
  if tg_op = 'DELETE' then
    changed_workspace_id := old.workspace_id;
    changed_task_id := old.id;
  else
    changed_workspace_id := new.workspace_id;
    changed_task_id := new.id;
  end if;

  perform realtime.send(
    payload => jsonb_build_object(
      'workspace_id', changed_workspace_id,
      'task_id', changed_task_id,
      'operation', tg_op
    ),
    event => 'task_changed',
    topic => 'workspace:' || changed_workspace_id::text,
    private => true
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$function$;

revoke all on function private.broadcast_workspace_task_change() from public, anon, authenticated;

drop trigger if exists task_broadcast_change on public.tasks;
create trigger task_broadcast_change
after insert or update or delete on public.tasks
for each row execute function private.broadcast_workspace_task_change();

alter publication supabase_realtime drop table public.tasks;
