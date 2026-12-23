import { useState } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { BrandLogo } from '@/components/BrandLogo';

interface LoginPageProps {
  onLogin: () => void;
}

const LoginPage = ({ onLogin }: LoginPageProps) => {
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
    setLoading(true);

    if (isSignUp) {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) {
        setError(error.message);
      } else {
        setSuccessMsg('Conta criada! Verifique seu email para confirmar.');
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError(error.message === 'Invalid login credentials' ? 'Email ou senha inválidos' : error.message);
      } else {
        onLogin();
      }
    }
    setLoading(false);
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

        <form onSubmit={handleSubmit} className="glass-surface rounded-xl p-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Email</label>
            <Input
              type="email"
              value={email}
              onChange={e => { setEmail(e.target.value); setError(''); setSuccessMsg(''); }}
              placeholder="seu@email.com"
              className="bg-secondary border-border"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Senha</label>
            <Input
              type="password"
              value={password}
              onChange={e => { setPassword(e.target.value); setError(''); setSuccessMsg(''); }}
              placeholder="Sua senha"
              className="bg-secondary border-border"
              required
              minLength={6}
            />
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
          {successMsg && <p className="text-xs text-primary">{successMsg}</p>}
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
