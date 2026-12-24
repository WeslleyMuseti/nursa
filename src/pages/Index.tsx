import { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Patient, Shift } from '@/types/nursa';
import { supabase } from '@/integrations/supabase/client';
import {
  purgeLegacyLocalStorage,
  clearAllLocalClinicalData,
  getCurrentPatient,
  setCurrentPatient,
  getActiveShift,
  setActiveShift,
  getAuthenticatedProfessional,
} from '@/lib/store';
import LoginPage from '@/pages/LoginPage';
import PatientCodePage from '@/pages/PatientCodePage';
import Dashboard from '@/pages/Dashboard';
import ShiftFlow from '@/pages/ShiftFlow';
import { BrandLogo } from '@/components/BrandLogo';

type View = 'login' | 'patient-code' | 'dashboard' | 'shift';

const Index = () => {
  const queryClient = useQueryClient();
  const [view, setView] = useState<View>('login');
  const [patient, setPatient] = useState<Patient | null>(null);
  const [activeShift, setActiveShiftState] = useState<Shift | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Remove dados clínicos antigos que eventualmente tenham ficado em localStorage
    purgeLegacyLocalStorage();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session?.user) {
        clearAllLocalClinicalData();
        queryClient.clear();
        setView('login');
        setPatient(null);
        setActiveShiftState(null);
        setLoading(false);
        return;
      }

      const pat = getCurrentPatient();
      const shift = getActiveShift();
      if (pat) {
        setPatient(pat);
        if (shift && shift.status === 'active' && shift.patientId === pat.id) {
          setActiveShiftState(shift);
        }
        setView('dashboard');
      } else {
        setView('patient-code');
      }
      setLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        const pat = getCurrentPatient();
        const shift = getActiveShift();
        if (pat) {
          setPatient(pat);
          if (shift && shift.status === 'active' && shift.patientId === pat.id) {
            setActiveShiftState(shift);
          }
          setView('dashboard');
        } else {
          setView('patient-code');
        }
      } else {
        clearAllLocalClinicalData();
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [queryClient]);

  const handleLogin = () => {
    const pat = getCurrentPatient();
    if (pat) {
      setPatient(pat);
      setView('dashboard');
    } else {
      setView('patient-code');
    }
  };

  const handlePatientSelected = (pat: Patient) => {
    setPatient(pat);
    setView('dashboard');
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    clearAllLocalClinicalData();
    queryClient.clear();
    setPatient(null);
    setActiveShiftState(null);
    setView('login');
  };

  const handleChangePatient = () => {
    setPatient(null);
    setActiveShiftState(null);
    setCurrentPatient(null);
    setActiveShift(null);
    setView('patient-code');
  };

  const handleStartShift = async () => {
    if (!patient) return;
    const prof = await getAuthenticatedProfessional();
    if (!prof) {
      await handleLogout();
      return;
    }
    const newShift: Shift = {
      id: crypto.randomUUID(),
      patientId: patient.id,
      professionalName: prof.name,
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
    setActiveShift(null);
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
  if (view === 'shift' && activeShift) {
    return (
      <ShiftFlow
        shift={activeShift}
        onComplete={handleShiftComplete}
        onBack={() => setView('dashboard')}
      />
    );
  }
  if (view === 'dashboard' && patient) {
    return (
      <Dashboard
        patient={patient}
        onPatientUpdated={setPatient}
        onStartShift={handleStartShift}
        onResumeShift={handleResumeShift}
        onLogout={handleLogout}
        onChangePatient={handleChangePatient}
      />
    );
  }

  return null;
};

export default Index;
