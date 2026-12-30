CREATE TABLE IF NOT EXISTS public.published_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_published boolean NOT NULL DEFAULT true,
  published_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL DEFAULT auth.uid(),
  CONSTRAINT published_pages_workspace_document_unique UNIQUE (workspace_id, document_id)
);
CREATE INDEX IF NOT EXISTS published_pages_workspace_published_idx ON public.published_pages (workspace_id, is_published, published_at DESC);
ALTER TABLE public.published_pages ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.published_pages TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.published_pages TO authenticated;
DROP POLICY IF EXISTS "Anyone can view published pages" ON public.published_pages;
CREATE POLICY "Anyone can view published pages" ON public.published_pages FOR SELECT TO anon, authenticated USING (is_published = true);
DROP POLICY IF EXISTS "Workspace members can view publication settings" ON public.published_pages;
CREATE POLICY "Workspace members can view publication settings" ON public.published_pages FOR SELECT TO authenticated USING (private.is_workspace_member(workspace_id));
DROP POLICY IF EXISTS "Editors can publish documents" ON public.published_pages;
CREATE POLICY "Editors can publish documents" ON public.published_pages FOR INSERT TO authenticated WITH CHECK (
  created_by = auth.uid()
  AND EXISTS (SELECT 1 FROM public.workspace_members m WHERE m.workspace_id = published_pages.workspace_id AND m.user_id = auth.uid() AND m.role IN ('owner','admin','editor'))
  AND EXISTS (SELECT 1 FROM public.documents d WHERE d.id = published_pages.document_id AND d.workspace_id = published_pages.workspace_id)
);
DROP POLICY IF EXISTS "Editors can update publications" ON public.published_pages;
CREATE POLICY "Editors can update publications" ON public.published_pages FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.workspace_members m WHERE m.workspace_id = published_pages.workspace_id AND m.user_id = auth.uid() AND m.role IN ('owner','admin','editor'))
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.workspace_members m WHERE m.workspace_id = published_pages.workspace_id AND m.user_id = auth.uid() AND m.role IN ('owner','admin','editor'))
);
DROP POLICY IF EXISTS "Editors can delete publications" ON public.published_pages;
CREATE POLICY "Editors can delete publications" ON public.published_pages FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.workspace_members m WHERE m.workspace_id = published_pages.workspace_id AND m.user_id = auth.uid() AND m.role IN ('owner','admin','editor'))
);
