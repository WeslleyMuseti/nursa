import { Patient, Shift, Medication, NursaScore } from '@/types/nursa';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

/**
 * Chaves legadas de localStorage removidas por conformidade LGPD.
 * Nenhum dado clínico sensível (PHI) deve persistir em localStorage.
 */
const LEGACY_STORAGE_KEYS = [
  'nursa_professionals',
  'nursa_patients',
  'nursa_shifts',
  'nursa_medications',
  'nursa_current_user',
  'nursa_current_patient',
  'nursa_active_shift',
];

const SESSION_KEYS = {
  CURRENT_PATIENT: 'nursa_session_patient',
  ACTIVE_SHIFT: 'nursa_session_active_shift',
};

// Cache em memória da sessão atual (limpo no logout e na troca de paciente)
let memoryShiftsByPatient: Record<string, Shift[]> = {};

/**
 * Remove todos os dados clínicos residuais de localStorage e sessionStorage.
 * Deve ser chamado no logout e na inicialização para limpar dados legados.
 */
export function clearAllLocalClinicalData() {
  memoryShiftsByPatient = {};
  try {
    for (const key of LEGACY_STORAGE_KEYS) {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    }
    sessionStorage.removeItem(SESSION_KEYS.CURRENT_PATIENT);
    sessionStorage.removeItem(SESSION_KEYS.ACTIVE_SHIFT);
  } catch {
    // Storage bloqueado pelo navegador — cache em memória já limpo.
  }
}

/**
 * Limpa apenas chaves legadas antigas de localStorage na inicialização,
 * preservando a sessão ativa da aba atual (sessionStorage).
 */
export function purgeLegacyLocalStorage() {
  try {
    for (const key of LEGACY_STORAGE_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignorar se localStorage estiver bloqueado.
  }
}

function getSession<T>(key: string, fallback: T): T {
  try {
    const data = sessionStorage.getItem(key);
    return data ? (JSON.parse(data) as T) : fallback;
  } catch {
    return fallback;
  }
}

function setSession(key: string, value: unknown) {
  try {
    if (value === null || value === undefined) {
      sessionStorage.removeItem(key);
    } else {
      sessionStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Ignorar falha de cota em sessionStorage.
  }
}

export interface AuthenticatedProfessional {
  id: string;
  email: string;
  name: string;
}

export async function getAuthenticatedProfessional(): Promise<AuthenticatedProfessional | null> {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  const metaName = typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name.trim() : '';
  return {
    id: user.id,
    email: user.email || '',
    name: metaName || user.email || 'Profissional autenticado',
  };
}

export function setCurrentPatient(patient: Patient | null) {
  setSession(SESSION_KEYS.CURRENT_PATIENT, patient);
}

export function getCurrentPatient(): Patient | null {
  return getSession<Patient | null>(SESSION_KEYS.CURRENT_PATIENT, null);
}

export function getActiveShift(): Shift | null {
  return getSession<Shift | null>(SESSION_KEYS.ACTIVE_SHIFT, null);
}

export function setActiveShift(shift: Shift | null) {
  setSession(SESSION_KEYS.ACTIVE_SHIFT, shift);
}

export function getCachedShiftsForPatient(patientId: string): Shift[] {
  return [...(memoryShiftsByPatient[patientId] || [])].sort(
    (a, b) => new Date(b.checkInTime).getTime() - new Date(a.checkInTime).getTime()
  );
}

export function upsertCachedShift(shift: Shift) {
  const existing = memoryShiftsByPatient[shift.patientId] || [];
  const idx = existing.findIndex((s) => s.id === shift.id);
  const next = idx >= 0 ? existing.map((s, i) => (i === idx ? shift : s)) : [shift, ...existing];
  memoryShiftsByPatient[shift.patientId] = next;
}

type EvolutionRow = Database['public']['Tables']['evolutions']['Row'];

function parseScoreField(raw: string | null | undefined): number {
  const num = Number(raw);
  if ([0, 5, 10, 15, 20].includes(num)) return num;
  return 10;
}

function parseBloodPressure(bp: string): { systolic: number; diastolic: number } {
  const parts = bp.split('/').map((s) => Number(s.trim()));
  return {
    systolic: Number.isFinite(parts[0]) ? parts[0] : 0,
    diastolic: Number.isFinite(parts[1]) ? parts[1] : 0,
  };
}

function mapEvolutionRowToShift(row: EvolutionRow): Shift {
  const { systolic, diastolic } = parseBloodPressure(row.blood_pressure);
  const neuro = parseScoreField(row.neurologic_state);
  const mob = parseScoreField(row.mobility);
  const nutr = parseScoreField(row.feeding);
  const elim = parseScoreField(row.eliminations);
  const skin = 20;

  const intestinalStatus: NursaScore['intestinalStatus'] =
    row.intestinal_status === 'Crítico' || row.intestinal_status === 'Atenção' || row.intestinal_status === 'Normal'
      ? row.intestinal_status
      : 'Normal';

  return {
    id: row.id,
    patientId: row.patient_id,
    professionalName: `Profissional (${row.nurse_id.slice(0, 8)})`,
    checkInTime: row.created_at,
    checkOutTime: row.created_at,
    status: 'completed',
    generatedEvolutionText: row.generated_evolution_text ?? undefined,
    nursaScore: {
      neurological: neuro,
      mobility: mob,
      nutrition: nutr,
      elimination: elim,
      skinCondition: skin,
      totalScore: neuro + mob + nutr + elim + skin,
      observations: row.notes || '',
      bowelMovementsCount: row.bowel_movements_count ?? 0,
      bristolType: row.bristol_type ?? 4,
      hydrationMl: row.hydration_ml ?? 0,
      intestinalStatus,
    },
    vitalSigns: [
      {
        id: `${row.id}-v1`,
        shiftId: row.id,
        timestamp: row.created_at,
        systolicBP: systolic,
        diastolicBP: diastolic,
        heartRate: row.heart_rate,
        respiratoryRate: 16,
        temperature: row.temperature,
        spo2: row.oxygen_saturation,
        glucose: 100,
        painScale: row.pain_scale,
        observations: '',
      },
    ],
    medicationAdmins: [],
    incidents: [],
  };
}

export async function fetchShiftsForPatient(patientId: string): Promise<{ shifts: Shift[]; error: string | null }> {
  const { data, error } = await supabase
    .from('evolutions')
    .select('*')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false });

  if (error) {
    return { shifts: getCachedShiftsForPatient(patientId), error: 'Não foi possível carregar o histórico de plantões.' };
  }

  const remoteShifts = (data || []).map(mapEvolutionRowToShift);
  const localIds = new Set(remoteShifts.map((s) => s.id));
  const localOnly = (memoryShiftsByPatient[patientId] || []).filter((s) => !localIds.has(s.id));
  const merged = [...localOnly, ...remoteShifts].sort(
    (a, b) => new Date(b.checkInTime).getTime() - new Date(a.checkInTime).getTime()
  );

  memoryShiftsByPatient[patientId] = merged;
  return { shifts: merged, error: null };
}

