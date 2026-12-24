-- =============================================================================
-- Migration de Segurança: Perfis, Vínculo Profissional-Paciente, RLS e Constraints
-- Projeto: NURSΛ+ CARE (LGPD / Dados Sensíveis de Saúde)
-- =============================================================================

-- 1. Tabela de perfis profissionais com aprovação administrativa obrigatória
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  coren text,
  role text NOT NULL DEFAULT 'caregiver' CHECK (role IN ('admin', 'nurse', 'caregiver')),
  approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Trigger para criar perfil automaticamente no cadastro (inicia não aprovado)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role, approved)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1)),
    'caregiver',
    false
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Tabela de vínculo explícito entre profissional autenticado e paciente
CREATE TABLE IF NOT EXISTS public.patient_caregivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  active boolean NOT NULL DEFAULT true,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (patient_id, user_id)
);

-- 3. Tabela de medicações prescritas por paciente (substitui lista hardcoded global)
CREATE TABLE IF NOT EXISTS public.patient_medications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  name text NOT NULL,
  dose text NOT NULL,
  route text NOT NULL,
  frequency text NOT NULL,
  condition text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Funções auxiliares de autorização (SECURITY DEFINER com search_path fixo)
CREATE OR REPLACE FUNCTION public.is_approved_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.approved = true
      AND p.role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.can_access_patient(p_patient_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.approved = true
      AND (
        p.role = 'admin'
        OR EXISTS (
          SELECT 1
          FROM public.patient_caregivers pc
          WHERE pc.patient_id = p_patient_id
            AND pc.user_id = auth.uid()
            AND pc.active = true
        )
      )
  );
$$;

-- 5. Habilitar e forçar Row Level Security (RLS) em TODAS as tabelas clínicas
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;

ALTER TABLE public.patient_caregivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_caregivers FORCE ROW LEVEL SECURITY;

ALTER TABLE public.patient_medications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_medications FORCE ROW LEVEL SECURITY;

ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients FORCE ROW LEVEL SECURITY;

ALTER TABLE public.evolutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evolutions FORCE ROW LEVEL SECURITY;

ALTER TABLE public.checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checklists FORCE ROW LEVEL SECURITY;

-- Revogar acesso anônimo direto em todas as tabelas sensíveis
REVOKE ALL ON public.profiles FROM anon;
REVOKE ALL ON public.patient_caregivers FROM anon;
REVOKE ALL ON public.patient_medications FROM anon;
REVOKE ALL ON public.patients FROM anon;
REVOKE ALL ON public.evolutions FROM anon;
REVOKE ALL ON public.checklists FROM anon;

-- 6. Remover políticas permissivas anteriores (caso existam) e aplicar políticas restritivas
-- PROFILES
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.is_approved_admin());

DROP POLICY IF EXISTS "profiles_update_admin_only" ON public.profiles;
CREATE POLICY "profiles_update_admin_only"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (public.is_approved_admin())
  WITH CHECK (public.is_approved_admin());

-- PATIENT_CAREGIVERS
DROP POLICY IF EXISTS "patient_caregivers_select_own_or_admin" ON public.patient_caregivers;
CREATE POLICY "patient_caregivers_select_own_or_admin"
  ON public.patient_caregivers FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_approved_admin());

DROP POLICY IF EXISTS "patient_caregivers_admin_manage" ON public.patient_caregivers;
CREATE POLICY "patient_caregivers_admin_manage"
  ON public.patient_caregivers FOR ALL
  TO authenticated
  USING (public.is_approved_admin())
  WITH CHECK (public.is_approved_admin());

-- PATIENTS
DROP POLICY IF EXISTS "patients_select_authorized" ON public.patients;
CREATE POLICY "patients_select_authorized"
  ON public.patients FOR SELECT
  TO authenticated
  USING (public.can_access_patient(id));

DROP POLICY IF EXISTS "patients_insert_admin" ON public.patients;
CREATE POLICY "patients_insert_admin"
  ON public.patients FOR INSERT
  TO authenticated
  WITH CHECK (public.is_approved_admin());

DROP POLICY IF EXISTS "patients_update_authorized" ON public.patients;
CREATE POLICY "patients_update_authorized"
  ON public.patients FOR UPDATE
  TO authenticated
  USING (public.can_access_patient(id))
  WITH CHECK (public.can_access_patient(id));

DROP POLICY IF EXISTS "patients_delete_admin" ON public.patients;
CREATE POLICY "patients_delete_admin"
  ON public.patients FOR DELETE
  TO authenticated
  USING (public.is_approved_admin());

