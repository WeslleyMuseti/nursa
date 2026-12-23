import { useState } from 'react';
import { motion } from 'framer-motion';
import { Shift, VitalSigns, NursaScore } from '@/types/nursa';
import { Patient } from '@/types/nursa';
import {
  vitalSeverity, scoreItemSeverity, severityColorClasses,
  generateAlerts, generateBanner, buildTrends, buildEvolutionSections,
} from '@/lib/clinical-analysis';
import { Brain, Footprints, UtensilsCrossed, Droplet, Bandage, Toilet, Heart, Candy, Activity, Wind, Thermometer, Frown, Copy, ClipboardCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LineChart, Line, ResponsiveContainer, YAxis } from 'recharts';

// ============ Smart Banner ============
export function SmartBannerView({ shifts }: { shifts: Shift[] }) {
  const banner = generateBanner(shifts);
  if (!banner) return null;
  const c = severityColorClasses(banner.severity);
  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
      className={`rounded-xl border-2 ${c.border} ${c.bg} p-3 flex items-start gap-3`}>
      <span className="text-2xl leading-none">{banner.icon}</span>
      <div className="flex-1">
        <p className={`text-xs font-bold tracking-wider ${c.text}`}>{banner.title}</p>
        <p className="text-sm text-foreground mt-0.5">{banner.description}</p>
      </div>
    </motion.div>
  );
}

// ============ NURSΛ+ Iconic Score ============
const SCORE_ITEMS: { key: keyof NursaScore; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'neurological', label: 'Estado Neurológico', Icon: Brain },
  { key: 'mobility', label: 'Mobilidade', Icon: Footprints },
  { key: 'nutrition', label: 'Alimentação', Icon: UtensilsCrossed },
  { key: 'elimination', label: 'Eliminações', Icon: Toilet },
  { key: 'skinCondition', label: 'Condição da Pele', Icon: Bandage },
];

