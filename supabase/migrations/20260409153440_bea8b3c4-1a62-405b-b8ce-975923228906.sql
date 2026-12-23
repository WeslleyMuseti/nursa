ALTER TABLE public.evolutions
  ADD COLUMN bowel_movements_count integer,
  ADD COLUMN bristol_type integer,
  ADD COLUMN hydration_ml integer;

-- Add check constraint for bristol_type range
ALTER TABLE public.evolutions
  ADD CONSTRAINT bristol_type_range CHECK (bristol_type IS NULL OR (bristol_type >= 1 AND bristol_type <= 7));

-- Add check constraint for non-negative values
ALTER TABLE public.evolutions
  ADD CONSTRAINT bowel_movements_non_negative CHECK (bowel_movements_count IS NULL OR bowel_movements_count >= 0);

ALTER TABLE public.evolutions
  ADD CONSTRAINT hydration_ml_non_negative CHECK (hydration_ml IS NULL OR hydration_ml >= 0);