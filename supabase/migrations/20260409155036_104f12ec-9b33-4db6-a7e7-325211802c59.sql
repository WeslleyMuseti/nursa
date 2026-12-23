ALTER TABLE public.evolutions
  ADD COLUMN intestinal_status text;

ALTER TABLE public.evolutions
  ADD CONSTRAINT intestinal_status_values CHECK (intestinal_status IS NULL OR intestinal_status IN ('Normal', 'Atenção', 'Crítico'));