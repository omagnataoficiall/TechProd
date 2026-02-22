import React, { useState } from 'react';
import { motion } from 'motion/react';
import { LogIn, ShieldCheck, AlertCircle, KeyRound, CheckCircle2 } from 'lucide-react';
import { User } from '../types';

interface LoginProps {
  onLogin: (user: User) => void;
}

export default function Login({ onLogin }: LoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Password change state
  const [mustChange, setMustChange] = useState(false);
  const [tempUser, setTempUser] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      if (response.ok) {
        const user = await response.json();
        if (user.mustChangePassword) {
          setMustChange(true);
          setTempUser(user);
        } else {
          onLogin(user);
        }
      } else {
        const data = await response.json();
        setError(data.error || 'Falha na autenticação');
      }
    } catch (err) {
      setError('Erro ao conectar com o servidor');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError('As senhas não coincidem');
      return;
    }
    if (newPassword.length < 4) {
      setError('A senha deve ter pelo menos 4 caracteres');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: tempUser?.id, newPassword }),
      });

      if (res.ok) {
        alert('Senha alterada com sucesso! Por favor, faça login novamente.');
        setMustChange(false);
        setTempUser(null);
        setPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        const data = await res.json();
        setError(data.error || 'Erro ao alterar senha');
      }
    } catch (err) {
      setError('Erro de conexão');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col wavy-bg">
      {/* Top Section with Wavy Background */}
      <div className="flex-1 flex flex-col p-8 relative z-10">
        <div className="mt-12">
          <h1 className="text-white text-4xl font-bold mb-2">
            {mustChange ? 'Alterar' : 'Bem-vindo'}
          </h1>
          <h2 className="text-white text-4xl font-bold opacity-90">
            {mustChange ? 'Senha' : 'de Volta'}
          </h2>
        </div>
        
        {/* Decorative Shapes */}
        <div className="absolute top-1/4 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -mr-16" />
        <div className="absolute top-1/2 left-0 w-24 h-24 bg-white/5 rounded-full blur-xl -ml-12" />
      </div>

      {/* Bottom Card */}
      <motion.div 
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="bg-white rounded-t-[40px] px-8 pt-10 pb-12 shadow-2xl relative z-20"
      >
        <div className="w-12 h-1.5 bg-gray-100 rounded-full mx-auto mb-8" />

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600 text-sm font-medium">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {!mustChange ? (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="relative">
              <div className="absolute left-0 top-1/2 -translate-y-1/2 text-gray-400">
                <LogIn size={20} />
              </div>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Matrícula"
                className="w-full pl-8 pr-4 py-4 border-b border-gray-100 focus:border-brand-blue transition-all outline-none text-gray-700 font-medium"
                required
              />
            </div>
            
            <div className="relative">
              <div className="absolute left-0 top-1/2 -translate-y-1/2 text-gray-400">
                <KeyRound size={20} />
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Senha"
                className="w-full pl-8 pr-4 py-4 border-b border-gray-100 focus:border-brand-blue transition-all outline-none text-gray-700 font-medium"
                required
              />
            </div>

            <div className="text-right">
              <button type="button" className="text-brand-blue text-sm font-bold">
                Esqueceu a senha?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-brand-blue text-white py-4 rounded-2xl font-bold text-lg shadow-lg shadow-brand-blue/30 hover:bg-brand-dark transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                'Entrar'
              )}
            </button>

            <div className="flex items-center gap-4 my-6">
              <div className="flex-1 h-px bg-gray-100" />
              <span className="text-gray-400 text-xs font-bold uppercase tracking-widest">ou</span>
              <div className="flex-1 h-px bg-gray-100" />
            </div>

            <button
              type="button"
              className="w-full border-2 border-gray-100 text-gray-400 py-4 rounded-2xl font-bold text-lg hover:border-brand-blue hover:text-brand-blue transition-all"
            >
              Solicitar Acesso
            </button>
          </form>
        ) : (
          <form onSubmit={handleChangePassword} className="space-y-6">
            <div className="relative">
              <div className="absolute left-0 top-1/2 -translate-y-1/2 text-gray-400">
                <KeyRound size={20} />
              </div>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Nova Senha"
                className="w-full pl-8 pr-4 py-4 border-b border-gray-100 focus:border-brand-blue transition-all outline-none text-gray-700 font-medium"
                required
              />
            </div>
            
            <div className="relative">
              <div className="absolute left-0 top-1/2 -translate-y-1/2 text-gray-400">
                <CheckCircle2 size={20} />
              </div>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirmar Nova Senha"
                className="w-full pl-8 pr-4 py-4 border-b border-gray-100 focus:border-brand-blue transition-all outline-none text-gray-700 font-medium"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-emerald-500 text-white py-4 rounded-2xl font-bold text-lg shadow-lg shadow-emerald-500/30 hover:bg-emerald-600 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                'Confirmar Nova Senha'
              )}
            </button>
            
            <button
              type="button"
              onClick={() => {
                setMustChange(false);
                setTempUser(null);
              }}
              className="w-full text-gray-400 text-sm font-bold uppercase tracking-widest hover:text-gray-600 transition-colors py-2"
            >
              Voltar
            </button>
          </form>
        )}
      </motion.div>

      {/* Animated Wave Background Element */}
      <div className="wavy-shape opacity-20" />
    </div>
  );
}
