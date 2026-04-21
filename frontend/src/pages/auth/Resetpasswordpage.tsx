import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, CheckCircle2, AlertTriangle, Eye, EyeOff } from 'lucide-react';
import api from '../../api';

export const ResetPasswordPage: React.FC = () => {
  const navigate      = useNavigate();
  const [params]      = useSearchParams();
  const token         = params.get('token') || '';
  const email         = params.get('email') || '';

  const [password,  setPassword]  = useState('');
  const [confirm,   setConfirm]   = useState('');
  const [showPwd,   setShowPwd]   = useState(false);
  const [loading,   setLoading]   = useState(false);
  const [done,      setDone]      = useState(false);
  const [error,     setError]     = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) { setError('Les mots de passe ne correspondent pas.'); return; }
    if (password.length < 6)  { setError('Minimum 6 caractères.'); return; }
    setError(''); setLoading(true);
    try {
      await api.post('/auth/reset-password', { email, token, newPassword: password });
      setDone(true);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Lien invalide ou expiré.');
    } finally { setLoading(false); }
  };

  if (!token || !email) return (
    <div className="text-center space-y-4">
      <p className="text-sm text-red-500">Lien invalide.</p>
      <button onClick={() => navigate('/auth/login')}
        className="text-xs font-bold text-primary hover:underline">Retour à la connexion</button>
    </div>
  );

  if (done) return (
    <div className="space-y-6 text-center">
      <div className="flex justify-center">
        <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8 text-emerald-500" />
        </div>
      </div>
      <div>
        <h1 className="text-2xl font-display font-extrabold text-slate-900 dark:text-white mb-2">Mot de passe modifié !</h1>
        <p className="text-sm text-slate-500">Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.</p>
      </div>
      <button onClick={() => navigate('/auth/login')}
        className="w-full py-3 bg-primary text-white rounded-2xl font-bold text-sm hover:bg-primary/90 transition-all">
        Se connecter
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-2xl font-display font-extrabold text-slate-900 dark:text-white">Nouveau mot de passe</h1>
        <p className="text-sm text-slate-500">Choisissez un mot de passe sécurisé pour <span className="font-bold text-slate-700">{email}</span></p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-600 text-sm">
            <AlertTriangle className="w-4 h-4 shrink-0" />{error}
          </div>
        )}

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Nouveau mot de passe</label>
          <div className="relative">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input type={showPwd ? 'text' : 'password'} placeholder="••••••••" value={password}
              onChange={e => setPassword(e.target.value)} required minLength={6}
              className="w-full pl-11 pr-11 py-3 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-2xl text-sm outline-none focus:border-primary transition-all dark:text-white" />
            <button type="button" onClick={() => setShowPwd(v => !v)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Confirmer</label>
          <div className="relative">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input type={showPwd ? 'text' : 'password'} placeholder="••••••••" value={confirm}
              onChange={e => setConfirm(e.target.value)} required
              className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-2xl text-sm outline-none focus:border-primary transition-all dark:text-white" />
          </div>
        </div>

        <button type="submit" disabled={loading || !password || !confirm}
          className="w-full py-4 bg-primary text-white rounded-2xl font-bold text-sm shadow-xl shadow-primary/20 hover:bg-primary/90 transition-all disabled:opacity-60">
          {loading ? 'Enregistrement...' : 'Réinitialiser le mot de passe'}
        </button>
      </form>
    </div>
  );
};

