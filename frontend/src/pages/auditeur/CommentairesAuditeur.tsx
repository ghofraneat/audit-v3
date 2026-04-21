import React, { useState, useEffect, useCallback } from 'react';
import { Tag, Loader2, X, AlertTriangle, Send, RefreshCw, CheckCircle } from 'lucide-react';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { cn } from '../../lib/utils';
import api from '../../api';

interface Commentaire {
  audit_id: number;
  texte: string;
  type_audit: string;
  zone: string;
  equipement: string;
  auditeur: string;
  score: number | null;
  date_audit: string | null;
  completed_at: string | null;
}

interface Mission {
  audit_id: number | null;
  id: number;
  title: string;
  typeAudit: string;
  date: string | null;
  zone: string;
}

const scoreColor = (score: number | null) => {
  if (score === null) return 'text-slate-400';
  if (score >= 80) return 'text-emerald-500';
  if (score >= 60) return 'text-amber-500';
  return 'text-rose-500';
};

export const CommentairesAuditeur: React.FC = () => {
  const [commentaires, setCommentaires] = useState<Commentaire[]>([]);
  const [missions,     setMissions]     = useState<Mission[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [saving,       setSaving]       = useState(false);
  const [saved,        setSaved]        = useState(false);
  const [error,        setError]        = useState('');
  const [editAuditId,  setEditAuditId]  = useState<number | null>(null);

  const [auditId, setAuditId] = useState('');
  const [texte,   setTexte]   = useState('');

  const fetchCommentaires = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/commentaires');
      setCommentaires(data.commentaires || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  const fetchMissions = useCallback(async () => {
    try {
      const { data } = await api.get('/missions?limit=100');
      setMissions((data.missions || []).filter((m: Mission) => m.audit_id));
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => { fetchCommentaires(); fetchMissions(); }, [fetchCommentaires, fetchMissions]);

  const resetForm = () => {
    setAuditId(''); setTexte(''); setEditAuditId(null); setError(''); setSaved(false);
  };

  const handleEdit = (c: Commentaire) => {
    setEditAuditId(c.audit_id);
    setAuditId(String(c.audit_id));
    setTexte(c.texte);
    setError(''); setSaved(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async () => {
    if (!auditId) { setError('Sélectionnez un audit.'); return; }
    if (!texte.trim()) { setError('Le commentaire ne peut pas être vide.'); return; }
    setSaving(true); setError(''); setSaved(false);
    try {
      await api.patch(`/commentaires/${auditId}`, { texte });
      setSaved(true);
      resetForm();
      fetchCommentaires();
    } catch (e: any) {
      setError(e.response?.data?.message || 'Erreur.');
    } finally { setSaving(false); }
  };

  const handleDelete = async (auditId: number) => {
    if (!window.confirm('Supprimer ce commentaire ?')) return;
    try {
      await api.delete(`/commentaires/${auditId}`);
      fetchCommentaires();
    } catch (e: any) { alert(e.response?.data?.message || 'Erreur.'); }
  };

  return (
    <div className="space-y-8">

      {/* ── Header ── */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-display font-extrabold tracking-tight text-slate-900 dark:text-white mb-2">
            Mes <span className="text-primary">Commentaires</span> 💬
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium">
            Vos retours terrain et observations sur les audits.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {editAuditId && (
            <button onClick={resetForm}
              className="px-4 py-2 bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 rounded-xl font-bold text-xs flex items-center gap-2 hover:bg-slate-200 dark:hover:bg-white/15 transition-all">
              <X className="w-3.5 h-3.5" />Annuler
            </button>
          )}
          <button onClick={fetchCommentaires}
            className="p-2.5 bg-white dark:bg-dark-surface border border-slate-200 dark:border-white/10 rounded-2xl hover:border-primary/50 transition-all shadow-sm">
            <RefreshCw className={cn('w-4 h-4 text-slate-500 dark:text-slate-400', loading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* ── Card principale ── */}
      <div className="bg-white dark:bg-dark-surface rounded-3xl border border-slate-200 dark:border-white/8 p-8 shadow-sm transition-colors duration-300">

        {/* Formulaire */}
        <div className="space-y-4 mb-8">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {editAuditId ? '✏️ Modifier l\'observation' : '+ Nouvelle observation'}
          </h3>

          {/* Sélection audit */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">
              Audit concerné *
            </label>
            <select
              value={auditId}
              onChange={e => setAuditId(e.target.value)}
              disabled={!!editAuditId}
              className="w-full px-4 py-3 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl text-sm text-slate-900 dark:text-slate-200 outline-none focus:border-primary transition-all disabled:opacity-60"
            >
              <option value="">Sélectionner un audit...</option>
              {missions.map(m => (
                <option key={m.audit_id} value={m.audit_id!}>
                  {m.typeAudit} {m.zone !== 'N/A' ? `— ${m.zone}` : `— ${m.title}`}
                  {m.date ? ` · ${new Date(m.date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })}` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Texte */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">
              Observation / Commentaire *
            </label>
            <textarea
              value={texte}
              onChange={e => setTexte(e.target.value)}
              placeholder="Saisissez votre observation sur cet audit..."
              className="w-full px-4 py-3 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl text-sm text-slate-900 dark:text-slate-200 placeholder:text-slate-400 outline-none focus:border-primary transition-all min-h-[120px] resize-none"
            />
          </div>

          {/* Erreur */}
          {error && (
            <div className="flex items-center gap-2 p-3 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 rounded-xl text-rose-500 text-xs">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />{error}
            </div>
          )}

          {/* Succès */}
          {saved && (
            <div className="flex items-center gap-2 p-3 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 rounded-xl text-emerald-600 dark:text-emerald-400 text-xs">
              <CheckCircle className="w-3.5 h-3.5 shrink-0" />Observation enregistrée avec succès.
            </div>
          )}

          <div className="flex justify-end">
            <button
              onClick={handleSubmit}
              disabled={saving || !texte.trim() || !auditId}
              className="px-8 py-3 bg-primary text-white rounded-xl font-bold text-xs shadow-lg shadow-primary/20 hover:opacity-90 transition-all disabled:opacity-60 flex items-center gap-2"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              {editAuditId ? 'Enregistrer' : 'Ajouter l\'observation'}
            </button>
          </div>
        </div>

        {/* Séparateur */}
        <div className="w-full h-px bg-slate-100 dark:bg-white/8 mb-8" />

        {/* Liste */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-7 h-7 animate-spin text-primary" />
          </div>
        ) : commentaires.length === 0 ? (
          <div className="py-12 text-center text-slate-400 dark:text-slate-500 text-sm">
            Aucune observation pour le moment.<br />
            <span className="text-xs text-slate-300 dark:text-slate-600">
              Les observations sont ajoutées lors de la clôture d'un audit.
            </span>
          </div>
        ) : (
          <div className="space-y-6">
            {commentaires.map((c) => (
              <div
                key={c.audit_id}
                className="bg-slate-50/50 dark:bg-white/3 rounded-3xl border border-slate-100 dark:border-white/8 p-6 relative overflow-hidden group transition-colors duration-200"
              >
                {/* Barre colorée gauche */}
                <div className="absolute top-0 left-0 bottom-0 w-1.5 bg-primary rounded-l-3xl" />

                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <StatusBadge status={c.type_audit} variant="info" />
                    {c.score !== null && (
                      <span className={cn('text-sm font-black font-mono', scoreColor(c.score))}>
                        {c.score}%
                      </span>
                    )}
                    <span className="text-[10px] font-mono font-bold text-slate-400">
                      {c.completed_at || c.date_audit || '—'}
                    </span>
                  </div>
                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-all">
                    <button
                      onClick={() => handleEdit(c)}
                      className="text-[10px] font-bold text-primary hover:underline"
                    >
                      Modifier
                    </button>
                    <button
                      onClick={() => handleDelete(c.audit_id)}
                      className="text-[10px] font-bold text-rose-500 hover:underline"
                    >
                      Supprimer
                    </button>
                  </div>
                </div>

                <p className="text-sm font-medium text-slate-700 dark:text-slate-300 leading-relaxed mb-4">
                  "{c.texte}"
                </p>

                <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                  <Tag className="w-3 h-3" />
                  {c.type_audit} — {c.zone !== 'N/A' ? c.zone : c.equipement !== 'N/A' ? c.equipement : 'N/A'}
                  {c.date_audit ? ` · ${c.date_audit}` : ''}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

