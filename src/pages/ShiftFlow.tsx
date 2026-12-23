import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shift, VitalSigns, NursaScore, MedicationAdmin, Incident, calculateIntestinalStatus, generateEvolutionText } from '@/types/nursa';
import { getCurrentPatient } from '@/lib/store';
import { saveShift, setActiveShift, getMedications } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Activity, Check, X, Plus, ChevronRight, AlertTriangle, CheckCircle2, Copy, ClipboardCheck } from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';

interface ShiftFlowProps {
  shift: Shift;
  onComplete: () => void;
  onBack: () => void;
}

const STEPS = ['Check-in', 'Avaliação', 'Sinais Vitais', 'Medicamentos', 'Intercorrências', 'Check-out'];

const ShiftFlow = ({ shift, onComplete, onBack }: ShiftFlowProps) => {
  const [currentStep, setCurrentStep] = useState(shift.checkInTime ? 1 : 0);
  const [shiftData, setShiftData] = useState<Shift>(shift);

  const save = useCallback((data: Shift) => {
    saveShift(data);
    setActiveShift(data);
  }, []);

  const updateShift = useCallback((updates: Partial<Shift>) => {
    const updated = { ...shiftData, ...updates };
    setShiftData(updated);
    save(updated);
  }, [shiftData, save]);

  const goNext = () => {
    if (currentStep < 5) setCurrentStep(currentStep + 1);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="glass-surface border-b border-border/50 px-4 py-3">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            <BrandLogo />
          </div>
          <Button variant="ghost" size="sm" onClick={onBack} className="text-muted-foreground text-xs">
            Voltar ao Dashboard
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-2xl p-4 space-y-4">
        {/* Step Indicator */}
        <div className="flex gap-1">
          {STEPS.map((s, i) => (
            <button
              key={s}
              onClick={() => { if (i <= currentStep || (i === 0 && shiftData.checkInTime)) setCurrentStep(i); }}
              className={`flex-1 h-1.5 rounded-full transition-colors ${
                i < currentStep ? 'bg-primary' : i === currentStep ? 'bg-primary animate-pulse-neon rounded-full' : 'bg-secondary'
              }`}
            />
          ))}
        </div>
        <p className="text-center text-xs text-muted-foreground">
          Etapa {currentStep + 1}/6 — <span className="text-foreground font-medium">{STEPS[currentStep]}</span>
        </p>

        <AnimatePresence mode="wait">
          <motion.div key={currentStep} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            {currentStep === 0 && <StepCheckIn shift={shiftData} onUpdate={updateShift} onNext={goNext} />}
            {currentStep === 1 && <StepAssessment shift={shiftData} onUpdate={updateShift} onNext={goNext} />}
            {currentStep === 2 && <StepVitals shift={shiftData} onUpdate={updateShift} onNext={goNext} />}
            {currentStep === 3 && <StepMedications shift={shiftData} onUpdate={updateShift} onNext={goNext} />}
            {currentStep === 4 && <StepIncidents shift={shiftData} onUpdate={updateShift} onNext={goNext} />}
            {currentStep === 5 && <StepCheckout shift={shiftData} onUpdate={updateShift} onComplete={onComplete} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

// ============ STEP 1: CHECK-IN ============
const StepCheckIn = ({ shift, onUpdate, onNext }: { shift: Shift; onUpdate: (u: Partial<Shift>) => void; onNext: () => void }) => {
  const [name, setName] = useState(shift.professionalName || '');
  const [error, setError] = useState('');

  const handleCheckin = () => {
    if (!name.trim()) { setError('Nome obrigatório'); return; }
    onUpdate({ professionalName: name.trim(), checkInTime: new Date().toISOString() });
    onNext();
  };

  return (
    <div className="glass-surface rounded-xl p-6 space-y-4">
      <h3 className="font-display text-lg font-bold">1. Check-in</h3>
      <div>
        <label className="mb-1.5 block text-xs text-muted-foreground">Nome completo do cuidador *</label>
        <Input value={name} onChange={e => { setName(e.target.value); setError(''); }} placeholder="Seu nome completo" className="bg-secondary" />
        {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
      </div>
      <Button onClick={handleCheckin} className="w-full font-semibold neon-glow">
        <Check className="mr-2 h-4 w-4" /> Realizar Check-in
      </Button>
    </div>
  );
};

// ============ STEP 2: ASSESSMENT (SCORE NURSΛ+) ============
const CRITERIA = [
  { key: 'neurological', label: 'Estado Neurológico / Consciência', options: ['Comatoso', 'Torporoso', 'Sonolento', 'Confuso', 'Alerta'], scores: [0, 5, 10, 15, 20] },
  { key: 'mobility', label: 'Mobilidade', options: ['Acamado', 'Auxílio total', 'Auxílio parcial', 'Supervisão', 'Independente'], scores: [0, 5, 10, 15, 20] },
  { key: 'nutrition', label: 'Alimentação e Hidratação', options: ['NPT/Jejum', 'SNE/SNG', 'VO restrita', 'VO assistida', 'VO normal'], scores: [0, 5, 10, 15, 20] },
  { key: 'elimination', label: 'Eliminações', options: ['SVD/Colostomia', 'Fralda total', 'Fralda parcial', 'Uso de comadre', 'Independente'], scores: [0, 5, 10, 15, 20] },
  { key: 'skinCondition', label: 'Condição da Pele', options: ['Lesão grau III-IV', 'Lesão grau I-II', 'Hiperemia', 'Ressecada', 'Íntegra'], scores: [0, 5, 10, 15, 20] },
];

const BRISTOL_OPTIONS = [
  { type: 1, label: 'Tipo 1', description: 'Caroços duros e separados (constipação grave)' },
  { type: 2, label: 'Tipo 2', description: 'Forma de salsicha granulosa (constipação)' },
  { type: 3, label: 'Tipo 3', description: 'Salsicha com fissuras (normal)' },
  { type: 4, label: 'Tipo 4', description: 'Lisa e macia (ideal)' },
  { type: 5, label: 'Tipo 5', description: 'Bolhas macias (baixa fibra)' },
  { type: 6, label: 'Tipo 6', description: 'Pastosa (trânsito acelerado)' },
  { type: 7, label: 'Tipo 7', description: 'Líquida (diarreia)' },
];

function getScoreClassification(score: number) {
  if (score <= 40) return { label: 'Crítico', color: 'text-red-500', bg: 'bg-red-500/10 border-red-500/30', emoji: '🔴' };
  if (score <= 70) return { label: 'Atenção', color: 'text-yellow-500', bg: 'bg-yellow-500/10 border-yellow-500/30', emoji: '🟡' };
  return { label: 'Estável', color: 'text-green-500', bg: 'bg-green-500/10 border-green-500/30', emoji: '🟢' };
}

const StepAssessment = ({ shift, onUpdate, onNext }: { shift: Shift; onUpdate: (u: Partial<Shift>) => void; onNext: () => void }) => {
  const [scores, setScores] = useState<Record<string, number>>(
    shift.nursaScore ? { neurological: shift.nursaScore.neurological, mobility: shift.nursaScore.mobility, nutrition: shift.nursaScore.nutrition, elimination: shift.nursaScore.elimination, skinCondition: shift.nursaScore.skinCondition } : {}
  );
  const [obs, setObs] = useState(shift.nursaScore?.observations || '');
  const [bowelCount, setBowelCount] = useState<string>(shift.nursaScore?.bowelMovementsCount?.toString() ?? '');
  const [bristolType, setBristolType] = useState<number | null>(shift.nursaScore?.bristolType ?? null);
  const [hydrationMl, setHydrationMl] = useState<string>(shift.nursaScore?.hydrationMl?.toString() ?? '');

  const total = Object.values(scores).reduce((a, b) => a + b, 0);
  const allCriteriaFilled = CRITERIA.every(c => scores[c.key] !== undefined);
  const allNewFieldsFilled = bowelCount.trim() !== '' && bristolType !== null && hydrationMl.trim() !== '';
  const allFilled = allCriteriaFilled && allNewFieldsFilled;
  const classification = getScoreClassification(total);

  const intestinalStatus = (bowelCount.trim() !== '' && bristolType !== null)
    ? calculateIntestinalStatus(+bowelCount, bristolType)
    : null;

  const intestinalClassification = intestinalStatus === 'Crítico'
    ? { emoji: '🔴', color: 'text-red-500', bg: 'bg-red-500/10 border-red-500/30' }
    : intestinalStatus === 'Atenção'
    ? { emoji: '🟡', color: 'text-yellow-500', bg: 'bg-yellow-500/10 border-yellow-500/30' }
    : { emoji: '🟢', color: 'text-green-500', bg: 'bg-green-500/10 border-green-500/30' };

  const handleSave = () => {
    if (!allFilled) return;
    const nursaScore: NursaScore = {
      neurological: scores.neurological,
      mobility: scores.mobility,
      nutrition: scores.nutrition,
      elimination: scores.elimination,
      skinCondition: scores.skinCondition,
      totalScore: total,
      observations: obs,
      bowelMovementsCount: +bowelCount,
      bristolType: bristolType!,
      hydrationMl: +hydrationMl,
      intestinalStatus: calculateIntestinalStatus(+bowelCount, bristolType!),
    };
    onUpdate({ nursaScore });
    onNext();
  };

  return (
    <div className="glass-surface rounded-xl p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg font-bold">2. Avaliação NURSΛ+</h3>
        <div className="flex items-center gap-2">
          <div className={`rounded-lg border px-3 py-1 ${classification.bg}`}>
            <span className={`font-display text-lg font-bold ${classification.color}`}>{total}</span>
            <span className="text-xs text-muted-foreground">/100</span>
          </div>
          {allCriteriaFilled && (
            <span className={`text-xs font-semibold ${classification.color}`}>
              {classification.emoji} {classification.label}
            </span>
          )}
        </div>
      </div>

      {CRITERIA.map(c => (
        <div key={c.key}>
          <label className="mb-1.5 block text-xs font-medium text-muted-foreground">{c.label}</label>
          <div className="grid grid-cols-5 gap-1">
            {c.options.map((opt, i) => (
              <button
                key={opt}
                onClick={() => setScores({ ...scores, [c.key]: c.scores[i] })}
                className={`rounded-md px-1 py-2 text-[10px] leading-tight transition-colors ${
                  scores[c.key] === c.scores[i] ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:text-foreground'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      ))}

      {/* EVACUAÇÃO */}
      <div className="border-t border-border/50 pt-4 space-y-3">
        <h4 className="text-sm font-semibold">Evacuação</h4>
        <div>
          <label className="mb-1.5 block text-xs text-muted-foreground">Quantidade de evacuações *</label>
          <Input
            type="number"
            min="0"
            value={bowelCount}
            onChange={e => setBowelCount(e.target.value)}
            placeholder="Ex: 0, 1, 2..."
            className="bg-secondary"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-muted-foreground">Tipo de fezes (Escala de Bristol) *</label>
          <div className="space-y-1">
            {BRISTOL_OPTIONS.map(b => (
              <button
                key={b.type}
                onClick={() => setBristolType(b.type)}
                className={`w-full rounded-md px-3 py-2 text-left text-xs transition-colors ${
                  bristolType === b.type ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:text-foreground'
                }`}
              >
                <span className="font-medium">{b.label}:</span> {b.description}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* STATUS INTESTINAL (automático) */}
      {intestinalStatus && (
        <div className={`rounded-lg border px-4 py-3 ${intestinalClassification.bg}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Status Intestinal</span>
            <span className={`text-sm font-bold ${intestinalClassification.color}`}>
              {intestinalClassification.emoji} {intestinalStatus}
            </span>
          </div>
        </div>
      )}

      {/* HIDRATAÇÃO */}
      <div className="border-t border-border/50 pt-4 space-y-3">
        <h4 className="text-sm font-semibold">Hidratação</h4>
        <div>
          <label className="mb-1.5 block text-xs text-muted-foreground">Quantidade de água ingerida (ml) *</label>
          <Input
            type="number"
            min="0"
            value={hydrationMl}
            onChange={e => setHydrationMl(e.target.value)}
            placeholder="Ex: 500 ml"
            className="bg-secondary"
          />
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs text-muted-foreground">Observações (opcional)</label>
        <Textarea value={obs} onChange={e => setObs(e.target.value)} className="bg-secondary" rows={2} />
      </div>

      <Button onClick={handleSave} disabled={!allFilled} className="w-full font-semibold neon-glow">
        Salvar Avaliação <ChevronRight className="ml-1 h-4 w-4" />
      </Button>
    </div>
  );
};

// ============ STEP 3: VITALS ============
const StepVitals = ({ shift, onUpdate, onNext }: { shift: Shift; onUpdate: (u: Partial<Shift>) => void; onNext: () => void }) => {
  const emptyVitals = { systolicBP: '', diastolicBP: '', heartRate: '', respiratoryRate: '', temperature: '', spo2: '', glucose: '', painScale: '', observations: '' };
  const [form, setForm] = useState<Record<string, string>>(emptyVitals);
  const [saved, setSaved] = useState(shift.vitalSigns.length);

  const fields = [
    { key: 'systolicBP', label: 'PA Sistólica', unit: 'mmHg' },
    { key: 'diastolicBP', label: 'PA Diastólica', unit: 'mmHg' },
    { key: 'heartRate', label: 'Freq. Cardíaca', unit: 'bpm' },
    { key: 'respiratoryRate', label: 'Freq. Respiratória', unit: 'irpm' },
    { key: 'temperature', label: 'Temperatura', unit: '°C' },
    { key: 'spo2', label: 'SpO2', unit: '%' },
    { key: 'glucose', label: 'Glicemia', unit: 'mg/dL' },
    { key: 'painScale', label: 'Dor (1-10)', unit: '' },
  ];

  const allFilled = fields.every(f => form[f.key]?.trim());

  const handleSave = () => {
    if (!allFilled) return;
    const vital: VitalSigns = {
      id: crypto.randomUUID(),
      shiftId: shift.id,
      timestamp: new Date().toISOString(),
      systolicBP: +form.systolicBP,
      diastolicBP: +form.diastolicBP,
      heartRate: +form.heartRate,
      respiratoryRate: +form.respiratoryRate,
      temperature: +form.temperature,
      spo2: +form.spo2,
      glucose: +form.glucose,
      painScale: +form.painScale,
      observations: form.observations,
    };
    onUpdate({ vitalSigns: [...shift.vitalSigns, vital] });
    setSaved(s => s + 1);
    setForm(emptyVitals);
  };

  return (
    <div className="glass-surface rounded-xl p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg font-bold">3. Sinais Vitais</h3>
        {saved > 0 && <span className="text-xs text-primary">{saved} registro(s) salvo(s)</span>}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {fields.map(f => (
          <div key={f.key}>
            <label className="mb-1 block text-[10px] text-muted-foreground">{f.label} {f.unit && `(${f.unit})`}</label>
            <Input type="number" value={form[f.key]} onChange={e => setForm({...form, [f.key]: e.target.value})} className="bg-secondary" />
          </div>
        ))}
      </div>

      <div>
        <label className="mb-1 block text-xs text-muted-foreground">Observações (opcional)</label>
        <Textarea value={form.observations} onChange={e => setForm({...form, observations: e.target.value})} className="bg-secondary" rows={2} />
      </div>

      <div className="flex gap-2">
        <Button onClick={handleSave} disabled={!allFilled} className="flex-1 font-semibold neon-glow">
          <Check className="mr-1 h-4 w-4" /> Salvar
        </Button>
        <Button onClick={handleSave} disabled={!allFilled} variant="outline" className="border-primary text-primary hover:bg-primary/10">
          <Plus className="mr-1 h-4 w-4" /> Novo
        </Button>
      </div>

      {saved > 0 && (
        <Button onClick={onNext} variant="outline" className="w-full border-primary text-primary hover:bg-primary/10">
          Avançar <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      )}
    </div>
  );
};

// ============ STEP 4: MEDICATIONS ============
const StepMedications = ({ shift, onUpdate, onNext }: { shift: Shift; onUpdate: (u: Partial<Shift>) => void; onNext: () => void }) => {
  const medications = getMedications();
  const [admins, setAdmins] = useState<Record<string, { administered: boolean | null; obs: string }>>(
    Object.fromEntries(medications.map(m => [m.id, { administered: null, obs: '' }]))
  );

  const allDone = medications.every(m => admins[m.id]?.administered !== null);

  const handleConfirm = () => {
    if (!allDone) return;
    const medAdmins: MedicationAdmin[] = medications.map(m => ({
      id: crypto.randomUUID(),
      shiftId: shift.id,
      medicationId: m.id,
      administered: admins[m.id].administered!,
      timestamp: new Date().toISOString(),
      observations: admins[m.id].obs,
    }));
    onUpdate({ medicationAdmins: [...shift.medicationAdmins, ...medAdmins] });
    onNext();
  };

  return (
    <div className="glass-surface rounded-xl p-6 space-y-4">
      <h3 className="font-display text-lg font-bold">4. Medicamentos</h3>

      <div className="space-y-3">
        {medications.map(m => (
          <div key={m.id} className="rounded-lg bg-secondary p-3 space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-medium text-sm">{m.name} <span className="text-muted-foreground">{m.dose}</span></p>
                <p className="text-xs text-muted-foreground">{m.route} • {m.frequency} • {m.condition}</p>
              </div>
              <div className="flex gap-1">
                <button
                  onClick={() => setAdmins({ ...admins, [m.id]: { ...admins[m.id], administered: true } })}
                  className={`rounded-md p-1.5 transition-colors ${admins[m.id]?.administered === true ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'}`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setAdmins({ ...admins, [m.id]: { ...admins[m.id], administered: false } })}
                  className={`rounded-md p-1.5 transition-colors ${admins[m.id]?.administered === false ? 'bg-destructive text-destructive-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            {admins[m.id]?.administered === false && (
              <Input
                placeholder="Motivo da não administração"
                value={admins[m.id]?.obs || ''}
                onChange={e => setAdmins({ ...admins, [m.id]: { ...admins[m.id], obs: e.target.value } })}
                className="bg-muted text-xs"
              />
            )}
          </div>
        ))}
      </div>

      <Button onClick={handleConfirm} disabled={!allDone} className="w-full font-semibold neon-glow">
        Confirmar Administração <ChevronRight className="ml-1 h-4 w-4" />
      </Button>
    </div>
  );
};

// ============ STEP 5: INCIDENTS ============
const StepIncidents = ({ shift, onUpdate, onNext }: { shift: Shift; onUpdate: (u: Partial<Shift>) => void; onNext: () => void }) => {
  const [hasIncident, setHasIncident] = useState<boolean | null>(null);
  const [description, setDescription] = useState('');
  const [obs, setObs] = useState('');

  const handleNoIncident = () => {
    setHasIncident(false);
    onNext();
  };

  const handleSaveIncident = () => {
    if (!description.trim()) return;
    const incident: Incident = {
      id: crypto.randomUUID(),
      shiftId: shift.id,
      description: description.trim(),
      timestamp: new Date().toISOString(),
      observations: obs,
    };
    onUpdate({ incidents: [...shift.incidents, incident] });
    onNext();
  };

  return (
    <div className="glass-surface rounded-xl p-6 space-y-4">
      <h3 className="font-display text-lg font-bold">5. Intercorrências</h3>

      {hasIncident === null && (
        <div className="flex gap-3">
          <Button onClick={handleNoIncident} variant="outline" className="flex-1 border-primary text-primary hover:bg-primary/10">
            <CheckCircle2 className="mr-2 h-4 w-4" /> Sem intercorrências
          </Button>
          <Button onClick={() => setHasIncident(true)} variant="outline" className="flex-1 border-destructive text-destructive hover:bg-destructive/10">
            <AlertTriangle className="mr-2 h-4 w-4" /> Registrar
          </Button>
        </div>
      )}

      {hasIncident && (
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Descrição *</label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} className="bg-secondary" rows={3} />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Observações</label>
            <Textarea value={obs} onChange={e => setObs(e.target.value)} className="bg-secondary" rows={2} />
          </div>
          <Button onClick={handleSaveIncident} disabled={!description.trim()} className="w-full font-semibold neon-glow">
            Salvar Intercorrência <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
};

// ============ STEP 6: CHECKOUT ============
const StepCheckout = ({ shift, onUpdate, onComplete }: { shift: Shift; onUpdate: (u: Partial<Shift>) => void; onComplete: () => void }) => {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [evolutionText, setEvolutionText] = useState<string | null>(shift.generatedEvolutionText || null);
  const [copied, setCopied] = useState(false);

  const handleCheckout = () => {
    if (!name.trim()) { setError('Nome obrigatório'); return; }

    const patient = getCurrentPatient();
    const updatedShift: Partial<Shift> = {
      checkOutTime: new Date().toISOString(),
      status: 'completed' as const,
      professionalName: shift.professionalName || name.trim(),
    };

    // Generate evolution text
    if (patient) {
      const finalShift = { ...shift, ...updatedShift, professionalName: updatedShift.professionalName! };
      const text = generateEvolutionText(patient, finalShift);
      updatedShift.generatedEvolutionText = text;
      setEvolutionText(text);
    }

    onUpdate(updatedShift);
    setActiveShift(null);
  };

  const handleCopy = async () => {
    if (!evolutionText) return;
    try {
      await navigator.clipboard.writeText(evolutionText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
      const ta = document.createElement('textarea');
      ta.value = evolutionText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="glass-surface rounded-xl p-6 space-y-4">
      <h3 className="font-display text-lg font-bold">6. Check-out</h3>

      {!evolutionText ? (
        <>
          <div className="rounded-lg bg-primary/5 border border-primary/20 p-4 space-y-2 text-sm">
            <p><span className="text-muted-foreground">Cuidador:</span> {shift.professionalName}</p>
            {shift.nursaScore && <p><span className="text-muted-foreground">Score NURSΛ+:</span> {shift.nursaScore.totalScore}/100 — {getScoreClassification(shift.nursaScore.totalScore).emoji} {getScoreClassification(shift.nursaScore.totalScore).label}</p>}
            <p><span className="text-muted-foreground">Sinais Vitais:</span> {shift.vitalSigns.length} registro(s)</p>
            <p><span className="text-muted-foreground">Medicamentos:</span> {shift.medicationAdmins.length} registro(s)</p>
            <p><span className="text-muted-foreground">Intercorrências:</span> {shift.incidents.length}</p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-muted-foreground">Nome completo do profissional *</label>
            <Input value={name} onChange={e => { setName(e.target.value); setError(''); }} placeholder="Confirme seu nome completo" className="bg-secondary" />
            {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
          </div>

          <Button onClick={handleCheckout} className="w-full h-14 text-lg font-bold neon-glow">
            Finalizar Plantão
          </Button>
        </>
      ) : (
        <>
          <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 space-y-2">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-semibold text-primary">📋 Evolução de Enfermagem</h4>
              <Button variant="outline" size="sm" onClick={handleCopy} className="text-xs border-primary text-primary hover:bg-primary/10">
                {copied ? <><ClipboardCheck className="mr-1 h-3.5 w-3.5" /> Copiado!</> : <><Copy className="mr-1 h-3.5 w-3.5" /> Copiar</>}
              </Button>
            </div>
            <div className="whitespace-pre-line text-sm leading-relaxed text-foreground bg-background rounded-lg p-4 border border-border/50 max-h-80 overflow-y-auto">
              {evolutionText}
            </div>
          </div>

          <Button onClick={onComplete} className="w-full h-14 text-lg font-bold neon-glow">
            Voltar ao Dashboard
          </Button>
        </>
      )}
    </div>
  );
};

export default ShiftFlow;
