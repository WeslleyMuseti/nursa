import { Shift, VitalSigns, NursaScore } from '@/types/nursa';

export type Severity = 'normal' | 'warning' | 'critical';

export interface ClinicalAlert {
  id: string;
  severity: Severity;
  icon: string;
  title: string;
  description: string;
}

export interface SmartBanner {
  severity: Severity;
  icon: string;
  title: string;
  description: string;
}

// ---------- Vital sign severity ----------
export function vitalSeverity(key: string, value: number | undefined): Severity {
  if (value === undefined || value === null || isNaN(value)) return 'normal';
  switch (key) {
    case 'hr':
      if (value < 50 || value > 120) return 'critical';
      if (value < 60 || value > 100) return 'warning';
      return 'normal';
    case 'sysBP':
      if (value < 90 || value > 160) return 'critical';
      if (value > 140) return 'warning';
      return 'normal';
    case 'diaBP':
      if (value < 50 || value > 110) return 'critical';
      if (value > 90) return 'warning';
      return 'normal';
    case 'spo2':
      if (value < 90) return 'critical';
      if (value < 95) return 'warning';
      return 'normal';
    case 'temp':
      if (value > 38.5 || value < 35.5) return 'critical';
      if (value > 37.5 || value < 36) return 'warning';
      return 'normal';
    case 'glucose':
      if (value > 200 || value < 60) return 'critical';
      if (value > 140 || value < 70) return 'warning';
      return 'normal';
    case 'pain':
      if (value >= 7) return 'critical';
      if (value >= 4) return 'warning';
      return 'normal';
    default:
      return 'normal';
  }
}

export function scoreItemSeverity(v: number): Severity {
  if (v <= 5) return 'critical';
  if (v <= 10) return 'warning';
  return 'normal';
}

export function severityColorClasses(s: Severity) {
  switch (s) {
    case 'critical': return { text: 'text-red-600', bg: 'bg-red-500/10', border: 'border-red-500/40', dot: 'bg-red-500' };
    case 'warning': return { text: 'text-amber-600', bg: 'bg-amber-500/10', border: 'border-amber-500/40', dot: 'bg-amber-500' };
    default: return { text: 'text-emerald-600', bg: 'bg-emerald-500/10', border: 'border-emerald-500/40', dot: 'bg-emerald-500' };
  }
}

// ---------- Smart alerts ----------
export function generateAlerts(shifts: Shift[]): ClinicalAlert[] {
  const alerts: ClinicalAlert[] = [];
  if (shifts.length === 0) return alerts;

  const sorted = [...shifts].sort((a, b) => new Date(a.checkInTime).getTime() - new Date(b.checkInTime).getTime());
  const latest = sorted[sorted.length - 1];
  const prev = sorted.length > 1 ? sorted[sorted.length - 2] : null;
  const lastV: VitalSigns | undefined = latest.vitalSigns[latest.vitalSigns.length - 1];
  const prevV: VitalSigns | undefined = prev?.vitalSigns[prev.vitalSigns.length - 1];

  // Mobility drop
  if (prev?.nursaScore && latest.nursaScore) {
    const delta = latest.nursaScore.mobility - prev.nursaScore.mobility;
    if (delta <= -5) alerts.push({ id: 'mob', severity: 'warning', icon: '⚠️', title: 'Mobilidade em queda', description: `Mobilidade reduziu desde o último plantão (${prev.nursaScore.mobility}→${latest.nursaScore.mobility}).` });
    if (latest.nursaScore.mobility <= 5) alerts.push({ id: 'fall', severity: 'critical', icon: '🔴', title: 'Risco elevado de queda', description: 'Paciente com mobilidade muito reduzida.' });
  }

  // Hydration
  if (latest.nursaScore && latest.nursaScore.hydrationMl !== undefined && latest.nursaScore.hydrationMl < 1200) {
    alerts.push({ id: 'hyd', severity: 'warning', icon: '💧', title: 'Hidratação abaixo da meta', description: `Ingesta hídrica de ${latest.nursaScore.hydrationMl} ml no último plantão (meta ≥ 1500 ml).` });
  }

  // Bowel movements
  const lastBowels = sorted.slice(-3).map(s => s.nursaScore?.bowelMovementsCount ?? 0);
  if (lastBowels.length >= 3 && lastBowels.every(v => v === 0)) {
    alerts.push({ id: 'bowel', severity: 'critical', icon: '🚽', title: 'Constipação prolongada', description: 'Paciente há 3 plantões sem evacuar.' });
  }

  // Vitals-based
  if (lastV) {
    if (vitalSeverity('sysBP', lastV.systolicBP) !== 'normal') alerts.push({ id: 'pa', severity: vitalSeverity('sysBP', lastV.systolicBP), icon: '❤️', title: 'Pressão arterial alterada', description: `PA ${lastV.systolicBP}/${lastV.diastolicBP} mmHg.` });
    if (vitalSeverity('temp', lastV.temperature) !== 'normal') alerts.push({ id: 'temp', severity: vitalSeverity('temp', lastV.temperature), icon: '🌡', title: 'Temperatura alterada', description: `Temperatura de ${lastV.temperature}°C.` });
    if (vitalSeverity('glucose', lastV.glucose) !== 'normal') alerts.push({ id: 'gli', severity: vitalSeverity('glucose', lastV.glucose), icon: '🍬', title: 'Glicemia alterada', description: `HGT ${lastV.glucose} mg/dL.` });
    if (prevV && lastV.spo2 < prevV.spo2 - 2) alerts.push({ id: 'sat', severity: 'warning', icon: '⚠️', title: 'Queda de saturação', description: `SatO₂ caiu de ${prevV.spo2}% para ${lastV.spo2}%.` });
  }

  // Skin condition
  if (latest.nursaScore && latest.nursaScore.skinCondition <= 5) {
    alerts.push({ id: 'skin', severity: 'warning', icon: '🩹', title: 'Condição de pele alterada', description: 'Avaliação de pele com pontuação baixa. Investigar lesões.' });
  }

  return alerts;
}

