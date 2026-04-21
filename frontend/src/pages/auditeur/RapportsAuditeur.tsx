// src/pages/auditeur/RapportsAuditeur.tsx
// ─────────────────────────────────────────────────────────────
//  Page Rapports & KPIs — Auditeur
//  • KPIs réels depuis /rapports/stats + /actions + /missions
//  • Liste des rapports liés à SES audits (/rapports/list)
//  • Détail rapport (synthèse, NC, actions, recommandations IA)
//  • Conseils contextuels intelligents basés sur ses KPIs
// ─────────────────────────────────────────────────────────────
import React, { useEffect, useState, useCallback } from 'react';
import {
  TrendingUp, TrendingDown, FileText, AlertTriangle,
  CheckCircle2, Clock, ChevronRight, ChevronDown, ChevronUp,
  Loader2, BarChart3, Target, Zap, Shield,
  BookOpen, Star, ArrowLeft, Download, Eye,
  AlertCircle, Flag, Terminal, Award, Lightbulb,
  MapPin, Calendar, User,
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar, Cell, RadialBarChart,
  RadialBar, PieChart, Pie,
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import api, { authApi } from '../../api';

// ── Design tokens (cohérent avec le reste de l'app) ───────────
const card   = 'bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-2xl shadow-sm';
const cardLg = 'bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-3xl shadow-sm';
const lbl    = 'text-[9px] font-black uppercase tracking-widest';

// ── Types ──────────────────────────────────────────────────────
interface MyKpis {
  totalAudits:      number;
  auditsTermines:   number;
  auditEnCours:     number;
  scoreMoyen:       number;
  tauxConformite:   number;
  nonConformites:   number;
  actionsOuvertes:  number;
  actionsCloturees: number;
  actionsRefusees:  number;
  sshExecutes:      number;
  criteresSsh:      number;
}

interface Rapport {
  id:                  number;
  audit_id:            number;
  titre:               string;
  statut_rapport:      string;
  taux_conformite:     number;
  nb_non_conformites:  number;
  nb_actions_ouvertes: number;
  nb_actions_cloturees:number;
  generated_at:        string;
  updated_at:          string;
  type_audit:          string;
  score:               number;
  audit_statut:        string;
  zone_name:           string;
  equipement_name:     string;
  auditeur_name:       string;
  date_planifiee:      string;
}

interface RapportDetail {
  rapport: {
    id: number; titre: string; synthese: string;
    points_forts: string; points_amelioration: string;
    recommendations_ia: string; objectif: string;
    scope: string; methodologie: string; conclusion: string;
    taux_conformite: number; nb_non_conformites: number;
    statut_rapport: string; generated_at: string;
    type_audit: string; zone_name: string; equipement_name: string;
    auditeur_name: string; date_planifiee: string; score: number;
  };
  nonConformites: Array<{
    id: number; reference: string; description: string;
    categorie: string; commentaire: string; gravite: string;
  }>;
  actions: Array<{
    id: number; description: string; type: string; statut: string;
    responsable_name: string; date_limite: string;
  }>;
  byCategorie: Array<{
    categorie: string; total: number; conformes: number; non_conformes: number;
  }>;
}

interface Conseil {
  type:    'success' | 'warning' | 'danger' | 'info';
  icon:    React.ReactNode;
  titre:   string;
  message: string;
  ref?:    string;
}

// ── Helpers ────────────────────────────────────────────────────
function scoreColor(s: number) {
  if (s >= 85) return 'text-emerald-500';
  if (s >= 70) return 'text-amber-500';
  return 'text-rose-500';
}
function scoreBg(s: number) {
  if (s >= 85) return 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500';
  if (s >= 70) return 'bg-amber-500/10 border-amber-500/20 text-amber-500';
  return 'bg-rose-500/10 border-rose-500/20 text-rose-500';
}
function statutConfig(s: string) {
  if (s === 'GENERE' || s === 'FINAL')
    return { dot: 'bg-emerald-400', bg: 'bg-emerald-500/10', text: 'text-emerald-400', label: s === 'FINAL' ? 'Final' : 'Généré' };
  if (s === 'EN_REVISION')
    return { dot: 'bg-amber-400', bg: 'bg-amber-500/10', text: 'text-amber-400', label: 'En révision' };
  return { dot: 'bg-slate-400', bg: 'bg-slate-100 dark:bg-white/5', text: 'text-slate-400', label: 'Brouillon' };
}
function graviteConfig(g: string) {
  if (g === 'MAJEUR')      return { cls: 'bg-rose-500/10 text-rose-400 border-rose-500/20',    label: 'Majeur'      };
  if (g === 'MINEUR')      return { cls: 'bg-amber-500/10 text-amber-400 border-amber-500/20', label: 'Mineur'      };
  return                          { cls: 'bg-slate-100 dark:bg-white/5 text-slate-400 border-slate-200 dark:border-white/10', label: 'Observation' };
}
function formatDate(d: string) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ── Génération des conseils contextuels ────────────────────────
function buildConseils(kpis: MyKpis): Conseil[] {
  const conseils: Conseil[] = [];

  if (kpis.scoreMoyen >= 85) {
    conseils.push({
      type: 'success', icon: <Star className="w-4 h-4" />,
      titre: 'Excellent niveau de conformité',
      message: `Votre score moyen de ${kpis.scoreMoyen}% dépasse le seuil optimal. Continuez à documenter vos bonnes pratiques pour partager avec l'équipe.`,
      ref: 'ISO 19011 §6.4 — Compétence des auditeurs',
    });
  } else if (kpis.scoreMoyen < 70 && kpis.scoreMoyen > 0) {
    conseils.push({
      type: 'danger', icon: <AlertTriangle className="w-4 h-4" />,
      titre: 'Score moyen insuffisant',
      message: `Votre score de ${kpis.scoreMoyen}% est en dessous du seuil de 70%. Analysez les critères NON_CONFORME les plus fréquents et préparez une checklist de vérification avant chaque audit.`,
      ref: 'Référence : Seuil de conformité interne — 70%',
    });
  }

  if (kpis.nonConformites > 5) {
    conseils.push({
      type: 'warning', icon: <Shield className="w-4 h-4" />,
      titre: `${kpis.nonConformites} non-conformités détectées`,
      message: 'Un nombre élevé de NC indique des zones à risque récurrentes. Priorisez les NC majeures et assurez-vous que les actions correctives sont planifiées avec des dates limites.',
      ref: 'ISO 9001:2015 §10.2 — Non-conformité et action corrective',
    });
  }

  if (kpis.actionsOuvertes > 0) {
    const ratio = kpis.actionsCloturees / Math.max(kpis.actionsOuvertes + kpis.actionsCloturees, 1);
    if (ratio < 0.5) {
      conseils.push({
        type: 'warning', icon: <Flag className="w-4 h-4" />,
        titre: 'Taux de clôture des actions faible',
        message: `${kpis.actionsOuvertes} action(s) ouverte(s) pour ${kpis.actionsCloturees} clôturée(s). Traitez en priorité les actions en retard pour éviter une accumulation de non-conformités non traitées.`,
        ref: 'Cycle PDCA — Phase "Do" et "Check"',
      });
    } else {
      conseils.push({
        type: 'success', icon: <CheckCircle2 className="w-4 h-4" />,
        titre: 'Bon suivi des actions correctives',
        message: `${kpis.actionsCloturees} action(s) clôturée(s) sur ${kpis.actionsOuvertes + kpis.actionsCloturees}. Maintenez ce rythme et documentez les preuves de traitement.`,
      });
    }
  }

  if (kpis.actionsRefusees > 0) {
    conseils.push({
      type: 'info', icon: <Lightbulb className="w-4 h-4" />,
      titre: `${kpis.actionsRefusees} action(s) refusée(s)`,
      message: 'Des actions vous ont été réaffectées après refus. Consultez la page "Gérer Actions" pour voir les nouvelles affectations du manager.',
    });
  }

  if (kpis.criteresSsh > 0) {
    const sshPct = Math.round((kpis.sshExecutes / kpis.criteresSsh) * 100);
    if (sshPct < 80) {
      conseils.push({
        type: 'info', icon: <Terminal className="w-4 h-4" />,
        titre: `Couverture SSH : ${sshPct}%`,
        message: `${kpis.sshExecutes} critères SSH exécutés sur ${kpis.criteresSsh}. Vérifiez la connectivité SSH aux équipements pour améliorer la couverture automatique.`,
        ref: 'SNMP/SSH — Protocoles de collecte automatique',
      });
    }
  }

  if (conseils.length === 0) {
    conseils.push({
      type: 'info', icon: <BookOpen className="w-4 h-4" />,
      titre: 'Continuez vos audits',
      message: 'Réalisez davantage d\'audits pour obtenir des conseils personnalisés basés sur vos données réelles.',
      ref: 'ISO 19011 — Lignes directrices pour l\'audit',
    });
  }

  return conseils;
}

// ══════════════════════════════════════════════════════════════
// MINI RADIAL SCORE
// ══════════════════════════════════════════════════════════════
const RadialScore: React.FC<{ value: number; size?: number }> = ({ value, size = 80 }) => {
  const data = [{ value, fill: value >= 85 ? '#10b981' : value >= 70 ? '#f59e0b' : '#ef4444' }];
  return (
    <div style={{ width: size, height: size }} className="relative">
      <RadialBarChart width={size} height={size} cx={size/2} cy={size/2}
        innerRadius={size * 0.35} outerRadius={size * 0.48}
        barSize={size * 0.13} data={data} startAngle={90} endAngle={-270}>
        <RadialBar dataKey="value" cornerRadius={4} background={{ fill: '#f1f5f9' }} />
      </RadialBarChart>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className={cn('font-black leading-none', size > 60 ? 'text-sm' : 'text-xs', scoreColor(value))}>
          {value}%
        </span>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// RAPPORT DETAIL VIEW
// ══════════════════════════════════════════════════════════════
const RapportDetailView: React.FC<{
  rapportId: number;
  onBack: () => void;
}> = ({ rapportId, onBack }) => {
  const [detail,  setDetail]  = useState<RapportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab,     setTab]     = useState<'synthese' | 'nc' | 'actions' | 'categories'>('synthese');

  useEffect(() => {
    setLoading(true);
    api.get(`/rapports/${rapportId}`)
      .then(r => setDetail(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [rapportId]);

  if (loading) return (
    <div className="flex items-center justify-center py-32">
      <Loader2 className="w-6 h-6 animate-spin text-primary" />
    </div>
  );
  if (!detail) return (
    <div className="text-center py-20 text-slate-400 text-sm">Rapport introuvable.</div>
  );

  const { rapport, nonConformites, actions, byCategorie } = detail;
  const sc = statutConfig(rapport.statut_rapport);

  const TABS = [
    { id: 'synthese'    as const, label: '📋 Synthèse'       },
    { id: 'nc'          as const, label: `🔴 NC (${nonConformites.length})` },
    { id: 'actions'     as const, label: `⚡ Actions (${actions.length})` },
    { id: 'categories'  as const, label: '📊 Catégories'     },
  ];

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <button onClick={onBack}
            className="p-2 rounded-xl border border-slate-200 dark:border-white/10 text-slate-400 hover:text-primary hover:border-primary/30 transition-all mt-0.5">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-lg font-black text-slate-900 dark:text-white leading-tight">{rapport.titre}</h2>
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <span className={cn('flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold', sc.bg, sc.text)}>
                <span className={cn('w-1.5 h-1.5 rounded-full', sc.dot)} />{sc.label}
              </span>
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <MapPin className="w-3 h-3" />{rapport.zone_name}
              </span>
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Calendar className="w-3 h-3" />{formatDate(rapport.date_planifiee)}
              </span>
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <User className="w-3 h-3" />{rapport.auditeur_name}
              </span>
            </div>
          </div>
        </div>
        <div className={cn('flex-shrink-0 px-4 py-2 rounded-xl border text-sm font-black', scoreBg(rapport.score))}>
          {rapport.score}%
        </div>
      </div>

      {/* Stats rapides */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Taux conformité', value: `${rapport.taux_conformite}%`, color: scoreColor(rapport.taux_conformite) },
          { label: 'Non-conformités', value: rapport.nb_non_conformites, color: rapport.nb_non_conformites > 0 ? 'text-rose-500' : 'text-emerald-500' },
          { label: 'Actions ouvertes', value: rapport.nb_actions_ouvertes, color: rapport.nb_actions_ouvertes > 0 ? 'text-amber-500' : 'text-emerald-500' },
        ].map((s, i) => (
          <div key={i} className={cn(card, 'p-3.5 text-center')}>
            <div className={cn('text-xl font-black', s.color)}>{s.value}</div>
            <div className={cn(lbl, 'text-slate-400 mt-0.5')}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className={cn(cardLg, 'overflow-hidden')}>
        <div className="flex border-b border-slate-100 dark:border-white/5 px-4 pt-4 gap-0.5 overflow-x-auto">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={cn(
                'flex items-center gap-1.5 px-3 py-2 text-xs font-bold border-b-2 transition-all -mb-px rounded-t-lg whitespace-nowrap',
                tab === t.id
                  ? 'border-primary text-primary bg-primary/3'
                  : 'border-transparent text-slate-400 hover:text-slate-600 dark:hover:text-slate-300',
              )}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-5">
          {/* SYNTHÈSE */}
          {tab === 'synthese' && (
            <div className="space-y-4">
              {[
                { label: '🎯 Objectif',      val: rapport.objectif },
                { label: '📐 Périmètre',     val: rapport.scope },
                { label: '🔬 Méthodologie',  val: rapport.methodologie },
                { label: '📝 Synthèse',      val: rapport.synthese },
                { label: '✅ Points forts',   val: rapport.points_forts },
                { label: '⚠️ À améliorer',   val: rapport.points_amelioration },
                { label: '🎯 Conclusion',    val: rapport.conclusion },
              ].filter(s => s.val).map((s, i) => (
                <div key={i} className="p-4 bg-slate-50 dark:bg-white/3 border border-slate-100 dark:border-white/5 rounded-2xl">
                  <p className={cn(lbl, 'text-slate-400 mb-2')}>{s.label}</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{s.val}</p>
                </div>
              ))}

              {/* Recommandations IA */}
              {rapport.recommendations_ia && (
                <div className="p-4 bg-primary/5 border border-primary/15 rounded-2xl">
                  <div className="flex items-center gap-2 mb-2">
                    <Zap className="w-4 h-4 text-primary" />
                    <p className={cn(lbl, 'text-primary')}>Recommandations IA</p>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{rapport.recommendations_ia}</p>
                </div>
              )}
            </div>
          )}

          {/* NON-CONFORMITÉS */}
          {tab === 'nc' && (
            <div className="space-y-2">
              {nonConformites.length === 0 && (
                <div className="text-center py-10">
                  <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
                  <p className="text-sm font-bold text-emerald-500">Aucune non-conformité 🎉</p>
                </div>
              )}
              {nonConformites.map(nc => {
                const gc = graviteConfig(nc.gravite);
                return (
                  <div key={nc.id} className="p-4 bg-slate-50 dark:bg-white/3 border border-slate-100 dark:border-white/8 rounded-xl">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                          <span className="text-[9px] font-mono font-black text-slate-400">{nc.reference}</span>
                          <span className={cn('text-[8px] font-black px-2 py-0.5 rounded-full border', gc.cls)}>{gc.label}</span>
                          <span className="text-[9px] text-slate-400 bg-slate-200 dark:bg-white/10 px-1.5 py-0.5 rounded-full">{nc.categorie}</span>
                        </div>
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 leading-snug">{nc.description}</p>
                        {nc.commentaire && (
                          <p className="text-[11px] text-slate-500 mt-1.5 italic leading-relaxed">{nc.commentaire}</p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ACTIONS */}
          {tab === 'actions' && (
            <div className="space-y-2">
              {actions.length === 0 && (
                <div className="text-center py-10 text-slate-400 text-sm">Aucune action liée.</div>
              )}
              {actions.map(a => {
                const isClosed = a.statut === 'CLOTUREE';
                return (
                  <div key={a.id} className={cn(
                    'p-3.5 rounded-xl border',
                    isClosed ? 'border-emerald-500/20 bg-emerald-500/3' : 'border-slate-100 dark:border-white/8',
                  )}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className={cn('text-sm font-semibold leading-snug dark:text-slate-200', isClosed && 'line-through text-slate-400')}>
                          {a.description}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
                          <span className={cn('text-[8px] font-black px-2 py-0.5 rounded-full',
                            a.type === 'CORRECTIVE' ? 'bg-rose-500/10 text-rose-400' : 'bg-violet-500/10 text-violet-400')}>
                            {a.type}
                          </span>
                          {a.responsable_name && (
                            <span className="text-[9px] text-slate-400 flex items-center gap-1">
                              <User className="w-2.5 h-2.5" />{a.responsable_name}
                            </span>
                          )}
                          {a.date_limite && (
                            <span className="text-[9px] text-slate-400 flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5" />{formatDate(a.date_limite)}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className={cn('shrink-0 text-[9px] font-black px-2 py-1 rounded-lg',
                        isClosed ? 'bg-emerald-500/10 text-emerald-400' :
                        a.statut === 'EN_COURS' ? 'bg-amber-500/10 text-amber-400' :
                        'bg-sky-500/10 text-sky-400')}>
                        {isClosed ? '✅ Clôturée' : a.statut === 'EN_COURS' ? 'En cours' : 'Ouverte'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* CATÉGORIES */}
          {tab === 'categories' && (
            <div className="space-y-3">
              {byCategorie.length === 0 && (
                <div className="text-center py-10 text-slate-400 text-sm">Aucune donnée.</div>
              )}
              {byCategorie.map((c, i) => {
                const pct = c.total > 0 ? Math.round((c.conformes / c.total) * 100) : 0;
                return (
                  <div key={i} className={cn(card, 'p-4')}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-bold text-slate-800 dark:text-white">{c.categorie}</span>
                      <span className={cn('text-sm font-black', scoreColor(pct))}>{pct}%</span>
                    </div>
                    <div className="h-1.5 bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden mb-2">
                      <div className={cn('h-full rounded-full transition-all',
                        pct >= 85 ? 'bg-emerald-500' : pct >= 70 ? 'bg-amber-500' : 'bg-rose-500',
                      )} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex justify-between text-[9px] text-slate-400">
                      <span>✅ {c.conformes} conformes</span>
                      <span>🔴 {c.non_conformes} NC</span>
                      <span>Total : {c.total}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};

// ══════════════════════════════════════════════════════════════
// PAGE PRINCIPALE
// ══════════════════════════════════════════════════════════════
export const RapportsAuditeur: React.FC = () => {
  const [kpis,         setKpis]         = useState<MyKpis | null>(null);
  const [rapports,     setRapports]     = useState<Rapport[]>([]);
  const [scoreHistory, setScoreHistory] = useState<{ name: string; score: number }[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [currentUser,  setCurrentUser]  = useState<{ id: number; name: string } | null>(null);
  const [selectedRapportId, setSelectedRapportId] = useState<number | null>(null);
  const [activeTab,    setActiveTab]    = useState<'kpis' | 'rapports' | 'conseils'>('kpis');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const user = await authApi.me();
      setCurrentUser({ id: user.id, name: user.name });

      // Charger stats globales + rapports en parallèle
      const [statsRes, rapportsRes, actionsRes] = await Promise.all([
        api.get('/rapports/stats'),
        api.get('/rapports/list'),
        api.get('/actions', { params: {} }),
      ]);

      const allRapports: Rapport[] = rapportsRes.data?.rapports || [];
      // Filtrer : seulement les rapports de l'auditeur connecté
      const myRapports = allRapports.filter(r => r.auditeur_name === user.name);
      setRapports(myRapports);

      // Construire score history depuis les rapports
      const sorted = [...myRapports]
        .filter(r => r.generated_at)
        .sort((a, b) => new Date(a.generated_at).getTime() - new Date(b.generated_at).getTime())
        .slice(-6);
      setScoreHistory(sorted.map(r => ({
        name: new Date(r.generated_at).toLocaleDateString('fr-FR', { month: 'short' }),
        score: Math.round(r.score || r.taux_conformite || 0),
      })));

      // KPIs personnels depuis actions
      const allActions = actionsRes.data?.actions || [];
      const myActions = allActions.filter((a: any) => a.responsableId === user.id);

      const scoreMoyen = myRapports.length > 0
        ? Math.round(myRapports.reduce((s, r) => s + (r.score || 0), 0) / myRapports.length)
        : 0;

      setKpis({
        totalAudits:      myRapports.length,
        auditsTermines:   myRapports.filter(r => r.audit_statut === 'CLOTURE').length,
        auditEnCours:     myRapports.filter(r => r.audit_statut === 'EN_COURS').length,
        scoreMoyen,
        tauxConformite:   myRapports.length > 0
          ? Math.round(myRapports.reduce((s, r) => s + (r.taux_conformite || 0), 0) / myRapports.length)
          : 0,
        nonConformites:   myRapports.reduce((s, r) => s + (r.nb_non_conformites || 0), 0),
        actionsOuvertes:  myActions.filter((a: any) => a.statut === 'OUVERTE' || a.statut === 'EN_COURS').length,
        actionsCloturees: myActions.filter((a: any) => a.statut === 'CLOTUREE').length,
        actionsRefusees:  myActions.filter((a: any) => a.statut === 'REFUSEE').length,
        sshExecutes:      statsRes.data?.kpis?.sshExecutes || 0,
        criteresSsh:      statsRes.data?.kpis?.criteresSsh || 0,
      });

    } catch (e) {
      console.error('[RapportsAuditeur]', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (selectedRapportId !== null) {
    return (
      <div className="space-y-6 pb-12">
        <RapportDetailView rapportId={selectedRapportId} onBack={() => setSelectedRapportId(null)} />
      </div>
    );
  }

  const conseils = kpis ? buildConseils(kpis) : [];

  const TABS = [
    { id: 'kpis'     as const, label: '📊 Mes KPIs',   count: null },
    { id: 'rapports' as const, label: '📄 Rapports',   count: rapports.length },
    { id: 'conseils' as const, label: '💡 Conseils',   count: conseils.length },
  ];

  const conseilColors = {
    success: { bg: 'bg-emerald-500/8 border-emerald-500/15', icon: 'text-emerald-500', title: 'text-emerald-600 dark:text-emerald-400' },
    warning: { bg: 'bg-amber-500/8 border-amber-500/15',     icon: 'text-amber-500',   title: 'text-amber-600 dark:text-amber-400'   },
    danger:  { bg: 'bg-rose-500/8 border-rose-500/15',       icon: 'text-rose-500',    title: 'text-rose-600 dark:text-rose-400'     },
    info:    { bg: 'bg-primary/5 border-primary/15',         icon: 'text-primary',     title: 'text-primary'                         },
  };

  return (
    <div className="space-y-6 pb-12">

      {/* ── HEADER ─────────────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Rapports & <span className="text-primary">KPIs</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {currentUser ? `Performances de ${currentUser.name}` : 'Vos performances personnelles et statistiques d\'audit.'}
            {kpis && kpis.totalAudits > 0 && (
              <span className="ml-2 text-slate-400">— {kpis.totalAudits} rapport{kpis.totalAudits > 1 ? 's' : ''}</span>
            )}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-32 gap-3 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
          <span className="text-sm">Chargement de vos données...</span>
        </div>
      ) : (
        <>
          {/* ── KPI CARDS RAPIDES ──────────────────────────── */}
          {kpis && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                {
                  label: 'Score moyen',
                  value: kpis.scoreMoyen > 0 ? `${kpis.scoreMoyen}%` : '—',
                  sub: `${kpis.auditsTermines} audit${kpis.auditsTermines > 1 ? 's' : ''} terminé${kpis.auditsTermines > 1 ? 's' : ''}`,
                  icon: <BarChart3 className="w-4 h-4" />,
                  color: kpis.scoreMoyen >= 85 ? 'emerald' : kpis.scoreMoyen >= 70 ? 'amber' : 'rose',
                  trend: null,
                },
                {
                  label: 'Non-conformités',
                  value: kpis.nonConformites,
                  sub: `Sur ${kpis.totalAudits} rapport${kpis.totalAudits > 1 ? 's' : ''}`,
                  icon: <AlertTriangle className="w-4 h-4" />,
                  color: kpis.nonConformites > 5 ? 'rose' : kpis.nonConformites > 0 ? 'amber' : 'emerald',
                  trend: null,
                },
                {
                  label: 'Actions ouvertes',
                  value: kpis.actionsOuvertes,
                  sub: `${kpis.actionsCloturees} clôturée${kpis.actionsCloturees > 1 ? 's' : ''}`,
                  icon: <Flag className="w-4 h-4" />,
                  color: kpis.actionsOuvertes > 3 ? 'amber' : 'emerald',
                  trend: null,
                },
                {
                  label: 'En cours',
                  value: kpis.auditEnCours,
                  sub: `${kpis.totalAudits} au total`,
                  icon: <Clock className="w-4 h-4" />,
                  color: 'blue',
                  trend: null,
                },
              ].map((k, i) => {
                const colorMap: Record<string, string> = {
                  emerald: 'bg-emerald-500/8 border-emerald-500/15 text-emerald-500',
                  amber:   'bg-amber-500/8 border-amber-500/15 text-amber-500',
                  rose:    'bg-rose-500/8 border-rose-500/15 text-rose-500',
                  blue:    'bg-primary/8 border-primary/15 text-primary',
                };
                return (
                  <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.06 }}
                    className={cn('rounded-2xl border p-4 transition-all', colorMap[k.color])}>
                    <div className="flex items-center gap-2 mb-2 opacity-80">
                      {k.icon}
                      <span className={cn(lbl, 'leading-none')}>{k.label}</span>
                    </div>
                    <div className="text-2xl font-black leading-none mb-1">{k.value}</div>
                    <div className="text-[10px] opacity-60 font-medium">{k.sub}</div>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* ── ONGLETS ────────────────────────────────────── */}
          <div className={cn(cardLg, 'overflow-hidden')}>
            <div className="flex border-b border-slate-100 dark:border-white/5 px-5 pt-5 gap-0.5">
              {TABS.map(tab => (
                <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all -mb-px rounded-t-lg',
                    activeTab === tab.id
                      ? 'border-primary text-primary bg-primary/3'
                      : 'border-transparent text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/3',
                  )}>
                  {tab.label}
                  {tab.count !== null && (
                    <span className={cn(
                      'px-1.5 py-0.5 rounded-md text-[8px] font-black',
                      activeTab === tab.id ? 'bg-primary/15 text-primary' : 'bg-slate-100 dark:bg-white/5 text-slate-400',
                    )}>{tab.count}</span>
                  )}
                </button>
              ))}
            </div>

            <div className="p-5">
              <AnimatePresence mode="wait">

                {/* ── MES KPIs ── */}
                {activeTab === 'kpis' && (
                  <motion.div key="kpis" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="space-y-6">

                    {kpis && kpis.totalAudits === 0 ? (
                      <div className="text-center py-16 text-slate-400">
                        <BarChart3 className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm font-medium">Aucun rapport disponible.</p>
                        <p className="text-xs mt-1 opacity-70">Réalisez des audits pour voir vos KPIs apparaître ici.</p>
                      </div>
                    ) : (
                      <>
                        {/* Graphique évolution score */}
                        {scoreHistory.length > 1 && (
                          <div>
                            <div className="flex items-center gap-2 mb-4">
                              <TrendingUp className="w-4 h-4 text-primary" />
                              <span className={cn(lbl, 'text-slate-500 dark:text-slate-400')}>Évolution de mon score</span>
                            </div>
                            <div className="h-48">
                              <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={scoreHistory}>
                                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.15)" />
                                  <XAxis dataKey="name" axisLine={false} tickLine={false}
                                    tick={{ fontSize: 10, fill: '#94a3b8' }} />
                                  <YAxis axisLine={false} tickLine={false}
                                    tick={{ fontSize: 10, fill: '#94a3b8' }} domain={[0, 100]} />
                                  <Tooltip
                                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.15)', fontSize: 12 }}
                                    formatter={(v: any) => [`${v}%`, 'Score']} />
                                  <Line type="monotone" dataKey="score" stroke="var(--color-primary, #6366f1)"
                                    strokeWidth={3} dot={{ r: 5, fill: 'var(--color-primary, #6366f1)', strokeWidth: 2, stroke: '#fff' }}
                                    activeDot={{ r: 7 }} />
                                </LineChart>
                              </ResponsiveContainer>
                            </div>
                          </div>
                        )}

                        {/* Stats détaillées */}
                        {kpis && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Actions breakdown */}
                            <div className="p-4 bg-slate-50 dark:bg-white/3 border border-slate-100 dark:border-white/5 rounded-2xl">
                              <div className="flex items-center gap-2 mb-4">
                                <Flag className="w-4 h-4 text-amber-500" />
                                <span className={cn(lbl, 'text-slate-400')}>Mes actions</span>
                              </div>
                              <div className="space-y-2.5">
                                {[
                                  { label: 'Ouvertes',   val: kpis.actionsOuvertes,  color: 'bg-sky-400'      },
                                  { label: 'En cours',   val: kpis.actionsOuvertes,  color: 'bg-amber-400'    },
                                  { label: 'Clôturées',  val: kpis.actionsCloturees, color: 'bg-emerald-400'  },
                                  { label: 'Refusées',   val: kpis.actionsRefusees,  color: 'bg-rose-400'     },
                                ].map((s, i) => {
                                  const total = kpis.actionsOuvertes + kpis.actionsCloturees + kpis.actionsRefusees;
                                  const pct = total > 0 ? Math.round((s.val / total) * 100) : 0;
                                  return (
                                    <div key={i} className="flex items-center gap-3">
                                      <span className="text-[10px] text-slate-500 w-16 shrink-0">{s.label}</span>
                                      <div className="flex-1 h-1.5 bg-slate-200 dark:bg-white/10 rounded-full overflow-hidden">
                                        <div className={cn('h-full rounded-full', s.color)}
                                          style={{ width: `${pct}%` }} />
                                      </div>
                                      <span className="text-[10px] font-black text-slate-600 dark:text-slate-300 w-5 text-right">{s.val}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Score radial + conformité */}
                            <div className="p-4 bg-slate-50 dark:bg-white/3 border border-slate-100 dark:border-white/5 rounded-2xl flex flex-col items-center justify-center gap-3">
                              <RadialScore value={kpis.scoreMoyen} size={100} />
                              <div className="text-center">
                                <p className={cn(lbl, 'text-slate-400')}>Score moyen personnel</p>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                  {kpis.scoreMoyen >= 85 ? '🏆 Excellent' : kpis.scoreMoyen >= 70 ? '✅ Acceptable' : '⚠️ À améliorer'}
                                </p>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* SSH si présent */}
                        {kpis && kpis.criteresSsh > 0 && (
                          <div className="p-4 bg-violet-50 dark:bg-violet-500/5 border border-violet-100 dark:border-violet-500/15 rounded-2xl">
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <Terminal className="w-4 h-4 text-violet-500" />
                                <span className={cn(lbl, 'text-violet-500')}>Couverture SSH</span>
                              </div>
                              <span className="text-sm font-black text-violet-500">
                                {Math.round((kpis.sshExecutes / kpis.criteresSsh) * 100)}%
                              </span>
                            </div>
                            <div className="h-1.5 bg-violet-100 dark:bg-white/10 rounded-full overflow-hidden">
                              <div className="h-full bg-violet-500 rounded-full"
                                style={{ width: `${Math.round((kpis.sshExecutes / kpis.criteresSsh) * 100)}%` }} />
                            </div>
                            <div className="flex justify-between mt-1.5 text-[9px] text-slate-400">
                              <span>{kpis.sshExecutes} exécutés</span>
                              <span>{kpis.criteresSsh - kpis.sshExecutes} restants</span>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </motion.div>
                )}

                {/* ── RAPPORTS ── */}
                {activeTab === 'rapports' && (
                  <motion.div key="rapports" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="space-y-3">
                    {rapports.length === 0 ? (
                      <div className="text-center py-16 text-slate-400">
                        <FileText className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm font-medium">Aucun rapport disponible.</p>
                        <p className="text-xs mt-1 opacity-70">Le manager génère les rapports après chaque audit clôturé.</p>
                      </div>
                    ) : (
                      rapports.map((r, i) => {
                        const sc = statutConfig(r.statut_rapport);
                        const hasDetail = r.statut_rapport !== 'BROUILLON';
                        return (
                          <motion.div key={r.id}
                            initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.04 }}
                            className={cn(
                              'rounded-xl border overflow-hidden transition-all',
                              hasDetail
                                ? 'border-slate-100 dark:border-white/8 hover:border-primary/30 cursor-pointer group'
                                : 'border-slate-100 dark:border-white/8 opacity-70',
                            )}
                            onClick={() => hasDetail && setSelectedRapportId(r.id)}>

                            {/* Strip statut */}
                            <div className={cn('px-4 py-1.5 flex items-center gap-2 border-b text-[8px]',
                              sc.bg.replace('bg-', 'bg-').replace('/10', '/5'),
                              'border-slate-100 dark:border-white/5')}>
                              <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', sc.dot)} />
                              <span className={cn('font-black uppercase tracking-widest', sc.text)}>{sc.label}</span>
                              <span className="ml-auto text-slate-400 text-[8px]">
                                Généré le {formatDate(r.generated_at)}
                              </span>
                            </div>

                            <div className="px-4 py-3 flex items-center gap-4">
                              {/* Score radial mini */}
                              <RadialScore value={Math.round(r.score || r.taux_conformite || 0)} size={52} />

                              {/* Infos */}
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-bold text-slate-800 dark:text-slate-100 leading-tight group-hover:text-primary transition-colors line-clamp-1">
                                  {r.titre || `Rapport ${r.type_audit}`}
                                </p>
                                <div className="flex flex-wrap items-center gap-2 mt-1">
                                  <span className="text-[9px] text-slate-400 flex items-center gap-1">
                                    <MapPin className="w-2.5 h-2.5" />{r.zone_name}
                                  </span>
                                  <span className="text-[9px] text-slate-400 flex items-center gap-1">
                                    <Calendar className="w-2.5 h-2.5" />{formatDate(r.date_planifiee)}
                                  </span>
                                  {r.nb_non_conformites > 0 && (
                                    <span className="text-[9px] text-rose-400 flex items-center gap-1">
                                      <AlertTriangle className="w-2.5 h-2.5" />{r.nb_non_conformites} NC
                                    </span>
                                  )}
                                </div>
                              </div>

                              {hasDetail && (
                                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-primary transition-colors shrink-0" />
                              )}
                            </div>
                          </motion.div>
                        );
                      })
                    )}
                  </motion.div>
                )}

                {/* ── CONSEILS ── */}
                {activeTab === 'conseils' && (
                  <motion.div key="conseils" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="space-y-4">

                    <div className="flex items-center gap-2 mb-2">
                      <Lightbulb className="w-4 h-4 text-amber-500" />
                      <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                        Conseils personnalisés basés sur vos données
                      </p>
                    </div>

                    {conseils.map((c, i) => {
                      const cc = conseilColors[c.type];
                      return (
                        <motion.div key={i}
                          initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.08 }}
                          className={cn('p-4 rounded-2xl border', cc.bg)}>
                          <div className="flex items-start gap-3">
                            <div className={cn('shrink-0 mt-0.5', cc.icon)}>{c.icon}</div>
                            <div className="flex-1 min-w-0">
                              <p className={cn('text-sm font-bold mb-1', cc.title)}>{c.titre}</p>
                              <p className="text-[12px] text-slate-600 dark:text-slate-400 leading-relaxed">{c.message}</p>
                              {c.ref && (
                                <p className="text-[10px] text-slate-400 mt-2 flex items-center gap-1.5 font-mono">
                                  <BookOpen className="w-3 h-3" />{c.ref}
                                </p>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}

                    {/* Références normatives fixes */}
                    <div className="mt-6 pt-4 border-t border-slate-100 dark:border-white/5">
                      <p className={cn(lbl, 'text-slate-400 mb-3')}>📚 Références utiles</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {[
                          { ref: 'ISO 19011:2018',    desc: 'Lignes directrices pour l\'audit des systèmes de management' },
                          { ref: 'ISO 9001:2015 §10', desc: 'Amélioration — Non-conformité et action corrective'          },
                          { ref: 'Cycle PDCA',        desc: 'Plan-Do-Check-Act : méthode de management de la qualité'     },
                          { ref: 'IEC 62443',         desc: 'Cybersécurité des systèmes d\'automatisation industriels'    },
                        ].map((r, i) => (
                          <div key={i}
                            className="flex items-start gap-2.5 p-3 bg-slate-50 dark:bg-white/3 border border-slate-100 dark:border-white/8 rounded-xl">
                            <Award className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                            <div>
                              <p className="text-[10px] font-black text-slate-700 dark:text-slate-300">{r.ref}</p>
                              <p className="text-[9px] text-slate-400 mt-0.5">{r.desc}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}

              </AnimatePresence>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

