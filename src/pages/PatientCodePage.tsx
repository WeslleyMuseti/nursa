import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { setCurrentPatient } from '@/lib/store';
import { Patient } from '@/types/nursa';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Activity, LogOut, Search, User, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { BrandLogo } from '@/components/BrandLogo';
import { patientCodeSchema } from '@/lib/validation';

interface PatientCodePageProps {
  onPatientSelected: (patient: Patient) => void;
  onLogout: () => void;
}

interface PatientLookupRow {
  id: string;
  name: string | null;
  code: string | null;
  sex: string | null;
  city: string | null;
  birth_date: string | null;
  diagnosis: string | null;
}

function calculateAge(birthDate: string | null): number {
  if (!birthDate) return 0;
  const dob = new Date(birthDate);
  if (Number.isNaN(dob.getTime())) return 0;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return age >= 0 && age <= 130 ? age : 0;
}

const PatientCodePage = ({ onPatientSelected, onLogout }: PatientCodePageProps) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [foundPatient, setFoundPatient] = useState<PatientLookupRow | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFoundPatient(null);

    const parsed = patientCodeSchema.safeParse(code);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Código do paciente inválido');
      return;
    }

    setLoading(true);

    // Correspondência exata (.eq) evita wildcard injection (% e _) do .ilike()
    const { data, error: dbError } = await supabase
      .from('patients')
      .select('id, name, code, sex, city, birth_date, diagnosis')
      .eq('code', parsed.data)
      .maybeSingle();

    setLoading(false);

    if (dbError || !data) {
      setError('Paciente não encontrado ou acesso não autorizado.');
      return;
    }

    setFoundPatient(data);
  };

  const handleSelectPatient = () => {
    if (!foundPatient) return;
    const patient: Patient = {
      id: foundPatient.id,
      code: foundPatient.code || '',
      name: foundPatient.name || '',
      age: calculateAge(foundPatient.birth_date),
      sex: foundPatient.sex || '',
      city: foundPatient.city || '',
      diagnosis: foundPatient.diagnosis || '',
      carePlan: '',
    };
    setCurrentPatient(patient);
    onPatientSelected(patient);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm"
      >
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            <BrandLogo />
          </div>
          <Button variant="ghost" size="sm" onClick={onLogout} className="text-muted-foreground hover:text-foreground">
            <LogOut className="mr-1 h-4 w-4" /> Sair
          </Button>
        </div>
        <p className="mb-6 text-sm text-muted-foreground">Insira o código exato do paciente autorizado</p>

        <form onSubmit={handleSubmit} className="glass-surface rounded-xl p-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Código do Paciente</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={code}
                onChange={e => {
                  const clean = e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '');
                  setCode(clean);
                  setError('');
                  setFoundPatient(null);
                }}
                placeholder="Ex: PAC001"
                maxLength={24}
                className="bg-secondary border-border pl-9 uppercase tracking-widest font-mono"
              />
            </div>
          </div>
          {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
          <Button type="submit" className="w-full font-semibold neon-glow" disabled={loading}>
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Acessar
          </Button>
        </form>

        <AnimatePresence>
          {foundPatient && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mt-4 group relative overflow-hidden rounded-xl border border-primary/30 bg-card p-5 shadow-[0_0_20px_-5px_hsl(var(--primary)/0.2)]"
            >
              <div className="absolute inset-y-0 left-0 w-1 bg-primary" />
              <div className="pl-3 flex items-center justify-between">
                <div>
                  <p className="text-base font-semibold text-foreground">{foundPatient.name || 'Sem nome'}</p>
                  {foundPatient.code && (
                    <p className="mt-0.5 text-xs font-mono tracking-wider text-primary">{foundPatient.code}</p>
                  )}
                </div>
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="h-5 w-5 text-primary" />
                </div>
              </div>
              <Button onClick={handleSelectPatient} className="w-full mt-4 font-semibold neon-glow">
                Selecionar Paciente
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};

export default PatientCodePage;