// ---------- Smart banner ----------
export function generateBanner(shifts: Shift[]): SmartBanner | null {
  if (shifts.length < 2) return null;
  const sorted = [...shifts].sort((a, b) => new Date(a.checkInTime).getTime() - new Date(b.checkInTime).getTime());
  const latest = sorted[sorted.length - 1].nursaScore?.totalScore;
  const prev = sorted[sorted.length - 2].nursaScore?.totalScore;
  if (latest === undefined || prev === undefined) return null;
  const delta = latest - prev;
  if (delta <= -15) return { severity: 'critical', icon: '🔴', title: 'ATENÇÃO', description: `Score NURSΛ+ reduziu de ${prev} para ${latest} nas últimas avaliações.` };
  if (delta <= -8) return { severity: 'warning', icon: '🟠', title: 'ATENÇÃO', description: `Score NURSΛ+ em queda (${prev} → ${latest}).` };
  const last3 = sorted.slice(-3).map(s => s.nursaScore?.totalScore ?? 0);
  if (last3.length === 3 && last3[0] < last3[1] && last3[1] < last3[2] && last3[2] - last3[0] >= 10) {
    return { severity: 'normal', icon: '🟢', title: 'EXCELENTE', description: `Paciente com melhora clínica contínua (${last3[0]} → ${last3[2]}).` };
  }
  return null;
}

// ---------- Trends ----------
export type TrendDirection = 'up' | 'down' | 'stable';
export interface TrendSeries {
  key: string;
  label: string;
  icon: string;
  unit: string;
  color: string;
  values: number[];
  direction: TrendDirection;
  goodDirection: 'up' | 'down' | 'either';
}

function trendDir(values: number[]): TrendDirection {
  if (values.length < 2) return 'stable';
  const first = values[0]; const last = values[values.length - 1];
  const diff = last - first;
  const threshold = Math.max(1, Math.abs(first) * 0.05);
  if (diff > threshold) return 'up';
  if (diff < -threshold) return 'down';
  return 'stable';
}

export function buildTrends(shifts: Shift[]): TrendSeries[] {
  const sorted = [...shifts].sort((a, b) => new Date(a.checkInTime).getTime() - new Date(b.checkInTime).getTime()).slice(-7);
  const lastVitals = sorted.map(s => s.vitalSigns[s.vitalSigns.length - 1]).filter(Boolean) as VitalSigns[];

  const scores = sorted.map(s => s.nursaScore?.totalScore).filter((v): v is number => v !== undefined);
  const hyd = sorted.map(s => s.nursaScore?.hydrationMl).filter((v): v is number => v !== undefined);
  const bowels = sorted.map(s => s.nursaScore?.bowelMovementsCount).filter((v): v is number => v !== undefined);

  const series: TrendSeries[] = [
    { key: 'sysBP', label: 'Pressão Arterial', icon: '❤️', unit: 'mmHg', color: '#ef4444', values: lastVitals.map(v => v.systolicBP), direction: 'stable', goodDirection: 'either' },
    { key: 'hr', label: 'Frequência Cardíaca', icon: '🫀', unit: 'bpm', color: '#ec4899', values: lastVitals.map(v => v.heartRate), direction: 'stable', goodDirection: 'either' },
    { key: 'temp', label: 'Temperatura', icon: '🌡', unit: '°C', color: '#f97316', values: lastVitals.map(v => v.temperature), direction: 'stable', goodDirection: 'either' },
    { key: 'spo2', label: 'Saturação', icon: '🫁', unit: '%', color: '#3b82f6', values: lastVitals.map(v => v.spo2), direction: 'stable', goodDirection: 'up' },
    { key: 'glucose', label: 'Glicemia', icon: '🍬', unit: 'mg/dL', color: '#eab308', values: lastVitals.map(v => v.glucose), direction: 'stable', goodDirection: 'either' },
    { key: 'hyd', label: 'Hidratação', icon: '💧', unit: 'ml', color: '#06b6d4', values: hyd, direction: 'stable', goodDirection: 'up' },
    { key: 'bowels', label: 'Evacuações', icon: '🚽', unit: 'x', color: '#a855f7', values: bowels, direction: 'stable', goodDirection: 'either' },
    { key: 'score', label: 'Score NURSΛ+', icon: '📈', unit: '/100', color: '#00FF88', values: scores, direction: 'stable', goodDirection: 'up' },
  ];

  return series.map(s => ({ ...s, direction: trendDir(s.values) })).filter(s => s.values.length > 0);
}

