import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Patient, Shift, Medication } from '@/types/nursa';
import {
  fetchShiftsForPatient,
  updatePatientRecord,
  getActiveShift,
  fetchMedicationsForPatient,
} from '@/lib/store';
import { patientEditSchema } from '@/lib/validation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Activity,
  LogOut,
  User,
  Heart,
  AlertTriangle,
  Calendar,
  Play,
  Edit2,
  Save,
  X,
  Pill,
  BarChart3,
  FileText,
  Sparkles,
  Loader2,
} from 'lucide-react';
import PatientCharts, { PatientChartData } from '@/components/PatientCharts';
import { BrandLogo } from '@/components/BrandLogo';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  SmartBannerView,
  NursaScoreIconic,
  VitalsCardRow,
  ClinicalMonitor,
  TrendsPanel,
  EvolutionStructured,
} from '@/components/ClinicalPanels';
import { toast } from 'sonner';

interface DashboardProps {
  patient: Patient;
  onPatientUpdated: (patient: Patient) => void;
  onStartShift: () => void;
  onResumeShift: () => void;
  onLogout: () => void;
  onChangePatient: () => void;
}

function getScoreClassification(score: number) {
  if (score <= 40) return { label: 'Crítico', color: 'text-red-500', emoji: '🔴' };
  if (score <= 70) return { label: 'Atenção', color: 'text-yellow-500', emoji: '🟡' };
  return { label: 'Estável', color: 'text-green-500', emoji: '🟢' };
}