export async function persistCompletedShift(shift: Shift): Promise<{ error: string | null }> {
  const professional = await getAuthenticatedProfessional();
  if (!professional) {
    return { error: 'Sessão expirada. Faça login novamente para salvar a evolução.' };
  }

  const lastVital = shift.vitalSigns[shift.vitalSigns.length - 1];
  const ns = shift.nursaScore;

  const vitalStatus =
    ns && ns.totalScore <= 40 ? 'Crítico' : ns && ns.totalScore <= 70 ? 'Atenção' : 'Estável';

  const { error } = await supabase.from('evolutions').insert({
    id: shift.id,
    patient_id: shift.patientId,
    nurse_id: professional.id,
    blood_pressure: lastVital ? `${lastVital.systolicBP}/${lastVital.diastolicBP}` : '0/0',
    heart_rate: lastVital?.heartRate ?? 0,
    oxygen_saturation: lastVital?.spo2 ?? 0,
    pain_scale: lastVital?.painScale ?? 0,
    temperature: lastVital?.temperature ?? 0,
    vital_status: vitalStatus,
    neurologic_state: String(ns?.neurological ?? 0),
    mobility: String(ns?.mobility ?? 0),
    feeding: String(ns?.nutrition ?? 0),
    eliminations: String(ns?.elimination ?? 0),
    bowel_movements_count: ns?.bowelMovementsCount ?? null,
    bristol_type: ns?.bristolType ?? null,
    hydration_ml: ns?.hydrationMl ?? null,
    intestinal_status: ns?.intestinalStatus ?? null,
    notes: ns?.observations || null,
    generated_evolution_text: shift.generatedEvolutionText || null,
  });

  if (error) {
    return { error: 'Não foi possível salvar a evolução no servidor. Verifique suas permissões.' };
  }

  upsertCachedShift(shift);
  return { error: null };
}

export async function updatePatientRecord(patient: Patient): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('patients')
    .update({
      name: patient.name,
      sex: patient.sex || null,
      city: patient.city || null,
      diagnosis: patient.diagnosis || null,
    })
    .eq('id', patient.id);

  if (error) {
    return { error: 'Não foi possível atualizar os dados do paciente no servidor.' };
  }

  setCurrentPatient(patient);
  return { error: null };
}

/**
 * Busca medicações prescritas especificamente para o paciente.
 * Nunca retorna medicações hardcoded globais para evitar erro de prescrição.
 */
export async function fetchMedicationsForPatient(patientId: string): Promise<Medication[]> {
  try {
    // Tabela criada pela migration de segurança (ainda opcional caso migration não tenha sido aplicada)
    const { data, error } = await (supabase as unknown as {
      from: (table: string) => {
        select: (cols: string) => {
          eq: (col: string, val: string) => {
            eq: (col: string, val: boolean) => Promise<{ data: Medication[] | null; error: unknown }>;
          };
        };
      };
    })
      .from('patient_medications')
      .select('id, name, dose, route, frequency, condition')
      .eq('patient_id', patientId)
      .eq('active', true);

    if (error || !Array.isArray(data)) return [];
    return data;
  } catch {
    return [];
  }
}
