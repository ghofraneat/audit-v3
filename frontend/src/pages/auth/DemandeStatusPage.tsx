import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Clock, ArrowLeft, Mail } from 'lucide-react';
import { StatusBadge } from '../../components/shared/StatusBadge';

export const DemandeStatusPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // ✅ Récupérer les données passées depuis RegisterRequestPage
  // navigate('/auth/status', { state: { email, firstName, lastName, role, submittedAt } })
  const state = location.state as {
    email?:       string;
    firstName?:   string;
    lastName?:    string;
    role?:        string;
    submittedAt?: string;
  } | null;

  const fullName    = state?.firstName && state?.lastName
    ? `${state.firstName} ${state.lastName}`
    : '—';
  const email       = state?.email       || '—';
  const role        = state?.role        || '—';
  const submittedAt = state?.submittedAt
    ? new Date(state.submittedAt).toLocaleString('fr-FR', {
        day: 'numeric', month: 'long', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      })
    : new Date().toLocaleString('fr-FR', {
        day: 'numeric', month: 'long', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      });

  return (
    <div className="space-y-8">
      <div className="text-center space-y-4">
        <div className="w-20 h-20 bg-amber-50 rounded-full flex items-center justify-center mx-auto text-amber-500">
          <Clock className="w-10 h-10 animate-pulse" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-syne font-extrabold text-slate-900">Statut de votre demande</h1>
          <p className="text-sm text-slate-500">Votre dossier est en cours d'examen</p>
        </div>
      </div>

      {/* ── Infos demandeur ── */}
      <div className="bg-slate-50 rounded-3xl border border-slate-200 p-6 space-y-4">
        <div className="space-y-1">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono">Demandeur</div>
          <div className="text-sm font-bold text-slate-900">{fullName} — {email}</div>
        </div>
        <div className="space-y-1">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono">Rôle demandé</div>
          <StatusBadge status={role} variant="info" />
        </div>
        <div className="space-y-1">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono">Date de demande</div>
          <div className="text-xs font-mono text-slate-600">{submittedAt}</div>
        </div>
      </div>

      <div className="p-6 bg-amber-50 border border-amber-100 rounded-3xl text-center space-y-3">
        <div className="text-sm font-bold text-amber-900 uppercase tracking-widest font-mono">⏳ EN ATTENTE DE VALIDATION</div>
        <p className="text-xs text-amber-700 leading-relaxed">
          Votre demande a bien été reçue. L'administrateur vous contactera par email une fois la décision prise.
        </p>
      </div>

      <div className="space-y-3">
        <button
          onClick={() => navigate('/auth/login')}
          className="w-full py-4 bg-white border border-slate-200 text-slate-600 rounded-2xl font-bold text-sm hover:bg-slate-50 transition-all flex items-center justify-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          Retour à la connexion
        </button>
        <div className="flex items-center justify-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          <Mail className="w-3 h-3" />
          Besoin d'aide ? contact@avs-bbs.tn
        </div>
      </div>
    </div>
  );
};