import React, { useState, useEffect, useCallback } from 'react';
import {
  ChevronLeft, ChevronRight, Calendar, Clock, User, MapPin,
  AlertCircle, Loader2, CheckCircle2, Zap, Target, TrendingUp,
  FileCheck, AlertTriangle, BookOpen, Play,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import api from '../../api';
import { useNavigate } from 'react-router-dom';

// ══════════════════════════════════════════════════════════════
//  DESIGN TOKENS — identiques au manager
// ══════════════════════════════════════════════════════════════
const card   = 'bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-2xl shadow-sm';
const cardLg = 'bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-3xl shadow-sm';
const label  = 'text-[9px] font-black uppercase tracking-widest';

// ── Types ──────────────────────────────────────────────────────
interface MyPlanif {
  id: number;
  date: number;
  dateStr: string;
  typeAudit: string;
  statut: string;
  checklistName: string;
  zone: string;
  equipement: string;
  auditId: number | null;
  auditStatut: string | null;
  score: number | null;
  hasConflict: boolean;
  managerId?: number;
  managerName?: string;
  passingThreshold?: number;
}

interface MyAction {
  id: number;
  description: string;
  type: string;
  statut: string;
  responsable: string;
  zone: string;
  dateLimite: string;
  overdue: boolean;
  auditType?: string;
}

// ── Helpers calendrier ─────────────────────────────────────────
const MONTHS_FR = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
const DAYS_FR   = ['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];
function getDaysInMonth(y: number, m: number) { return new Date(y, m, 0).getDate(); }
function getStartDay(y: number, m: number)    { const d = new Date(y, m - 1, 1).getDay(); return d === 0 ? 6 : d - 1; }

// ── Couleurs par type d'audit (même palette manager) ─────────
const TYPE_COLORS: Record<string, { bg: string; text: string; border: string; dot: string }> = {
  TECHNIQUE:  { bg:'bg-blue-500/10',    text:'text-blue-600 dark:text-blue-400',    border:'border-blue-500/20',    dot:'bg-blue-500'    },
  SECURITE:   { bg:'bg-rose-500/10',    text:'text-rose-600 dark:text-rose-400',    border:'border-rose-500/20',    dot:'bg-rose-500'    },
  INTERNE:    { bg:'bg-amber-500/10',   text:'text-amber-600 dark:text-amber-400',  border:'border-amber-500/20',   dot:'bg-amber-500'   },
  EXTERNE:    { bg:'bg-purple-500/10',  text:'text-purple-600 dark:text-purple-400',border:'border-purple-500/20',  dot:'bg-purple-500'  },
  CERTIFICAT: { bg:'bg-emerald-500/10', text:'text-emerald-600 dark:text-emerald-400',border:'border-emerald-500/20',dot:'bg-emerald-500'},
  SOCIAL:     { bg:'bg-pink-500/10',    text:'text-pink-600 dark:text-pink-400',    border:'border-pink-500/20',    dot:'bg-pink-500'    },
};
const getTypeColor = (type: string) => TYPE_COLORS[type] || { bg:'bg-primary/10', text:'text-primary', border:'border-primary/20', dot:'bg-primary' };

// ── Statut badge ───────────────────────────────────────────────
const STATUT_STYLE: Record<string, string> = {
  PLANIFIE:   'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
  EN_COURS:   'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
  TERMINE:    'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
  CLOTURE:    'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
  ANNULE:     'bg-slate-100 dark:bg-white/5 text-slate-400 border-slate-200 dark:border-white/10',
};

// ══════════════════════════════════════════════════════════════
//  KPI CARD
// ══════════════════════════════════════════════════════════════
function KpiCard({ icon: Icon, label: lbl, value, sub, accent }: {
  icon: any; label: string; value: string | number; sub?: string; accent?: string;
}) {
  return (
    <div className={cn(card, 'p-4 flex items-center gap-4')}>
      <div className={cn('w-10 h-10 rounded-2xl flex items-center justify-center shrink-0', accent || 'bg-primary/10')}>
        <Icon className={cn('w-4.5 h-4.5', accent ? 'text-white' : 'text-primary')} style={{ width: 18, height: 18 }} />
      </div>
      <div>
        <div className={cn(label, 'text-slate-400 mb-0.5')}>{lbl}</div>
        <div className="text-xl font-black text-slate-900 dark:text-white leading-none">{value}</div>
        {sub && <div className="text-[10px] text-slate-400 mt-0.5">{sub}</div>}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
//  DETAIL PANEL (sidebar droite)
// ══════════════════════════════════════════════════════════════
function DayDetailPanel({
  day, month, year, planifs, actions, onLaunch,
}: {
  day: number | null; month: number; year: number;
  planifs: MyPlanif[]; actions: MyAction[];
  onLaunch: (planif: MyPlanif) => void;
}) {
  const navigate = useNavigate();

  if (!day) return (
    <div className={cn(cardLg, 'p-5 flex flex-col items-center justify-center min-h-[280px]')}>
      <div className="w-14 h-14 bg-slate-50 dark:bg-white/5 rounded-3xl flex items-center justify-center mb-4">
        <Calendar className="w-7 h-7 text-slate-300 dark:text-slate-600" />
      </div>
      <p className="text-sm font-bold text-slate-400">Sélectionnez un jour</p>
      <p className="text-xs text-slate-300 dark:text-slate-600 mt-1 text-center">Cliquez sur une date pour voir vos missions et actions.</p>
    </div>
  );

  const total = planifs.length + actions.length;

  return (
    <div className={cn(cardLg, 'p-5')}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
            <Calendar className="w-3 h-3 text-primary" />
          </div>
          <span className="text-sm font-bold text-slate-900 dark:text-white">
            {day} {MONTHS_FR[month - 1]}
          </span>
        </div>
        <span className={cn(label, 'text-slate-400')}>{total} évén.</span>
      </div>

      {total === 0 ? (
        <div className="py-8 text-center">
          <div className="w-10 h-10 bg-slate-50 dark:bg-white/5 rounded-2xl flex items-center justify-center mx-auto mb-3">
            <CheckCircle2 className="w-5 h-5 text-slate-300 dark:text-slate-600" />
          </div>
          <p className="text-xs text-slate-400">Aucune mission ce jour.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Missions */}
          {planifs.map(p => {
            const tc = getTypeColor(p.typeAudit);
            const canLaunch = (p.statut === 'PLANIFIE' || p.statut === 'EN_COURS') && !p.auditId;
            const canContinue = p.auditStatut === 'EN_COURS';
            return (
              <motion.div key={p.id} initial={{ opacity:0, y:6 }} animate={{ opacity:1, y:0 }}
                className={cn(card, 'p-4')}>
                {/* Type badge + statut */}
                <div className="flex items-center gap-2 mb-3">
                  <div className={cn('w-2 h-2 rounded-full shrink-0', tc.dot)} />
                  <span className={cn('px-2 py-0.5 rounded-lg text-[8px] font-black uppercase border', tc.bg, tc.text, tc.border)}>
                    {p.typeAudit}
                  </span>
                  <span className={cn('px-2 py-0.5 rounded-lg text-[8px] font-black uppercase border ml-auto',
                    STATUT_STYLE[p.auditStatut || p.statut] || STATUT_STYLE.PLANIFIE)}>
                    {p.auditStatut || p.statut}
                  </span>
                </div>

                {/* Checklist name */}
                <p className="text-xs font-bold text-slate-900 dark:text-white mb-2.5 line-clamp-2">
                  {p.checklistName}
                </p>

                {/* Infos */}
                <div className="space-y-1.5 mb-3">
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                    <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                    <span>{p.zone} {p.equipement !== 'N/A' ? `— ${p.equipement}` : ''}</span>
                  </div>
                  {p.managerName && (
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                      <User className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>Planifié par {p.managerName}</span>
                    </div>
                  )}
                  {p.score !== null && (
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <Target className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className={cn('font-bold', p.score >= (p.passingThreshold || 70) ? 'text-emerald-500' : 'text-rose-500')}>
                        Score : {p.score}%
                      </span>
                    </div>
                  )}
                </div>

                {/* Actions */}
                {(canLaunch || canContinue || p.auditId) && (
                  <div className="flex gap-2">
                    {canLaunch && (
                      <button onClick={() => onLaunch(p)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-primary text-white rounded-xl text-[10px] font-black hover:opacity-90 transition-all shadow-sm shadow-primary/20">
                        <Play className="w-3 h-3" />Lancer l'audit
                      </button>
                    )}
                    {canContinue && (
                      <button onClick={() => navigate(`/auditeur/audit/${p.id}`)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-amber-500 text-white rounded-xl text-[10px] font-black hover:opacity-90 transition-all">
                        <Play className="w-3 h-3" />Continuer
                      </button>
                    )}
                    {p.auditStatut === 'CLOTURE' && (
                      <button onClick={() => navigate(`/auditeur/audit/${p.id}`)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 rounded-xl text-[10px] font-black hover:opacity-90 transition-all">
                        <FileCheck className="w-3 h-3" />Voir le rapport
                      </button>
                    )}
                  </div>
                )}
              </motion.div>
            );
          })}

          {/* Actions correctives/préventives */}
          {actions.map(a => (
            <motion.div key={`a-${a.id}`} initial={{ opacity:0, y:6 }} animate={{ opacity:1, y:0 }}
              className={cn(
                'rounded-2xl border p-4',
                a.overdue ? 'bg-rose-500/3 border-rose-500/15' :
                a.type === 'CORRECTIVE' ? 'bg-amber-500/3 border-amber-500/15' :
                'bg-violet-500/3 border-violet-500/15',
              )}>
              <div className="flex items-center gap-2 mb-2">
                <Zap className={cn('w-3 h-3 shrink-0',
                  a.overdue ? 'text-rose-400' : a.type === 'CORRECTIVE' ? 'text-amber-500' : 'text-violet-400')} />
                <span className={cn('text-[8px] font-black uppercase px-1.5 py-0.5 rounded-md',
                  a.type === 'CORRECTIVE' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400' : 'bg-violet-500/10 text-violet-500')}>
                  {a.type === 'CORRECTIVE' ? 'Corrective' : 'Préventive'}
                </span>
                {a.overdue && (
                  <span className="ml-auto text-[8px] font-black text-rose-500 bg-rose-500/10 px-1.5 py-0.5 rounded-md flex items-center gap-1">
                    <AlertTriangle className="w-2.5 h-2.5" />En retard
                  </span>
                )}
              </div>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 leading-snug mb-2">{a.description}</p>
              <div className="flex items-center gap-3 flex-wrap">
                {a.zone && (
                  <span className="flex items-center gap-1 text-[9px] text-slate-500">
                    <MapPin className="w-2.5 h-2.5" />{a.zone}
                  </span>
                )}
                <span className={cn('ml-auto text-[9px] font-bold flex items-center gap-1',
                  a.statut === 'EN_COURS' ? 'text-amber-500' : 'text-sky-500')}>
                  <Clock className="w-2.5 h-2.5" />
                  {a.statut === 'EN_COURS' ? 'En cours' : 'Ouverte'}
                </span>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
//  PROCHAINS AUDITS SIDEBAR
// ══════════════════════════════════════════════════════════════
function ProchainsSidebar({ planifs, onLaunch }: {
  planifs: MyPlanif[];
  onLaunch: (p: MyPlanif) => void;
}) {
  const navigate = useNavigate();
  const upcoming = [...planifs]
    .filter(p => p.statut !== 'ANNULE')
    .sort((a, b) => a.date - b.date)
    .slice(0, 5);

  if (upcoming.length === 0) return null;

  return (
    <div className={cn(cardLg, 'p-5')}>
      <div className="flex items-center gap-2 mb-4">
        <div className="w-6 h-6 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
          <BookOpen className="w-3 h-3 text-primary" />
        </div>
        <span className="text-sm font-bold text-slate-900 dark:text-white">Missions du mois</span>
      </div>

      <div className="space-y-2">
        {upcoming.map(p => {
          const tc = getTypeColor(p.typeAudit);
          const cloture = p.auditStatut === 'CLOTURE';
          const enCours = p.auditStatut === 'EN_COURS' || p.statut === 'EN_COURS';
          return (
            <div key={p.id}
              className={cn('flex items-center gap-3 p-3 rounded-2xl border transition-all cursor-pointer group',
                cloture ? 'bg-emerald-500/3 border-emerald-500/15' :
                enCours ? 'bg-amber-500/3 border-amber-500/15' :
                'bg-slate-50 dark:bg-white/3 border-slate-100 dark:border-white/5 hover:border-primary/20')}
              onClick={() => enCours ? navigate(`/auditeur/audit/${p.id}`) : onLaunch(p)}>

              {/* Date box */}
              <div className={cn('w-11 h-11 rounded-xl flex flex-col items-center justify-center text-white shrink-0', tc.dot)}>
                <span className="text-[8px] font-bold uppercase opacity-80 leading-none">
                  {MONTHS_FR[new Date(p.dateStr).getMonth()].slice(0,3)}
                </span>
                <span className="text-sm font-black leading-tight">{p.date}</span>
              </div>

              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-primary transition-colors">
                  {p.typeAudit}
                </div>
                <div className="text-[10px] text-slate-500 truncate">
                  {p.checklistName} — {p.zone}
                </div>
              </div>

              {/* Score ou statut */}
              {cloture && p.score !== null ? (
                <span className={cn('text-xs font-black shrink-0', p.score >= (p.passingThreshold || 70) ? 'text-emerald-500' : 'text-rose-500')}>
                  {p.score}%
                </span>
              ) : enCours ? (
                <span className="text-[8px] font-black text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-lg border border-amber-500/20">
                  En cours
                </span>
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-primary transition-colors" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
//  COMPOSANT PRINCIPAL
// ══════════════════════════════════════════════════════════════
export const AuditeurPlanning: React.FC = () => {
  const navigate   = useNavigate();
  const now        = new Date();
  const [year,     setYear]     = useState(now.getFullYear());
  const [month,    setMonth]    = useState(now.getMonth() + 1);
  const [planifs,  setPlanifs]  = useState<MyPlanif[]>([]);
  const [actions,  setActions]  = useState<MyAction[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [selDay,   setSelDay]   = useState<number | null>(now.getDate());
  const [launching,setLaunching]= useState<number | null>(null);

  // ── Fetch data ──────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const monthStr = `${year}-${String(month).padStart(2,'0')}`;

      // Planifications de l'auditeur connecté
      const { data: calData } = await api.get('/planification', { params: { year, month } });
      const myPlanifs: MyPlanif[] = (calData.planifications || []).map((p: any) => ({
        id:            p.id,
        date:          p.date,
        dateStr:       p.dateStr,
        typeAudit:     p.typeAudit,
        statut:        p.statut,
        checklistName: p.checklistName,
        zone:          p.zone || 'N/A',
        equipement:    p.equipement || 'N/A',
        auditId:       p.auditId || null,
        auditStatut:   p.auditStatut || null,
        score:         p.score,
        hasConflict:   p.hasConflict || false,
        managerName:   p.managerName || p.manager || null,
        passingThreshold: p.passingThreshold || 70,
      }));
      setPlanifs(myPlanifs);

      // Actions assignées à l'auditeur
      const { data: actData } = await api.get('/actions').catch(() => ({ data: [] }));
      const actList: any[] = actData?.actions ?? actData ?? [];
      const myActions: MyAction[] = actList
        .filter((a: any) => {
          const dl = a.dateLimite ?? a.date_limite;
          return dl && dl.startsWith(monthStr)
            && (a.statut === 'OUVERTE' || a.statut === 'EN_COURS');
        })
        .map((a: any) => ({
          id:          a.id,
          description: a.description,
          type:        a.type,
          statut:      a.statut,
          responsable: a.responsable || '—',
          zone:        a.zone || '',
          dateLimite:  a.dateLimite ?? a.date_limite,
          overdue:     a.overdue || false,
          auditType:   a.auditType || '',
        }));
      setActions(myActions);

    } catch (e) {
      console.error('[AuditeurPlanning]', e);
    } finally {
      setLoading(false);
    }
  }, [year, month]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // ── Navigation mois ─────────────────────────────────────────
  const prevMonth = () => {
    if (month === 1) { setYear(y => y - 1); setMonth(12); }
    else setMonth(m => m - 1);
    setSelDay(null);
  };
  const nextMonth = () => {
    if (month === 12) { setYear(y => y + 1); setMonth(1); }
    else setMonth(m => m + 1);
    setSelDay(null);
  };

  // ── Lancer un audit ─────────────────────────────────────────
  const handleLaunch = async (p: MyPlanif) => {
    if (p.auditStatut === 'EN_COURS' || p.auditId) {
      navigate(`/auditeur/audit/${p.id}`); return;
    }
    setLaunching(p.id);
    try {
      await api.post(`/planification/audit/${p.id}/lancer`);
      navigate(`/auditeur/audit/${p.id}`);
    } catch (e: any) {
      console.error(e);
    } finally {
      setLaunching(null);
    }
  };

  // ── Computed ─────────────────────────────────────────────────
  const daysInMonth  = getDaysInMonth(year, month);
  const startDay     = getStartDay(year, month);
  const totalAudits  = planifs.length;
  const clotured     = planifs.filter(p => p.auditStatut === 'CLOTURE').length;
  const enCours      = planifs.filter(p => p.auditStatut === 'EN_COURS' || p.statut === 'EN_COURS').length;
  const avgScore     = clotured > 0
    ? Math.round(planifs.filter(p => p.score !== null).reduce((s, p) => s + (p.score || 0), 0) / clotured)
    : null;
  const actionsRetard = actions.filter(a => a.overdue).length;

  // ── Fonctions calendrier ─────────────────────────────────────
  const getDayPlanifs  = (d: number) => planifs.filter(p => p.date === d);
  const getDayActions  = (d: number) => actions.filter(a => {
    const dd = new Date(a.dateLimite + 'T00:00:00'); return dd.getDate() === d;
  });

  const selPlanifs = selDay ? getDayPlanifs(selDay) : [];
  const selActions = selDay ? getDayActions(selDay)  : [];

  return (
    <div className="space-y-6 pb-12">

      {/* ══ HEADER ══════════════════════════════════════════════ */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Mon <span className="text-primary">Planning</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Consultez vos missions assignées et vos actions en cours.
          </p>
        </div>

        {/* Légende */}
        <div className={cn(card, 'hidden md:flex items-center gap-4 px-4 py-2.5 shrink-0')}>
          {Object.entries(TYPE_COLORS).slice(0, 4).map(([type, c]) => (
            <span key={type} className="flex items-center gap-1.5 text-[9px] font-bold text-slate-500">
              <span className={cn('w-2.5 h-2.5 rounded-md inline-block', c.dot)} />
              {type.charAt(0) + type.slice(1).toLowerCase()}
            </span>
          ))}
          <span className="flex items-center gap-1.5 text-[9px] font-bold text-slate-500">
            <span className="w-2.5 h-2.5 rounded-md bg-amber-500 inline-block" />Action
          </span>
        </div>
      </div>

      {/* ══ KPIs ════════════════════════════════════════════════ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard icon={Calendar}     label="Missions ce mois" value={totalAudits}    sub={`${clotured} clôturée${clotured>1?'s':''}`} />
        <KpiCard icon={Play}         label="En cours"         value={enCours}        sub="à compléter" accent={enCours > 0 ? 'bg-amber-500' : undefined} />
        <KpiCard icon={TrendingUp}   label="Score moyen"      value={avgScore !== null ? `${avgScore}%` : '—'} sub="audits clôturés" />
        <KpiCard icon={AlertTriangle} label="Actions en retard" value={actionsRetard} sub="à traiter en priorité" accent={actionsRetard > 0 ? 'bg-rose-500' : undefined} />
      </div>

      {/* ══ GRID PRINCIPALE ═════════════════════════════════════ */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">

        {/* ── CALENDRIER ── */}
        <div className={cn(cardLg, 'xl:col-span-2 p-6')}>
          {/* Nav */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-display font-black text-slate-900 dark:text-white">
                {MONTHS_FR[month - 1]} <span className="text-slate-400 font-medium">{year}</span>
              </h2>
              <div className="flex gap-0.5">
                <button onClick={prevMonth}
                  className="p-2 hover:bg-slate-50 dark:hover:bg-white/5 rounded-xl transition-all text-slate-400 hover:text-slate-700 dark:hover:text-white">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button onClick={nextMonth}
                  className="p-2 hover:bg-slate-50 dark:hover:bg-white/5 rounded-xl transition-all text-slate-400 hover:text-slate-700 dark:hover:text-white">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            {loading
              ? <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
              : <span className={cn(label, 'text-slate-400')}>{totalAudits} missions · {actions.length} actions</span>
            }
          </div>

          {/* Grille calendrier */}
          <div className="grid grid-cols-7 rounded-2xl overflow-hidden border border-slate-100 dark:border-white/8">
            {/* Headers jours */}
            {DAYS_FR.map(d => (
              <div key={d} className="bg-slate-50 dark:bg-white/3 py-3 text-center border-b border-slate-100 dark:border-white/8">
                <span className={cn(label, 'text-slate-400')}>{d}</span>
              </div>
            ))}

            {/* Cases vides */}
            {Array.from({ length: startDay }).map((_, i) => (
              <div key={`e-${i}`} className="bg-white dark:bg-dark-surface h-24 border-b border-r border-slate-50 dark:border-white/5 opacity-30" />
            ))}

            {/* Jours du mois */}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day        = i + 1;
              const dayPlanifs = getDayPlanifs(day);
              const dayActions = getDayActions(day);
              const isSel      = selDay === day;
              const isToday    = day === now.getDate() && month === now.getMonth()+1 && year === now.getFullYear();
              const hasOverdue = dayActions.some(a => a.overdue);
              const hasEnCours = dayPlanifs.some(p => p.auditStatut === 'EN_COURS');
              const total      = dayPlanifs.length + dayActions.length;

              return (
                <div key={day}
                  onClick={() => setSelDay(day)}
                  className={cn(
                    'bg-white dark:bg-dark-surface h-24 p-2 border-b border-r border-slate-50 dark:border-white/5',
                    'transition-all cursor-pointer group relative overflow-hidden',
                    isSel && 'ring-2 ring-inset ring-primary bg-primary/1 z-10',
                    hasOverdue && !isSel && 'bg-rose-50/40 dark:bg-rose-500/5',
                    hasEnCours && !isSel && !hasOverdue && 'bg-amber-50/30 dark:bg-amber-500/3',
                  )}>

                  {/* Numéro du jour */}
                  <span className={cn(
                    'text-xs font-bold flex items-center justify-center w-6 h-6 rounded-full transition-all mb-1',
                    isToday  && 'bg-primary text-white',
                    isSel && !isToday  && 'text-primary font-black',
                    !isSel && !isToday && 'text-slate-400 group-hover:text-slate-800 dark:group-hover:text-white',
                  )}>{day}</span>

                  {/* Chips événements */}
                  <div className="space-y-0.5">
                    {dayPlanifs.slice(0, 2).map(p => {
                      const tc = getTypeColor(p.typeAudit);
                      return (
                        <div key={p.id} className={cn(
                          'px-1.5 py-0.5 rounded-md text-[7px] font-bold truncate border',
                          p.auditStatut === 'CLOTURE' ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' :
                          p.auditStatut === 'EN_COURS' ? 'bg-amber-500/10 text-amber-600 border-amber-500/20 dark:text-amber-400' :
                          cn(tc.bg, tc.text, tc.border),
                        )}>
                          {p.checklistName.slice(0, 12)}{p.checklistName.length > 12 ? '…' : ''}
                        </div>
                      );
                    })}
                    {dayActions.slice(0, dayPlanifs.length > 0 ? 1 : 2).map(a => (
                      <div key={`a-${a.id}`} className={cn(
                        'px-1.5 py-0.5 rounded-md text-[7px] font-bold truncate border flex items-center gap-0.5',
                        a.overdue        ? 'bg-rose-500/10 text-rose-500 border-rose-500/20' :
                        a.type === 'CORRECTIVE' ? 'bg-amber-500/10 text-amber-600 border-amber-500/20 dark:text-amber-400' :
                        'bg-violet-500/10 text-violet-500 border-violet-500/20',
                      )}>
                        <Zap className="w-2 h-2 shrink-0 fill-current" />
                        <span className="truncate">{a.description.slice(0,12)}{a.description.length>12?'…':''}</span>
                      </div>
                    ))}
                    {total > 2 && (
                      <div className={cn(label, 'text-slate-400 normal-case pl-0.5 text-[7px]')}>+{total - 2}</div>
                    )}
                  </div>

                  {/* Indicateur statut */}
                  {hasOverdue && (
                    <div className="absolute top-1.5 right-1.5">
                      <AlertCircle className="w-2.5 h-2.5 text-rose-500 animate-bounce" />
                    </div>
                  )}
                  {hasEnCours && !hasOverdue && (
                    <div className="absolute top-1.5 right-1.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-amber-400">
                        <div className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping opacity-50" />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Légende statuts */}
          <div className="flex items-center gap-5 mt-4 flex-wrap">
            {[
              { c:'bg-primary', l:'Planifié' },
              { c:'bg-amber-400', l:'En cours', pulse:true },
              { c:'bg-emerald-500', l:'Clôturé' },
              { c:'bg-rose-500', l:'Action retard' },
              { c:'bg-violet-500', l:'Action préventive' },
            ].map(s => (
              <span key={s.l} className="flex items-center gap-1.5 text-[9px] text-slate-500">
                <span className={cn('w-2.5 h-2.5 rounded-sm inline-block', s.c, s.pulse && 'animate-pulse')} />
                {s.l}
              </span>
            ))}
          </div>
        </div>

        {/* ── SIDEBAR droite ── */}
        <div className="space-y-5">

          {/* Détails du jour sélectionné */}
          <AnimatePresence mode="wait">
            <motion.div key={`day-${selDay}`}
              initial={{ opacity:0, x:10 }} animate={{ opacity:1, x:0 }} exit={{ opacity:0, x:-10 }}
              transition={{ duration:.15 }}>
              <DayDetailPanel
                day={selDay} month={month} year={year}
                planifs={selPlanifs} actions={selActions}
                onLaunch={handleLaunch}
              />
            </motion.div>
          </AnimatePresence>

          {/* Missions du mois */}
          <ProchainsSidebar planifs={planifs} onLaunch={handleLaunch} />

          {/* Bloc info "lecture seule" + aide */}
          <div className="bg-slate-900 rounded-3xl p-5 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 w-40 h-40 bg-primary/10 rounded-full -mr-20 -mt-20 blur-2xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-accent/5 rounded-full -ml-16 -mb-16 blur-2xl pointer-events-none" />
            <div className="relative">
              <div className={cn(label, 'text-white/40 mb-3')}>Progression mensuelle</div>
              {/* Barre de progression audits */}
              <div className="space-y-3 mb-4">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-xs text-white/60">Clôturés</span>
                    <span className="text-xs font-black text-white">{clotured}/{totalAudits}</span>
                  </div>
                  <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-400 rounded-full transition-all duration-700"
                      style={{ width: totalAudits > 0 ? `${(clotured/totalAudits)*100}%` : '0%' }} />
                  </div>
                </div>
                {avgScore !== null && (
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-xs text-white/60">Score moyen</span>
                      <span className={cn('text-xs font-black', avgScore >= 70 ? 'text-emerald-400' : 'text-rose-400')}>
                        {avgScore}%
                      </span>
                    </div>
                    <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div className={cn('h-full rounded-full transition-all duration-700', avgScore >= 70 ? 'bg-emerald-400' : 'bg-rose-400')}
                        style={{ width: `${avgScore}%` }} />
                    </div>
                  </div>
                )}
              </div>
              <p className="text-[10px] text-white/40 leading-relaxed">
                Les missions sont planifiées par votre manager. Contactez-le pour toute modification.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

