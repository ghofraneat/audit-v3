import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  CheckCircle2, XCircle, ArrowLeft, Save, Send,
  AlertTriangle, ChevronDown, ChevronUp, Loader2,
  ClipboardList, Award, Clock, MapPin
} from 'lucide-react';
import { cn } from '../../lib/utils';
import api from '../../api';

// ─── Types ───────────────────────────────────────────────────
interface Critere {
  id: number;
  libelle: string;
  categorie: string;
  type: string;
  criticite: string;
  coefficient: number;
  instruction?: string;
  reponse: 'C' | 'NC' | 'NA' | null;
  commentaire: string;
}

interface MissionDetail {
  id: number;
  typeAudit: string;
  zone: string;
  equipement: string;
  auditeur: string;
  manager: string;
  checklistName: string;
  passingThreshold: number;
  auditId: number | null;
  auditStatut: string | null;
  planStatut: string;
  categories: Record<string, Critere[]>;
  nbCriteres: number;
}

// ─── Helpers ─────────────────────────────────────────────────
const criticiteColor = (c: string) => {
  if (c === 'CRITIQUE') return 'bg-rose-100 text-rose-700 border-rose-200';
  if (c === 'MAJEUR')   return 'bg-orange-100 text-orange-700 border-orange-200';
  return 'bg-slate-100 text-slate-500 border-slate-200';
};

