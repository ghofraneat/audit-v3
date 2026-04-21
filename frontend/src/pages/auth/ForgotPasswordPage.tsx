import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, ArrowLeft, CheckCircle2, AlertTriangle } from 'lucide-react';
import api from '../../api';

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [email,   setEmail]   = useState('');
  const [loading, setLoading] = useState(false);
  const [sent,    setSent]    = useState(false);
  const [error,   setError]   = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Erreur. Vérifiez votre email.');
    } finally {
      setLoading(false);
    }
  };

  if (sent) return (
    <div className="space-y-6 text-center">
      <div className="flex justify-center">
        <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8 text-emerald-500" />
        </div>
      </div>
      <div>
        <h1 className="text-2xl font-display font-extrabold text-slate-900 dark:text-white mb-2">Email envoyé !</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Un lien de réinitialisation a été envoyé à <span className="font-bold text-slate-700 dark:text-slate-200">{email}</span>.
          <br />Vérifiez votre boîte mail.
        </p>
      </div>
      <button onClick={() => navigate('/auth/login')}
        className="w-full py-3 bg-primary text-white rounded-2xl font-bold text-sm hover:bg-primary/90 transition-all">
        Retour à la connexion
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      <button onClick={() => navigate('/auth/login')}
        className="flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-slate-600 transition-colors">
        <ArrowLeft className="w-3.5 h-3.5" /> Retour
      </button>

      <div className="text-center space-y-2">
        <h1 className="text-2xl font-display font-extrabold text-slate-900 dark:text-white">Mot de passe oublié</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Entrez votre email et nous vous enverrons un lien de réinitialisation.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-600 text-sm">
            <AlertTriangle className="w-4 h-4 shrink-0" />{error}
          </div>
        )}

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Email professionnel</label>
          <div className="relative">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input type="email" placeholder="votre@email.com" value={email}
              onChange={e => setEmail(e.target.value)} required
              className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-2xl text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/5 transition-all dark:text-white" />
          </div>
        </div>

        <button type="submit" disabled={loading || !email}
          className="w-full py-4 bg-primary text-white rounded-2xl font-bold text-sm shadow-xl shadow-primary/20 hover:bg-primary/90 transition-all disabled:opacity-60">
          {loading ? 'Envoi en cours...' : 'Envoyer le lien'}
        </button>
      </form>
    </div>
  );
};