export function NursaScoreIconic({ score, hydrationMl }: { score: NursaScore; hydrationMl?: number }) {
  const items = [
    ...SCORE_ITEMS.map(i => ({ ...i, value: score[i.key] as number, max: 20 })),
  ];
  const hydSev = hydrationMl !== undefined ? (hydrationMl < 1000 ? 'critical' : hydrationMl < 1500 ? 'warning' : 'normal') : 'normal';

  return (
    <div className="grid grid-cols-2 gap-2">
      {items.map(({ key, label, Icon, value, max }) => {
        const sev = scoreItemSeverity(value);
        const c = severityColorClasses(sev);
        return (
          <div key={String(key)} className={`rounded-lg border ${c.border} ${c.bg} p-2.5 flex items-center gap-2.5`}>
            <div className={`h-8 w-8 rounded-md ${c.bg} border ${c.border} flex items-center justify-center shrink-0`}>
              <Icon className={`h-4 w-4 ${c.text}`} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-muted-foreground leading-tight truncate">{label}</p>
              <p className={`text-sm font-bold ${c.text}`}>{value}/{max}</p>
            </div>
          </div>
        );
      })}
      {hydrationMl !== undefined && (
        <div className={`rounded-lg border ${severityColorClasses(hydSev as any).border} ${severityColorClasses(hydSev as any).bg} p-2.5 flex items-center gap-2.5 col-span-2`}>
          <div className={`h-8 w-8 rounded-md ${severityColorClasses(hydSev as any).bg} border ${severityColorClasses(hydSev as any).border} flex items-center justify-center shrink-0`}>
            <Droplet className={`h-4 w-4 ${severityColorClasses(hydSev as any).text}`} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-muted-foreground leading-tight">Hidratação</p>
            <p className={`text-sm font-bold ${severityColorClasses(hydSev as any).text}`}>{hydrationMl} ml</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ============ Vital Signs Cards ============
export function VitalsCardRow({ vital }: { vital: VitalSigns }) {
  const cards = [
    { key: 'hr', label: 'FC', unit: 'bpm', value: `${vital.heartRate}`, sev: vitalSeverity('hr', vital.heartRate), Icon: Heart, iconColor: 'text-rose-500' },
    { key: 'sysBP', label: 'PA', unit: 'mmHg', value: `${vital.systolicBP}×${vital.diastolicBP}`, sev: vitalSeverity('sysBP', vital.systolicBP), Icon: Activity, iconColor: 'text-red-500' },
    { key: 'spo2', label: 'SatO₂', unit: '%', value: `${vital.spo2}`, sev: vitalSeverity('spo2', vital.spo2), Icon: Wind, iconColor: 'text-sky-500' },
    { key: 'temp', label: 'Temp', unit: '°C', value: `${vital.temperature}`, sev: vitalSeverity('temp', vital.temperature), Icon: Thermometer, iconColor: 'text-orange-500' },
    { key: 'glucose', label: 'HGT', unit: 'mg/dL', value: `${vital.glucose}`, sev: vitalSeverity('glucose', vital.glucose), Icon: Candy, iconColor: 'text-yellow-600' },
    { key: 'pain', label: 'Dor', unit: '/10', value: `${vital.painScale}`, sev: vitalSeverity('pain', vital.painScale), Icon: Frown, iconColor: 'text-fuchsia-500' },
  ];
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x">
      {cards.map(c => {
        const sc = severityColorClasses(c.sev);
        return (
          <div key={c.key} className={`snap-start shrink-0 w-[110px] rounded-xl border ${sc.border} ${c.sev === 'normal' ? 'bg-card' : sc.bg} p-2.5`}>
            <div className="flex items-center gap-1.5">
              <c.Icon className={`h-3.5 w-3.5 ${c.iconColor}`} />
              <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">{c.label}</span>
            </div>
            <p className={`mt-1 font-bold text-base ${sc.text}`}>{c.value}</p>
            <p className="text-[10px] text-muted-foreground">{c.unit}</p>
          </div>
        );
      })}
    </div>
  );
}

// ============ Clinical Monitor (Alerts) ============
export function ClinicalMonitor({ shifts }: { shifts: Shift[] }) {
  const alerts = generateAlerts(shifts);
  return (
    <div className="glass-surface rounded-xl p-4 space-y-2.5">
      <div className="flex items-center gap-2">
        <div className="h-2 w-2 rounded-full bg-primary animate-pulse" />
        <h3 className="font-display font-semibold">Monitor Inteligente NURSΛ+</h3>
      </div>
      {alerts.length === 0 ? (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 flex items-center gap-2">
          <span>🟢</span>
          <p className="text-sm text-emerald-700">Nenhum alerta clínico identificado.</p>
        </div>
      ) : alerts.map(a => {
        const c = severityColorClasses(a.severity);
        return (
          <div key={a.id} className={`rounded-lg border ${c.border} ${c.bg} p-3 flex items-start gap-2.5`}>
            <span className="text-lg leading-none">{a.icon}</span>
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-semibold ${c.text}`}>{a.title}</p>
              <p className="text-xs text-foreground/80 mt-0.5">{a.description}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ============ Trends (sparklines) ============
export function TrendsPanel({ shifts }: { shifts: Shift[] }) {
  const trends = buildTrends(shifts);
  if (trends.length === 0) return null;
  const arrow = (d: string, good: string) => {
    if (d === 'stable') return { icon: '➡', color: 'text-muted-foreground', label: 'Estável' };
    const positive = (good === 'up' && d === 'up') || (good === 'down' && d === 'down');
    if (good === 'either') return { icon: d === 'up' ? '⬆' : '⬇', color: 'text-primary', label: d === 'up' ? 'Aumentou' : 'Diminuiu' };
    return positive
      ? { icon: d === 'up' ? '⬆' : '⬇', color: 'text-emerald-600', label: 'Melhorou' }
      : { icon: d === 'up' ? '⬆' : '⬇', color: 'text-red-500', label: 'Piorou' };
  };

  return (
    <div className="glass-surface rounded-xl p-4 space-y-3">
      <h3 className="font-display font-semibold">Tendências Clínicas (últimos 7 registros)</h3>
      <div className="grid grid-cols-2 gap-2">
        {trends.map(t => {
          const a = arrow(t.direction, t.goodDirection);
          const data = t.values.map((v, i) => ({ i, v }));
          const last = t.values[t.values.length - 1];
          return (
            <div key={t.key} className="rounded-lg border border-border bg-card p-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm">{t.icon}</span>
                  <span className="text-[11px] font-medium text-muted-foreground truncate">{t.label}</span>
                </div>
                <span className={`text-[11px] font-bold ${a.color}`}>{a.icon}</span>
              </div>
              <div className="h-10 mt-1">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
                    <YAxis hide domain={['dataMin', 'dataMax']} />
                    <Line type="monotone" dataKey="v" stroke={t.color} strokeWidth={2} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-bold text-foreground">{last}<span className="text-[10px] text-muted-foreground ml-0.5">{t.unit}</span></span>
                <span className={`text-[10px] ${a.color}`}>{a.label}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============ Structured Evolution ============
export function EvolutionStructured({ patient, shift }: { patient: Patient; shift: Shift }) {
  const sections = buildEvolutionSections(patient.name, shift);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const text = shift.generatedEvolutionText || sections.map(s => `${s.title.toUpperCase()}\n${s.content}`).join('\n\n');
    try { await navigator.clipboard.writeText(text); } catch {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); document.body.removeChild(ta);
    }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="glass-surface rounded-xl p-4 space-y-3">
      <h3 className="font-display font-semibold">Evolução de Enfermagem</h3>
      <div className="space-y-3">
        {sections.map(s => (
          <div key={s.title} className="border-l-2 border-primary/60 pl-3">
            <p className="text-[11px] font-bold tracking-wider text-primary uppercase">{s.title}</p>
            <p className="text-sm text-foreground/90 whitespace-pre-line mt-0.5 leading-relaxed">{s.content}</p>
          </div>
        ))}
      </div>
      <div className="pt-1">
        <Button variant="outline" size="sm" onClick={handleCopy} className="border-primary text-primary hover:bg-primary/10">
          {copied ? <><ClipboardCheck className="mr-1.5 h-3.5 w-3.5" /> Copiado!</> : <><Copy className="mr-1.5 h-3.5 w-3.5" /> Copiar Evolução</>}
        </Button>
      </div>
    </div>
  );
}