-- EVOLUTIONS (garante nurse_id = auth.uid() para autoria auditável)
DROP POLICY IF EXISTS "evolutions_select_authorized" ON public.evolutions;
CREATE POLICY "evolutions_select_authorized"
  ON public.evolutions FOR SELECT
  TO authenticated
  USING (public.can_access_patient(patient_id));

DROP POLICY IF EXISTS "evolutions_insert_authorized_self" ON public.evolutions;
CREATE POLICY "evolutions_insert_authorized_self"
  ON public.evolutions FOR INSERT
  TO authenticated
  WITH CHECK (
    public.can_access_patient(patient_id)
    AND nurse_id = auth.uid()
  );

DROP POLICY IF EXISTS "evolutions_update_author_or_admin" ON public.evolutions;
CREATE POLICY "evolutions_update_author_or_admin"
  ON public.evolutions FOR UPDATE
  TO authenticated
  USING (
    public.can_access_patient(patient_id)
    AND (nurse_id = auth.uid() OR public.is_approved_admin())
  )
  WITH CHECK (
    public.can_access_patient(patient_id)
    AND (nurse_id = auth.uid() OR public.is_approved_admin())
  );

DROP POLICY IF EXISTS "evolutions_delete_admin" ON public.evolutions;
CREATE POLICY "evolutions_delete_admin"
  ON public.evolutions FOR DELETE
  TO authenticated
  USING (public.is_approved_admin());

-- CHECKLISTS
DROP POLICY IF EXISTS "checklists_select_authorized" ON public.checklists;
CREATE POLICY "checklists_select_authorized"
  ON public.checklists FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.evolutions e
      WHERE e.id = checklists.evolution_id
        AND public.can_access_patient(e.patient_id)
    )
  );

DROP POLICY IF EXISTS "checklists_insert_author" ON public.checklists;
CREATE POLICY "checklists_insert_author"
  ON public.checklists FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.evolutions e
      WHERE e.id = checklists.evolution_id
        AND public.can_access_patient(e.patient_id)
        AND e.nurse_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "checklists_update_author_or_admin" ON public.checklists;
CREATE POLICY "checklists_update_author_or_admin"
  ON public.checklists FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.evolutions e
      WHERE e.id = checklists.evolution_id
        AND public.can_access_patient(e.patient_id)
        AND (e.nurse_id = auth.uid() OR public.is_approved_admin())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.evolutions e
      WHERE e.id = checklists.evolution_id
        AND public.can_access_patient(e.patient_id)
        AND (e.nurse_id = auth.uid() OR public.is_approved_admin())
    )
  );

-- PATIENT_MEDICATIONS
DROP POLICY IF EXISTS "patient_medications_select_authorized" ON public.patient_medications;
CREATE POLICY "patient_medications_select_authorized"
  ON public.patient_medications FOR SELECT
  TO authenticated
  USING (public.can_access_patient(patient_id));

DROP POLICY IF EXISTS "patient_medications_manage_admin_or_nurse" ON public.patient_medications;
CREATE POLICY "patient_medications_manage_admin_or_nurse"
  ON public.patient_medications FOR ALL
  TO authenticated
  USING (
    public.can_access_patient(patient_id)
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.approved = true AND p.role IN ('admin', 'nurse')
    )
  )
  WITH CHECK (
    public.can_access_patient(patient_id)
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.approved = true AND p.role IN ('admin', 'nurse')
    )
  );

-- 7. Constraints fisiológicas na tabela evolutions (integridade clínica no banco)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'evolutions_heart_rate_range') THEN
    ALTER TABLE public.evolutions
      ADD CONSTRAINT evolutions_heart_rate_range CHECK (heart_rate >= 20 AND heart_rate <= 250);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'evolutions_oxygen_saturation_range') THEN
    ALTER TABLE public.evolutions
      ADD CONSTRAINT evolutions_oxygen_saturation_range CHECK (oxygen_saturation >= 40 AND oxygen_saturation <= 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'evolutions_pain_scale_range') THEN
    ALTER TABLE public.evolutions
      ADD CONSTRAINT evolutions_pain_scale_range CHECK (pain_scale >= 0 AND pain_scale <= 10);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'evolutions_temperature_range') THEN
    ALTER TABLE public.evolutions
      ADD CONSTRAINT evolutions_temperature_range CHECK (temperature >= 30 AND temperature <= 45);
  END IF;
END $$;
