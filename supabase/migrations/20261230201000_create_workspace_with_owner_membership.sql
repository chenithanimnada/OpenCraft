CREATE OR REPLACE FUNCTION public.create_workspace(p_name text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  new_workspace_id uuid;
  clean_name text := left(btrim(coalesce(p_name, '')), 80);
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF clean_name = '' THEN
    RAISE EXCEPTION 'Workspace name cannot be empty';
  END IF;
  INSERT INTO public.workspaces (name, created_by)
  VALUES (clean_name, auth.uid())
  RETURNING id INTO new_workspace_id;
  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (new_workspace_id, auth.uid(), 'owner');
  RETURN new_workspace_id;
END;
$$;
REVOKE ALL ON FUNCTION public.create_workspace(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_workspace(text) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_workspace(text) TO authenticated;
