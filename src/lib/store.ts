import { Patient, Shift, Medication, Professional } from '@/types/nursa';

const STORAGE_KEYS = {
  PROFESSIONALS: 'nursa_professionals',
  PATIENTS: 'nursa_patients',
  SHIFTS: 'nursa_shifts',
  MEDICATIONS: 'nursa_medications',
  CURRENT_USER: 'nursa_current_user',
  CURRENT_PATIENT: 'nursa_current_patient',
  ACTIVE_SHIFT: 'nursa_active_shift',
};

function get<T>(key: string, fallback: T): T {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : fallback;
  } catch { return fallback; }
}
function set(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

// Seed demo data
export function seedData() {
  if (get<Professional[]>(STORAGE_KEYS.PROFESSIONALS, []).length === 0) {
    const pros: Professional[] = [
      { id: '1', username: 'enfermeira1', name: 'Maria Silva' },
      { id: '2', username: 'tecnico1', name: 'João Santos' },
    ];
    set(STORAGE_KEYS.PROFESSIONALS, pros);
  }
  if (get<Patient[]>(STORAGE_KEYS.PATIENTS, []).length === 0) {
    const patients: Patient[] = [
      { id: '1', code: 'PAC001', name: 'Ana Beatriz Oliveira', age: 78, sex: 'F', city: 'São Paulo', diagnosis: 'AVC isquêmico + HAS + DM2', carePlan: 'Fisioterapia diária, controle glicêmico, monitoramento PA 3x/dia, cuidados com pele, dieta hipossódica' },
      { id: '2', code: 'PAC002', name: 'Carlos Eduardo Mendes', age: 65, sex: 'M', city: 'Rio de Janeiro', diagnosis: 'DPOC + ICC classe III', carePlan: 'Oxigenoterapia conforme necessidade, controle hídrico, medicações de horário, fisioterapia respiratória' },
    ];
    set(STORAGE_KEYS.PATIENTS, patients);
  }
  if (get<Medication[]>(STORAGE_KEYS.MEDICATIONS, []).length === 0) {
    const meds: Medication[] = [
      { id: 'm1', name: 'Losartana', dose: '50mg', route: 'VO', frequency: '12/12h', condition: 'Uso contínuo' },
      { id: 'm2', name: 'Metformina', dose: '850mg', route: 'VO', frequency: '8/8h', condition: 'Após refeições' },
      { id: 'm3', name: 'AAS', dose: '100mg', route: 'VO', frequency: '1x/dia', condition: 'Manhã' },
      { id: 'm4', name: 'Tramadol', dose: '50mg', route: 'VO', frequency: '8/8h', condition: 'Se dor' },
      { id: 'm5', name: 'Insulina NPH', dose: '20UI', route: 'SC', frequency: '12/12h', condition: 'Antes das refeições' },
    ];
    set(STORAGE_KEYS.MEDICATIONS, meds);
  }
}

export function login(username: string, password: string): Professional | null {
  const pros = get<Professional[]>(STORAGE_KEYS.PROFESSIONALS, []);
  const found = pros.find(p => p.username === username);
  if (found && password === '1234') {
    set(STORAGE_KEYS.CURRENT_USER, found);
    return found;
  }
  return null;
}

export function logout() {
  localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
  localStorage.removeItem(STORAGE_KEYS.CURRENT_PATIENT);
  localStorage.removeItem(STORAGE_KEYS.ACTIVE_SHIFT);
}

export function getCurrentUser(): Professional | null {
  return get<Professional | null>(STORAGE_KEYS.CURRENT_USER, null);
}

export function getPatientByCode(code: string): Patient | null {
  const patients = get<Patient[]>(STORAGE_KEYS.PATIENTS, []);
  return patients.find(p => p.code.toUpperCase() === code.toUpperCase()) || null;
}

export function setCurrentPatient(patient: Patient) {
  set(STORAGE_KEYS.CURRENT_PATIENT, patient);
}

export function getCurrentPatient(): Patient | null {
  return get<Patient | null>(STORAGE_KEYS.CURRENT_PATIENT, null);
}

export function updatePatient(patient: Patient) {
  const patients = get<Patient[]>(STORAGE_KEYS.PATIENTS, []);
  const idx = patients.findIndex(p => p.id === patient.id);
  if (idx >= 0) patients[idx] = patient;
  set(STORAGE_KEYS.PATIENTS, patients);
  set(STORAGE_KEYS.CURRENT_PATIENT, patient);
}

export function getShiftsForPatient(patientId: string): Shift[] {
  const shifts = get<Shift[]>(STORAGE_KEYS.SHIFTS, []);
  return shifts.filter(s => s.patientId === patientId).sort((a, b) => new Date(b.checkInTime).getTime() - new Date(a.checkInTime).getTime());
}

export function saveShift(shift: Shift) {
  const shifts = get<Shift[]>(STORAGE_KEYS.SHIFTS, []);
  const idx = shifts.findIndex(s => s.id === shift.id);
  if (idx >= 0) shifts[idx] = shift;
  else shifts.push(shift);
  set(STORAGE_KEYS.SHIFTS, shifts);
}

export function getActiveShift(): Shift | null {
  return get<Shift | null>(STORAGE_KEYS.ACTIVE_SHIFT, null);
}

export function setActiveShift(shift: Shift | null) {
  set(STORAGE_KEYS.ACTIVE_SHIFT, shift);
}

export function getMedications(): Medication[] {
  return get<Medication[]>(STORAGE_KEYS.MEDICATIONS, []);
}