// ─── Component ───────────────────────────────────────────────
export const ChecklistPage: React.FC = () => {
  const { id } = useParams<{ id: string }>(); // ← ceci est l'auditId dans l'URL
  const navigate = useNavigate();

  const [mission,     setMission]     = useState<MissionDetail | null>(null);
  const [planifId,    setPlanifId]    = useState<number | null>(null); // ← planification_id réel
  const [loading,     setLoading]     = useState(true);
  const [saving,      setSaving]      = useState(false);
  const [submitting,  setSubmitting]  = useState(false);
  const [error,       setError]       = useState('');
  const [answers,     setAnswers]     = useState<Record<number, { reponse: 'C'|'NC'|'NA'|null; commentaire: string }>>({});
  const [collapsed,   setCollapsed]   = useState<Record<string, boolean>>({});
  const [saveMsg,     setSaveMsg]     = useState('');
  const saveTimer = useRef<ReturnType<typeof setTimeout>>();

  // ── Charger les données ──────────────────────────────────
  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        setError('');

        const auditIdInt = parseInt(id ?? '0');

        // 1. Récupérer toutes les missions de l'auditeur connecté
        const { data: missionsData } = await api.get(`/missions?limit=100`);
        const missions: any[] = missionsData?.missions ?? [];

        // ✅ FIX : Le backend retourne audit_id (snake_case), pas auditId (camelCase)
        const found = missions.find((m: any) => m.audit_id === auditIdInt);

        if (!found) {
          // ✅ Message d'erreur plus informatif pour le debug
          console.warn('[ChecklistPage] Missions reçues:', missions.map((m: any) => ({
            planifId: m.id,
            audit_id: m.audit_id,
            plan_statut: m.plan_statut,
          })));
          setError(`Audit #${id} introuvable dans vos missions.`);
          return;
        }

        // 2. Sauvegarder le planification_id pour les appels API suivants
        const foundPlanifId = found.id;
        setPlanifId(foundPlanifId);

        // 3. Charger le détail via planifId (route /missions/:id)
        const { data } = await api.get(`/missions/${foundPlanifId}`);
        setMission(data);

        // 4. Initialiser les réponses
        const init: typeof answers = {};
        Object.values(data.categories as Record<string, Critere[]>)
          .flat()
          .forEach((c: Critere) => {
            init[c.id] = { reponse: c.reponse ?? null, commentaire: c.commentaire ?? '' };
          });
        setAnswers(init);

      } catch (err: any) {
        console.error('[ChecklistPage] load error:', err);
        setError("Impossible de charger l'audit. Vérifiez la connexion.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  // ── Répondre à un critère ────────────────────────────────
  // ✅ FIX : utilise l'auditId (param URL) pour les appels audit-execution
  const handleReponse = async (critId: number, val: 'C' | 'NC' | 'NA') => {
    setAnswers(prev => ({ ...prev, [critId]: { ...prev[critId], reponse: val } }));
    try {
      await api.patch(`/audit-execution/${id}/reponse/${critId}`, {
        reponse: val,
        commentaire: answers[critId]?.commentaire ?? '',
      });
    } catch { /* silencieux */ }
  };

  const handleCommentaire = (critId: number, val: string) => {
    setAnswers(prev => ({ ...prev, [critId]: { ...prev[critId], commentaire: val } }));
  };

  const saveCommentaire = async (critId: number) => {
    try {
      await api.patch(`/audit-execution/${id}/reponse/${critId}`, {
        reponse: answers[critId]?.reponse ?? null,
        commentaire: answers[critId]?.commentaire ?? '',
      });
    } catch { /* silencieux */ }
  };

  // ── Sauvegarder tout ────────────────────────────────────
  const handleSave = async () => {
    setSaving(true);
    try {
      const allCriteres = Object.values(mission?.categories ?? {}).flat() as Critere[];
      await Promise.all(
        allCriteres.map(c =>
          api.patch(`/audit-execution/${id}/reponse/${c.id}`, {
            reponse: answers[c.id]?.reponse ?? null,
            commentaire: answers[c.id]?.commentaire ?? '',
          }).catch(() => {})
        )
      );
      setSaveMsg('Sauvegardé ✓');
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => setSaveMsg(''), 3000);
    } finally {
      setSaving(false);
    }
  };

  // ── Soumettre l'audit ────────────────────────────────────
  const handleSubmit = async () => {
    if (!window.confirm('Confirmer la clôture de cet audit ?')) return;
    setSubmitting(true);
    try {
      await handleSave();
      await api.post(`/audit-execution/${id}/cloturer`);
      navigate('/auditeur/audits');
    } catch (err: any) {
      alert(err.response?.data?.message || 'Erreur lors de la clôture.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Calculs ──────────────────────────────────────────────
  const allCriteres = mission ? (Object.values(mission.categories).flat() as Critere[]) : [];
  const answered    = allCriteres.filter(c => answers[c.id]?.reponse !== null && answers[c.id]?.reponse !== undefined);
  const conformes   = allCriteres.filter(c => answers[c.id]?.reponse === 'C');
  const nonConf     = allCriteres.filter(c => answers[c.id]?.reponse === 'NC');
  const progress    = allCriteres.length > 0 ? Math.round((answered.length / allCriteres.length) * 100) : 0;
  const applicables = answered.filter(c => answers[c.id]?.reponse !== 'NA');
  const score       = applicables.length > 0 ? Math.round((conformes.length / applicables.length) * 100) : 0;
  const canSubmit   = progress === 100;

  // ── Rendu loading / erreur ───────────────────────────────
  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      <span className="ml-3 text-slate-500 font-medium">Chargement de l'audit...</span>
    </div>
  );

  if (error) return (
    <div className="flex flex-col items-center justify-center h-64 gap-4">
      <AlertTriangle className="w-12 h-12 text-rose-500" />
      <p className="text-slate-600 font-medium">{error}</p>
      <button
        onClick={() => navigate(-1)}
        className="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-bold"
      >
        Retour
      </button>
    </div>
  );

  if (!mission) return null;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-32">

      {/* ── Header ── */}
      <div className="bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 rounded-3xl p-8 text-white shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-72 h-72 bg-white/5 rounded-full -mr-36 -mt-36" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full -ml-24 -mb-24" />

        <div className="relative z-10">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-xs font-bold text-blue-200 hover:text-white mb-5 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Retour aux audits
          </button>

          <div className="flex items-start justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black uppercase tracking-widest bg-white/20 px-2 py-1 rounded-full">
                  Audit #{id}
                </span>
                <span className="text-[10px] font-black uppercase tracking-widest bg-white/20 px-2 py-1 rounded-full">
                  {mission.typeAudit || 'N/A'}
                </span>
              </div>
              <h1 className="text-2xl font-black tracking-tight leading-snug">
                {mission.checklistName}
              </h1>
              <div className="flex flex-wrap gap-4 text-xs text-blue-100 mt-1">
                <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {mission.zone}</span>
                <span className="flex items-center gap-1"><ClipboardList className="w-3 h-3" /> {mission.nbCriteres} critères</span>
                <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {mission.auditStatut || 'EN COURS'}</span>
              </div>
            </div>

            {/* Score circle */}
            <div className="shrink-0 w-20 h-20 rounded-full bg-white/15 border-4 border-white/30 flex flex-col items-center justify-center">
              <span className="text-xl font-black font-mono leading-none">{score}%</span>
              <span className="text-[8px] font-bold uppercase tracking-widest opacity-60 mt-0.5">Score</span>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3 mt-6">
            {[
              { label: 'Conformes',     value: conformes.length, color: 'bg-emerald-500/20 text-emerald-100' },
              { label: 'Non conformes', value: nonConf.length,   color: 'bg-rose-500/20 text-rose-100' },
              { label: 'Progression',   value: `${progress}%`,  color: 'bg-white/10 text-white' },
            ].map(s => (
              <div key={s.label} className={cn('rounded-2xl p-3 text-center', s.color)}>
                <div className="text-xl font-black">{s.value}</div>
                <div className="text-[9px] font-bold uppercase tracking-widest opacity-70">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Barre de progression sticky ── */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm sticky top-4 z-30">
        <div className="flex justify-between items-center mb-2">
          <span className="text-xs font-bold text-slate-500">
            {answered.length} / {allCriteres.length} critères remplis
          </span>
          <span className="text-xs font-mono font-black text-blue-600">{progress}%</span>
        </div>
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-500',
              progress === 100 ? 'bg-emerald-500' : 'bg-blue-500'
            )}
            style={{ width: `${progress}%` }}
          />
        </div>
        {saveMsg && <p className="text-xs text-emerald-600 font-bold mt-1 text-right">{saveMsg}</p>}
      </div>

      {/* ── Catégories & Critères ── */}
      {Object.entries(mission.categories).map(([categorie, criteres]) => (
        <div key={categorie} className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">

          {/* Header catégorie */}
          <button
            onClick={() => setCollapsed(p => ({ ...p, [categorie]: !p[categorie] }))}
            className="w-full flex items-center justify-between px-6 py-4 hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-1.5 h-6 bg-blue-600 rounded-full" />
              <span className="font-black text-slate-800 text-sm uppercase tracking-wide">{categorie}</span>
              <span className="text-xs text-slate-400 font-medium">
                ({(criteres as Critere[]).filter(c => answers[c.id]?.reponse).length}/{(criteres as Critere[]).length})
              </span>
            </div>
            {collapsed[categorie]
              ? <ChevronDown className="w-4 h-4 text-slate-400" />
              : <ChevronUp   className="w-4 h-4 text-slate-400" />}
          </button>

          {/* Critères */}
          {!collapsed[categorie] && (
            <div className="divide-y divide-slate-50">
              {(criteres as Critere[]).map((crit, i) => {
                const rep = answers[crit.id]?.reponse ?? null;
                return (
                  <div
                    key={crit.id}
                    className={cn(
                      'px-6 py-5 transition-colors',
                      rep === 'C'  ? 'bg-emerald-50/40' :
                      rep === 'NC' ? 'bg-rose-50/40'    :
                      i % 2 === 0  ? 'bg-white'         : 'bg-slate-50/30'
                    )}
                  >
                    {/* Libellé + badges */}
                    <div className="flex items-start justify-between gap-4 mb-4">
                      <p className="text-sm font-semibold text-slate-800 leading-relaxed flex-1">
                        <span className="text-slate-400 font-mono text-xs mr-2">#{i + 1}</span>
                        {crit.libelle}
                      </p>
                      <div className="flex gap-1.5 shrink-0 flex-wrap justify-end">
                        <span className={cn('px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-widest border', criticiteColor(crit.criticite))}>
                          {crit.criticite}
                        </span>
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-500 border border-slate-200 rounded-lg text-[9px] font-black uppercase tracking-widest">
                          {crit.type}
                        </span>
                      </div>
                    </div>

                    {crit.instruction && (
                      <p className="text-xs text-slate-400 italic mb-3 pl-5 border-l-2 border-slate-200">
                        {crit.instruction}
                      </p>
                    )}

                    {/* Boutons réponse */}
                    <div className="flex gap-2 mb-3">
                      {(['C', 'NC', 'NA'] as const).map(val => (
                        <button
                          key={val}
                          onClick={() => handleReponse(crit.id, val)}
                          className={cn(
                            'flex items-center justify-center gap-1.5 py-2.5 rounded-xl border-2 font-bold text-xs transition-all',
                            val === 'C'
                              ? (rep === 'C'
                                  ? 'flex-[2] bg-emerald-600 border-emerald-600 text-white shadow-lg shadow-emerald-100'
                                  : 'flex-[2] bg-white border-slate-200 text-slate-400 hover:border-emerald-300 hover:text-emerald-600')
                              : val === 'NC'
                              ? (rep === 'NC'
                                  ? 'flex-[2] bg-rose-600 border-rose-600 text-white shadow-lg shadow-rose-100'
                                  : 'flex-[2] bg-white border-slate-200 text-slate-400 hover:border-rose-300 hover:text-rose-600')
                              : (rep === 'NA'
                                  ? 'w-16 bg-slate-600 border-slate-600 text-white'
                                  : 'w-16 bg-white border-slate-200 text-slate-400 hover:border-slate-400 hover:text-slate-600')
                          )}
                        >
                          {val === 'C'  && <CheckCircle2 className="w-3.5 h-3.5" />}
                          {val === 'NC' && <XCircle      className="w-3.5 h-3.5" />}
                          {val === 'C' ? 'CONFORME' : val === 'NC' ? 'NON CONFORME' : 'N/A'}
                        </button>
                      ))}
                    </div>

                    {/* Commentaire */}
                    <textarea
                      placeholder="Commentaire (optionnel)..."
                      value={answers[crit.id]?.commentaire ?? ''}
                      onChange={e => handleCommentaire(crit.id, e.target.value)}
                      onBlur={() => saveCommentaire(crit.id)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-400 resize-none min-h-[60px] transition-colors"
                    />

                    {/* Alerte NC */}
                    {rep === 'NC' && (
                      <div className="mt-2 flex items-center gap-2 text-xs text-rose-600 font-bold bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        Non-conformité détectée — pensez à créer une action corrective via "Gérer Actions"
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ))}

      {/* ── Barre actions fixe ── */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-full max-w-xl px-4 z-50">
        <div className="bg-white/90 backdrop-blur-xl border border-slate-200 rounded-2xl p-3 shadow-2xl flex gap-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Sauvegarder
          </button>
          <button
            onClick={handleSubmit}
            disabled={!canSubmit || submitting}
            className={cn(
              'flex-[2] py-3.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2',
              canSubmit && !submitting
                ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-200'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            )}
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {canSubmit
              ? "Soumettre l'audit"
              : `Encore ${allCriteres.length - answered.length} critère(s)`}
          </button>
        </div>
      </div>
    </div>
  );
};

