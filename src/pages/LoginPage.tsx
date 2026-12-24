import { useState } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { BrandLogo } from '@/components/BrandLogo';
import { loginSchema, signUpSchema, mapAuthError } from '@/lib/validation';

interface LoginPageProps {
  onLogin: () => void;
}

const LoginPage = ({ onLogin }: LoginPageProps) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (isSignUp) {
      if (fullName.trim().length < 3) {
        setError('Informe seu nome completo (mínimo 3 caracteres).');
        return;
      }
      const parsed = signUpSchema.safeParse({ email, password });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message || 'Dados inválidos.');
        return;
      }

      setLoading(true);
      const { error: authError } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          data: { full_name: fullName.trim() },
        },
      });
      setLoading(false);

      if (authError) {
        setError(mapAuthError(authError, true));
      } else {
        setSuccessMsg(
          'Solicitação recebida! Verifique seu email para confirmar o cadastro. O acesso aos pacientes requer aprovação administrativa.'
        );
      }
      return;
    }

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Dados inválidos.');
      return;
    }

    setLoading(true);
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    setLoading(false);

    if (authError) {
      setError(mapAuthError(authError, false));
    } else {
      onLogin();
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm"
      >
        <div className="mb-8">
          <BrandLogo size="lg" showIcon />
        </div>

        <form onSubmit={handleSubmit} className="glass-surface rounded-xl p-6 space-y-4" noValidate>
          {isSignUp && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Nome completo</label>
              <Input
                type="text"
                value={fullName}
                onChange={e => { setFullName(e.target.value); setError(''); setSuccessMsg(''); }}
                placeholder="Seu nome completo"
                className="bg-secondary border-border"
                autoComplete="name"
                maxLength={120}
                required
              />
            </div>
          )}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Email</label>
            <Input
              type="email"
              value={email}
              onChange={e => { setEmail(e.target.value); setError(''); setSuccessMsg(''); }}
              placeholder="seu@email.com"
              className="bg-secondary border-border"
              autoComplete="email"
              maxLength={254}
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Senha</label>
            <Input
              type="password"
              value={password}
              onChange={e => { setPassword(e.target.value); setError(''); setSuccessMsg(''); }}
              placeholder={isSignUp ? 'Mín. 10 caracteres (Aa, 0-9, símbolo)' : 'Sua senha'}
              className="bg-secondary border-border"
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              minLength={isSignUp ? 10 : 1}
              maxLength={128}
              required
            />
            {isSignUp && (
              <p className="mt-1 text-[11px] text-muted-foreground">
                Mínimo 10 caracteres com maiúscula, minúscula, número e símbolo.
              </p>
            )}
          </div>
          {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
          {successMsg && <p className="text-xs text-primary" role="status">{successMsg}</p>}
          <Button type="submit" className="w-full font-semibold neon-glow" disabled={loading}>
            {loading ? 'Aguarde...' : isSignUp ? 'Criar Conta' : 'Entrar'}
          </Button>
          <button
            type="button"
            onClick={() => { setIsSignUp(!isSignUp); setError(''); setSuccessMsg(''); }}
            className="w-full text-center text-xs text-muted-foreground hover:text-primary transition-colors"
          >
            {isSignUp ? 'Já tem conta? Faça login' : 'Não tem conta? Cadastre-se'}
          </button>
        </form>
      </motion.div>
    </div>
  );
};

export default LoginPage;
