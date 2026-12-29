
-- Workspace invitations: the raw invitation token is never stored in the database.
create table if not exists public.workspace_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  email text not null,
  role text not null check (role in ('editor','viewer')),
  token_hash text not null unique,
  invited_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists workspace_invites_workspace_idx on public.workspace_invites(workspace_id,created_at desc);
alter table public.workspace_invites enable row level security;
grant select on public.workspace_invites to authenticated;
create policy "workspace admins can view invites" on public.workspace_invites
  for select to authenticated using (
    exists(select 1 from public.workspace_members m where m.workspace_id=workspace_invites.workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin'))
  );

create or replace function public.create_workspace_invite(p_workspace_id uuid,p_email text,p_role text,p_token_hash text)
returns uuid
language plpgsql security definer
set search_path = ''
as $fn$
declare invite_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_role not in ('editor','viewer') then raise exception 'Invalid invite role'; end if;
  if length(trim(p_email)) < 5 or position('@' in p_email)=0 then raise exception 'Invalid email'; end if;
  if length(p_token_hash) < 32 then raise exception 'Invalid invitation token'; end if;
  if not exists(select 1 from public.workspace_members m where m.workspace_id=p_workspace_id and m.user_id=auth.uid() and m.role in ('owner','admin')) then
    raise exception 'Only workspace admins can invite members';
  end if;
  insert into public.workspace_invites(workspace_id,email,role,token_hash,invited_by)
  values(p_workspace_id,lower(trim(p_email)),p_role,p_token_hash,auth.uid())
  returning id into invite_id;
  return invite_id;
end;
$fn$;
revoke all on function public.create_workspace_invite(uuid,text,text,text) from public, anon;
grant execute on function public.create_workspace_invite(uuid,text,text,text) to authenticated;

create or replace function public.accept_workspace_invite(p_token text)
returns uuid
language plpgsql security definer
set search_path = ''
as $fn$
declare invite public.workspace_invites%rowtype;
user_email text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select lower(email) into user_email from auth.users where id=auth.uid();
  select * into invite from public.workspace_invites
    where token_hash=encode(extensions.digest(p_token,'sha256'),'hex')
      and accepted_at is null and expires_at > now()
    for update;
  if invite.id is null then raise exception 'Invitation is invalid or expired'; end if;
  if user_email is null or user_email <> lower(invite.email) then raise exception 'Sign in with the invited email address'; end if;
  insert into public.workspace_members(workspace_id,user_id,role)
    values(invite.workspace_id,auth.uid(),invite.role)
    on conflict(workspace_id,user_id) do nothing;
  update public.workspace_invites set accepted_at=now() where id=invite.id;
  return invite.workspace_id;
end;
$fn$;
revoke all on function public.accept_workspace_invite(text) from public, anon;
grant execute on function public.accept_workspace_invite(text) to authenticated;

-- Private workspace file bucket. Object keys must start with the workspace UUID.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('opencraft-files','opencraft-files',false,52428800,array['image/png','image/jpeg','image/webp','application/pdf','text/plain','text/markdown','application/zip'])
on conflict(id) do update set public=false,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;

create or replace function private.can_access_workspace_file(object_name text,write_access boolean default false)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $fn$
declare wid uuid;
begin
  if (storage.foldername(object_name))[1] !~ '^[0-9a-fA-F-]{36}$' then return false; end if;
  wid := ((storage.foldername(object_name))[1])::uuid;
  if write_access then
    return exists(select 1 from public.workspace_members m where m.workspace_id=wid and m.user_id=(select auth.uid()) and m.role in ('owner','admin','editor'));
  end if;
  return exists(select 1 from public.workspace_members m where m.workspace_id=wid and m.user_id=(select auth.uid()));
exception when others then return false;
end;
$fn$;
revoke all on function private.can_access_workspace_file(text,boolean) from public, anon;
grant execute on function private.can_access_workspace_file(text,boolean) to authenticated;

drop policy if exists "OpenCraft members can read workspace files" on storage.objects;
create policy "OpenCraft members can read workspace files" on storage.objects
  for select to authenticated using (bucket_id='opencraft-files' and private.can_access_workspace_file(name,false));
drop policy if exists "OpenCraft editors can upload workspace files" on storage.objects;
create policy "OpenCraft editors can upload workspace files" on storage.objects
  for insert to authenticated with check (bucket_id='opencraft-files' and private.can_access_workspace_file(name,true));
drop policy if exists "OpenCraft editors can update workspace files" on storage.objects;
create policy "OpenCraft editors can update workspace files" on storage.objects
  for update to authenticated using (bucket_id='opencraft-files' and private.can_access_workspace_file(name,true))
  with check (bucket_id='opencraft-files' and private.can_access_workspace_file(name,true));
drop policy if exists "OpenCraft editors can delete workspace files" on storage.objects;
create policy "OpenCraft editors can delete workspace files" on storage.objects
  for delete to authenticated using (bucket_id='opencraft-files' and private.can_access_workspace_file(name,true));