// ---------- Evolution sections parser ----------
export interface EvolutionSection { title: string; content: string }

export function buildEvolutionSections(patientName: string, shift: Shift): EvolutionSection[] {
  const ns = shift.nursaScore;
  const v = shift.vitalSigns.length > 0 ? shift.vitalSigns[shift.vitalSigns.length - 1] : null;
  const sections: EvolutionSection[] = [];

  const neuroMap: Record<number, string> = { 0: 'comatoso', 5: 'torporoso', 10: 'sonolento', 15: 'confuso', 20: 'alerta e orientado' };
  const mobilityMap: Record<number, string> = { 0: 'acamado', 5: 'com auxílio total', 10: 'com auxílio parcial', 15: 'sob supervisão', 20: 'independente' };
  const nutritionMap: Record<number, string> = { 0: 'em NPT/Jejum', 5: 'com SNE/SNG', 10: 'com VO restrita', 15: 'com VO assistida', 20: 'com VO normal' };
  const eliminationMap: Record<number, string> = { 0: 'com SVD/Colostomia', 5: 'em uso de fralda total', 10: 'em uso de fralda parcial', 15: 'com uso de comadre', 20: 'independente para eliminações' };
  const skinMap: Record<number, string> = { 0: 'lesões graves/UPP', 5: 'lesões moderadas', 10: 'lesões leves', 15: 'pele em observação', 20: 'pele íntegra' };

  sections.push({ title: 'Resumo Clínico', content: `Paciente ${patientName} avaliado(a) no plantão, com Score NURSΛ+ de ${ns?.totalScore ?? '—'}/100.` });
  sections.push({ title: 'Estado Geral', content: ns ? classify(ns.totalScore) : 'Sem avaliação.' });
  if (ns) sections.push({ title: 'Estado Neurológico', content: `${neuroMap[ns.neurological] || 'sem avaliação'} (${ns.neurological}/20).` });
  if (ns) sections.push({ title: 'Mobilidade', content: `${mobilityMap[ns.mobility] || 'sem avaliação'} (${ns.mobility}/20).` });
  if (ns) sections.push({ title: 'Nutrição e Hidratação', content: `${nutritionMap[ns.nutrition] || 'sem avaliação'} (${ns.nutrition}/20). Hidratação de ${ns.hydrationMl ?? 0} ml no plantão.` });
  if (ns) sections.push({ title: 'Condição da Pele', content: `${skinMap[ns.skinCondition] || 'sem avaliação'} (${ns.skinCondition}/20).` });
  if (ns) sections.push({ title: 'Eliminações', content: `${eliminationMap[ns.elimination] || 'sem avaliação'} (${ns.elimination}/20). Evacuações: ${ns.bowelMovementsCount ?? 0}x, Bristol tipo ${ns.bristolType ?? '—'}, classificação intestinal ${ns.intestinalStatus ?? '—'}.` });
  if (v) sections.push({ title: 'Sinais Vitais', content: `PA ${v.systolicBP}/${v.diastolicBP} mmHg, FC ${v.heartRate} bpm, FR ${v.respiratoryRate} irpm, SatO₂ ${v.spo2}%, Temp ${v.temperature}°C, HGT ${v.glucose} mg/dL, Dor ${v.painScale}/10.` });

  const admins = shift.medicationAdmins || [];
  const done = admins.filter(a => a.administered).length;
  sections.push({ title: 'Condutas Realizadas', content: `Administradas ${done} de ${admins.length} medicações prescritas. Cuidados de higiene, mudança de decúbito e monitorização mantidos conforme plano.` });

  sections.push({ title: 'Intercorrências', content: shift.incidents.length === 0 ? 'Sem intercorrências no período.' : shift.incidents.map(i => `• ${i.description}${i.observations ? ` — ${i.observations}` : ''}`).join('\n') });

  sections.push({ title: 'Orientações', content: ns?.observations || 'Manter monitorização clínica contínua e cuidados conforme plano assistencial.' });

  sections.push({ title: 'Plano para o Próximo Plantão', content: 'Reavaliar Score NURSΛ+, monitorar sinais vitais e evolução clínica, manter cuidados prescritos e reforçar hidratação.' });

  return sections;
}

function classify(score: number): string {
  if (score <= 40) return `Estado clínico CRÍTICO (${score}/100). Requer atenção intensiva.`;
  if (score <= 70) return `Estado clínico em ATENÇÃO (${score}/100). Monitorização reforçada.`;
  return `Estado clínico ESTÁVEL (${score}/100).`;
}