const Dashboard = ({
  patient,
  onPatientUpdated,
  onStartShift,
  onResumeShift,
  onLogout,
  onChangePatient,
}: DashboardProps) => {
  const [tab, setTab] = useState<'info' | 'monitor' | 'shifts' | 'vitals' | 'incidents' | 'medications' | 'charts'>('monitor');
  const [editing, setEditing] = useState(false);
  const [editData, setEditData] = useState(patient);
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loadingShifts, setLoadingShifts] = useState(true);
  const [shiftsError, setShiftsError] = useState<string | null>(null);
  const [allMedications, setAllMedications] = useState<Medication[]>([]);

  const activeShift = getActiveShift();
  const hasActive = activeShift && activeShift.patientId === patient.id && activeShift.status === 'active';

  useEffect(() => {
    let active = true;
    setLoadingShifts(true);
    setEditData(patient);

    Promise.all([
      fetchShiftsForPatient(patient.id),
      fetchMedicationsForPatient(patient.id),
    ]).then(([shiftRes, meds]) => {
      if (!active) return;
      setShifts(shiftRes.shifts);
      setShiftsError(shiftRes.error);
      setAllMedications(meds);
      setLoadingShifts(false);
    });

    return () => { active = false; };
  }, [patient]);

  const saveEdit = async () => {
    setEditError('');
    const parsed = patientEditSchema.safeParse({
      name: editData.name,
      age: Number(editData.age),
      sex: editData.sex === 'M' || editData.sex === 'F' ? editData.sex : '',
      city: editData.city,
      diagnosis: editData.diagnosis,
      carePlan: editData.carePlan,
    });

    if (!parsed.success) {
      setEditError(parsed.error.issues[0]?.message || 'Dados do paciente inválidos.');
      return;
    }

    const updatedPatient: Patient = {
      ...patient,
      ...parsed.data,
    };

    setSavingEdit(true);
    const { error } = await updatePatientRecord(updatedPatient);
    setSavingEdit(false);

    if (error) {
      setEditError(error);
      return;
    }

    onPatientUpdated(updatedPatient);
    setEditing(false);
    toast.success('Dados do paciente atualizados.');
  };

  const tabs = [
    { key: 'info' as const, icon: User, label: 'Paciente' },
    { key: 'monitor' as const, icon: Sparkles, label: 'Monitor' },
    { key: 'shifts' as const, icon: Calendar, label: 'Plantões' },
    { key: 'vitals' as const, icon: Heart, label: 'Sinais Vitais' },
    { key: 'incidents' as const, icon: AlertTriangle, label: 'Intercorrências' },
    { key: 'medications' as const, icon: Pill, label: 'Medicações' },
    { key: 'charts' as const, icon: BarChart3, label: 'Gráficos' },
  ];

  // Dados reais dos gráficos clínicos (corrigido: não deriva mais hidratação nem hemoglobina de SpO2)
  const chartData: PatientChartData = (() => {
    const sortedShifts = [...shifts].sort(
      (a, b) => new Date(a.checkInTime).getTime() - new Date(b.checkInTime).getTime()
    );
    const allVitals = sortedShifts
      .flatMap(s => s.vitalSigns)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    const formatDate = (ts: string) => {
      try { return format(new Date(ts), 'dd/MM', { locale: ptBR }); } catch { return ts; }
    };

    return {
      hidratação: sortedShifts
        .filter(s => s.nursaScore?.hydrationMl !== undefined)
        .map(s => ({ data: formatDate(s.checkInTime), valor: s.nursaScore!.hydrationMl })),
      glicemia: allVitals.map(v => ({ data: formatDate(v.timestamp), valor: v.glucose })),
      pressão: allVitals.map(v => ({ data: formatDate(v.timestamp), sistólica: v.systolicBP, diastólica: v.diastolicBP })),
      saturação: allVitals.map(v => ({ data: formatDate(v.timestamp), valor: v.spo2 })),
    };
  })();

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="glass-surface border-b border-border/50 px-4 py-3">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            <BrandLogo />
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onChangePatient} className="text-xs text-muted-foreground">
              Trocar
            </Button>
            <Button variant="ghost" size="icon" onClick={onLogout} className="text-muted-foreground" aria-label="Sair">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-2xl p-4 space-y-4">
        {/* Smart Banner */}
        <SmartBannerView shifts={shifts} />

        {/* Patient Header */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-surface rounded-xl p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-mono text-primary">{patient.code}</p>
              <h2 className="font-display text-xl font-bold">{patient.name}</h2>
              <p className="text-sm text-muted-foreground">
                {patient.age > 0 ? `${patient.age} anos` : ''}
                {patient.sex ? ` • ${patient.sex === 'M' ? 'Masculino' : patient.sex === 'F' ? 'Feminino' : patient.sex}` : ''}
                {patient.city ? ` • ${patient.city}` : ''}
                {patient.diagnosis ? ` • ${patient.diagnosis}` : ''}
              </p>
            </div>
          </div>
        </motion.div>

        {shiftsError && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2 text-xs text-destructive" role="alert">
            {shiftsError}
          </div>
        )}

        {/* Start/Resume Shift Button */}
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 }}>
          {hasActive ? (
            <Button onClick={onResumeShift} className="w-full h-14 text-lg font-bold neon-glow animate-pulse-neon">
              <Play className="mr-2 h-5 w-5" /> Continuar Plantão
            </Button>
          ) : (
            <Button onClick={onStartShift} className="w-full h-14 text-lg font-bold neon-glow">
              <Play className="mr-2 h-5 w-5" /> Iniciar Plantão
            </Button>
          )}
        </motion.div>

        {/* Tabs */}
        <div className="flex gap-1 rounded-lg bg-secondary p-1 overflow-x-auto">
          {tabs.map(t => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`flex-1 flex items-center justify-center gap-1 rounded-md px-2 py-2 text-xs font-medium transition-colors whitespace-nowrap min-w-0 ${
                tab === t.key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <t.icon className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline truncate">{t.label}</span>
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {loadingShifts ? (
          <div className="glass-surface rounded-xl p-8 flex items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando dados clínicos...
          </div>
        ) : (
          <motion.div key={tab} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}>
            {tab === 'monitor' && (
              <div className="space-y-3">
                <ClinicalMonitor shifts={shifts} />
                <TrendsPanel shifts={shifts} />
              </div>
            )}

            {tab === 'info' && (
              <div className="glass-surface rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-semibold">Informações do Paciente</h3>
                  {!editing ? (
                    <Button variant="ghost" size="sm" onClick={() => { setEditData(patient); setEditError(''); setEditing(true); }}>
                      <Edit2 className="mr-1 h-3.5 w-3.5" /> Editar
                    </Button>
                  ) : (
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm" onClick={() => { setEditing(false); setEditError(''); }}><X className="h-3.5 w-3.5" /></Button>
                      <Button size="sm" onClick={saveEdit} disabled={savingEdit}>
                        {savingEdit ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1 h-3.5 w-3.5" />}
                        Salvar
                      </Button>
                    </div>
                  )}
                </div>
                {editing ? (
                  <div className="space-y-3">
                    <div><label className="text-xs text-muted-foreground">Nome</label><Input value={editData.name} maxLength={120} onChange={e => setEditData({ ...editData, name: e.target.value })} className="bg-secondary" /></div>
                    <div><label className="text-xs text-muted-foreground">Idade</label><Input type="number" min={0} max={130} value={editData.age} onChange={e => setEditData({ ...editData, age: Number(e.target.value) })} className="bg-secondary" /></div>
                    <div>
                      <label className="text-xs text-muted-foreground">Sexo</label>
                      <div className="flex gap-2 mt-1">
                        {['M', 'F'].map(s => (
                          <button key={s} type="button" onClick={() => setEditData({ ...editData, sex: s })} className={`flex-1 rounded-md px-3 py-2 text-sm transition-colors ${editData.sex === s ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:text-foreground'}`}>
                            {s === 'M' ? 'Masculino' : 'Feminino'}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div><label className="text-xs text-muted-foreground">Cidade</label><Input value={editData.city} maxLength={100} onChange={e => setEditData({ ...editData, city: e.target.value })} className="bg-secondary" /></div>
                    <div><label className="text-xs text-muted-foreground">Diagnóstico</label><Textarea value={editData.diagnosis} maxLength={500} onChange={e => setEditData({ ...editData, diagnosis: e.target.value })} className="bg-secondary" /></div>
                    <div><label className="text-xs text-muted-foreground">Plano de Cuidados</label><Textarea value={editData.carePlan} maxLength={2000} onChange={e => setEditData({ ...editData, carePlan: e.target.value })} className="bg-secondary" /></div>
                    {editError && <p className="text-xs text-destructive" role="alert">{editError}</p>}
                  </div>
                ) : (
                  <div className="space-y-2 text-sm">
                    <div><span className="text-muted-foreground">Diagnóstico:</span> <span>{patient.diagnosis || 'Não informado'}</span></div>
                    <div><span className="text-muted-foreground">Plano de Cuidados:</span> <span>{patient.carePlan || 'Não informado'}</span></div>
                  </div>
                )}
              </div>
            )}

            {tab === 'shifts' && (
              <div className="space-y-2">
                {shifts.length === 0 ? (
                  <div className="glass-surface rounded-xl p-8 text-center text-muted-foreground text-sm">Nenhum plantão registrado</div>
                ) : shifts.map(s => (
                  <ShiftCard key={s.id} shift={s} patient={patient} />
                ))}
              </div>
            )}

            {tab === 'vitals' && (
              <div className="space-y-3">
                {shifts.filter(s => s.vitalSigns.length > 0).length === 0 ? (
                  <div className="glass-surface rounded-xl p-8 text-center text-muted-foreground text-sm">Nenhum registro de sinais vitais</div>
                ) : shifts.filter(s => s.vitalSigns.length > 0).map(s => (
                  <div key={s.id} className="glass-surface rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-primary font-mono">{format(new Date(s.checkInTime), "dd/MM/yyyy", { locale: ptBR })}</p>
                      <p className="text-xs text-muted-foreground">👤 {s.professionalName}</p>
                    </div>
                    {s.vitalSigns.map(v => (
                      <div key={v.id} className="space-y-2">
                        <p className="text-[10px] text-muted-foreground">🕐 {format(new Date(v.timestamp), "HH:mm", { locale: ptBR })}</p>
                        <div className="grid grid-cols-4 gap-2 text-xs">
                          <div className="rounded-md bg-secondary p-2 text-center"><span className="text-muted-foreground block text-[10px]">PA</span>{v.systolicBP}/{v.diastolicBP}</div>
                          <div className="rounded-md bg-secondary p-2 text-center"><span className="text-muted-foreground block text-[10px]">FC</span>{v.heartRate} bpm</div>
                          <div className="rounded-md bg-secondary p-2 text-center"><span className="text-muted-foreground block text-[10px]">FR</span>{v.respiratoryRate} irpm</div>
                          <div className="rounded-md bg-secondary p-2 text-center"><span className="text-muted-foreground block text-[10px]">Temp</span>{v.temperature}°C</div>
                          <div className="rounded-md bg-secondary p-2 text-center"><span className="text-muted-foreground block text-[10px]">SpO2</span>{v.spo2}%</div>
                          <div className="rounded-md bg-secondary p-2 text-center"><span className="text-muted-foreground block text-[10px]">Glicemia</span>{v.glucose} mg/dL</div>
                          <div className="rounded-md bg-secondary p-2 text-center"><span className="text-muted-foreground block text-[10px]">Dor</span>{v.painScale}/10</div>
                          <div className="rounded-md bg-secondary p-2 text-center"><span className="text-muted-foreground block text-[10px]">—</span></div>
                        </div>
                        {v.observations && <p className="text-xs text-muted-foreground italic">Obs: {v.observations}</p>}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {tab === 'incidents' && (
              <div className="space-y-2">
                {shifts.flatMap(s => s.incidents).length === 0 ? (
                  <div className="glass-surface rounded-xl p-8 text-center text-muted-foreground text-sm">Nenhuma intercorrência registrada</div>
                ) : shifts.filter(s => s.incidents.length > 0).map(s => (
                  <div key={s.id}>
                    {s.incidents.map(i => (
                      <div key={i.id} className="glass-surface rounded-xl p-4">
                        <p className="text-xs text-primary font-mono mb-1">{format(new Date(i.timestamp), "dd/MM/yyyy HH:mm", { locale: ptBR })}</p>
                        <p className="text-sm">{i.description}</p>
                        {i.observations && <p className="text-xs text-muted-foreground mt-1">{i.observations}</p>}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {tab === 'medications' && (
              <div className="space-y-3">
                {shifts.filter(s => s.medicationAdmins.length > 0).length === 0 ? (
                  <div className="glass-surface rounded-xl p-8 text-center text-muted-foreground text-sm">Nenhuma medicação registrada</div>
                ) : shifts.filter(s => s.medicationAdmins.length > 0).map(s => (
                  <div key={s.id} className="glass-surface rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-primary font-mono">{format(new Date(s.checkInTime), "dd/MM/yyyy", { locale: ptBR })}</p>
                      <p className="text-xs text-muted-foreground">👤 {s.professionalName}</p>
                    </div>
                    {s.medicationAdmins.map(ma => {
                      const med = allMedications.find(m => m.id === ma.medicationId);
                      return (
                        <div key={ma.id} className="rounded-lg bg-secondary p-3 space-y-1">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-medium">{med?.name || 'Medicamento'} <span className="text-muted-foreground">{med?.dose}</span></p>
                              <p className="text-xs text-muted-foreground">{med?.route} • {med?.frequency} • {med?.condition}</p>
                            </div>
                            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                              ma.administered ? 'bg-green-500/15 text-green-500' : 'bg-red-500/15 text-red-500'
                            }`}>
                              {ma.administered ? '✅ Administrado' : '❌ Não administrado'}
                            </span>
                          </div>
                          <p className="text-[10px] text-muted-foreground">🕐 {format(new Date(ma.timestamp), "HH:mm", { locale: ptBR })}</p>
                          {ma.observations && <p className="text-xs text-muted-foreground italic">Motivo: {ma.observations}</p>}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}

            {tab === 'charts' && (
              <div className="glass-surface rounded-xl p-4">
                <h3 className="font-display font-semibold mb-3">Gráficos do Paciente</h3>
                {shifts.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">Nenhum dado disponível para gráficos.</p>
                ) : (
                  <PatientCharts dados={chartData} />
                )}
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
};

const BRISTOL_LABELS: Record<number, string> = {
  1: 'Tipo 1 – Caroços duros',
  2: 'Tipo 2 – Salsicha granulosa',
  3: 'Tipo 3 – Salsicha c/ fissuras',
  4: 'Tipo 4 – Lisa e macia',
  5: 'Tipo 5 – Bolhas macias',
  6: 'Tipo 6 – Pastosa',
  7: 'Tipo 7 – Líquida',
};

const ShiftCard = ({ shift, patient }: { shift: Shift; patient: Patient }) => {
  const [showEvolution, setShowEvolution] = useState(false);
  const classification = shift.nursaScore ? getScoreClassification(shift.nursaScore.totalScore) : null;
  const lastVital = shift.vitalSigns.length > 0 ? shift.vitalSigns[shift.vitalSigns.length - 1] : null;

  return (
    <div className="glass-surface rounded-xl p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-primary font-mono">{format(new Date(shift.checkInTime), "dd/MM/yyyy", { locale: ptBR })}</p>
          <p className="text-sm font-medium">{shift.professionalName}</p>
        </div>
        <div className="text-right text-xs text-muted-foreground">
          <p>In: {format(new Date(shift.checkInTime), "HH:mm")}</p>
          {shift.checkOutTime && <p>Out: {format(new Date(shift.checkOutTime), "HH:mm")}</p>}
        </div>
      </div>
      <div className="mt-2 flex gap-2 text-xs flex-wrap">
        <span className={`rounded-full px-2 py-0.5 ${shift.status === 'active' ? 'bg-primary/20 text-primary' : 'bg-secondary text-muted-foreground'}`}>
          {shift.status === 'active' ? 'Em andamento' : 'Finalizado'}
        </span>
        {classification && (
          <span className={`rounded-full px-2 py-0.5 ${classification.color}`}>
            {classification.emoji} Score: {shift.nursaScore!.totalScore}/100 — {classification.label}
          </span>
        )}
        <span className="rounded-full bg-secondary px-2 py-0.5 text-muted-foreground">{shift.vitalSigns.length} SV</span>
      </div>

      {lastVital && (
        <div className="mt-3 border-t border-border/50 pt-3 space-y-2">
          <p className="text-xs font-semibold text-muted-foreground">Sinais Vitais</p>
          <VitalsCardRow vital={lastVital} />
        </div>
      )}

      {shift.nursaScore && (
        <div className="mt-3 border-t border-border/50 pt-3 space-y-2">
          <p className="text-xs font-semibold text-muted-foreground">Avaliação NURSΛ+</p>
          <NursaScoreIconic score={shift.nursaScore} hydrationMl={shift.nursaScore.hydrationMl} />
          {(shift.nursaScore.bowelMovementsCount !== undefined || shift.nursaScore.bristolType !== undefined) && (
            <div className="mt-2 space-y-1 text-xs">
              {shift.nursaScore.intestinalStatus && (
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Status Intestinal</span>
                  <span className={`font-bold ${
                    shift.nursaScore.intestinalStatus === 'Crítico' ? 'text-red-500' :
                    shift.nursaScore.intestinalStatus === 'Atenção' ? 'text-yellow-500' : 'text-green-500'
                  }`}>
                    {shift.nursaScore.intestinalStatus === 'Crítico' ? '🔴' : shift.nursaScore.intestinalStatus === 'Atenção' ? '🟡' : '🟢'} {shift.nursaScore.intestinalStatus}
                  </span>
                </div>
              )}
              <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                {shift.nursaScore.bowelMovementsCount !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Evacuações</span>
                    <span className="font-medium">{shift.nursaScore.bowelMovementsCount}x</span>
                  </div>
                )}
                {shift.nursaScore.bristolType !== undefined && (
                  <div className="flex justify-between col-span-2">
                    <span className="text-muted-foreground">Bristol</span>
                    <span className="font-medium">{BRISTOL_LABELS[shift.nursaScore.bristolType] || `Tipo ${shift.nursaScore.bristolType}`}</span>
                  </div>
                )}
              </div>
            </div>
          )}
          {shift.nursaScore.observations && (
            <p className="text-xs text-muted-foreground italic mt-1">Obs: {shift.nursaScore.observations}</p>
          )}
        </div>
      )}

      <div className="mt-3 border-t border-border/50 pt-3">
        <button
          type="button"
          onClick={() => setShowEvolution(!showEvolution)}
          className="flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
        >
          <FileText className="h-3.5 w-3.5" />
          {showEvolution ? 'Ocultar' : 'Ver'} Evolução de Enfermagem
        </button>
        {showEvolution && (
          <div className="mt-3">
            <EvolutionStructured patient={patient} shift={shift} />
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
