import { describe, expect, it } from 'vitest';
import { generateAlerts, generateBanner, vitalSeverity } from '@/lib/clinical-analysis';
import type { NursaScore, Shift, VitalSigns } from '@/types/nursa';

// Characterization tests: document existing behavior, not clinical recommendations.
function shift(day: number, score: Partial<NursaScore> = {}, vitals: Partial<VitalSigns> = {}): Shift {
  const timestamp = `2026-10-${String(day).padStart(2, '0')}T08:00:00Z`;
  return {
    id: String(day), patientId: 'validation-only', professionalName: 'Test',
    checkInTime: timestamp, status: 'completed', medicationAdmins: [], incidents: [],
    nursaScore: {
      neurological: 20, mobility: 20, nutrition: 20, elimination: 20,
      skinCondition: 20, totalScore: 100, observations: '', bowelMovementsCount: 1,
      bristolType: 4, hydrationMl: 1500, intestinalStatus: 'Normal', ...score,
    },
    vitalSigns: [{
      id: `v${day}`, shiftId: String(day), timestamp, systolicBP: 120,
      diastolicBP: 80, heartRate: 80, respiratoryRate: 16, temperature: 36.5,
      spo2: 98, glucose: 100, painScale: 0, observations: '', ...vitals,
    }],
  };
}

describe('Existing vital thresholds', () => {
  it.each([
    ['hr', 49, 'critical'], ['hr', 50, 'warning'], ['hr', 60, 'normal'],
    ['hr', 100, 'normal'], ['hr', 120, 'warning'], ['hr', 121, 'critical'],
    ['sysBP', 89, 'critical'], ['sysBP', 90, 'normal'], ['sysBP', 140, 'normal'],
    ['sysBP', 141, 'warning'], ['sysBP', 160, 'warning'], ['sysBP', 161, 'critical'],
    ['diaBP', 49, 'critical'], ['diaBP', 50, 'normal'], ['diaBP', 90, 'normal'],
    ['diaBP', 91, 'warning'], ['diaBP', 110, 'warning'], ['diaBP', 111, 'critical'],
    ['spo2', 89, 'critical'], ['spo2', 90, 'warning'], ['spo2', 95, 'normal'],
    ['temp', 35.4, 'critical'], ['temp', 35.5, 'warning'], ['temp', 36, 'normal'],
    ['temp', 37.5, 'normal'], ['temp', 38.5, 'warning'], ['temp', 38.6, 'critical'],
    ['glucose', 59, 'critical'], ['glucose', 60, 'warning'], ['glucose', 70, 'normal'],
    ['glucose', 140, 'normal'], ['glucose', 141, 'warning'], ['glucose', 200, 'warning'],
    ['glucose', 201, 'critical'], ['pain', 3, 'normal'], ['pain', 4, 'warning'],
    ['pain', 6, 'warning'], ['pain', 7, 'critical'],
  ])('%s at %s is %s', (key, value, severity) => {
    expect(vitalSeverity(key, value as number)).toBe(severity);
  });
});

