export interface Professional {
  id: string;
  username: string;
  name: string;
}

export interface Patient {
  id: string;
  code: string;
  name: string;
  age: number;
  sex: string;
  city: string;
  diagnosis: string;
  carePlan: string;
}

export interface VitalSigns {
  id: string;
  shiftId: string;
  timestamp: string;
  systolicBP: number;
  diastolicBP: number;
  heartRate: number;
  respiratoryRate: number;
  temperature: number;
  spo2: number;
  glucose: number;
  painScale: number;
  observations: string;
}

export interface NursaScore {
  neurological: number; // 0-20
  mobility: number;
  nutrition: number;
  elimination: number;
  skinCondition: number;
  totalScore: number; // 0-100
  observations: string;
  bowelMovementsCount: number;
  bristolType: number; // 1-7
  hydrationMl: number;
  intestinalStatus: 'Normal' | 'Atenção' | 'Crítico';
}

export function calculateIntestinalStatus(bowelCount: number, bristolType: number): 'Normal' | 'Atenção' | 'Crítico' {
  // Crítico
  if (bristolType === 1 || bristolType >= 6 || bowelCount === 0) return 'Crítico';
  // Atenção
  if (bristolType === 2 || bristolType === 5 || bowelCount > 3) return 'Atenção';
  // Normal
  return 'Normal';
}

export interface Medication {
  id: string;
  name: string;
  dose: string;
  route: string;
  frequency: string;
  condition: string;
}

export interface MedicationAdmin {
  id: string;
  shiftId: string;
  medicationId: string;
  administered: boolean;
  timestamp: string;
  observations: string;
}

export interface Incident {
  id: string;
  shiftId: string;
  description: string;
  timestamp: string;
  observations: string;
}

export interface Shift {
  id: string;
  patientId: string;
  professionalName: string;
  checkInTime: string;
  checkOutTime?: string;
  nursaScore?: NursaScore;
  vitalSigns: VitalSigns[];
  medicationAdmins: MedicationAdmin[];
  incidents: Incident[];
  status: 'active' | 'completed';
  generatedEvolutionText?: string;
}

export function generateEvolutionText(
  patient: { name: string; age: number; sex?: string; city?: string; diagnosis: string },
  shift: Shift,
): string {
  const ns = shift.nursaScore;
  const v = shift.vitalSigns.length > 0 ? shift.vitalSigns[shift.vitalSigns.length - 1] : null;

  const neuroMap: Record<number, string> = { 0: 'comatoso', 5: 'torporoso', 10: 'sonolento', 15: 'confuso', 20: 'alerta e orientado' };
  const mobilityMap: Record<number, string> = { 0: 'acamado', 5: 'com auxílio total', 10: 'com auxílio parcial', 15: 'sob supervisão', 20: 'independente' };
  const nutritionMap: Record<number, string> = { 0: 'em NPT/Jejum', 5: 'com SNE/SNG', 10: 'com VO restrita', 15: 'com VO assistida', 20: 'com VO normal' };
  const eliminationMap: Record<number, string> = { 0: 'com SVD/Colostomia', 5: 'em uso de fralda total', 10: 'em uso de fralda parcial', 15: 'com uso de comadre', 20: 'independente para eliminações' };

  const lines: string[] = [];

  const sexLabel = patient.sex === 'M' ? 'sexo masculino' : patient.sex === 'F' ? 'sexo feminino' : '';
  const cityLabel = patient.city ? `residente em ${patient.city}` : '';
  const demographics = [patient.name, sexLabel, `${patient.age} anos`, cityLabel, `com diagnóstico de ${patient.diagnosis}`].filter(Boolean).join(', ');
  lines.push(`Paciente ${demographics}.`);
  lines.push('');

  if (ns) {
    const neuro = neuroMap[ns.neurological] || 'sem avaliação';
    const mob = mobilityMap[ns.mobility] || 'sem avaliação';
    const nutr = nutritionMap[ns.nutrition] || 'sem avaliação';
    const elim = eliminationMap[ns.elimination] || 'sem avaliação';

    lines.push(`Encontra-se ${neuro}, com mobilidade ${mob}.`);
    lines.push(`Padrão alimentar: ${nutr}. Eliminações: ${elim}.`);
    lines.push('');

    lines.push(`Apresenta padrão intestinal com ${ns.bowelMovementsCount} evacuação(ões), tipo ${ns.bristolType} na Escala de Bristol, classificado como ${ns.intestinalStatus}.`);
    lines.push('');

    lines.push(`Hidratação registrada de ${ns.hydrationMl} ml.`);
    lines.push('');
  }

  if (v) {
    const vitalStatus = `${v.systolicBP}/${v.diastolicBP}` !== '0/0' ? 'registrados' : 'sem dados';
    lines.push(`Sinais vitais: PA ${v.systolicBP}/${v.diastolicBP} mmHg, FC ${v.heartRate} bpm, SatO2 ${v.spo2}%, Temperatura ${v.temperature}°C, Dor ${v.painScale}/10.`);
    lines.push('');
  }

  if (shift.incidents.length === 0) {
    lines.push('Sem intercorrências no período.');
  } else {
    shift.incidents.forEach(i => {
      lines.push(`Intercorrência: ${i.description}`);
    });
  }
  lines.push('');

  if (ns?.observations) {
    lines.push(`Observações: ${ns.observations}`);
    lines.push('');
  }

  lines.push('Segue aos cuidados da equipe de Enfermagem da NURSΛ+ CARE.');
  lines.push('');
  lines.push(`Ass. ${shift.professionalName}`);

  return lines.join('\n');
}
