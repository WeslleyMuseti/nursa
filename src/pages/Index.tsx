import { useState, useEffect } from 'react';
import { Patient, Shift } from '@/types/nursa';
import { supabase } from '@/integrations/supabase/client';
import { seedData, getCurrentPatient, getActiveShift, setActiveShift } from '@/lib/store';
import LoginPage from '@/pages/LoginPage';
import PatientCodePage from '@/pages/PatientCodePage';
import Dashboard from '@/pages/Dashboard';
import ShiftFlow from '@/pages/ShiftFlow';
import { BrandLogo } from '@/components/BrandLogo';

type View = 'login' | 'patient-code' | 'dashboard' | 'shift';

const Index = () => {
  const [view, setView] = useState<View>('login');
  const [patient, setPatient] = useState<Patient | null>(null);
  const [activeShift, setActiveShiftState] = useState<Shift | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    seedData();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        const pat = getCurrentPatient();
        const shift = getActiveShift();
        if (pat) {
          setPatient(pat);
          if (shift && shift.status === 'active') {
            setActiveShiftState(shift);
          }
          setView('dashboard');
        } else {
          setView('patient-code');
        }
      } else {
        setView('login');
        setPatient(null);
        setActiveShiftState(null);
      }
      setLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        const pat = getCurrentPatient();
        const shift = getActiveShift();
        if (pat) {
          setPatient(pat);
          if (shift && shift.status === 'active') setActiveShiftState(shift);
          setView('dashboard');
        } else {
          setView('patient-code');
        }
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogin = () => {
    const pat = getCurrentPatient();
    if (pat) { setPatient(pat); setView('dashboard'); }
    else setView('patient-code');
  };

  const handlePatientSelected = (pat: Patient) => {
    setPatient(pat);
    setView('dashboard');
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem('nursa_current_patient');
    localStorage.removeItem('nursa_active_shift');
    setPatient(null);
    setActiveShiftState(null);
    setView('login');
  };

  const handleChangePatient = () => {
    setPatient(null);
    localStorage.removeItem('nursa_current_patient');
    setView('patient-code');
  };

  const handleStartShift = () => {
    if (!patient) return;
    const newShift: Shift = {
      id: crypto.randomUUID(),
      patientId: patient.id,
      professionalName: '',
      checkInTime: '',
      vitalSigns: [],
      medicationAdmins: [],
      incidents: [],
      status: 'active',
    };
    setActiveShiftState(newShift);
    setActiveShift(newShift);
    setView('shift');
  };

  const handleResumeShift = () => setView('shift');

  const handleShiftComplete = () => {
    setActiveShiftState(null);
    setView('dashboard');
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="animate-pulse"><BrandLogo size="lg" showIcon /></div>
      </div>
    );
  }

  if (view === 'login') return <LoginPage onLogin={handleLogin} />;
  if (view === 'patient-code') return <PatientCodePage onPatientSelected={handlePatientSelected} onLogout={handleLogout} />;
  if (view === 'shift' && activeShift) return <ShiftFlow shift={activeShift} onComplete={handleShiftComplete} onBack={() => setView('dashboard')} />;
  if (view === 'dashboard' && patient) return <Dashboard patient={patient} onStartShift={handleStartShift} onResumeShift={handleResumeShift} onLogout={handleLogout} onChangePatient={handleChangePatient} />;

  return null;
};

export default Index;