describe('Existing Monitor alerts', () => {
  it('starts hydration alerts below 1200, not the displayed 1500 target', () => {
    expect(generateAlerts([shift(1, { hydrationMl: 1199 })]).map(a => a.id)).toContain('hyd');
    expect(generateAlerts([shift(1, { hydrationMl: 1200 })]).map(a => a.id)).not.toContain('hyd');
    expect(generateAlerts([shift(1, { hydrationMl: 1499 })]).map(a => a.id)).not.toContain('hyd');
  });
  it('removes hydration alerts when the latest shift reaches 1200', () => {
    expect(generateAlerts([shift(1, { hydrationMl: 900 }), shift(2, { hydrationMl: 1200 })])).toEqual([]);
  });
  it('alerts for a mobility drop of 5, but not 4', () => {
    expect(generateAlerts([shift(1), shift(2, { mobility: 15 })]).map(a => a.id)).toContain('mob');
    expect(generateAlerts([shift(1), shift(2, { mobility: 16 })]).map(a => a.id)).not.toContain('mob');
  });
  it('currently requires a previous score before alerting on mobility at 5', () => {
    expect(generateAlerts([shift(1, { mobility: 5 })]).map(a => a.id)).not.toContain('fall');
    expect(generateAlerts([shift(1), shift(2, { mobility: 5 })]).find(a => a.id === 'fall')?.severity).toBe('critical');
  });
  it('requires three shifts without bowel movements and clears after evacuation', () => {
    const history = [1, 2, 3].map(day => shift(day, { bowelMovementsCount: 0 }));
    expect(generateAlerts(history.slice(0, 2)).map(a => a.id)).not.toContain('bowel');
    expect(generateAlerts(history).find(a => a.id === 'bowel')?.severity).toBe('critical');
    expect(generateAlerts([...history, shift(4)]).map(a => a.id)).not.toContain('bowel');
  });
  it('currently treats three missing assessments as zero evacuations', () => {
    const history = [1, 2, 3].map(day => ({ ...shift(day), nursaScore: undefined }));
    expect(generateAlerts(history).map(a => a.id)).toContain('bowel');
  });
  it('alerts on skin scores at most 5 and clears at 10', () => {
    expect(generateAlerts([shift(1, { skinCondition: 5 })]).find(a => a.id === 'skin')?.severity).toBe('warning');
    expect(generateAlerts([shift(1, { skinCondition: 5 }), shift(2, { skinCondition: 10 })])).toEqual([]);
  });
  it('alerts only for saturation drops greater than 2 percentage points', () => {
    expect(generateAlerts([shift(1), shift(2, {}, { spo2: 96 })]).map(a => a.id)).not.toContain('sat');
    expect(generateAlerts([shift(1), shift(2, {}, { spo2: 95 })]).find(a => a.id === 'sat')?.severity).toBe('warning');
  });
  it('currently ignores isolated low saturation, abnormal heart rate, pain and diastolic pressure', () => {
    expect(generateAlerts([shift(1, {}, { spo2: 85, heartRate: 130, painScale: 9, diastolicBP: 120 })])).toEqual([]);
  });
  it.each([
    ['pa', { systolicBP: 161 }], ['temp', { temperature: 39 }], ['gli', { glucose: 201 }],
  ] as const)('clears %s after the latest recorded value returns to normal', (id, abnormal) => {
    expect(generateAlerts([shift(1, {}, abnormal)]).find(a => a.id === id)?.severity).toBe('critical');
    expect(generateAlerts([shift(1, {}, abnormal), shift(2)])).toEqual([]);
  });
});

describe('Existing Smart Banner lifecycle', () => {
  it.each([
    [93, null], [92, 'warning'], [86, 'warning'], [85, 'critical'],
  ])('compares 100 to %s at exact decline boundaries', (score, severity) => {
    expect(generateBanner([shift(1), shift(2, { totalScore: score })])?.severity ?? null).toBe(severity);
  });
  it('disappears after improvement, while preserving the historical decline', () => {
    const history = [shift(1), shift(2, { totalScore: 80 })];
    expect(generateBanner(history)?.severity).toBe('critical');
    expect(generateBanner([...history, shift(3, { totalScore: 85 })])).toBeNull();
    expect(history[1].nursaScore?.totalScore).toBe(80);
  });
  it('also disappears at a stable low score, not just after clinical recovery', () => {
    expect(generateBanner([shift(1), shift(2, { totalScore: 30 }), shift(3, { totalScore: 30 })])).toBeNull();
  });
  it('shows a green banner for three strictly rising scores with total gain at least 10', () => {
    expect(generateBanner([shift(1, { totalScore: 70 }), shift(2, { totalScore: 75 }), shift(3, { totalScore: 80 })])?.severity).toBe('normal');
    expect(generateBanner([shift(1, { totalScore: 70 }), shift(2, { totalScore: 74 }), shift(3, { totalScore: 79 })])).toBeNull();
  });
  it('orders shifts by check-in time rather than array position', () => {
    expect(generateBanner([shift(2, { totalScore: 85 }), shift(1)])?.severity).toBe('critical');
  });
  it('does not reflect individual vital alerts', () => {
    const history = [shift(1), shift(2, {}, { temperature: 39 })];
    expect(generateAlerts(history).map(a => a.id)).toContain('temp');
    expect(generateBanner(history)).toBeNull();
  });
  it('returns no banner without two scored shifts', () => {
    expect(generateBanner([])).toBeNull();
    expect(generateBanner([shift(1)])).toBeNull();
    expect(generateBanner([shift(1), { ...shift(2), nursaScore: undefined }])).toBeNull();
  });
});