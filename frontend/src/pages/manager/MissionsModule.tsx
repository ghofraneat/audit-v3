import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Search, Filter, Download, Eye, Trash2,
  ChevronLeft, ChevronRight, MapPin,
  ClipboardList, Loader2, AlertCircle,
  LayoutGrid, List, X, ChevronDown,
  Calendar, Tag, Building2, CheckCircle2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import api from '../../api';
import { AuditExecution } from './AuditExecution';

// ── Types ─────────────────────────────────────────────────────
interface Mission {
  id: number; missionId: string; title: string;
  typeAudit: string; date: string; zone: string;
  equipement: string; ligne: string;
  auditeur: string; auditeurId: number; manager: string; managerId: number;
  notes: string; auditId: number | null;
  statut: string; score: number | null;
  checklistId: number; nbCriteres: number; passingThreshold: number;
}

interface FilterOptions { zones: string[]; types: string[]; statuts: string[]; }

const typeColors: Record<string, string> = {
  TECHNIQUE:  'bg-blue-500/10 text-blue-400 border-blue-500/20',
  SECURITE:   'bg-rose-500/10 text-rose-400 border-rose-500/20',
  INTERNE:    'bg-amber-500/10 text-amber-400 border-amber-500/20',
  EXTERNE:    'bg-purple-500/10 text-purple-400 border-purple-500/20',
  CERTIFICAT: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
};

const statutConfig: Record<string, { dot: string; bg: string; text: string }> = {
  'Terminé':  { dot: 'bg-emerald-500', bg: 'bg-emerald-500/10', text: 'text-emerald-400' },
  'En cours': { dot: 'bg-primary',     bg: 'bg-primary/10',     text: 'text-primary'     },
  'Planifié': { dot: 'bg-amber-400',   bg: 'bg-amber-400/10',   text: 'text-amber-500'   },
  'Alerte':   { dot: 'bg-rose-500',    bg: 'bg-rose-500/10',    text: 'text-rose-400'    },
  'Annulé':   { dot: 'bg-slate-400',   bg: 'bg-slate-400/10',   text: 'text-slate-400'   },
};

// ── Composant badge filtre actif ──────────────────────────────
const FilterBadge: React.FC<{ label: string; value: string; onRemove: () => void }> = ({ label, value, onRemove }) => (
  <span className="flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 text-primary border border-primary/20 rounded-full text-[10px] font-bold">
    <span className="text-primary/60">{label}:</span>{value}
    <button onClick={onRemove} className="ml-0.5 hover:text-rose-400 transition-colors">
      <X className="w-3 h-3" />
    </button>
  </span>
);

// ── Panel filtres ─────────────────────────────────────────────
const FilterPanel: React.FC<{
  filters: { statut: string; zone: string; typeAudit: string; dateFrom: string; dateTo: string };
  options: FilterOptions;
  onChange: (k: string, v: string) => void;
  onClose: () => void;
}> = ({ filters, options, onChange, onClose }) => (
  <motion.div
    initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
    className="absolute top-full mt-2 left-0 z-40 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl shadow-xl p-5 space-y-4"
  >
    <div className="flex items-center justify-between">
      <span className="text-xs font-black text-slate-700 dark:text-slate-200 uppercase tracking-widest">Filtres</span>
      <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
    </div>

    {/* Statut */}
    <div className="space-y-1.5">
      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
        <CheckCircle2 className="w-3 h-3" />Statut
      </label>
      <div className="grid grid-cols-2 gap-1.5">
        {options.statuts.map(s => (
          <button key={s} onClick={() => onChange('statut', filters.statut === s ? '' : s)}
            className={cn('px-3 py-1.5 rounded-xl text-[10px] font-bold border transition-all text-left',
              filters.statut === s ? 'bg-primary text-white border-primary' : 'border-slate-200 dark:border-white/10 text-slate-500 hover:border-primary/50')}>
            {s}
          </button>
        ))}
      </div>
    </div>

    {/* Zone */}
    <div className="space-y-1.5">
      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
        <Building2 className="w-3 h-3" />Zone
      </label>
      <select value={filters.zone} onChange={e => onChange('zone', e.target.value)}
        className="w-full px-3 py-2 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-xs outline-none focus:border-primary dark:text-slate-200">
        <option value="">Toutes les zones</option>
        {options.zones.map(z => <option key={z} value={z}>{z}</option>)}
      </select>
    </div>

    {/* Type audit */}
    <div className="space-y-1.5">
      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
        <Tag className="w-3 h-3" />Type d'audit
      </label>
      <select value={filters.typeAudit} onChange={e => onChange('typeAudit', e.target.value)}
        className="w-full px-3 py-2 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-xs outline-none focus:border-primary dark:text-slate-200">
        <option value="">Tous les types</option>
        {options.types.map(t => <option key={t} value={t}>{t}</option>)}
      </select>
    </div>

    {/* Dates */}
    <div className="space-y-1.5">
      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
        <Calendar className="w-3 h-3" />Période
      </label>
      <div className="grid grid-cols-2 gap-2">
        <input type="date" value={filters.dateFrom} onChange={e => onChange('dateFrom', e.target.value)}
          className="px-3 py-2 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-[10px] outline-none focus:border-primary dark:text-slate-200" />
        <input type="date" value={filters.dateTo} onChange={e => onChange('dateTo', e.target.value)}
          className="px-3 py-2 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-[10px] outline-none focus:border-primary dark:text-slate-200" />
      </div>
    </div>

    <button onClick={() => { onChange('statut',''); onChange('zone',''); onChange('typeAudit',''); onChange('dateFrom',''); onChange('dateTo',''); }}
      className="w-full py-2 text-[10px] font-bold text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl transition-all">
      Réinitialiser les filtres
    </button>
  </motion.div>
);

