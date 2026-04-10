import React, { useState, useEffect, useCallback } from 'react';
import { KpiCard } from '../../components/shared/KpiCard';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { AlertCircle, Calendar, Loader2, RefreshCw, Plus, X, Send, Download, AlertTriangle } from 'lucide-react';
import { cn } from '../../lib/utils';
import api from '../../api';

interface Action {
  id: number;
  description: string;
  type: string;
  statut: string;
  responsable: string | null;
  responsable_id: number | null;
  date_limite: string | null;
  overdue: boolean;
  zone: string;
  equipement: string;
  type_audit: string | null;
  checklist_name: string | null;
  audit_id: number | null;
  createdBy: string | null;
}

interface User { id: number; name: string; role: string; }

const COLUMNS = [
  { id: 'OUVERTE',  title: 'OUVERTE',  color: 'text-blue-600',    bg: 'bg-blue-50',    border: 'border-blue-200'   },
  { id: 'EN_COURS', title: 'EN COURS', color: 'text-amber-600',   bg: 'bg-amber-50',   border: 'border-amber-200'  },
  { id: 'CLOTUREE', title: 'CLOTUREE', color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200'},
];

const TYPES = ['CORRECTIVE', 'PREVENTIVE', 'AMELIORATION'];

const formatDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';

export const PlanActions: React.FC = () => {
  const [actions,  setActions]  = useState<Action[]>([]);
  const [users,    setUsers]    = useState<User[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [showModal,setShowModal]= useState(false);
  const [saving,   setSaving]   = useState(false);
  const [error,    setError]    = useState('');

  // Formulaire nouvelle action
  const [desc,     setDesc]     = useState('');
  const [type,     setType]     = useState('CORRECTIVE');
  const [respId,   setRespId]   = useState('');
  const [deadline, setDeadline] = useState('');
  const [zone,     setZone]     = useState('');

  const fetchActions = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/actions?limit=200');
      setActions(data.actions || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      const { data } = await api.get('/users?role=AUDITEUR&limit=50');
      setUsers(data.users || data || []);
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => { fetchActions(); fetchUsers(); }, [fetchActions, fetchUsers]);

  // Stats
  const total     = actions.length;
  const ouvertes  = actions.filter(a => a.statut === 'OUVERTE').length;
  const cloturees = actions.filter(a => a.statut === 'CLOTUREE').length;
  const en_retard = actions.filter(a => a.overdue).length;
  const taux      = total > 0 ? Math.round((cloturees / total) * 100) : 0;

  const resetForm = () => { setDesc(''); setType('CORRECTIVE'); setRespId(''); setDeadline(''); setZone(''); setError(''); };

  const handleCreate = async () => {
    if (!desc.trim()) { setError('La description est requise.'); return; }
    setSaving(true); setError('');
    try {
      await api.post('/actions', {
        description:   desc.trim(),
        type,
        responsable_id: respId ? parseInt(respId) : null,
        date_limite:   deadline || null,
        zone:          zone || null,
      });
      resetForm();
      setShowModal(false);
      fetchActions();
    } catch (e: any) {
      setError(e.response?.data?.message || 'Erreur.');
    } finally { setSaving(false); }
  };

  // Export CSV
  const handleExport = () => {
    const headers = ['ID','Description','Type','Statut','Responsable','Date limite','Zone','En retard'];
    const rows = actions.map(a => [
      a.id,
      `"${a.description.replace(/"/g, '""')}"`,
      a.type,
      a.statut,
      a.responsable || 'N/A',
      a.date_limite || '',
      a.zone,
      a.overdue ? 'Oui' : 'Non',
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `actions_pdca_${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
            Plan d'Actions <span className="text-blue-600">PDCA</span> ⊕
          </h1>
          <p className="text-slate-500 font-medium">Suivi des actions correctives et préventives.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetchActions}
            className="p-3 bg-white border border-slate-200 rounded-2xl hover:border-blue-300 transition-all shadow-sm">
            <RefreshCw className={cn('w-4 h-4 text-slate-500', loading && 'animate-spin')} />
          </button>
          <button onClick={handleExport}
            className="px-6 py-3 bg-white border border-slate-200 text-slate-600 rounded-2xl font-bold text-sm hover:bg-slate-50 transition-all flex items-center gap-2">
            <Download className="w-4 h-4" /> Exporter Rapport
          </button>
          <button onClick={() => { resetForm(); setShowModal(true); }}
            className="px-6 py-3 bg-blue-600 text-white rounded-2xl font-bold text-sm shadow-xl shadow-blue-200 hover:bg-blue-700 transition-all flex items-center gap-2">
            <Plus className="w-4 h-4" /> Nouvelle Action
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KpiCard label="% Actions clôturées" value={`${taux}%`}   color="green"  />
        <KpiCard label="En retard"            value={en_retard}    color="red"    />
        <KpiCard label="Actions ouvertes"     value={ouvertes}     color="yellow" />
        <KpiCard label="Total actions"        value={total}        color="blue"   />
      </div>

      {/* Kanban */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {COLUMNS.map((col) => {
            const colActions = actions.filter(a => a.statut === col.id);
            return (
              <div key={col.id} className="space-y-6">
                <div className={cn('p-4 rounded-2xl border flex items-center justify-between', col.bg, col.border)}>
                  <div className="flex items-center gap-3">
                    <div className={cn('w-2 h-2 rounded-full', col.color.replace('text', 'bg'))} />
                    <h3 className={cn('text-xs font-black uppercase tracking-widest', col.color)}>{col.title}</h3>
                  </div>
                  <span className="text-xs font-bold font-mono opacity-60">{colActions.length}</span>
                </div>
                <div className="space-y-4">
                  {colActions.length === 0 ? (
                    <div className="py-8 text-center text-slate-300 text-xs">Aucune action</div>
                  ) : colActions.map((action) => (
                    <div key={action.id} className={cn(
                      'bg-white rounded-2xl border p-5 shadow-sm hover:shadow-md transition-all cursor-pointer group',
                      action.overdue ? 'border-rose-200 bg-rose-50/30' : 'border-slate-100'
                    )}>
                      <div className="flex justify-between items-start mb-4">
                        <StatusBadge status={action.type}
                          variant={action.type === 'CORRECTIVE' ? 'error' : action.type === 'PREVENTIVE' ? 'success' : 'info'} />
                        {action.overdue && (
                          <span className="flex items-center gap-1 text-[9px] font-black text-rose-600 uppercase tracking-tighter">
                            <AlertCircle className="w-3 h-3" />En retard
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-slate-800 mb-4 leading-relaxed group-hover:text-blue-600 transition-colors">
                        {action.description}
                      </p>
                      {(action.zone !== 'N/A' || action.type_audit) && (
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">
                          {action.type_audit}{action.zone !== 'N/A' ? ` — ${action.zone}` : ''}
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-4 border-t border-slate-50">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500">
                            {action.responsable?.charAt(0) || '?'}
                          </div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest truncate max-w-[80px]">
                            {action.responsable || 'N/A'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold text-slate-400">
                          <Calendar className="w-3 h-3" />{formatDate(action.date_limite)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Modal Nouvelle Action ── */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[32px] shadow-2xl w-full max-w-lg p-8 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-syne font-extrabold text-slate-900">+ Nouvelle Action</h2>
              <button onClick={() => setShowModal(false)}
                className="p-2 hover:bg-slate-100 rounded-xl transition-all">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Description *</label>
                <textarea value={desc} onChange={e => setDesc(e.target.value)}
                  placeholder="Décrivez l'action à mener..."
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-blue-500 transition-all min-h-[90px] resize-none" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Type */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Type</label>
                  <select value={type} onChange={e => setType(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-blue-500 transition-all">
                    {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>

                {/* Date limite */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Date limite</label>
                  <input type="date" value={deadline} onChange={e => setDeadline(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-blue-500 transition-all" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Responsable */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Responsable</label>
                  <select value={respId} onChange={e => setRespId(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-blue-500 transition-all">
                    <option value="">Non assigné</option>
                    {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select>
                </div>

                {/* Zone */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Zone</label>
                  <input type="text" value={zone} onChange={e => setZone(e.target.value)}
                    placeholder="Ex: L01 BBS"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-blue-500 transition-all" />
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-500 text-xs">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />{error}
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <button onClick={() => setShowModal(false)}
                className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold text-sm hover:bg-slate-200 transition-all">
                Annuler
              </button>
              <button onClick={handleCreate} disabled={saving || !desc.trim()}
                className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-blue-100 hover:bg-blue-700 transition-all disabled:opacity-60 flex items-center justify-center gap-2">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Créer l'action
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};