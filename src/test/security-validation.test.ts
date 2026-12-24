import { describe, expect, it, beforeEach } from 'vitest';
import {
  patientCodeSchema,
  signUpSchema,
  vitalsSchema,
  assessmentSchema,
  patientEditSchema,
  mapAuthError,
} from '@/lib/validation';
import { clearAllLocalClinicalData, purgeLegacyLocalStorage } from '@/lib/store';

describe('Security validation schemas', () => {
  it('rejects SQL wildcard characters (% and _) in patient code lookup', () => {
    expect(patientCodeSchema.safeParse('%').success).toBe(false);
    expect(patientCodeSchema.safeParse('PAC%').success).toBe(false);
    expect(patientCodeSchema.safeParse('PAC_01').success).toBe(false);
    expect(patientCodeSchema.safeParse('PAC001; DROP TABLE').success).toBe(false);
    expect(patientCodeSchema.safeParse('pac001').success).toBe(true);
    expect(patientCodeSchema.parse('  pac-001  ')).toBe('PAC-001');
  });

  it('enforces strong password policy on signup', () => {
    expect(signUpSchema.safeParse({ email: 'nurse@example.com', password: '123456' }).success).toBe(false);
    expect(signUpSchema.safeParse({ email: 'nurse@example.com', password: 'alllowercase1!' }).success).toBe(false);
    expect(signUpSchema.safeParse({ email: 'nurse@example.com', password: 'NoSpecialChar12' }).success).toBe(false);
    expect(signUpSchema.safeParse({ email: 'nurse@example.com', password: 'StrongPass#2026' }).success).toBe(true);
  });

  it('rejects out-of-range physiological vital signs and inverted blood pressure', () => {
    const valid = {
      systolicBP: 120,
      diastolicBP: 80,
      heartRate: 75,
      respiratoryRate: 16,
      temperature: 36.6,
      spo2: 98,
      glucose: 100,
      painScale: 2,
      observations: '',
    };
    expect(vitalsSchema.safeParse(valid).success).toBe(true);
    expect(vitalsSchema.safeParse({ ...valid, spo2: 150 }).success).toBe(false);
    expect(vitalsSchema.safeParse({ ...valid, painScale: -1 }).success).toBe(false);
    expect(vitalsSchema.safeParse({ ...valid, systolicBP: 80, diastolicBP: 120 }).success).toBe(false);
  });

  it('validates assessment and patient edit boundaries', () => {
    expect(
      assessmentSchema.safeParse({
        neurological: 20,
        mobility: 15,
        nutrition: 20,
        elimination: 10,
        skinCondition: 20,
        bowelMovementsCount: 1,
        bristolType: 4,
        hydrationMl: 1500,
        observations: '',
      }).success
    ).toBe(true);

    expect(
      assessmentSchema.safeParse({
        neurological: 20,
        mobility: 15,
        nutrition: 20,
        elimination: 10,
        skinCondition: 20,
        bowelMovementsCount: -1,
        bristolType: 9,
        hydrationMl: 50000,
        observations: '',
      }).success
    ).toBe(false);

    expect(
      patientEditSchema.safeParse({
        name: 'Maria',
        age: -5,
        sex: 'F',
        city: 'SP',
        diagnosis: '',
        carePlan: '',
      }).success
    ).toBe(false);
  });

  it('maps raw auth errors to generic safe messages', () => {
    expect(mapAuthError({ message: 'User already registered' }, true)).not.toContain('already registered');
    expect(mapAuthError({ message: 'Invalid login credentials' }, false)).toBe('Email ou senha inválidos.');
    expect(mapAuthError({ status: 429, message: 'Rate limit' }, false)).toContain('Muitas tentativas');
  });
});

describe('LGPD localStorage cleanup', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('purges all legacy clinical localStorage keys', () => {
    localStorage.setItem('nursa_patients', '[{"name":"Sensitive"}]');
    localStorage.setItem('nursa_shifts', '[{"id":"1"}]');
    localStorage.setItem('nursa_medications', '[{"name":"Insulina"}]');
    sessionStorage.setItem('nursa_session_patient', '{"id":"1"}');

    purgeLegacyLocalStorage();
    expect(localStorage.getItem('nursa_patients')).toBeNull();
    expect(localStorage.getItem('nursa_shifts')).toBeNull();
    expect(localStorage.getItem('nursa_medications')).toBeNull();
    // Session-scoped active tab data remains until logout
    expect(sessionStorage.getItem('nursa_session_patient')).not.toBeNull();

    clearAllLocalClinicalData();
    expect(sessionStorage.getItem('nursa_session_patient')).toBeNull();
  });
});
