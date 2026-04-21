import React, { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import {
  History as HistoryIcon, Search, Filter, Download,
  Eye, User, Calendar, ChevronDown, ChevronUp,
  AlertTriangle, CheckCircle2, Activity, Clock,
  TrendingUp, TrendingDown, BarChart2, FileText,
  X, Loader2, RefreshCw, ChevronLeft, ChevronRight,
  ClipboardCheck, Hash, MapPin, Wrench,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import api from '../../api';

// ══════════════════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════════════════
interface AuditRecord {
  id: number;
  type_audit: string | null;
  score: number | null;
  statut: string;
  completed_at: string | null;
  auditeur: string;
  equipement: string | null;
  zone: string | null;
  checklist: string | null;
  passing_threshold: number | null;
}

// ══════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════
const SC = (s: number | null) =>
  s === null ? '#475569' : s >= 85 ? '#10b981' : s >= 70 ? '#f59e0b' : '#ef4444';

const SC_TEXT = (s: number | null) =>
  s === null ? 'text-slate-500' : s >= 85 ? 'text-emerald-400' : s >= 70 ? 'text-amber-400' : 'text-rose-400';

const SC_BG = (s: number | null) =>
  s === null ? 'bg-slate-500/10 border-slate-500/20' : s >= 85 ? 'bg-emerald-500/10 border-emerald-500/25' : s >= 70 ? 'bg-amber-500/10 border-amber-500/25' : 'bg-rose-500/10 border-rose-500/25';

const TYPE_COLORS: Record<string, string> = {
  EXTERNE:    'bg-blue-500/12 border-blue-500/30 text-blue-300',
  INTERNE:    'bg-violet-500/12 border-violet-500/30 text-violet-300',
  TECHNIQUE:  'bg-cyan-500/12 border-cyan-500/30 text-cyan-300',
  SECURITE:   'bg-rose-500/12 border-rose-500/30 text-rose-300',
  CERTIF:     'bg-emerald-500/12 border-emerald-500/30 text-emerald-300',
  CERTIFICATION: 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300',
};

const STATUT_CFG: Record<string, { cls: string; dot: string; label: string }> = {
  CLOTURE:  { cls: 'text-emerald-400', dot: 'bg-emerald-400', label: 'Clôturé'  },
  EN_COURS: { cls: 'text-amber-400',   dot: 'bg-amber-400 animate-pulse', label: 'En cours' },
  PLANIFIE: { cls: 'text-blue-400',    dot: 'bg-blue-400',   label: 'Planifié' },
  ANNULE:   { cls: 'text-slate-500',   dot: 'bg-slate-500',  label: 'Annulé'   },
};

// ══════════════════════════════════════════════════════════════
// DETAIL DRAWER — volet latéral détail audit
// ══════════════════════════════════════════════════════════════
const AuditDrawer: React.FC<{
  audit: AuditRecord;
  onClose: () => void;
}> = ({ audit, onClose }) => {
  const sc    = audit.score;
  const scCfg = STATUT_CFG[audit.statut] || STATUT_CFG['ANNULE'];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div
        className="relative w-full max-w-md h-full bg-slate-950 border-l border-white/8 flex flex-col shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-white/6 shrink-0"
          style={{ background: `linear-gradient(135deg, ${SC(sc)}10, transparent)` }}>
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{ background: SC(sc) + '18', border: `1px solid ${SC(sc)}40` }}>
              <ClipboardCheck className="w-5 h-5" style={{ color: SC(sc) }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-black text-white font-mono">Audit #{audit.id}</span>
                <span className={cn('text-[8px] font-bold uppercase px-2 py-0.5 rounded-full border', scCfg.cls,
                  audit.statut === 'CLOTURE' ? 'border-emerald-500/25 bg-emerald-500/8'
                  : audit.statut === 'EN_COURS' ? 'border-amber-500/25 bg-amber-500/8'
                  : 'border-slate-500/25 bg-slate-500/8')}>
                  {scCfg.label}
                </span>
              </div>
              <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest mt-0.5">
                {audit.type_audit || 'Type non défini'}
              </p>
            </div>
            <button onClick={onClose}
              className="p-2 rounded-xl text-slate-500 hover:text-white hover:bg-white/8 transition-all shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Corps */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Score circulaire */}
          <div className="flex items-center gap-5 p-4 bg-white/3 border border-white/6 rounded-2xl">
            <div className="relative w-20 h-20 shrink-0">
              <svg viewBox="0 0 80 80" className="w-20 h-20 -rotate-90">
                <circle cx="40" cy="40" r="32" fill="none" stroke="#1e293b" strokeWidth="8" />
                <circle cx="40" cy="40" r="32" fill="none"
                  stroke={SC(sc)} strokeWidth="8" strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 32}`}
                  strokeDashoffset={`${2 * Math.PI * 32 * (1 - (sc ?? 0) / 100)}`}
                  style={{ transition: 'stroke-dashoffset 1s ease' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-black font-mono leading-none" style={{ color: SC(sc) }}>
                  {sc !== null ? `${sc}%` : '—'}
                </span>
                <span className="text-[7px] text-slate-500 font-bold uppercase">Score</span>
              </div>
            </div>
            <div className="flex-1">
              <div className="text-[8px] text-slate-500 font-bold uppercase mb-1.5">Conformité</div>
              <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all duration-1000"
                  style={{ width: `${sc ?? 0}%`, background: `linear-gradient(90deg, ${SC(sc)}60, ${SC(sc)})` }} />
              </div>
              {audit.passing_threshold !== null && (
                <div className="text-[8px] text-slate-600 mt-1">
                  Seuil requis : <span className="font-bold text-slate-400">{audit.passing_threshold}%</span>
                  {sc !== null && sc >= audit.passing_threshold
                    ? <span className="text-emerald-400 ml-2">✓ Passé</span>
                    : <span className="text-rose-400 ml-2">✗ Échoué</span>
                  }
                </div>
              )}
            </div>
          </div>

          {/* Infos */}
          <div className="grid grid-cols-1 gap-2">
            {[
              { icon: <Hash className="w-3.5 h-3.5" />,          label: 'ID',          value: `#${audit.id}` },
              { icon: <ClipboardCheck className="w-3.5 h-3.5" />, label: 'Type',        value: audit.type_audit || '—' },
              { icon: <User className="w-3.5 h-3.5" />,          label: 'Auditeur',    value: audit.auditeur },
              { icon: <Calendar className="w-3.5 h-3.5" />,      label: 'Date',        value: audit.completed_at ? new Date(audit.completed_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—' },
              { icon: <MapPin className="w-3.5 h-3.5" />,        label: 'Zone',        value: audit.zone || '—' },
              { icon: <Wrench className="w-3.5 h-3.5" />,        label: 'Équipement',  value: audit.equipement || '—' },
              { icon: <FileText className="w-3.5 h-3.5" />,      label: 'Checklist',   value: audit.checklist || '—' },
            ].map((row, i) => (
              <div key={i} className="flex items-center gap-3 p-3 bg-white/3 border border-white/5 rounded-xl">
                <span className="text-slate-500 shrink-0">{row.icon}</span>
                <span className="text-[9px] text-slate-500 font-bold uppercase w-20 shrink-0">{row.label}</span>
                <span className="text-[10px] font-bold text-slate-200 truncate">{row.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/5 shrink-0">
          <button onClick={onClose}
            className="w-full py-2.5 bg-white/5 border border-white/10 text-slate-300 rounded-xl text-xs font-bold hover:bg-white/10 transition-all flex items-center justify-center gap-2">
            <X className="w-3.5 h-3.5" />Fermer
          </button>
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// COMPOSANT PRINCIPAL
// ══════════════════════════════════════════════════════════════
const PAGE_SIZE = 15;

export const Historique: React.FC = () => {
  const location = useLocation();
  const auditIdFromCarto: number | null = (location.state as any)?.auditId ?? null;

  const [records,     setRecords]     = useState<AuditRecord[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState<string | null>(null);
  const [search,      setSearch]      = useState(auditIdFromCarto ? String(auditIdFromCarto) : '');
  const [filterType,  setFilterType]  = useState('ALL');
  const [filterScore, setFilterScore] = useState('ALL');
  const [sortCol,     setSortCol]     = useState<'date' | 'score' | 'id'>('date');
  const [sortDir,     setSortDir]     = useState<'desc' | 'asc'>('desc');
  const [page,        setPage]        = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [detailAudit, setDetailAudit] = useState<AuditRecord | null>(null);
  const [highlighted, setHighlighted] = useState<number | null>(auditIdFromCarto);

  // Structure retournée par getMissions (formatted dans le controller) :
  // { id, mission_id, title, typeAudit, date, zone, equipement, ligne,
  //   auditeur, auditeur_id, manager, manager_id, notes, audit_id,
  //   plan_statut, audit_statut, score, checklist_id, nb_criteres, passing_threshold }
  // NB: le controller mappe type_audit → typeAudit et date_planifiee → date
  const normalize = (raw: any[]): AuditRecord[] => {
    console.log('[Historique] normalize sample:', raw[0]); // debug
    return raw
      .filter((a: any) => a?.id)
      .map((a: any) => ({
        id:                a.id,
        // controller retourne typeAudit (camelCase dans formatted)
        type_audit:        a.typeAudit ?? a.type_audit ?? null,
        score:             (a.score !== null && a.score !== undefined) ? Number(a.score) : null,
        // audit_statut = CLOTURE|EN_COURS|null, plan_statut = PLANIFIE|EN_COURS|TERMINE|ANNULE
        statut:            a.audit_statut ?? a.plan_statut ?? 'PLANIFIE',
        // date = date_planifiee (ISO), completed_at depuis LEFT JOIN audits
        completed_at:      a.completed_at ?? a.date ?? null,
        auditeur:          a.auditeur ?? '—',
        equipement:        a.equipement !== 'N/A' ? a.equipement : null,
        zone:              a.zone !== 'N/A' ? a.zone : null,
        checklist:         a.title ?? null,
        passing_threshold: Number(a.passing_threshold) || 70,
      }));
  };

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      // 1. Récupérer les missions/planifications avec statut TERMINE ou CLOTURE
      // car les audits sont liés aux missions dans ce projet
      // GET /api/missions retourne { missions: [...], total, page, pages }
      // On charge tout sans filtre statut (filtre géré côté front)
      const endpoints: Array<{ url: string; params: any }> = [
        { url: '/missions', params: { limit: 500, page: 1 } },
      ];

      let raw: any[] = [];

      for (const ep of endpoints) {
        try {
          const { data } = await api.get(ep.url, { params: ep.params });
          // getMissions retourne { missions:[...], total, page, pages, filterOptions }
          let candidate: any[] = [];
          if (Array.isArray(data)) {
            candidate = data;
          } else if (data?.missions && Array.isArray(data.missions)) {
            candidate = data.missions;           // ← clé exacte du controller
          } else if (data && typeof data === 'object') {
            candidate = data?.data ?? data?.items ?? data?.results ?? [];
          }
          // On accepte même un tableau vide si l'appel a réussi
          raw = candidate;
          usedUrl = ep.url;
          break;
        } catch { continue; }
      }

      const mapped = normalize(raw);
      setRecords(mapped);

      if (auditIdFromCarto) {
        const found = mapped.find(r => r.id === auditIdFromCarto);
        if (found) setTimeout(() => setDetailAudit(found), 400);
      }
    } catch (e: any) {
      setError("Impossible de charger l'historique : " + (e?.message || 'Erreur inconnue'));
    } finally { setLoading(false); }
  }, [auditIdFromCarto]);

  useEffect(() => { load(); }, [load]);

  // Surlignage temporaire de l'audit venant de la carto
  useEffect(() => {
    if (!highlighted) return;
    const t = setTimeout(() => setHighlighted(null), 4000);
    return () => clearTimeout(t);
  }, [highlighted]);

  // ── Filtres + tri ──
  const types = [...new Set(records.map(r => r.type_audit).filter(Boolean))] as string[];

  const filtered = records
    .filter(r => {
      if (search) {
        const q = search.toLowerCase();
        return (
          String(r.id).includes(q) ||
          r.auditeur.toLowerCase().includes(q) ||
          (r.equipement ?? '').toLowerCase().includes(q) ||
          (r.zone ?? '').toLowerCase().includes(q) ||
          (r.type_audit ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    })
    .filter(r => filterType === 'ALL' || r.type_audit === filterType)
    .filter(r => {
      if (filterScore === 'ALL') return true;
      const s = r.score;
      if (filterScore === 'high') return s !== null && s >= 85;
      if (filterScore === 'mid')  return s !== null && s >= 70 && s < 85;
      if (filterScore === 'low')  return s !== null && s < 70;
      return true;
    })
    .sort((a, b) => {
      if (sortCol === 'id')    return sortDir === 'desc' ? b.id - a.id : a.id - b.id;
      if (sortCol === 'score') {
        const sa = a.score ?? -1, sb = b.score ?? -1;
        return sortDir === 'desc' ? sb - sa : sa - sb;
      }
      const da = a.completed_at ?? '', db = b.completed_at ?? '';
      return sortDir === 'desc' ? db.localeCompare(da) : da.localeCompare(db);
    });

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated  = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const toggleSort = (col: 'date' | 'score' | 'id') => {
    if (sortCol === col) setSortDir(d => d === 'desc' ? 'asc' : 'desc');
    else { setSortCol(col); setSortDir('desc'); }
    setPage(1);
  };

  // Stats
  const avgScore  = records.length ? Math.round(records.reduce((a, r) => a + (r.score ?? 0), 0) / records.filter(r => r.score !== null).length) || 0 : 0;
  const passCount = records.filter(r => r.score !== null && r.score >= 85).length;
  const failCount = records.filter(r => r.score !== null && r.score < 70).length;

  const SortIcon: React.FC<{ col: string }> = ({ col }) => {
    if (sortCol !== col) return <ChevronDown className="w-3 h-3 text-slate-700" />;
    return sortDir === 'desc' ? <ChevronDown className="w-3 h-3 text-primary" /> : <ChevronUp className="w-3 h-3 text-primary" />;
  };

  return (
    <div className="space-y-6 p-6">

      {/* ── HEADER ── */}
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-black text-white uppercase tracking-widest flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-primary/12 border border-primary/25 flex items-center justify-center">
              <HistoryIcon className="w-5 h-5 text-primary" />
            </div>
            Historique des Audits
          </h1>
          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1 ml-13">
            Journal chronologique de tous les audits clôturés
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load}
            className="p-2.5 bg-white/5 border border-white/10 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-all"
            title="Rafraîchir">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              const csv = [
                ['ID','Type','Score','Statut','Auditeur','Zone','Équipement','Date'].join(','),
                ...filtered.map(r => [r.id, r.type_audit ?? '', r.score ?? '', r.statut, r.auditeur, r.zone ?? '', r.equipement ?? '', r.completed_at ?? ''].join(',')),
              ].join('\n');
              const a = document.createElement('a');
              a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
              a.download = `historique_audits_${new Date().toISOString().slice(0,10)}.csv`;
              a.click();
            }}
            className="flex items-center gap-2 px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-all text-xs font-bold">
            <FileText className="w-4 h-4" />CSV
          </button>
        </div>
      </div>

      {/* ── STATS CARDS ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { icon: <ClipboardCheck className="w-5 h-5 text-primary" />, label: 'Total audits',    value: records.length,    color: 'text-white',        bg: 'bg-primary/8 border-primary/20' },
          { icon: <TrendingUp className="w-5 h-5 text-emerald-400" />, label: 'Score moyen',     value: `${avgScore}%`,    color: SC_TEXT(avgScore),   bg: `${SC_BG(avgScore)}` },
          { icon: <CheckCircle2 className="w-5 h-5 text-emerald-400" />, label: '≥ 85% (bons)',  value: passCount,         color: 'text-emerald-400',  bg: 'bg-emerald-500/8 border-emerald-500/20' },
          { icon: <AlertTriangle className="w-5 h-5 text-rose-400" />,   label: '< 70% (faibles)', value: failCount,       color: 'text-rose-400',     bg: 'bg-rose-500/8 border-rose-500/20' },
        ].map((s, i) => (
          <div key={i} className={cn('flex items-center gap-4 p-4 rounded-2xl border', s.bg)}>
            <div className="p-2.5 bg-white/5 rounded-xl shrink-0">{s.icon}</div>
            <div>
              <div className={cn('text-2xl font-black font-mono', s.color)}>{s.value}</div>
              <div className="text-[8px] text-slate-500 font-bold uppercase tracking-widest mt-0.5">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ── BARRE RECHERCHE + FILTRES ── */}
      <div className="bg-slate-950/80 border border-white/6 rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
            <input
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              placeholder="Rechercher par ID, auditeur, zone, équipement..."
              className="w-full pl-9 pr-10 py-2.5 bg-white/5 border border-white/10 rounded-xl text-xs text-white outline-none focus:border-primary placeholder:text-slate-600 transition-colors"
            />
            {search && (
              <button onClick={() => { setSearch(''); setPage(1); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white transition-colors">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button onClick={() => setShowFilters(v => !v)}
            className={cn('flex items-center gap-2 px-4 py-2.5 border rounded-xl text-xs font-bold transition-all',
              showFilters || filterType !== 'ALL' || filterScore !== 'ALL'
                ? 'bg-primary/15 border-primary/30 text-primary'
                : 'bg-white/5 border-white/10 text-slate-400 hover:text-white')}>
            <Filter className="w-3.5 h-3.5" />Filtres
            {(filterType !== 'ALL' || filterScore !== 'ALL') && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
          </button>

          <span className="text-[9px] text-slate-500 font-mono font-bold ml-auto">
            {filtered.length} résultat{filtered.length !== 1 ? 's' : ''}
          </span>
        </div>

        {showFilters && (
          <div className="flex items-center gap-4 flex-wrap pt-2 border-t border-white/5">
            {/* Filtre type */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[8px] text-slate-500 font-black uppercase tracking-widest">Type</span>
              {['ALL', ...types].map(t => (
                <button key={t}
                  onClick={() => { setFilterType(t); setPage(1); }}
                  className={cn('px-3 py-1 border rounded-lg text-[8px] font-bold uppercase transition-all',
                    filterType === t
                      ? (t === 'ALL' ? 'bg-primary/15 border-primary/30 text-primary' : TYPE_COLORS[t] || 'bg-primary/15 border-primary/30 text-primary')
                      : 'bg-white/3 border-white/8 text-slate-500 hover:text-slate-300')}>
                  {t === 'ALL' ? 'Tous' : t}
                </button>
              ))}
            </div>
            <div className="w-px h-5 bg-white/8" />
            {/* Filtre score */}
            <div className="flex items-center gap-2">
              <span className="text-[8px] text-slate-500 font-black uppercase tracking-widest">Score</span>
              {[
                { v: 'ALL',  l: 'Tous'    },
                { v: 'high', l: '≥ 85%'   },
                { v: 'mid',  l: '70–84%'  },
                { v: 'low',  l: '< 70%'   },
              ].map(opt => (
                <button key={opt.v}
                  onClick={() => { setFilterScore(opt.v); setPage(1); }}
                  className={cn('px-3 py-1 border rounded-lg text-[8px] font-bold uppercase transition-all',
                    filterScore === opt.v
                      ? 'bg-primary/15 border-primary/30 text-primary'
                      : 'bg-white/3 border-white/8 text-slate-500 hover:text-slate-300')}>
                  {opt.l}
                </button>
              ))}
            </div>
            {(filterType !== 'ALL' || filterScore !== 'ALL') && (
              <button onClick={() => { setFilterType('ALL'); setFilterScore('ALL'); setPage(1); }}
                className="flex items-center gap-1 px-3 py-1 bg-rose-500/8 border border-rose-500/20 text-rose-400 rounded-lg text-[8px] font-bold hover:bg-rose-500/15 transition-all">
                <X className="w-3 h-3" />Reset
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── TABLEAU ── */}
      <div className="bg-slate-950/80 border border-white/6 rounded-2xl overflow-hidden">

        {/* Alert si venu de la cartographie */}
        {auditIdFromCarto && (
          <div className="flex items-center gap-3 px-5 py-3 bg-primary/8 border-b border-primary/20">
            <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
            <span className="text-[10px] text-primary font-bold">
              Navigation depuis la Cartographie — Audit <span className="font-mono">#{auditIdFromCarto}</span> mis en évidence
            </span>
            <button onClick={() => window.history.replaceState({}, '')}
              className="ml-auto text-slate-500 hover:text-white transition-colors">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 text-primary animate-spin mr-3" />
            <span className="text-xs text-slate-500 font-mono uppercase tracking-widest">Chargement...</span>
          </div>
        ) : error ? (
          <div className="text-center py-20">
            <AlertTriangle className="w-8 h-8 text-rose-400 mx-auto mb-3" />
            <p className="text-sm text-slate-400">{error}</p>
            <button onClick={load} className="mt-4 px-5 py-2 bg-primary/10 border border-primary/25 text-primary rounded-xl text-xs font-bold hover:bg-primary/20 transition-all">
              Réessayer
            </button>
          </div>
        ) : (
          <>
            {/* En-tête tableau */}
            <div className="grid grid-cols-[60px_120px_140px_1fr_1fr_100px_90px_80px] gap-0 px-5 py-3 bg-slate-900/60 border-b border-white/5">
              {[
                { label: 'ID',       col: 'id'    as const },
                { label: 'Date',     col: 'date'  as const },
                { label: 'Type',     col: null    },
                { label: 'Auditeur', col: null    },
                { label: 'Zone / Équipement', col: null },
                { label: 'Score',    col: 'score' as const },
                { label: 'Statut',   col: null    },
                { label: '',         col: null    },
              ].map((h, i) => (
                <div key={i} className="flex items-center gap-1">
                  {h.col ? (
                    <button onClick={() => h.col && toggleSort(h.col)}
                      className="flex items-center gap-1 text-[8px] font-black text-slate-500 hover:text-slate-300 uppercase tracking-widest transition-colors">
                      {h.label}<SortIcon col={h.col} />
                    </button>
                  ) : (
                    <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">{h.label}</span>
                  )}
                </div>
              ))}
            </div>

            {/* Lignes */}
            {paginated.length === 0 ? (
              <div className="text-center py-16">
                <HistoryIcon className="w-8 h-8 text-slate-700 mx-auto mb-3" />
                <p className="text-xs text-slate-500 font-bold uppercase">
                  {records.length === 0 ? "Aucune donnée chargée depuis l'API" : "Aucun audit trouvé pour ces filtres"}
                </p>
                {records.length === 0 && (
                  <div className="mt-4 space-y-2 text-[9px] text-slate-600 font-mono">
                    <p>Endpoint : GET /api/missions · Vérifie les droits MANAGER</p>
                    <p>Vérifiez que GET /api/audit retourne des données</p>
                    <button onClick={load} className="mt-2 px-4 py-1.5 bg-primary/10 border border-primary/20 text-primary rounded-lg text-[9px] font-bold hover:bg-primary/20 transition-all">
                      Réessayer
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="divide-y divide-white/3">
                {paginated.map(r => {
                  const scCfg = STATUT_CFG[r.statut] || STATUT_CFG['ANNULE'];
                  const isHL  = r.id === highlighted;
                  return (
                    <div key={r.id}
                      className={cn(
                        'grid grid-cols-[60px_120px_140px_1fr_1fr_100px_90px_80px] gap-0 px-5 py-4 items-center transition-all group',
                        isHL ? 'bg-primary/8 border-l-2 border-primary' : 'hover:bg-white/3'
                      )}>
                      {/* ID */}
                      <span className={cn('text-xs font-black font-mono', isHL ? 'text-primary' : 'text-slate-400')}>
                        #{r.id}
                      </span>

                      {/* Date */}
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3 h-3 text-slate-600 shrink-0" />
                        <span className="text-[9px] text-slate-400 font-mono">
                          {r.completed_at
                            ? new Date(r.completed_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: '2-digit' })
                            : '—'}
                        </span>
                      </div>

                      {/* Type */}
                      <div>
                        {r.type_audit ? (
                          <span className={cn('text-[8px] font-bold uppercase px-2 py-0.5 rounded-full border', TYPE_COLORS[r.type_audit] || 'bg-slate-500/10 border-slate-500/20 text-slate-400')}>
                            {r.type_audit}
                          </span>
                        ) : <span className="text-[8px] text-slate-600">—</span>}
                      </div>

                      {/* Auditeur */}
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-6 h-6 rounded-full bg-slate-800 border border-white/10 flex items-center justify-center shrink-0 text-[9px] font-black text-slate-300">
                          {r.auditeur.charAt(0).toUpperCase()}
                        </div>
                        <span className="text-[10px] font-bold text-slate-300 truncate">{r.auditeur}</span>
                      </div>

                      {/* Zone / Équipement */}
                      <div className="min-w-0">
                        {r.zone && <div className="text-[8px] text-slate-500 font-bold uppercase truncate">{r.zone}</div>}
                        {r.equipement && <div className="text-[10px] text-slate-300 font-medium truncate">{r.equipement}</div>}
                        {!r.zone && !r.equipement && <span className="text-[9px] text-slate-600">—</span>}
                      </div>

                      {/* Score */}
                      <div className="flex flex-col gap-1">
                        <span className={cn('text-sm font-black font-mono', SC_TEXT(r.score))}>
                          {r.score !== null ? `${r.score}%` : '—'}
                        </span>
                        {r.score !== null && (
                          <div className="h-1 w-14 bg-slate-800 rounded-full overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${r.score}%`, background: SC(r.score) }} />
                          </div>
                        )}
                      </div>

                      {/* Statut */}
                      <div className="flex items-center gap-1.5">
                        <div className={cn('w-1.5 h-1.5 rounded-full shrink-0', scCfg.dot)} />
                        <span className={cn('text-[8px] font-bold uppercase', scCfg.cls)}>{scCfg.label}</span>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-1 justify-end opacity-0 group-hover:opacity-100 transition-all">
                        <button onClick={() => setDetailAudit(r)}
                          className="p-1.5 bg-white/5 border border-white/10 rounded-lg text-slate-400 hover:text-primary hover:border-primary/30 transition-all"
                          title="Voir le détail">
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-5 py-3 border-t border-white/5 bg-slate-900/40">
                <span className="text-[9px] text-slate-500 font-mono">
                  Page {page}/{totalPages} · {filtered.length} résultats
                </span>
                <div className="flex items-center gap-1">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 disabled:opacity-30 disabled:cursor-not-allowed transition-all">
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const p = Math.max(1, Math.min(page - 2 + i, totalPages - 4 + i));
                    return (
                      <button key={p} onClick={() => setPage(p)}
                        className={cn('w-7 h-7 rounded-lg text-xs font-bold transition-all',
                          page === p ? 'bg-primary text-slate-950' : 'text-slate-400 hover:text-white hover:bg-white/8')}>
                        {p}
                      </button>
                    );
                  })}
                  <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 disabled:opacity-30 disabled:cursor-not-allowed transition-all">
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* DETAIL DRAWER */}
      {detailAudit && (
        <AuditDrawer audit={detailAudit} onClose={() => setDetailAudit(null)} />
      )}
    </div>
  );
};