import { ScrollArea } from '@/components/ui/scroll-area';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Legend,
} from 'recharts';

interface SingleValue { data: string; valor: number }
interface PressureValue { data: string; sistólica: number; diastólica: number }

export interface PatientChartData {
  hidratação: SingleValue[];
  glicemia: SingleValue[];
  pressão: PressureValue[];
  saturação: SingleValue[];
}

interface ChartCardProps {
  title: string;
  unit: string;
  children: React.ReactNode;
}

const ChartCard = ({ title, unit, children }: ChartCardProps) => (
  <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
    <h3 className="mb-1 text-sm font-semibold text-foreground">{title}</h3>
    <p className="mb-3 text-xs text-muted-foreground">{unit}</p>
    <div className="h-48">{children}</div>
  </div>
);

interface PatientChartsProps {
  dados: PatientChartData;
}

const PatientCharts = ({ dados }: PatientChartsProps) => {
  return (
    <ScrollArea className="h-[calc(100vh-220px)]">
      <div className="flex flex-col gap-5 pb-6">
        {/* Hidratação (dados reais de nursaScore.hydrationMl) */}
        <ChartCard title="Hidratação" unit="ml">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={dados.hidratação}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="data" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
              <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
              <Line type="monotone" dataKey="valor" stroke="#00BFFF" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Glicemia */}
        <ChartCard title="Glicemia" unit="mg/dL">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={dados.glicemia}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="data" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
              <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
              <Line type="monotone" dataKey="valor" stroke="#FFA500" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Pressão Arterial */}
        <ChartCard title="Pressão Arterial" unit="mmHg">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={dados.pressão}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="data" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
              <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="sistólica" name="Sistólica" stroke="#FF0000" strokeWidth={2} dot={{ r: 4 }} />
              <Line type="monotone" dataKey="diastólica" name="Diastólica" stroke="#00FF00" strokeWidth={2} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Saturação SpO2 (dados reais de spo2) */}
        <ChartCard title="Saturação (SpO₂)" unit="%">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={dados.saturação}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="data" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
              <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" domain={[70, 100]} />
              <Line type="monotone" dataKey="valor" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </ScrollArea>
  );
};

export default PatientCharts;