// ── Panel export ──────────────────────────────────────────────
const ExportPanel: React.FC<{
  filters: { statut: string; zone: string; typeAudit: string; dateFrom: string; dateTo: string };
  onClose: () => void;
}> = ({ filters, onClose }) => {
  const [exporting, setExporting] = useState(false);

  const doExport = async (format: 'csv' | 'json') => {
    setExporting(true);
    try {
      const params = new URLSearchParams({ format, ...Object.fromEntries(Object.entries(filters).filter(([,v]) => v)) });
      const response = await api.get(`/missions/export?${params}`, { responseType: 'blob' });
      const ext  = format === 'csv' ? 'csv' : 'json';
      const mime = format === 'csv' ? 'text/csv' : 'application/json';
      const blob = new Blob([response.data], { type: mime });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href = url;
      a.download = `missions_${new Date().toISOString().slice(0,10)}.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
      onClose();
    } catch { alert('Erreur export.'); }
    finally { setExporting(false); }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
      className="absolute top-full mt-2 right-0 z-40 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl shadow-xl p-4 space-y-2"
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-black text-slate-700 dark:text-slate-200 uppercase tracking-widest">Exporter</span>
        <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
      </div>
      <button onClick={() => doExport('csv')} disabled={exporting}
        className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-white/5 rounded-xl transition-all group">
        <span className="w-8 h-8 bg-emerald-500/10 text-emerald-400 rounded-lg flex items-center justify-center text-[10px] font-black">CSV</span>
        <div className="text-left">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-300">Format CSV</div>
          <div className="text-[9px] text-slate-400">Compatible Excel</div>
        </div>
      </button>
      <button onClick={() => doExport('json')} disabled={exporting}
        className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-white/5 rounded-xl transition-all group">
        <span className="w-8 h-8 bg-blue-500/10 text-blue-400 rounded-lg flex items-center justify-center text-[10px] font-black">JSON</span>
        <div className="text-left">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-300">Format JSON</div>
          <div className="text-[9px] text-slate-400">Pour développeurs</div>
        </div>
      </button>
      {exporting && (
        <div className="flex items-center justify-center gap-2 text-primary text-xs py-1">
          <Loader2 className="w-3 h-3 animate-spin" />Export en cours...
        </div>
      )}
    </motion.div>
  );
};

// ══════════════════════════════════════════════════════════════
//  COMPOSANT PRINCIPAL
// ══════════════════════════════════════════════════════════════
export const MissionsModule: React.FC = () => {
  const [view,        setView]       = useState<'list' | 'kanban'>('list');
  const [search,      setSearch]     = useState('');
  const [page,        setPage]       = useState(1);
  const [data,        setData]       = useState<{ missions: Mission[]; total: number; pages: number; filterOptions: FilterOptions } | null>(null);
  const [loading,     setLoading]    = useState(true);
  const [error,       setError]      = useState('');
  const [selectedId,  setSelectedId] = useState<number | null>(null);
  const [deleting,    setDeleting]   = useState<number | null>(null);
  const [showFilter,  setShowFilter] = useState(false);
  const [showExport,  setShowExport] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  const [filters, setFilters] = useState({
    statut: '', zone: '', typeAudit: '', dateFrom: '', dateTo: '',
  });

  const activeFiltersCount = Object.values(filters).filter(Boolean).length;

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const { data: res } = await api.get('/missions', {
        params: { search, page, limit: 10, ...filters },
      });
      setData(res);
    } catch { setError('Impossible de charger les missions.'); }
    finally { setLoading(false); }
  }, [search, page, filters]);

  useEffect(() => { fetch(); }, [fetch]);

  // Fermer panels au clic extérieur
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) setShowFilter(false);
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) setShowExport(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleFilter = (k: string, v: string) => { setFilters(p => ({ ...p, [k]: v })); setPage(1); };

  const handleDelete = async (id: number) => {
    if (!confirm('Supprimer cette mission ?')) return;
    setDeleting(id);
    try { await api.delete(`/missions/${id}`); fetch(); }
    catch (e: any) { alert(e.response?.data?.message || 'Impossible de supprimer.'); }
    finally { setDeleting(null); }
  };

  if (selectedId !== null) {
    return (
      <AuditExecution planifId={selectedId} onBack={() => { setSelectedId(null); fetch(); }} />
    );
  }

  const missions = data?.missions || [];
  const filterOptions = data?.filterOptions || { zones: [], types: [], statuts: ['Planifié','En cours','Terminé','Alerte','Annulé'] };

  const KanbanView = () => {
    const cols = [
      { id: 'Planifié', label: 'Planifié', color: 'bg-amber-400' },
      { id: 'En cours', label: 'En cours', color: 'bg-primary' },
      { id: 'Alerte',   label: 'Alerte',   color: 'bg-rose-400' },
      { id: 'Terminé',  label: 'Clôturé',  color: 'bg-emerald-500' },
    ];
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 min-h-[500px]">
        {cols.map(col => (
          <div key={col.id} className="flex flex-col gap-4">
            <div className="flex items-center justify-between px-2">
              <div className="flex items-center gap-2">
                <div className={cn('w-2 h-2 rounded-full', col.color)} />
                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{col.label}</h3>
              </div>
              <span className="text-[10px] font-mono font-bold text-slate-400">
                {missions.filter(m => m.statut === col.id).length}
              </span>
            </div>
            <div className="flex-1 bg-slate-50 dark:bg-white/2 rounded-[32px] p-4 border border-slate-100 dark:border-white/5 space-y-3 min-h-32">
              {missions.filter(m => m.statut === col.id).map(m => (
                <motion.div key={m.id} layout onClick={() => setSelectedId(m.id)}
                  className="bg-white dark:bg-dark-surface p-5 rounded-2xl border border-slate-200 dark:border-white/5 shadow-sm hover:shadow-md transition-all cursor-pointer group">
                  <div className="flex justify-between items-start mb-3">
                    <span className={cn('px-2 py-0.5 rounded text-[8px] font-black uppercase border', typeColors[m.typeAudit] || 'bg-slate-500/10 text-slate-400 border-slate-500/20')}>
                      {m.typeAudit}
                    </span>
                    {m.score !== null && (
                      <span className={cn('text-xs font-black font-mono', m.score >= m.passingThreshold ? 'text-emerald-400' : 'text-rose-400')}>
                        {m.score}%
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-display font-bold text-slate-900 dark:text-white mb-2 group-hover:text-primary transition-all line-clamp-2">
                    {m.title}
                  </h4>
                  <div className="flex items-center gap-1 text-[10px] text-slate-400 mb-3">
                    <MapPin className="w-3 h-3" />{m.zone}
                  </div>
                  <div className="pt-3 border-t border-slate-50 dark:border-white/5 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center text-[9px] font-bold text-slate-500">
                        {m.auditeur.charAt(0)}
                      </div>
                      <span className="text-[10px] text-slate-500">{m.auditeur}</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">{m.date}</span>
                  </div>
                </motion.div>
              ))}
              {missions.filter(m => m.statut === col.id).length === 0 && (
                <div className="flex items-center justify-center h-24 text-[10px] text-slate-300 italic">Aucune mission</div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Gestion des <span className="text-primary">Missions</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium mt-1">
            {data ? `${data.total} mission${data.total > 1 ? 's' : ''}` : '—'} trouvée{data?.total !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex bg-white dark:bg-dark-surface p-1 rounded-2xl border border-slate-200 dark:border-white/5">
            <button onClick={() => setView('list')} className={cn('px-4 py-2 rounded-xl text-xs font-bold transition-all', view === 'list' ? 'bg-primary text-white' : 'text-slate-400')}>
              <List className="w-4 h-4 inline mr-1" />Liste
            </button>
            <button onClick={() => setView('kanban')} className={cn('px-4 py-2 rounded-xl text-xs font-bold transition-all', view === 'kanban' ? 'bg-primary text-white' : 'text-slate-400')}>
              <LayoutGrid className="w-4 h-4 inline mr-1" />Kanban
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-dark-surface rounded-[32px] border border-slate-200 dark:border-white/5 p-6 shadow-sm">
        {/* Barre de recherche + filtres */}
        <div className="flex flex-col md:flex-row gap-4 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text" placeholder="Rechercher par zone, auditeur, checklist..."
              value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
              className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5 rounded-2xl text-sm outline-none focus:border-primary transition-all dark:text-slate-200"
            />
          </div>
          {/* Bouton Filtres */}
          <div ref={filterRef} className="relative">
            <button
              onClick={() => { setShowFilter(v => !v); setShowExport(false); }}
              className={cn(
                'px-5 py-3 border rounded-2xl text-xs font-bold flex items-center gap-2 transition-all',
                showFilter || activeFiltersCount > 0
                  ? 'bg-primary text-white border-primary'
                  : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/5 text-slate-500 hover:bg-slate-50'
              )}
            >
              <Filter className="w-4 h-4" />
              Filtres
              {activeFiltersCount > 0 && (
                <span className="w-5 h-5 bg-white/20 rounded-full flex items-center justify-center text-[10px] font-black">
                  {activeFiltersCount}
                </span>
              )}
            </button>
            <AnimatePresence>
              {showFilter && (
                <FilterPanel
                  filters={filters} options={filterOptions}
                  onChange={handleFilter} onClose={() => setShowFilter(false)}
                />
              )}
            </AnimatePresence>
          </div>
          {/* Bouton Export */}
          <div ref={exportRef} className="relative">
            <button
              onClick={() => { setShowExport(v => !v); setShowFilter(false); }}
              className="px-5 py-3 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-2xl text-xs font-bold text-slate-500 flex items-center gap-2 hover:bg-slate-50 transition-all"
            >
              <Download className="w-4 h-4" />Exporter
            </button>
            <AnimatePresence>
              {showExport && <ExportPanel filters={filters} onClose={() => setShowExport(false)} />}
            </AnimatePresence>
          </div>
        </div>

        {/* Filtres actifs affichés */}
        {activeFiltersCount > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {filters.statut   && <FilterBadge label="Statut"  value={filters.statut}   onRemove={() => handleFilter('statut','')}   />}
            {filters.zone     && <FilterBadge label="Zone"    value={filters.zone}     onRemove={() => handleFilter('zone','')}     />}
            {filters.typeAudit&& <FilterBadge label="Type"    value={filters.typeAudit} onRemove={() => handleFilter('typeAudit','')}/>}
            {filters.dateFrom && <FilterBadge label="Depuis"  value={filters.dateFrom} onRemove={() => handleFilter('dateFrom','')} />}
            {filters.dateTo   && <FilterBadge label="Jusqu'à" value={filters.dateTo}   onRemove={() => handleFilter('dateTo','')}   />}
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 text-rose-400 text-sm py-4">
            <AlertCircle className="w-4 h-4" />{error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16 gap-3 text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
            <span className="text-sm">Chargement...</span>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {view === 'list' ? (
              <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                {missions.length === 0 ? (
                  <div className="text-center py-16 text-slate-400 text-sm">
                    <ClipboardList className="w-10 h-10 mx-auto mb-3 text-slate-300" />
                    {activeFiltersCount > 0 ? 'Aucune mission correspond aux filtres.' : 'Aucune mission trouvée.'}
                  </div>
                ) : (
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-50 dark:border-white/5">
                        {['Mission ID','Entité / Zone','Auditeur','Type','Date','Statut','Score',''].map(h => (
                          <th key={h} className="px-6 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 dark:divide-white/5">
                      {missions.map(m => {
                        const sc = statutConfig[m.statut] || statutConfig['Planifié'];
                        return (
                          <tr key={m.id}
                            className="hover:bg-slate-50 dark:hover:bg-white/2 transition-all group cursor-pointer"
                            onClick={() => setSelectedId(m.id)}>
                            <td className="px-6 py-5">
                              <span className="text-xs font-mono font-bold text-slate-400">{m.missionId}</span>
                            </td>
                            <td className="px-6 py-5">
                              <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                <MapPin className="w-3 h-3 text-primary shrink-0" />{m.zone}
                              </div>
                              <div className="text-[10px] text-slate-400 mt-0.5 pl-5">{m.equipement}</div>
                            </td>
                            <td className="px-6 py-5">
                              <div className="flex items-center gap-2">
                                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center text-[10px] font-black text-primary">
                                  {m.auditeur.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                  <div className="text-xs font-bold text-slate-700 dark:text-slate-300">{m.auditeur}</div>
                                  <div className="text-[9px] text-slate-400">Manager: {m.manager}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-5">
                              <span className={cn('px-2 py-1 rounded-lg text-[10px] font-black uppercase border', typeColors[m.typeAudit] || 'bg-slate-500/10 text-slate-400 border-slate-500/20')}>
                                {m.typeAudit}
                              </span>
                            </td>
                            <td className="px-6 py-5 text-xs font-bold text-slate-500">{m.date}</td>
                            <td className="px-6 py-5">
                              <span className={cn('flex items-center gap-2 px-2.5 py-1 rounded-full text-[10px] font-bold w-fit', sc.bg, sc.text)}>
                                <span className={cn('w-1.5 h-1.5 rounded-full', sc.dot)} />{m.statut}
                              </span>
                            </td>
                            <td className="px-6 py-5">
                              {m.score !== null
                                ? <span className={cn('text-sm font-mono font-black', m.score >= m.passingThreshold ? 'text-emerald-500' : 'text-rose-500')}>{m.score}%</span>
                                : <span className="text-xs text-slate-300">—</span>
                              }
                            </td>
                            <td className="px-6 py-5 text-right" onClick={e => e.stopPropagation()}>
                              <div className="flex items-center justify-end gap-1.5 opacity-0 group-hover:opacity-100 transition-all">
                                <button onClick={() => setSelectedId(m.id)}
                                  className="p-2 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl text-slate-400 hover:text-primary transition-all" title="Voir">
                                  <Eye className="w-4 h-4" />
                                </button>
                                <button onClick={() => handleDelete(m.id)} disabled={deleting === m.id}
                                  className="p-2 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl text-slate-400 hover:text-rose-500 transition-all" title="Supprimer">
                                  {deleting === m.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </motion.div>
            ) : (
              <motion.div key="kanban" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <KanbanView />
              </motion.div>
            )}
          </AnimatePresence>
        )}

        {/* Pagination */}
        {data && data.pages > 1 && (
          <div className="flex items-center justify-between mt-8 pt-6 border-t border-slate-50 dark:border-white/5">
            <div className="text-xs text-slate-400">
              {missions.length} sur {data.total} missions
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                className="p-2 border border-slate-200 dark:border-white/5 rounded-xl text-slate-400 hover:bg-slate-50 disabled:opacity-40 transition-all">
                <ChevronLeft className="w-4 h-4" />
              </button>
              {Array.from({ length: Math.min(data.pages, 7) }, (_, i) => i + 1).map(p => (
                <button key={p} onClick={() => setPage(p)}
                  className={cn('w-8 h-8 rounded-xl text-xs font-bold transition-all', page === p ? 'bg-primary text-white' : 'text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5')}>
                  {p}
                </button>
              ))}
              <button onClick={() => setPage(p => Math.min(data.pages, p + 1))} disabled={page === data.pages}
                className="p-2 border border-slate-200 dark:border-white/5 rounded-xl text-slate-400 hover:bg-slate-50 disabled:opacity-40 transition-all">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};