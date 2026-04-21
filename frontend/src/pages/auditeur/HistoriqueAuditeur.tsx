import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Calendar, Clock, Eye, MapPin, Search, Filter,
  ChevronDown, ChevronUp, Loader2, AlertCircle, X,
  CheckCircle2, TrendingUp, TrendingDown, BarChart2,
  FileCheck, Flag, Tag, MessageSquare,
  ChevronLeft, ChevronRight, Award, Target,
  Image as ImageIcon, ExternalLink,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../../lib/utils';
import api from '../../api';
import { AuditExecution } from '../manager/AuditExecution';

// ══════════════════════════════════════════════════════════════
//  DESIGN TOKENS
// ══════════════════════════════════════════════════════════════
const card   = 'bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-2xl shadow-sm';
const cardLg = 'bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-3xl shadow-sm';
const label  = 'text-[9px] font-black uppercase tracking-widest';
const inputCls = 'w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200 transition-colors placeholder:text-slate-400';

// ── Types ─────────────────────────────────────────────────────
interface HistAudit {
  id: number;           // planifId
  planifId: number;
  auditId: number;
  typeAudit: string;
  zone: string;
  equipement: string;
  ligne: string;
  date: string;
  completedAt: string | null;
  checklistName: string;
  score: number;
  passingThreshold: number;
  checksOk: number;
  checksNok: number;
  totalChecks: number;
  observations: string | null;
  managerName: string;
  nbActions: number;
}

interface HistAction {
  id: number;
  description: string;
  type: string;
  statut: string;
  dateLimite: string | null;
  completedAt: string | null;
  commentaire: string | null;
  photoCount: number;
  zone: string;
  auditType: string;
  overdue: boolean;
}

interface HistStats {
  total: number;
  avgScore: number;
  bestScore: number;
  passRate: number;
  actionsClosees: number;
}

// ── Helpers ────────────────────────────────────────────────────
const TYPE_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  TECHNIQUE:  { bg:'bg-blue-500/10',    text:'text-blue-500',    border:'border-blue-500/20'    },
  SECURITE:   { bg:'bg-rose-500/10',    text:'text-rose-500',    border:'border-rose-500/20'    },
  INTERNE:    { bg:'bg-amber-500/10',   text:'text-amber-500',   border:'border-amber-500/20'   },
  EXTERNE:    { bg:'bg-purple-500/10',  text:'text-purple-500',  border:'border-purple-500/20'  },
  CERTIFICAT: { bg:'bg-emerald-500/10', text:'text-emerald-500', border:'border-emerald-500/20' },
  SOCIAL:     { bg:'bg-pink-500/10',    text:'text-pink-500',    border:'border-pink-500/20'    },
};
const getTC = (t: string) => TYPE_COLORS[t] || { bg:'bg-primary/10', text:'text-primary', border:'border-primary/20' };

function scoreColor(s: number, threshold = 70) {
  return s >= threshold ? 'text-emerald-500' : s >= threshold * 0.8 ? 'text-amber-500' : 'text-rose-500';
}
function scoreBg(s: number, threshold = 70) {
  return s >= threshold ? 'bg-emerald-500' : s >= threshold * 0.8 ? 'bg-amber-500' : 'bg-rose-500';
}

function formatDate(d: string | null) {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('fr-FR', { day:'2-digit', month:'short', year:'numeric' });
  } catch { return d; }
}

