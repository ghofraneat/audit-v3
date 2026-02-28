import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Send } from 'lucide-react';
import { cn } from '../../lib/utils';
import { registrationApi } from '../../api';

export const RegisterRequestPage: React.FC = () => {
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState<'MANAGER' | 'AUDITEUR' | 'SUPERVISEUR'>('MANAGER');
  const [firstName,    setFirstName]    = useState('');
  const [lastName,     setLastName]     = useState('');
  const [email,        setEmail]        = useState('');
  const [justification, setJustification] = useState('');
  const [loading,      setLoading]      = useState(false);
  const [error,        setError]        = useState('');

  const roles = [
    { id: 'MANAGER',     label: 'MANAGER',     icon: '📊', desc: 'Gestion et planification' },
    { id: 'AUDITEUR',    label: 'AUDITEUR',    icon: '✅', desc: 'Réalisation des audits' },
    { id: 'SUPERVISEUR', label: 'SUPERVISEUR', icon: '👁', desc: 'Consultation globale' },
  ];

  const handleSubmit = async () => {
    setError('');

    // Validation basique
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      setError('Veuillez remplir tous les champs obligatoires.');
      return;
    }

    setLoading(true);
    try {
      // ✅ Vrai appel au backend
      await registrationApi.submit({
        first_name:     firstName.trim(),
        last_name:      lastName.trim(),
        email:          email.trim(),
        requested_role: selectedRole,
        justification:  justification.trim() || undefined,
      });

      // ✅ Rediriger vers la page de statut
      navigate('/auth/status', {
        state: {
          email:       email.trim(),
          firstName:   firstName.trim(),
          lastName:    lastName.trim(),
          role:        selectedRole,
          submittedAt: new Date().toISOString(),
        }
      });
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Erreur lors de l\'envoi. Réessayez.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-2xl font-syne font-extrabold text-slate-900">Demande de compte</h1>
        <p className="text-sm text-slate-500">L'administrateur validera votre demande</p>
      </div>

      {/* ── Erreur ── */}
      {error && (
        <div className="px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-600 text-sm">
          {error}
        </div>
      )}

      {/* ── Nom / Prénom ── */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Nom</label>
          <input
            type="text"
            placeholder="Ben Ali"
            value={lastName}
            onChange={e => setLastName(e.target.value)}
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-indigo-500 transition-all"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Prénom</label>
          <input
            type="text"
            placeholder="Rami"
            value={firstName}
            onChange={e => setFirstName(e.target.value)}
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-indigo-500 transition-all"
          />
        </div>
      </div>

      {/* ── Email ── */}
      <div className="space-y-1.5">
        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Email professionnel</label>
        <input
          type="email"
          placeholder="rami.benali@avs.tn"
          value={email}
          onChange={e => setEmail(e.target.value)}
          className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-indigo-500 transition-all"
        />
      </div>

      {/* ── Rôle ── */}
      <div className="space-y-3">
        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Rôle souhaité</label>
        <div className="grid grid-cols-3 gap-3">
          {roles.map((role) => (
            <button
              key={role.id}
              type="button"
              onClick={() => setSelectedRole(role.id as any)}
              className={cn(
                "p-3 rounded-2xl border-2 transition-all text-center space-y-1",
                selectedRole === role.id
                  ? "border-indigo-600 bg-indigo-50 shadow-md shadow-indigo-100"
                  : "border-slate-100 bg-slate-50 hover:border-slate-200"
              )}
            >
              <div className="text-xl">{role.icon}</div>
              <div className={cn("text-[10px] font-bold", selectedRole === role.id ? "text-indigo-600" : "text-slate-500")}>
                {role.label}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* ── Justification ── */}
      <div className="space-y-1.5">
        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Justification</label>
        <textarea
          placeholder="Précisez votre mission..."
          value={justification}
          onChange={e => setJustification(e.target.value)}
          className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-indigo-500 transition-all min-h-[80px] resize-none"
        />
      </div>

      {/* ── Bouton envoyer ── */}
      <button
        type="button"
        onClick={handleSubmit}
        disabled={loading}
        className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-sm shadow-xl shadow-indigo-200 hover:bg-indigo-700 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed disabled:translate-y-0"
      >
        {loading ? 'Envoi en cours...' : 'Envoyer la demande'}
        {!loading && <Send className="w-4 h-4" />}
      </button>

      <button
        type="button"
        onClick={() => navigate('/auth/login')}
        className="w-full flex items-center justify-center gap-2 text-xs font-bold text-slate-400 hover:text-slate-600 transition-colors"
      >
        <ArrowLeft className="w-3 h-3" />
        Retour à la connexion
      </button>
    </div>
  );
};