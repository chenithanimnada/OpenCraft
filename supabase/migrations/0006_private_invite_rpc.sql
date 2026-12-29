
-- Keep privileged invite RPC implementations in the private schema. Public wrappers are invoker-only.
alter function public.create_workspace_invite(uuid,text,text,text) set schema private;
alter function public.accept_workspace_invite(text) set schema private;

revoke all on function private.create_workspace_invite(uuid,text,text,text) from public, anon;
grant execute on function private.create_workspace_invite(uuid,text,text,text) to authenticated;
revoke all on function private.accept_workspace_invite(text) from public, anon;
grant execute on function private.accept_workspace_invite(text) to authenticated;

create or replace function public.create_workspace_invite(p_workspace_id uuid,p_email text,p_role text,p_token_hash text)
returns uuid
language sql
security invoker
set search_path = ''
as 'select private.create_workspace_invite(p_workspace_id,p_email,p_role,p_token_hash)';
revoke all on function public.create_workspace_invite(uuid,text,text,text) from public, anon;
grant execute on function public.create_workspace_invite(uuid,text,text,text) to authenticated;

create or replace function public.accept_workspace_invite(p_token text)
returns uuid
language sql
security invoker
set search_path = ''
as 'select private.accept_workspace_invite(p_token)';
revoke all on function public.accept_workspace_invite(text) from public, anon;
grant execute on function public.accept_workspace_invite(text) to authenticated;