// ══════════════════════════════════════════════════════════════
//  KPI CARD
// ══════════════════════════════════════════════════════════════
function KpiCard({ icon: Icon, lbl, value, sub, color }: {
  icon: any; lbl: string; value: string | number; sub?: string; color?: string;
}) {
  return (
    <div className={cn(card, 'p-4 flex items-center gap-4')}>
      <div className={cn('w-10 h-10 rounded-2xl flex items-center justify-center shrink-0', color || 'bg-primary/10')}>
        <Icon className={cn('w-[18px] h-[18px]', color ? 'text-white' : 'text-primary')} />
      </div>
      <div className="min-w-0">
        <div className={cn(label, 'text-slate-400 mb-0.5')}>{lbl}</div>
        <div className="text-xl font-black leading-none text-slate-900 dark:text-white">{value}</div>
        {sub && <div className="text-[10px] text-slate-400 mt-0.5">{sub}</div>}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
//  AUDIT DETAIL PANEL
// ══════════════════════════════════════════════════════════════
function AuditDetailPanel({ audit, onViewFull, onViewRapport }: {
  audit: HistAudit;
  onViewFull: () => void;
  onViewRapport: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity:0, height:0 }}
      animate={{ opacity:1, height:'auto' }}
      exit={{ opacity:0, height:0 }}
      transition={{ duration:.2 }}
      className="overflow-hidden"
    >
      <div className="px-5 pb-5 grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50/50 dark:bg-white/2 border-t border-slate-50 dark:border-white/5">

        {/* Résultats checklist */}
        <div className="pt-4 space-y-3">
          <span className={cn(label, 'text-slate-400')}>Résultats checklist</span>
          {audit.totalChecks === 0 ? (
            <p className="text-xs text-slate-400 italic">Chargement des détails...</p>
          ) : (
            <div className="space-y-2">
              {[
                { l:'Conformes',      v:audit.checksOk,   c:'bg-emerald-500', pct:(audit.checksOk  / audit.totalChecks)*100 },
                { l:'Non conformes',  v:audit.checksNok,  c:'bg-rose-500',    pct:(audit.checksNok / audit.totalChecks)*100 },
                { l:'Total critères', v:audit.totalChecks,c:'bg-slate-300 dark:bg-white/20', pct:100 },
              ].map(r => (
                <div key={r.l}>
                  <div className="flex justify-between text-[10px] mb-1">
                    <span className="text-slate-500 dark:text-slate-400">{r.l}</span>
                    <span className="font-black text-slate-700 dark:text-slate-300">{r.v}</span>
                  </div>
                  <div className="h-1.5 bg-slate-100 dark:bg-white/8 rounded-full overflow-hidden">
                    <div className={cn('h-full rounded-full', r.c)} style={{ width:`${Math.min(r.pct, 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
          {audit.nbActions > 0 && (
            <div className="flex items-center gap-1.5 text-[10px] text-amber-500 mt-1">
              <Flag className="w-3 h-3" />
              <span>{audit.nbActions} action{audit.nbActions > 1 ? 's' : ''} signalée{audit.nbActions > 1 ? 's' : ''}</span>
            </div>
          )}
        </div>

        {/* Observations */}
        <div className="pt-4 space-y-2">
          <span className={cn(label, 'text-slate-400')}>Observations finales</span>
          {audit.observations ? (
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-white dark:bg-white/5 border border-slate-100 dark:border-white/8 rounded-xl p-3">
              {audit.observations}
            </p>
          ) : (
            <p className="text-xs text-slate-400 italic">Aucune observation saisie.</p>
          )}

          {/* Score mini gauge */}
          <div className={cn('p-3 rounded-xl border mt-3',
            audit.score >= audit.passingThreshold
              ? 'bg-emerald-500/5 border-emerald-500/15'
              : 'bg-rose-500/5 border-rose-500/15')}>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] font-bold text-slate-400">Score final</span>
              <span className={cn('text-sm font-black', scoreColor(audit.score, audit.passingThreshold))}>
                {audit.score}%
              </span>
            </div>
            <div className="h-2 bg-slate-100 dark:bg-white/8 rounded-full overflow-hidden">
              <div className={cn('h-full rounded-full', scoreBg(audit.score, audit.passingThreshold))}
                style={{ width:`${audit.score}%` }} />
            </div>
            <div className="text-[9px] text-slate-400 mt-1.5">
              Seuil : {audit.passingThreshold}% —{' '}
              <span className={cn('font-bold', audit.score >= audit.passingThreshold ? 'text-emerald-500' : 'text-rose-500')}>
                {audit.score >= audit.passingThreshold ? '✓ Conforme' : '✗ En dessous du seuil'}
              </span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="pt-4 flex flex-col gap-2">
          <span className={cn(label, 'text-slate-400')}>Consulter</span>

          {/* Voir l'audit complet (read-only) */}
          <button onClick={onViewFull}
            className="flex items-center justify-center gap-2 w-full py-2.5 bg-primary/8 border border-primary/15 text-primary rounded-xl text-xs font-bold hover:bg-primary/15 transition-all">
            <Eye className="w-3.5 h-3.5" />Voir l'audit complet
          </button>

          {/* Voir le rapport → redirige vers /auditeur/rapports */}
          <button onClick={onViewRapport}
            className="flex items-center justify-center gap-2 w-full py-2.5 bg-emerald-500/8 border border-emerald-500/15 text-emerald-600 dark:text-emerald-400 rounded-xl text-xs font-bold hover:bg-emerald-500/15 transition-all">
            <ExternalLink className="w-3.5 h-3.5" />Voir le rapport
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// ══════════════════════════════════════════════════════════════
//  FILTER PANEL
// ══════════════════════════════════════════════════════════════
const FilterPanel: React.FC<{
  types: string[];
  filters: { type: string; dateFrom: string; dateTo: string; minScore: string };
  onChange: (k: string, v: string) => void;
  onClose: () => void;
}> = ({ types, filters, onChange, onClose }) => (
  <motion.div
    initial={{ opacity:0, y:-8 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-8 }}
    className="absolute top-full mt-2 right-0 z-40 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl shadow-xl p-5 space-y-4"
  >
    <div className="flex items-center justify-between">
      <span className={cn(label, 'text-slate-700 dark:text-slate-200')}>Filtres</span>
      <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>

    {/* Type */}
    <div className="space-y-1.5">
      <span className={cn(label, 'text-slate-400 flex items-center gap-1.5')}>
        <Tag className="w-3 h-3" />Type d'audit
      </span>
      <div className="flex flex-wrap gap-1.5">
        <button onClick={() => onChange('type', '')}
          className={cn('px-3 py-1 rounded-lg text-[9px] font-bold border transition-all',
            !filters.type ? 'bg-primary text-white border-primary' : 'border-slate-200 dark:border-white/10 text-slate-400 hover:border-primary/40')}>
          Tous
        </button>
        {types.map(t => {
          const tc = getTC(t);
          return (
            <button key={t} onClick={() => onChange('type', filters.type === t ? '' : t)}
              className={cn('px-3 py-1 rounded-lg text-[9px] font-bold border transition-all',
                filters.type === t
                  ? cn(tc.bg, tc.text, tc.border)
                  : 'border-slate-200 dark:border-white/10 text-slate-400 hover:border-primary/40')}>
              {t}
            </button>
          );
        })}
      </div>
    </div>

    {/* Période */}
    <div className="space-y-1.5">
      <span className={cn(label, 'text-slate-400 flex items-center gap-1.5')}>
        <Calendar className="w-3 h-3" />Période
      </span>
      <div className="grid grid-cols-2 gap-2">
        <input type="date" value={filters.dateFrom} onChange={e => onChange('dateFrom', e.target.value)}
          className={cn(inputCls, 'text-[10px] py-2')} />
        <input type="date" value={filters.dateTo} onChange={e => onChange('dateTo', e.target.value)}
          className={cn(inputCls, 'text-[10px] py-2')} />
      </div>
    </div>

    {/* Score min */}
    <div className="space-y-1.5">
      <span className={cn(label, 'text-slate-400 flex items-center gap-1.5')}>
        <Target className="w-3 h-3" />Score minimum : {filters.minScore || 0}%
      </span>
      <input type="range" min="0" max="100" step="5" value={filters.minScore || '0'}
        onChange={e => onChange('minScore', e.target.value === '0' ? '' : e.target.value)}
        className="w-full accent-primary" />
    </div>

    <button onClick={() => { onChange('type',''); onChange('dateFrom',''); onChange('dateTo',''); onChange('minScore',''); }}
      className="w-full py-2 text-[10px] font-bold text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl transition-all">
      Réinitialiser les filtres
    </button>
  </motion.div>
);

// ══════════════════════════════════════════════════════════════
//  COMPOSANT PRINCIPAL
// ══════════════════════════════════════════════════════════════
export const HistoriqueAuditeur: React.FC = () => {
  const navigate   = useNavigate();
  const [audits,     setAudits]     = useState<HistAudit[]>([]);
  const [actions,    setActions]    = useState<HistAction[]>([]);
  const [stats,      setStats]      = useState<HistStats | null>(null);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState('');
  const [search,     setSearch]     = useState('');
  const [activeTab,  setActiveTab]  = useState<'audits' | 'actions'>('audits');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [showFilter, setShowFilter] = useState(false);
  const [page,       setPage]       = useState(1);
  const [viewPlanif, setViewPlanif] = useState<number | null>(null);
  const filterRef = useRef<HTMLDivElement>(null);
  const PER_PAGE  = 10;

  const [filters, setFilters] = useState({ type:'', dateFrom:'', dateTo:'', minScore:'' });
  const activeFiltersCount = Object.values(filters).filter(Boolean).length;
  const handleFilter = (k: string, v: string) => { setFilters(p => ({ ...p, [k]: v })); setPage(1); };

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) setShowFilter(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  // ── Fetch ────────────────────────────────────────────────────
  const load = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Planifications clôturées de l'auditeur
      const { data: calData } = await api.get('/planification', { params: { year: new Date().getFullYear(), month: 0 } });
      const rawPlanifs = calData.planifications || [];

      const closedPlanifs = rawPlanifs.filter((p: any) => {
        const s = p.auditStatut || p.statut;
        return s === 'CLOTURE' || s === 'TERMINE' || s === 'Terminé' || s === 'TERMINÉ';
      });

      // 2. Pour chaque audit clôturé, récupérer les détails réels (checksOk, checksNok, etc.)
      //    On fait les calls en parallèle (max 5 à la fois)
      const enriched: HistAudit[] = await Promise.all(
        closedPlanifs.map(async (p: any) => {
          let checksOk   = p.checksOk   ?? 0;
          let checksNok  = p.checksNok  ?? 0;
          let totalChecks= p.totalChecks ?? (checksOk + checksNok);
          let observations = p.observations ?? null;

          // Si les données ne sont pas dans la planif, on fetch l'exécution
          if (p.auditId && totalChecks === 0) {
            try {
              const { data: execData } = await api.get(`/planification/${p.id}/execution`);
              checksOk    = execData.checksOk    ?? 0;
              checksNok   = execData.checksNok   ?? 0;
              totalChecks = execData.totalCriteres ?? (checksOk + checksNok);
              observations= execData.observations ?? null;
            } catch { /* silently ignore */ }
          }

          return {
            id:               p.id,
            planifId:         p.id,
            auditId:          p.auditId || 0,
            typeAudit:        p.typeAudit || '—',
            zone:             p.zone || 'N/A',
            equipement:       p.equipement || 'N/A',
            ligne:            p.ligne || '',
            date:             p.dateStr || '',
            completedAt:      p.completedAt || p.dateStr || null,
            checklistName:    p.checklistName || '—',
            score:            p.score ?? 0,
            passingThreshold: p.passingThreshold ?? 70,
            checksOk,
            checksNok,
            totalChecks,
            observations,
            managerName:      p.managerName || p.manager || '—',
            nbActions:        p.nbActions ?? 0,
          } as HistAudit;
        })
      );

      const sorted = enriched.sort((a, b) =>
        new Date(b.date).getTime() - new Date(a.date).getTime()
      );
      setAudits(sorted);

      // 3. Actions CLÔTURÉES uniquement (historique = fait)
      const { data: actData } = await api.get('/actions', { params: { my: true } })
        .catch(() => ({ data: [] }));
      const allRaw = actData?.actions ?? actData ?? [];
      const closedActions: HistAction[] = allRaw
        .filter((a: any) => !a.isIgnored && a.statut === 'CLOTUREE') // ← UNIQUEMENT clôturées
        .map((a: any) => ({
          id:          a.id,
          description: a.description,
          type:        a.type,
          statut:      a.statut,
          dateLimite:  a.dateLimite ?? a.date_limite ?? null,
          completedAt: a.completedAt ?? a.date_cloture ?? null,
          commentaire: a.commentaire ?? null,
          photoCount:  Array.isArray(a.photoUrls) ? a.photoUrls.length : 0,
          zone:        a.zone || '—',
          auditType:   a.auditType || '',
          overdue:     false, // clôturée = pas en retard
        }));
      setActions(closedActions);

      // 4. Stats
      if (sorted.length > 0) {
        const scores    = sorted.map(a => a.score);
        const avgScore  = Math.round(scores.reduce((s, v) => s + v, 0) / scores.length);
        const bestScore = Math.max(...scores);
        const passRate  = Math.round((sorted.filter(a => a.score >= a.passingThreshold).length / sorted.length) * 100);
        setStats({ total: sorted.length, avgScore, bestScore, passRate, actionsClosees: closedActions.length });
      } else {
        setStats({ total:0, avgScore:0, bestScore:0, passRate:0, actionsClosees: closedActions.length });
      }

    } catch (e: any) {
      console.error('[Historique]', e);
      setError('Impossible de charger l\'historique.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // ── Filtres ──────────────────────────────────────────────────
  const allTypes = [...new Set(audits.map(a => a.typeAudit))];

  const filteredAudits = audits.filter(a => {
    const q = search.toLowerCase();
    const ms = !q || a.zone.toLowerCase().includes(q) || a.equipement.toLowerCase().includes(q)
               || a.checklistName.toLowerCase().includes(q) || a.typeAudit.toLowerCase().includes(q);
    const mt = !filters.type     || a.typeAudit === filters.type;
    const mf = !filters.dateFrom || a.date >= filters.dateFrom;
    const me = !filters.dateTo   || a.date <= filters.dateTo;
    const sc = !filters.minScore || a.score >= parseInt(filters.minScore);
    return ms && mt && mf && me && sc;
  });

  const filteredActions = actions.filter(a => {
    const q = search.toLowerCase();
    return !q || a.description.toLowerCase().includes(q) || a.zone.toLowerCase().includes(q);
  });

  const totalPages  = Math.ceil(filteredAudits.length / PER_PAGE);
  const pagedAudits = filteredAudits.slice((page-1)*PER_PAGE, page*PER_PAGE);

  // ── Vue AuditExecution (lecture seule car clôturé) ───────────
  if (viewPlanif !== null) {
    return (
      <AuditExecution
        planifId={viewPlanif}
        onBack={() => setViewPlanif(null)}
      />
    );
  }

  return (
    <div className="space-y-6 pb-12">

      {/* ══ HEADER ══════════════════════════════════════════════ */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Historique <span className="text-primary">Audits</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Vos audits clôturés et actions traitées.
          </p>
        </div>

        {/* Tabs */}
        <div className="flex bg-white dark:bg-dark-surface p-1 rounded-2xl border border-slate-200 dark:border-white/8 gap-0.5">
          <button onClick={() => setActiveTab('audits')}
            className={cn('flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all',
              activeTab==='audits' ? 'bg-primary text-white shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300')}>
            <FileCheck className="w-3.5 h-3.5" />Audits clôturés
            {stats && (
              <span className={cn('text-[9px] font-mono px-1.5 py-0.5 rounded-full',
                activeTab==='audits' ? 'bg-white/20' : 'bg-slate-100 dark:bg-white/10 text-slate-400')}>
                {stats.total}
              </span>
            )}
          </button>
          <button onClick={() => setActiveTab('actions')}
            className={cn('flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all',
              activeTab==='actions' ? 'bg-emerald-500 text-white shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300')}>
            <Flag className="w-3.5 h-3.5" />Actions clôturées
            {stats && (
              <span className={cn('text-[9px] font-mono px-1.5 py-0.5 rounded-full',
                activeTab==='actions' ? 'bg-white/20' : 'bg-emerald-500/10 text-emerald-500')}>
                {stats.actionsClosees}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ══ KPIs ════════════════════════════════════════════════ */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard icon={FileCheck}  lbl="Audits clôturés" value={stats.total}            sub="réalisés par vous"   />
          <KpiCard icon={BarChart2}  lbl="Score moyen"     value={`${stats.avgScore}%`}   sub="sur tous les audits" />
          <KpiCard icon={Award}      lbl="Meilleur score"  value={`${stats.bestScore}%`}  sub="votre record"        />
          <KpiCard icon={Target}     lbl="Taux conforme"   value={`${stats.passRate}%`}   sub="audits ≥ seuil"
            color={stats.passRate >= 80 ? 'bg-emerald-500' : stats.passRate >= 60 ? 'bg-amber-500' : 'bg-rose-500'} />
        </div>
      )}

      <AnimatePresence mode="wait">

        {/* ══ ONGLET AUDITS ══════════════════════════════════════ */}
        {activeTab === 'audits' && (
          <motion.div key="audits" initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-8 }}>
            <div className={cn(cardLg, 'p-6')}>

              {/* Barre outils */}
              <div className="flex flex-col md:flex-row gap-3 mb-5">
                <div className="relative flex-1">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input type="text" placeholder="Rechercher zone, équipement, checklist..."
                    value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
                    className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/8 rounded-2xl text-sm outline-none focus:border-primary transition-all dark:text-slate-200" />
                </div>
                <div ref={filterRef} className="relative">
                  <button onClick={() => setShowFilter(v => !v)}
                    className={cn('h-full px-5 py-3 border rounded-2xl text-xs font-bold flex items-center gap-2 transition-all',
                      activeFiltersCount > 0 || showFilter
                        ? 'bg-primary text-white border-primary'
                        : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/8 text-slate-500 hover:bg-slate-50')}>
                    <Filter className="w-4 h-4" />Filtres
                    {activeFiltersCount > 0 && (
                      <span className="w-5 h-5 bg-white/20 rounded-full flex items-center justify-center text-[10px] font-black">
                        {activeFiltersCount}
                      </span>
                    )}
                  </button>
                  <AnimatePresence>
                    {showFilter && (
                      <FilterPanel
                        types={allTypes} filters={filters}
                        onChange={handleFilter} onClose={() => setShowFilter(false)}
                      />
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 text-rose-400 text-sm p-3 bg-rose-500/5 rounded-xl border border-rose-500/10 mb-4">
                  <AlertCircle className="w-4 h-4 shrink-0" />{error}
                </div>
              )}

              {loading ? (
                <div className="flex items-center justify-center py-16 gap-3 text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                  <span className="text-sm">Chargement de l'historique...</span>
                </div>
              ) : pagedAudits.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-400">
                  <div className="w-14 h-14 bg-slate-100 dark:bg-white/5 rounded-3xl flex items-center justify-center">
                    <FileCheck className="w-7 h-7 text-slate-300 dark:text-slate-600" />
                  </div>
                  <p className="text-sm font-medium">
                    {audits.length === 0 ? 'Aucun audit clôturé pour le moment.' : 'Aucun résultat pour ces filtres.'}
                  </p>
                  {audits.length === 0 && (
                    <p className="text-xs text-slate-400 text-center max-w-xs">
                      Vos audits apparaîtront ici une fois clôturés depuis "Mes Audits".
                    </p>
                  )}
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-slate-50 dark:border-white/5">
                          {['Date','Type','Zone / Équipement','Checklist','Score','Seuil',''].map(h => (
                            <th key={h} className={cn(label, 'px-5 py-4 text-left text-slate-400 font-bold')}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {pagedAudits.map(a => {
                          const tc      = getTC(a.typeAudit);
                          const isExp   = expandedId === a.id;
                          const passing = a.score >= a.passingThreshold;

                          return (
                            <React.Fragment key={a.id}>
                              <motion.tr
                                initial={{ opacity:0, y:4 }} animate={{ opacity:1, y:0 }}
                                className={cn(
                                  'border-b transition-all cursor-pointer group',
                                  isExp
                                    ? 'bg-slate-50/80 dark:bg-white/3 border-slate-100 dark:border-white/8'
                                    : 'border-slate-50 dark:border-white/5 hover:bg-slate-50/60 dark:hover:bg-white/2',
                                )}
                                onClick={() => setExpandedId(isExp ? null : a.id)}
                              >
                                {/* Date */}
                                <td className="px-5 py-4">
                                  <div className="flex items-center gap-1.5 text-xs font-mono text-slate-500">
                                    <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                                    {formatDate(a.completedAt || a.date)}
                                  </div>
                                </td>

                                {/* Type */}
                                <td className="px-5 py-4">
                                  <span className={cn('px-2.5 py-1 rounded-xl text-[9px] font-black uppercase border', tc.bg, tc.text, tc.border)}>
                                    {a.typeAudit}
                                  </span>
                                </td>

                                {/* Zone */}
                                <td className="px-5 py-4">
                                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                                    <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                                    {a.zone}
                                    {a.ligne && <span className="text-[10px] font-mono text-slate-400">{a.ligne}</span>}
                                  </div>
                                  <div className="text-[10px] text-slate-400 mt-0.5 pl-5">{a.equipement}</div>
                                </td>

                                {/* Checklist */}
                                <td className="px-5 py-4">
                                  <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 font-mono leading-tight">
                                    {a.checklistName?.slice(0, 22)}{(a.checklistName?.length ?? 0) > 22 ? '…' : ''}
                                  </div>
                                  {a.nbActions > 0 && (
                                    <div className="flex items-center gap-1 mt-0.5 text-[9px] text-amber-500">
                                      <Flag className="w-2.5 h-2.5" />{a.nbActions} action{a.nbActions>1?'s':''}
                                    </div>
                                  )}
                                </td>

                                {/* Score */}
                                <td className="px-5 py-4">
                                  <div className="flex items-center gap-2">
                                    <span className={cn('text-lg font-black font-mono', scoreColor(a.score, a.passingThreshold))}>
                                      {a.score}%
                                    </span>
                                    {passing
                                      ? <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                      : <TrendingDown className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                    }
                                  </div>
                                  <div className="h-1 w-14 bg-slate-100 dark:bg-white/8 rounded-full overflow-hidden mt-1.5">
                                    <div className={cn('h-full rounded-full', scoreBg(a.score, a.passingThreshold))}
                                      style={{ width:`${a.score}%` }} />
                                  </div>
                                </td>

                                {/* Seuil */}
                                <td className="px-5 py-4">
                                  <span className={cn('flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold w-fit',
                                    passing ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500')}>
                                    {passing
                                      ? <CheckCircle2 className="w-2.5 h-2.5" />
                                      : <AlertCircle className="w-2.5 h-2.5" />}
                                    {passing ? 'Conforme' : 'Non conforme'}
                                  </span>
                                </td>

                                {/* Expand */}
                                <td className="px-5 py-4">
                                  <div className={cn('p-1.5 rounded-xl transition-all',
                                    isExp ? 'bg-primary/10 text-primary' : 'text-slate-300 dark:text-slate-600 group-hover:text-slate-500')}>
                                    {isExp ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                  </div>
                                </td>
                              </motion.tr>

                              {/* Detail expand */}
                              <tr>
                                <td colSpan={7} className="p-0">
                                  <AnimatePresence>
                                    {isExp && (
                                      <AuditDetailPanel
                                        audit={a}
                                        onViewFull={() => setViewPlanif(a.planifId)}
                                        onViewRapport={() => navigate(`/auditeur/rapports?auditId=${a.auditId}`)}
                                      />
                                    )}
                                  </AnimatePresence>
                                </td>
                              </tr>
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between mt-6 pt-5 border-t border-slate-50 dark:border-white/5">
                      <span className="text-xs text-slate-400">
                        {pagedAudits.length} sur {filteredAudits.length} audits
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => setPage(p => Math.max(1, p-1))} disabled={page===1}
                          className="p-2 border border-slate-200 dark:border-white/8 rounded-xl text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5 disabled:opacity-40 transition-all">
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        {Array.from({ length: Math.min(totalPages, 7) }, (_,i) => i+1).map(p => (
                          <button key={p} onClick={() => setPage(p)}
                            className={cn('w-8 h-8 rounded-xl text-xs font-bold transition-all',
                              page===p ? 'bg-primary text-white' : 'text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5')}>
                            {p}
                          </button>
                        ))}
                        <button onClick={() => setPage(p => Math.min(totalPages, p+1))} disabled={page===totalPages}
                          className="p-2 border border-slate-200 dark:border-white/8 rounded-xl text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5 disabled:opacity-40 transition-all">
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        )}

        {/* ══ ONGLET ACTIONS CLÔTURÉES ════════════════════════════ */}
        {activeTab === 'actions' && (
          <motion.div key="actions" initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-8 }}>
            <div className={cn(cardLg, 'p-6')}>
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/15 flex items-center justify-center shrink-0">
                  <Flag className="w-5 h-5 text-emerald-500" />
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white">Actions clôturées</h2>
                  <p className="text-xs text-slate-400">Uniquement les actions que vous avez traitées et fermées</p>
                </div>
              </div>

              {/* Recherche */}
              <div className="relative mb-5">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input type="text" placeholder="Rechercher une action..."
                  value={search} onChange={e => setSearch(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/8 rounded-2xl text-sm outline-none focus:border-primary transition-all dark:text-slate-200" />
              </div>

              {loading ? (
                <div className="flex items-center justify-center py-12 gap-3 text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                </div>
              ) : filteredActions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-400">
                  <div className="w-14 h-14 bg-slate-100 dark:bg-white/5 rounded-3xl flex items-center justify-center">
                    <CheckCircle2 className="w-7 h-7 text-slate-300 dark:text-slate-600" />
                  </div>
                  <p className="text-sm font-medium">
                    {actions.length === 0 ? 'Aucune action clôturée.' : 'Aucun résultat.'}
                  </p>
                  {actions.length === 0 && (
                    <p className="text-xs text-slate-400 text-center max-w-xs">
                      Les actions que vous clôturez depuis "Gérer Actions" apparaîtront ici.
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredActions.map(a => (
                    <motion.div key={a.id}
                      initial={{ opacity:0, y:4 }} animate={{ opacity:1, y:0 }}
                      className="rounded-2xl border p-4 bg-emerald-500/3 border-emerald-500/15 transition-all">

                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          {/* Dot vert = clôturée */}
                          <div className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 mt-1.5" />

                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold leading-snug text-slate-700 dark:text-slate-300 line-through opacity-70">
                              {a.description}
                            </p>
                            <div className="flex flex-wrap items-center gap-2.5 mt-1.5">
                              {/* Type badge */}
                              <span className={cn('text-[8px] font-black uppercase px-1.5 py-0.5 rounded-md',
                                a.type==='CORRECTIVE' ? 'bg-rose-500/10 text-rose-400' : 'bg-violet-500/10 text-violet-400')}>
                                {a.type}
                              </span>
                              {/* Zone */}
                              {a.zone && a.zone !== '—' && (
                                <span className="flex items-center gap-1 text-[9px] text-slate-400">
                                  <MapPin className="w-2.5 h-2.5" />{a.zone}
                                </span>
                              )}
                              {/* Audit type */}
                              {a.auditType && (
                                <span className="text-[9px] text-slate-400 italic">{a.auditType}</span>
                              )}
                              {/* Date clôture */}
                              {a.completedAt && (
                                <span className="flex items-center gap-1 text-[9px] text-emerald-500 font-bold">
                                  <CheckCircle2 className="w-2.5 h-2.5" />
                                  Clôturée le {formatDate(a.completedAt)}
                                </span>
                              )}
                              {/* Photos */}
                              {a.photoCount > 0 && (
                                <span className="flex items-center gap-1 text-[9px] text-blue-400">
                                  <ImageIcon className="w-2.5 h-2.5" />{a.photoCount} photo{a.photoCount>1?'s':''}
                                </span>
                              )}
                            </div>

                            {/* Commentaire */}
                            {a.commentaire && (
                              <div className="mt-2 flex items-start gap-1.5 text-[10px] text-slate-500 bg-white/60 dark:bg-white/5 rounded-lg px-2.5 py-1.5 border border-emerald-500/10">
                                <MessageSquare className="w-3 h-3 shrink-0 mt-0.5 text-emerald-500" />
                                <span className="italic">{a.commentaire}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Badge clôturée */}
                        <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-bold shrink-0 bg-emerald-500/10 text-emerald-500">
                          <CheckCircle2 className="w-2.5 h-2.5" />Clôturée
                        </span>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

