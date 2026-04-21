import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle, Calendar, Loader2, RefreshCw, Plus, X,
  Send, Download, AlertTriangle, ChevronRight, ChevronDown,
  Clock, CheckCircle2, Activity, Filter, User,
  TrendingUp, BarChart2, Check, Zap, Shield, Lightbulb,
  MapPin, ClipboardList, Flag,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import api from '../../api';

// ══════════════════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════════════════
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

// ══════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════
const formatDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const isOverdue = (d: string | null) =>
  d ? new Date(d) < new Date() : false;

const daysLeft = (d: string | null) => {
  if (!d) return null;
  return Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);
};

const TYPE_CFG: Record<string, { label: string; icon: React.ReactNode; cls: string; bg: string }> = {
  CORRECTIVE:   { label: 'Corrective',   icon: <Zap className="w-3 h-3" />,       cls: 'text-rose-400',    bg: 'bg-rose-500/10 border-rose-500/25'    },
  PREVENTIVE:   { label: 'Préventive',   icon: <Shield className="w-3 h-3" />,     cls: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/25' },
  AMELIORATION: { label: 'Amélioration', icon: <Lightbulb className="w-3 h-3" />,  cls: 'text-amber-400',   bg: 'bg-amber-500/10 border-amber-500/25'   },
};

const COL_CFG = [
  { id: 'OUVERTE',  label: 'Ouvertes',  icon: <Flag className="w-4 h-4" />,         dot: 'bg-blue-400',    ring: 'border-blue-500/20',    head: 'bg-blue-500/8'    },
  { id: 'EN_COURS', label: 'En cours',  icon: <Activity className="w-4 h-4" />,      dot: 'bg-amber-400',   ring: 'border-amber-500/20',   head: 'bg-amber-500/8'   },
  { id: 'CLOTUREE', label: 'Clôturées', icon: <CheckCircle2 className="w-4 h-4" />, dot: 'bg-emerald-400', ring: 'border-emerald-500/20', head: 'bg-emerald-500/8' },
];

const TYPES = ['CORRECTIVE', 'PREVENTIVE', 'AMELIORATION'];

// ══════════════════════════════════════════════════════════════
// CUSTOM SELECT — dark, lisible
// ══════════════════════════════════════════════════════════════
const DarkSelect: React.FC<{
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  className?: string;
}> = ({ value, onChange, options, placeholder, className }) => {
  const [open, setOpen] = useState(false);
  const current = options.find(o => o.value === value);

  return (
    <div className={cn('relative', className)}>
      <button type="button" onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 bg-slate-800/80 border border-white/10 rounded-2xl text-sm text-white hover:border-primary/40 transition-colors outline-none">
        <span className={current ? 'text-white' : 'text-slate-500'}>
          {current?.label || placeholder || 'Sélectionner...'}
        </span>
        <ChevronDown className={cn('w-4 h-4 text-slate-400 transition-transform shrink-0', open && 'rotate-180')} />
      </button>

      {open && <div className="fixed inset-0 z-[60]" onClick={() => setOpen(false)} />}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full left-0 right-0 mt-1.5 z-[70] bg-slate-800 border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
          >
            {options.map((opt, i) => (
              <button key={`${opt.value}-${i}`} type="button"
                onClick={() => { onChange(opt.value); setOpen(false); }}
                className={cn(
                  'w-full flex items-center gap-3 px-4 py-3 text-sm text-left transition-colors',
                  opt.value === value
                    ? 'bg-primary/15 text-primary font-bold'
                    : 'text-slate-200 hover:bg-white/8 hover:text-white'
                )}>
                <span className="w-4 shrink-0 flex justify-center">
                  {opt.value === value && <Check className="w-3.5 h-3.5" />}
                </span>
                {opt.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// ACTION CARD
// ══════════════════════════════════════════════════════════════
const ActionCard: React.FC<{ action: Action; idx: number }> = ({ action, idx }) => {
  const typeCfg = TYPE_CFG[action.type] || TYPE_CFG['CORRECTIVE'];
  const dl      = daysLeft(action.date_limite);
  const over    = action.overdue || (dl !== null && dl < 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: idx * 0.04, type: 'spring', stiffness: 260, damping: 22 }}
      className={cn(
        'group relative bg-slate-900/80 border rounded-2xl p-4 hover:bg-slate-900 transition-all duration-200 cursor-pointer overflow-hidden',
        over ? 'border-rose-500/30' : 'border-white/6 hover:border-white/12'
      )}
    >
      {/* Barre colorée gauche */}
      <div className={cn('absolute left-0 top-3 bottom-3 w-0.5 rounded-full', typeCfg.cls.replace('text-', 'bg-'))} />

      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-3 pl-2">
        <span className={cn('inline-flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wide px-2.5 py-1 rounded-full border', typeCfg.bg, typeCfg.cls)}>
          {typeCfg.icon}{typeCfg.label}
        </span>
        {over && (
          <span className="flex items-center gap-1 text-[8px] font-black text-rose-400 uppercase bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded-full">
            <AlertCircle className="w-2.5 h-2.5" />Retard
          </span>
        )}
      </div>

      {/* Description */}
      <p className="text-sm font-medium text-slate-200 leading-relaxed mb-3 pl-2 group-hover:text-white transition-colors line-clamp-3">
        {action.description}
      </p>

      {/* Zone/Équipement */}
      {(action.zone !== 'N/A' || action.equipement !== 'N/A') && (
        <div className="flex items-center gap-1.5 text-[9px] text-slate-500 mb-3 pl-2">
          <MapPin className="w-2.5 h-2.5 shrink-0" />
          <span className="truncate">
            {[action.zone !== 'N/A' && action.zone, action.equipement !== 'N/A' && action.equipement]
              .filter(Boolean).join(' · ')}
          </span>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-3 border-t border-white/5 pl-2">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-slate-700 border border-white/10 flex items-center justify-center text-[9px] font-black text-slate-300">
            {action.responsable?.charAt(0).toUpperCase() || '?'}
          </div>
          <span className="text-[9px] font-bold text-slate-400 truncate max-w-[70px]">
            {action.responsable || 'Non assigné'}
          </span>
        </div>
        <div className={cn(
          'flex items-center gap-1 text-[9px] font-mono font-bold px-2 py-0.5 rounded-lg',
          over ? 'text-rose-400 bg-rose-500/10' :
          dl !== null && dl <= 3 ? 'text-amber-400 bg-amber-500/10' :
          'text-slate-500 bg-white/5'
        )}>
          <Calendar className="w-2.5 h-2.5" />
          {action.date_limite
            ? dl === 0 ? "Auj." : dl !== null && dl > 0 ? `J-${dl}` : formatDate(action.date_limite)
            : '—'}
        </div>
      </div>
    </motion.div>
  );
};

// ══════════════════════════════════════════════════════════════
// COMPOSANT PRINCIPAL
// ══════════════════════════════════════════════════════════════
export const PlanActions: React.FC = () => {
  const [actions,   setActions]   = useState<Action[]>([]);
  const [users,     setUsers]     = useState<User[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving,    setSaving]    = useState(false);
  const [error,     setError]     = useState('');
  const [search,    setSearch]    = useState('');
  const [filterType,setFilterType]= useState('ALL');

  // Formulaire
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
    } catch { }
  }, []);

  useEffect(() => { fetchActions(); fetchUsers(); }, [fetchActions, fetchUsers]);

  // Stats
  const total     = actions.length;
  const ouvertes  = actions.filter(a => a.statut === 'OUVERTE').length;
  const cloturees = actions.filter(a => a.statut === 'CLOTUREE').length;
  const en_retard = actions.filter(a => a.overdue).length;
  const taux      = total > 0 ? Math.round((cloturees / total) * 100) : 0;

  const resetForm = () => {
    setDesc(''); setType('CORRECTIVE'); setRespId('');
    setDeadline(''); setZone(''); setError('');
  };

  const handleCreate = async () => {
    if (!desc.trim()) { setError('La description est requise.'); return; }
    setSaving(true); setError('');
    try {
      await api.post('/actions', {
        description:    desc.trim(),
        type,
        responsable_id: respId ? parseInt(respId) : null,
        date_limite:    deadline || null,
        zone:           zone || null,
      });
      resetForm(); setShowModal(false); fetchActions();
    } catch (e: any) {
      setError(e.response?.data?.message || 'Erreur.');
    } finally { setSaving(false); }
  };

  const handleExport = () => {
    const headers = ['ID', 'Description', 'Type', 'Statut', 'Responsable', 'Date limite', 'Zone', 'En retard'];
    const rows = actions.map(a => [
      a.id, `"${a.description.replace(/"/g, '""')}"`,
      a.type, a.statut, a.responsable || 'N/A',
      a.date_limite || '', a.zone, a.overdue ? 'Oui' : 'Non',
    ]);
    const csv  = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `actions_pdca_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  // Filtrage
  const filtered = actions.filter(a => {
    if (search && !a.description.toLowerCase().includes(search.toLowerCase()) &&
        !a.zone.toLowerCase().includes(search.toLowerCase()) &&
        !(a.responsable || '').toLowerCase().includes(search.toLowerCase())) return false;
    if (filterType !== 'ALL' && a.type !== filterType) return false;
    return true;
  });

  const typeOptions = [
    { value: 'ALL',          label: 'Tous les types' },
    { value: 'CORRECTIVE',   label: 'Corrective'     },
    { value: 'PREVENTIVE',   label: 'Préventive'     },
    { value: 'AMELIORATION', label: 'Amélioration'   },
  ];

  const userOptions = [
    { value: '', label: 'Non assigné' },
    ...users.map(u => ({ value: String(u.id), label: u.name })),
  ];

  const typeFormOptions = TYPES.map(t => ({
    value: t,
    label: TYPE_CFG[t]?.label || t,
  }));

  return (
    <div className="space-y-6 p-6">

      {/* ── HEADER ── */}
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-black text-white uppercase tracking-widest flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-primary/12 border border-primary/25 flex items-center justify-center">
              <ClipboardList className="w-5 h-5 text-primary" />
            </div>
            Plan d'Actions PDCA
          </h1>
          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1 ml-13">
            Suivi des actions correctives et préventives
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={fetchActions}
            className="p-2.5 bg-white/5 border border-white/10 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-all">
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
          </button>
          <button onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2.5 bg-white/5 border border-white/10 text-slate-400 hover:text-white hover:bg-white/10 rounded-xl text-xs font-bold transition-all">
            <Download className="w-4 h-4" />CSV
          </button>
          <button onClick={() => { resetForm(); setShowModal(true); }}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary text-slate-950 rounded-xl text-xs font-black uppercase hover:bg-primary/90 transition-all shadow-lg shadow-primary/20">
            <Plus className="w-4 h-4" />Nouvelle Action
          </button>
        </div>
      </div>

      {/* ── STATS ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { icon: <TrendingUp className="w-5 h-5 text-emerald-400" />, label: 'Taux clôture', value: `${taux}%`,  bg: 'bg-emerald-500/8 border-emerald-500/20', color: 'text-emerald-400' },
          { icon: <AlertCircle className="w-5 h-5 text-rose-400" />,   label: 'En retard',   value: en_retard,    bg: en_retard > 0 ? 'bg-rose-500/8 border-rose-500/20' : 'bg-white/3 border-white/6', color: en_retard > 0 ? 'text-rose-400' : 'text-slate-500' },
          { icon: <Activity className="w-5 h-5 text-amber-400" />,     label: 'Ouvertes',    value: ouvertes,     bg: 'bg-amber-500/8 border-amber-500/20', color: 'text-amber-400' },
          { icon: <BarChart2 className="w-5 h-5 text-primary" />,      label: 'Total',       value: total,        bg: 'bg-primary/8 border-primary/20',     color: 'text-white'     },
        ].map((s, i) => (
          <div key={i} className={cn('flex items-center gap-4 p-4 border rounded-2xl', s.bg)}>
            <div className="p-2.5 bg-white/5 rounded-xl shrink-0">{s.icon}</div>
            <div>
              <div className={cn('text-2xl font-black font-mono leading-none', s.color)}>{s.value}</div>
              <div className="text-[8px] text-slate-500 font-bold uppercase tracking-widest mt-0.5">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ── FILTRES ── */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Rechercher une action..."
            className="w-full pl-9 pr-4 py-2.5 bg-slate-900/80 border border-white/8 rounded-xl text-xs text-white outline-none focus:border-primary placeholder:text-slate-600 transition-colors" />
        </div>
        <div className="w-48">
          <DarkSelect value={filterType} onChange={setFilterType} options={typeOptions} />
        </div>
        {(search || filterType !== 'ALL') && (
          <button onClick={() => { setSearch(''); setFilterType('ALL'); }}
            className="flex items-center gap-1.5 px-3 py-2.5 bg-rose-500/8 border border-rose-500/20 text-rose-400 rounded-xl text-xs font-bold hover:bg-rose-500/15 transition-all">
            <X className="w-3.5 h-3.5" />Reset
          </button>
        )}
        <span className="text-[9px] text-slate-500 font-mono ml-auto">{filtered.length} action{filtered.length !== 1 ? 's' : ''}</span>
      </div>

      {/* ── KANBAN ── */}
      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="w-7 h-7 animate-spin text-primary mr-3" />
          <span className="text-xs text-slate-500 font-mono uppercase tracking-widest">Chargement...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {COL_CFG.map(col => {
            const colActions = filtered.filter(a => a.statut === col.id);
            return (
              <div key={col.id} className="flex flex-col gap-3">
                {/* Header colonne */}
                <div className={cn('flex items-center justify-between px-4 py-3 rounded-2xl border', col.ring, col.head)}>
                  <div className="flex items-center gap-2.5">
                    <div className={cn('w-2 h-2 rounded-full', col.dot,
                      col.id === 'EN_COURS' && 'animate-pulse')} />
                    <span className="text-[10px] font-black text-white uppercase tracking-widest">{col.label}</span>
                  </div>
                  <span className="text-[10px] font-black font-mono text-slate-400 bg-white/5 px-2 py-0.5 rounded-full">
                    {colActions.length}
                  </span>
                </div>

                {/* Cards */}
                <div className="space-y-3">
                  {colActions.length === 0 ? (
                    <div className="text-center py-10 text-slate-600">
                      <CheckCircle2 className="w-7 h-7 mx-auto mb-2 opacity-30" />
                      <p className="text-[9px] font-bold uppercase tracking-widest">Aucune action</p>
                    </div>
                  ) : (
                    colActions.map((action, i) => (
                      <ActionCard key={action.id} action={action} idx={i} />
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── MODAL NOUVELLE ACTION ── */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.93, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.93, opacity: 0, y: 16 }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="w-full max-w-lg bg-[#0a0f1e] border border-white/8 rounded-3xl shadow-2xl overflow-hidden"
            >
              {/* Header modal */}
              <div className="flex items-center justify-between px-6 py-5 border-b border-white/6"
                style={{ background: 'linear-gradient(135deg, rgba(16,185,129,0.08), transparent)' }}>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-primary/12 border border-primary/25 flex items-center justify-center">
                    <Plus className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-sm font-black text-white uppercase tracking-wider">Nouvelle Action</h2>
                    <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest">PDCA · Plan d'actions</p>
                  </div>
                </div>
                <button onClick={() => { setShowModal(false); resetForm(); }}
                  className="p-2 rounded-xl text-slate-500 hover:text-white hover:bg-white/8 transition-all">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body modal */}
              <div className="p-6 space-y-4">
                {/* Description */}
                <div className="space-y-2">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Description *</label>
                  <textarea value={desc} onChange={e => setDesc(e.target.value)}
                    placeholder="Décrivez l'action à mener..."
                    rows={3}
                    className="w-full px-4 py-3 bg-slate-800/80 border border-white/10 rounded-2xl text-sm text-white outline-none focus:border-primary placeholder:text-slate-600 resize-none transition-colors" />
                </div>

                {/* Type + Date */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Type</label>
                    <DarkSelect
                      value={type}
                      onChange={setType}
                      options={typeFormOptions}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Date limite</label>
                    <input type="date" value={deadline} onChange={e => setDeadline(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-800/80 border border-white/10 rounded-2xl text-sm text-white outline-none focus:border-primary transition-colors [color-scheme:dark]" />
                  </div>
                </div>

                {/* Responsable + Zone */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Responsable</label>
                    <DarkSelect
                      value={respId}
                      onChange={setRespId}
                      options={userOptions}
                      placeholder="Non assigné"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Zone</label>
                    <input type="text" value={zone} onChange={e => setZone(e.target.value)}
                      placeholder="Ex: INTEGRATION AVS"
                      className="w-full px-4 py-3 bg-slate-800/80 border border-white/10 rounded-2xl text-sm text-white outline-none focus:border-primary placeholder:text-slate-600 transition-colors" />
                  </div>
                </div>

                {/* Erreur */}
                {error && (
                  <div className="flex items-center gap-2 p-3 bg-rose-500/8 border border-rose-500/20 rounded-xl text-rose-400 text-xs">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />{error}
                  </div>
                )}
              </div>

              {/* Footer modal */}
              <div className="flex gap-3 px-6 pb-6">
                <button onClick={() => { setShowModal(false); resetForm(); }}
                  className="flex-1 py-3 bg-white/5 border border-white/10 text-slate-400 rounded-2xl text-sm font-bold hover:bg-white/10 transition-all">
                  Annuler
                </button>
                <button onClick={handleCreate} disabled={saving || !desc.trim()}
                  className="flex-1 py-3 bg-primary text-slate-950 rounded-2xl text-sm font-black hover:bg-primary/90 transition-all disabled:opacity-40 flex items-center justify-center gap-2 shadow-lg shadow-primary/20">
                  {saving
                    ? <Loader2 className="w-4 h-4 animate-spin" />
                    : <><Send className="w-4 h-4" />Créer l'action</>
                  }
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};