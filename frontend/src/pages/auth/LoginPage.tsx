import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, Shield } from 'lucide-react';
import { useAuthStore, UserRole } from '../../store/authStore';
import { authApi } from '../../api';

export const LoginPage: React.FC = () => {
  const navigate    = useNavigate();
  const { setAuth } = useAuthStore();

  const [role,     setRole]     = useState<UserRole>('MANAGER');
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [error,    setError]    = useState('');
  const [loading,  setLoading]  = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // ✅ Vrai appel au backend — le rôle est vérifié côté serveur
      const data = await authApi.login(email, password);

      
      // ✅ Stocker le vrai user + vrai token
      setAuth(data.user, data.accessToken);

      if (data.user.must_change_password) {
        navigate('/auth/change-password');
        return;
      }

      const routes: Record<string, string> = {
        ADMIN:       '/admin/dashboard',
        MANAGER:     '/manager/dashboard',
        AUDITEUR:    '/auditeur/planning',
        SUPERVISEUR: '/superviseur/dashboard',
      };

      navigate(routes[data.user.role] ?? '/');
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Email ou mot de passe incorrect.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-2xl font-display font-extrabold text-slate-900 dark:text-white">Connexion</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Accédez à votre espace sécurisé</p>
      </div>

      <form onSubmit={handleLogin} className="space-y-4">

        {/* ── Erreur ── */}
        {error && (
          <div className="px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-600 text-sm dark:bg-red-900/20 dark:border-red-800 dark:text-red-400">
            {error}
          </div>
        )}

        {/* ── Rôle ── */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Rôle</label>
          <div className="relative">
            <Shield className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <select
              value={role}
              onChange={e => setRole(e.target.value as UserRole)}
              className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-2xl text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/5 transition-all appearance-none dark:text-white"
            >
              <option value="ADMIN">Administrateur</option>
              <option value="MANAGER">Manager</option>
              <option value="AUDITEUR">Auditeur</option>
              <option value="SUPERVISEUR">Superviseur</option>
            </select>
          </div>
        </div>

        {/* ── Email ── */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Email professionnel</label>
          <div className="relative">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="email"
              placeholder="votre@email.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-2xl text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/5 transition-all dark:text-white"
              required
            />
          </div>
        </div>

        {/* ── Mot de passe ── */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Mot de passe</label>
          <div className="relative">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-2xl text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/5 transition-all dark:text-white"
              required
            />
          </div>
        </div>

        <div className="flex items-center justify-between px-1">
          <label className="flex items-center gap-2 cursor-pointer group">
            <input type="checkbox" className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary" />
            <span className="text-xs text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300 transition-colors">Se souvenir de moi</span>
          </label>
          <button type="button" onClick={() => navigate('/auth/forgot-password')} className="text-xs font-bold text-primary hover:text-accent">Oublié ?</button>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-4 bg-primary text-white rounded-2xl font-bold text-sm shadow-xl shadow-primary/20 hover:bg-primary/90 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed disabled:translate-y-0"
        >
          {loading ? 'Connexion...' : 'Se connecter'}
          {!loading && <ArrowRight className="w-4 h-4" />}
        </button>
      </form>

      <div className="relative py-4">
        <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-100" /></div>
        <div className="relative flex justify-center text-xs uppercase tracking-widest font-bold text-slate-300 bg-white px-4">ou</div>
      </div>

      <div className="text-center">
        <p className="text-xs text-slate-500">
          Pas encore de compte ?{' '}
          <button onClick={() => navigate('/auth/register')} className="font-bold text-indigo-600 hover:underline">
            Faire une demande →
          </button>
        </p>
      </div>
    </div>
  );
};