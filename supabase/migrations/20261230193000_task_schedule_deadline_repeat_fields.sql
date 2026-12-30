ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS scheduled_at date,
  ADD COLUMN IF NOT EXISTS deadline_at date,
  ADD COLUMN IF NOT EXISTS reminder_at timestamptz,
  ADD COLUMN IF NOT EXISTS repeat_rule jsonb;

UPDATE public.tasks
SET scheduled_at = (due_at AT TIME ZONE 'Asia/Colombo')::date
WHERE scheduled_at IS NULL AND due_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS tasks_workspace_scheduled_at_idx
  ON public.tasks (workspace_id, scheduled_at);

CREATE INDEX IF NOT EXISTS tasks_document_id_idx
  ON public.tasks (document_id);
