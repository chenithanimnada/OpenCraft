DROP POLICY IF EXISTS "Workspace members can view publication settings" ON public.published_pages;
CREATE POLICY "Workspace editors can view unpublished pages"
  ON public.published_pages FOR SELECT
  TO authenticated
  USING (
    is_published = true
    OR EXISTS (
      SELECT 1 FROM public.workspace_members m
      WHERE m.workspace_id = published_pages.workspace_id
        AND m.user_id = auth.uid()
        AND m.role IN ('owner', 'admin', 'editor')
    )
  );

DROP POLICY IF EXISTS "Editors can update publications" ON public.published_pages;
CREATE POLICY "Editors can update publications"
  ON public.published_pages FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.workspace_members m
      WHERE m.workspace_id = published_pages.workspace_id
        AND m.user_id = auth.uid()
        AND m.role IN ('owner', 'admin', 'editor')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workspace_members m
      WHERE m.workspace_id = published_pages.workspace_id
        AND m.user_id = auth.uid()
        AND m.role IN ('owner', 'admin', 'editor')
    )
    AND EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = published_pages.document_id
        AND d.workspace_id = published_pages.workspace_id
    )
  );
