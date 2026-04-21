import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Tag, Loader2, X, AlertTriangle, Send } from 'lucide-react';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { cn } from '../../lib/utils';
import api from '../../api';

interface Commentaire {
  id: number;
  tag: string;
  texte: string;
  audit_id: number;
  user_id: number;
  auteur: string;
  type_audit: string;
  zone: string;
  equipement: string;
  date_audit: string | null;
  created_at: string | null;
}

interface Mission {
  audit_id: number | null;
  id: number;
  title: string;
  typeAudit: string;
  date: string | null;
  zone: string;
}

const TAGS = ['INFO', 'PROBLÈME', 'SUGGESTION'] as const;

const tagVariant = (tag: string): 'info' | 'error' | 'success' =>
  tag === 'PROBLÈME' ? 'error' : tag === 'SUGGESTION' ? 'success' : 'info';

const tagColor = (tag: string) =>
  tag === 'PROBLÈME' ? 'bg-rose-600' : tag === 'SUGGESTION' ? 'bg-emerald-600' : 'bg-blue-600';

export const CommentairesAuditeur: React.FC = () => {
  const [commentaires, setCommentaires] = useState<Commentaire[]>([]);
  const [missions,     setMissions]     = useState<Mission[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [saving,       setSaving]       = useState(false);
  const [error,        setError]        = useState('');
  const [editId,       setEditId]       = useState<number | null>(null);

  // Formulaire
  const [auditId, setAuditId] = useState('');
  const [tag,     setTag]     = useState<string>('INFO');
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
      // Garder uniquement les missions avec un audit lancé
      setMissions((data.missions || []).filter((m: Mission) => m.audit_id));
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => { fetchCommentaires(); fetchMissions(); }, [fetchCommentaires, fetchMissions]);

  const resetForm = () => { setAuditId(''); setTag('INFO'); setTexte(''); setEditId(null); setError(''); };

  const handleSubmit = async () => {
    if (!auditId) { setError('Sélectionnez un audit.'); return; }
    if (!texte.trim()) { setError('Le commentaire ne peut pas être vide.'); return; }
    setSaving(true); setError('');
    try {
      if (editId) {
        await api.put(`/commentaires/${editId}`, { tag, texte });
      } else {
        await api.post('/commentaires', { audit_id: parseInt(auditId), tag, texte });
      }
      resetForm();
      fetchCommentaires();
    } catch (e: any) {
      setError(e.response?.data?.message || 'Erreur.');
    } finally { setSaving(false); }
  };

  const handleEdit = (c: Commentaire) => {
    setEditId(c.id);
    setAuditId(String(c.audit_id));
    setTag(c.tag);
    setTexte(c.texte);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Supprimer ce commentaire ?')) return;
    try {
      await api.delete(`/commentaires/${id}`);
      fetchCommentaires();
    } catch (e: any) { alert(e.response?.data?.message || 'Erreur.'); }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
            Mes <span className="text-blue-600">Commentaires</span> 💬
          </h1>
          <p className="text-slate-500 font-medium">Vos retours terrain et suggestions sur les audits.</p>
        </div>
        {editId && (
          <button onClick={resetForm}
            className="px-4 py-2 bg-slate-100 text-slate-600 rounded-xl font-bold text-xs flex items-center gap-2 hover:bg-slate-200 transition-all">
            <X className="w-3.5 h-3.5" />Annuler la modification
          </button>
        )}
      </div>

      <div className="bg-white rounded-[32px] border border-slate-200 p-8 shadow-sm">
        {/* Formulaire */}
        <div className="space-y-4 mb-8">
          <h3 className="text-lg font-bold text-slate-900">
            {editId ? '✏️ Modifier le commentaire' : '+ Nouveau commentaire'}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Audit */}
            <div className="md:col-span-2 space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Audit concerné *</label>
              <select value={auditId} onChange={e => setAuditId(e.target.value)}
                disabled={!!editId}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-blue-500 transition-all disabled:opacity-60">
                <option value="">Sélectionner un audit...</option>
                {missions.map(m => (
                  <option key={m.audit_id} value={m.audit_id!}>
                    {m.typeAudit} {m.zone !== 'N/A' ? `— ${m.zone}` : `— ${m.title}`}
                    {m.date ? ` · ${new Date(m.date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })}` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Tag */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Tag</label>
              <div className="flex gap-2">
                {TAGS.map(t => (
                  <button key={t} onClick={() => setTag(t)}
                    className={cn(
                      'flex-1 py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest border transition-all',
                      tag === t
                        ? t === 'PROBLÈME' ? 'bg-rose-50 text-rose-600 border-rose-200'
                          : t === 'SUGGESTION' ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                          : 'bg-blue-50 text-blue-600 border-blue-200'
                        : 'bg-white border-slate-100 text-slate-400 hover:bg-slate-50'
                    )}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Texte */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Commentaire *</label>
            <textarea value={texte} onChange={e => setTexte(e.target.value)}
              placeholder="Saisissez votre commentaire..."
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-blue-500 transition-all min-h-[100px] resize-none" />
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-500 text-xs">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />{error}
            </div>
          )}

          <div className="flex justify-end">
            <button onClick={handleSubmit} disabled={saving || !texte.trim() || !auditId}
              className="px-8 py-3 bg-blue-600 text-white rounded-xl font-bold text-xs shadow-lg shadow-blue-100 hover:bg-blue-700 transition-all disabled:opacity-60 flex items-center gap-2">
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              {editId ? 'Enregistrer' : 'Ajouter le commentaire'}
            </button>
          </div>
        </div>

        <div className="w-full h-px bg-slate-100 mb-8" />

        {/* Liste */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
          </div>
        ) : commentaires.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-sm">Aucun commentaire pour le moment.</div>
        ) : (
          <div className="space-y-6">
            {commentaires.map((c) => (
              <div key={c.id} className="bg-slate-50/50 rounded-[24px] border border-slate-100 p-6 relative overflow-hidden group">
                <div className={cn('absolute top-0 left-0 bottom-0 w-1.5', tagColor(c.tag))} />
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <StatusBadge status={c.tag} variant={tagVariant(c.tag)} />
                    <span className="text-[10px] font-mono font-bold text-slate-400">{c.created_at}</span>
                  </div>
                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-all">
                    <button onClick={() => handleEdit(c)}
                      className="text-[10px] font-bold text-blue-600 hover:underline">Modifier</button>
                    <button onClick={() => handleDelete(c.id)}
                      className="text-[10px] font-bold text-rose-600 hover:underline">Supprimer</button>
                  </div>
                </div>
                <p className="text-sm font-medium text-slate-700 leading-relaxed mb-4">"{c.texte}"</p>
                <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                  <Tag className="w-3 h-3" />
                  Audit: {c.type_audit} — {c.zone !== 'N/A' ? c.zone : 'N/A'}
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

