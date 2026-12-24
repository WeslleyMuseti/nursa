import { z } from 'zod';

/**
 * Schemas centralizados de validação (Zod) para autenticação,
 * busca de pacientes e formulários clínicos do NURSΛ+ CARE.
 */

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email obrigatório')
  .email('Formato de email inválido')
  .max(254, 'Email muito longo');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Senha obrigatória').max(128, 'Senha muito longa'),
});

export const signUpSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(10, 'A senha deve ter no mínimo 10 caracteres')
    .max(128, 'A senha deve ter no máximo 128 caracteres')
    .regex(/[A-Z]/, 'A senha deve conter ao menos uma letra maiúscula')
    .regex(/[a-z]/, 'A senha deve conter ao menos uma letra minúscula')
    .regex(/[0-9]/, 'A senha deve conter ao menos um número')
    .regex(/[^A-Za-z0-9]/, 'A senha deve conter ao menos um caractere especial'),
});

/**
 * Rejeita curingas SQL (% e _) e limita o código do paciente a caracteres seguros.
 */
export const patientCodeSchema = z
  .string()
  .trim()
  .transform((val) => val.toUpperCase())
  .pipe(
    z
      .string()
      .min(3, 'Código deve ter no mínimo 3 caracteres')
      .max(24, 'Código deve ter no máximo 24 caracteres')
      .regex(/^[A-Z0-9-]+$/, 'Código inválido: use apenas letras, números e hífen'),
  );

export const patientEditSchema = z.object({
  name: z.string().trim().min(2, 'Nome deve ter ao menos 2 caracteres').max(120, 'Nome muito longo'),
  age: z.number().int('Idade deve ser um número inteiro').min(0, 'Idade inválida').max(130, 'Idade inválida'),
  sex: z.enum(['M', 'F', ''], { message: 'Sexo inválido' }),
  city: z.string().trim().max(100, 'Cidade muito longa'),
  diagnosis: z.string().trim().max(500, 'Diagnóstico muito longo'),
  carePlan: z.string().trim().max(2000, 'Plano de cuidados muito longo'),
});

const scoreStepSchema = z
  .number()
  .int()
  .refine((v) => [0, 5, 10, 15, 20].includes(v), 'Pontuação deve ser 0, 5, 10, 15 ou 20');

export const assessmentSchema = z.object({
  neurological: scoreStepSchema,
  mobility: scoreStepSchema,
  nutrition: scoreStepSchema,
  elimination: scoreStepSchema,
  skinCondition: scoreStepSchema,
  bowelMovementsCount: z
    .number()
    .int('Informe um número inteiro')
    .min(0, 'Evacuações não pode ser negativo')
    .max(30, 'Valor fora do limite esperado (0–30)'),
  bristolType: z.number().int().min(1, 'Escala de Bristol deve ser entre 1 e 7').max(7, 'Escala de Bristol deve ser entre 1 e 7'),
  hydrationMl: z
    .number()
    .int('Informe um número inteiro em ml')
    .min(0, 'Hidratação não pode ser negativa')
    .max(10000, 'Hidratação fora do limite esperado (0–10.000 ml)'),
  observations: z.string().trim().max(1000, 'Observações muito longas (máx. 1000 caracteres)'),
});

export const vitalsSchema = z
  .object({
    systolicBP: z.number().min(40, 'PA Sistólica inválida (40–300 mmHg)').max(300, 'PA Sistólica inválida (40–300 mmHg)'),
    diastolicBP: z.number().min(20, 'PA Diastólica inválida (20–200 mmHg)').max(200, 'PA Diastólica inválida (20–200 mmHg)'),
    heartRate: z.number().min(20, 'FC inválida (20–250 bpm)').max(250, 'FC inválida (20–250 bpm)'),
    respiratoryRate: z.number().min(4, 'FR inválida (4–80 irpm)').max(80, 'FR inválida (4–80 irpm)'),
    temperature: z.number().min(30, 'Temperatura inválida (30–45 °C)').max(45, 'Temperatura inválida (30–45 °C)'),
    spo2: z.number().min(40, 'SpO2 inválida (40–100%)').max(100, 'SpO2 inválida (40–100%)'),
    glucose: z.number().min(20, 'Glicemia inválida (20–900 mg/dL)').max(900, 'Glicemia inválida (20–900 mg/dL)'),
    painScale: z.number().int('Dor deve ser inteiro').min(0, 'Dor deve ser entre 0 e 10').max(10, 'Dor deve ser entre 0 e 10'),
    observations: z.string().trim().max(500, 'Observações muito longas (máx. 500 caracteres)'),
  })
  .refine((v) => v.diastolicBP < v.systolicBP, {
    message: 'PA Diastólica deve ser menor que a PA Sistólica',
    path: ['diastolicBP'],
  });

export const incidentSchema = z.object({
  description: z.string().trim().min(3, 'Descreva a intercorrência (mín. 3 caracteres)').max(1000, 'Descrição muito longa'),
  observations: z.string().trim().max(1000, 'Observações muito longas'),
});

/**
 * Converte erros brutos do Supabase Auth em mensagens genéricas seguras,
 * evitando vazamento de detalhes internos ou enumeração de e-mails.
 */
export function mapAuthError(error: { message?: string; status?: number } | null, isSignUp: boolean): string {
  if (!error) return '';
  if (error.status === 429) {
    return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.';
  }
  if (isSignUp) {
    return 'Não foi possível concluir o cadastro. Verifique os dados informados ou tente novamente mais tarde.';
  }
  return 'Email ou senha inválidos.';
}
