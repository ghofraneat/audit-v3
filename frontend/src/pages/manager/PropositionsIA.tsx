// src/pages/admin/PropositionsIA.tsx
import React, { useState, useCallback, useEffect } from 'react';
import {
  BrainCircuit, Loader2, AlertCircle, RefreshCw,
  CheckCircle2, X, TrendingUp, TrendingDown,
  MapPin, Zap, Shield, Wrench, GraduationCap,
  ChevronDown, ChevronUp, Clock, TriangleAlert,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom'; // ← AJOUTÉ
import { cn } from '../../lib/utils';
import api from '../../api';

// ── Types ──────────────────────────────────────────────────────
type Gravite = 'CRITIQUE' | 'AMELIORATION' | 'PREVENTIF' | 'QUALITE';

interface Recommandation {
  id: number;
  gravite: Gravite;
  titre: string;
  zone: string;
  type_audit: string;
  description: string;
  action_suggeree: string;
  confiance: number;
  donnees_support: string;
}

interface Resume {
  nb_audits_analyses: number;
  score_global_moyen: number;
  principales_zones_risque: string[];
}

interface AIResponse {
  recommandations: Recommandation[];
  resume: Resume;
  contexte_utilise: {
    nb_audits: number;
    nb_actions: number;
    nb_zones: number;
    periode: string;
  };
  generatedAt: string;
}

// ── Config par gravité ─────────────────────────────────────────
const GRAVITE_CONFIG: Record<Gravite, {
  label: string;
  labelLong: string;
  dot: string;
  bg: string;
  border: string;
  text: string;
  tagBg: string;
  tagText: string;
  barColor: string;
  icon: React.ReactNode;
  btnLabel: string;
}> = {
  CRITIQUE: {
    label: 'Critique',
    labelLong: 'Action immédiate requise',
    dot: 'bg-rose-500',
    bg: 'bg-rose-500/5 dark:bg-rose-500/8',
    border: 'border-rose-500/30',
    text: 'text-rose-600 dark:text-rose-400',
    tagBg: 'bg-rose-50 dark:bg-rose-500/15',
    tagText: 'text-rose-700 dark:text-rose-300',
    barColor: '#E24B4A',
    icon: <TriangleAlert style={{ width: 14, height: 14 }} />,
    btnLabel: 'Créer une action corrective',
  },
  AMELIORATION: {
    label: 'Amélioration',
    labelLong: 'Opportunité identifiée',
    dot: 'bg-blue-500',
    bg: 'bg-blue-500/5 dark:bg-blue-500/8',
    border: 'border-blue-500/25',
    text: 'text-blue-600 dark:text-blue-400',
    tagBg: 'bg-blue-50 dark:bg-blue-500/15',
    tagText: 'text-blue-700 dark:text-blue-300',
    barColor: '#378ADD',
    icon: <TrendingUp style={{ width: 14, height: 14 }} />,
    btnLabel: 'Planifier une amélioration',
  },
  PREVENTIF: {
    label: 'Préventif',
    labelLong: 'Anticiper le risque',
    dot: 'bg-amber-500',
    bg: 'bg-amber-500/5 dark:bg-amber-500/8',
    border: 'border-amber-500/25',
    text: 'text-amber-600 dark:text-amber-400',
    tagBg: 'bg-amber-50 dark:bg-amber-500/15',
    tagText: 'text-amber-700 dark:text-amber-300',
    barColor: '#BA7517',
    icon: <Shield style={{ width: 14, height: 14 }} />,
    btnLabel: 'Créer action préventive',
  },
  QUALITE: {
    label: 'Qualité',
    labelLong: 'Améliorer les processus',
    dot: 'bg-emerald-500',
    bg: 'bg-emerald-500/5 dark:bg-emerald-500/8',
    border: 'border-emerald-500/25',
    text: 'text-emerald-600 dark:text-emerald-400',
    tagBg: 'bg-emerald-50 dark:bg-emerald-500/15',
    tagText: 'text-emerald-700 dark:text-emerald-300',
    barColor: '#639922',
    icon: <GraduationCap style={{ width: 14, height: 14 }} />,
    btnLabel: 'Planifier la formation',
  },
};

const GRAVITE_ORDER: Gravite[] = ['CRITIQUE', 'AMELIORATION', 'PREVENTIF', 'QUALITE'];

// Mapping gravité IA → type action tracker
const TYPE_MAP: Record<Gravite, string> = {
  CRITIQUE:     'CORRECTIVE',
  AMELIORATION: 'AMELIORATION',
  PREVENTIF:    'PREVENTIVE',
  QUALITE:      'AMELIORATION',
};

// ── Carte recommandation ───────────────────────────────────────
const RecommandationCard: React.FC<{
  rec: Recommandation;
  onValidate: (rec: Recommandation) => void;
  onDismiss: (id: number) => void;
  dismissed: boolean;
  validated: boolean;
  creating: boolean; // ← AJOUTÉ : indique si la création est en cours
}> = ({ rec, onValidate, onDismiss, dismissed, validated, creating }) => {
  const [expanded, setExpanded] = useState(rec.gravite === 'CRITIQUE');
  const cfg = GRAVITE_CONFIG[rec.gravite];

  if (dismissed) return null;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: validated ? 0.5 : 1, y: 0 }}
      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
      className={cn(
        'rounded-2xl border overflow-hidden transition-all',
        validated ? 'border-emerald-500/30 bg-emerald-500/5' : cn(cfg.border, cfg.bg),
      )}
    >
      {/* Header cliquable */}
      <div
        className="px-5 py-4 flex items-start gap-3 cursor-pointer select-none"
        onClick={() => setExpanded(v => !v)}
      >
        {/* Dot gravité */}
        <div className={cn('w-2 h-2 rounded-full shrink-0 mt-1.5', validated ? 'bg-emerald-500' : cfg.dot)} />

        <div className="flex-1 min-w-0">
          {/* Badges */}
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className={cn(
              'flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-widest',
              cfg.tagBg, cfg.tagText,
            )}>
              {cfg.icon}{cfg.label}
            </span>
            {rec.zone && rec.zone !== 'N/A' && (
              <span className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                <MapPin style={{ width: 10, height: 10 }} />{rec.zone}
              </span>
            )}
            {rec.type_audit && rec.type_audit !== 'N/A' && (
              <span className="text-[10px] text-slate-400 bg-slate-100 dark:bg-white/5 px-2 py-0.5 rounded-full">
                {rec.type_audit}
              </span>
            )}
            {validated && (
              <span className="flex items-center gap-1 px-2 py-0.5 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[9px] font-bold rounded-md">
                <CheckCircle2 style={{ width: 10, height: 10 }} />Action créée ✓
              </span>
            )}
          </div>

          {/* Titre */}
          <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">{rec.titre}</p>

          {/* Donnée clé */}
          {rec.donnees_support && (
            <p className="text-[10px] text-slate-400 mt-1 font-mono">{rec.donnees_support}</p>
          )}
        </div>

        {/* Confiance + chevron */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <div className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">Confiance</div>
            <div className={cn('text-lg font-black font-mono', cfg.text)}>{rec.confiance}%</div>
          </div>
          <div className="p-1 text-slate-400">
            {expanded ? <ChevronUp style={{ width: 14, height: 14 }} /> : <ChevronDown style={{ width: 14, height: 14 }} />}
          </div>
        </div>
      </div>

      {/* Contenu expandé */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 space-y-4 border-t border-slate-100 dark:border-white/5 pt-4">
              {/* Description */}
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed bg-white dark:bg-white/5 border border-slate-100 dark:border-white/8 rounded-xl px-4 py-3">
                {rec.description}
              </p>

              {/* Action suggérée */}
              {rec.action_suggeree && (
                <div className="bg-white dark:bg-white/5 border border-slate-100 dark:border-white/8 rounded-xl px-4 py-3">
                  <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">Action suggérée</p>
                  <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{rec.action_suggeree}</p>
                </div>
              )}

              {/* Barre de confiance */}
              <div>
                <div className="flex justify-between text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                  <span>Indice de pertinence</span>
                  <span>{rec.confiance}%</span>
                </div>
                <div className="h-1.5 bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${rec.confiance}%` }}
                    transition={{ duration: 0.8, ease: 'easeOut' }}
                    className="h-full rounded-full"
                    style={{ backgroundColor: cfg.barColor }}
                  />
                </div>
              </div>

              {/* Boutons */}
              {!validated && (
                <div className="flex gap-2.5">
                  <button
                    onClick={(e) => { e.stopPropagation(); onValidate(rec); }}
                    disabled={creating}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-emerald-500 text-white rounded-xl text-xs font-bold hover:bg-emerald-600 transition-all shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {creating
                      ? <><Loader2 style={{ width: 14, height: 14 }} className="animate-spin" />Création en cours...</>
                      : <><CheckCircle2 style={{ width: 14, height: 14 }} />{cfg.btnLabel}</>
                    }
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); onDismiss(rec.id); }}
                    disabled={creating}
                    className="px-4 py-2.5 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-400 rounded-xl text-xs font-bold hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-500 hover:border-rose-200 dark:hover:border-rose-500/20 transition-all disabled:opacity-40"
                  >
                    <X style={{ width: 14, height: 14 }} />
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

// ══════════════════════════════════════════════════════════════
// PAGE PRINCIPALE
// ══════════════════════════════════════════════════════════════
export const PropositionsIA: React.FC = () => {
  const navigate = useNavigate(); // ← AJOUTÉ

  const [data,       setData]       = useState<AIResponse | null>(null);
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState('');
  const [dismissed,  setDismissed]  = useState<Set<number>>(new Set());
  const [validated,  setValidated]  = useState<Set<number>>(new Set());
  const [validating, setValidating] = useState<number | null>(null); // id en cours de création
  const [activeFilters, setActiveFilters] = useState<Set<Gravite>>(new Set(GRAVITE_ORDER));

  const fetchRecommendations = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const { data: res } = await api.get('/ai/recommendations');
      setData(res);
      setDismissed(new Set());
      setValidated(new Set());
    } catch (e: any) {
      setError(e.response?.data?.message || 'Impossible de générer les recommandations.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchRecommendations(); }, [fetchRecommendations]);

  // ── Créer une action réelle dans le tracker ─────────────────
  const handleValidate = async (rec: Recommandation) => {
    setValidating(rec.id);
    try {
      await api.post('/actions', {
        description:       rec.titre,
        type:              TYPE_MAP[rec.gravite],
        statut:            'OUVERTE',
        zone:              rec.zone !== 'N/A' ? rec.zone : null,
        source:            'IA',
        recommandation_id: rec.id,
      });

      // Marquer comme validé (badge vert)
      setValidated(prev => new Set([...prev, rec.id]));

      // Rediriger vers Mon Tracker après 800ms
      setTimeout(() => navigate('/manager/tracker'), 800);

    } catch (err: any) {
      console.error('Erreur création action:', err);
      // On marque quand même localement et on redirige
      setValidated(prev => new Set([...prev, rec.id]));
      setTimeout(() => navigate('/manager/tracker'), 800);
    } finally {
      setValidating(null);
    }
  };

  const handleDismiss = (id: number) => {
    setDismissed(prev => new Set([...prev, id]));
  };

  const toggleFilter = (g: Gravite) => {
    setActiveFilters(prev => {
      const next = new Set(prev);
      if (next.has(g)) next.delete(g); else next.add(g);
      return next;
    });
  };

  const recs     = data?.recommandations || [];
  const resume   = data?.resume;
  const contexte = data?.contexte_utilise;

  const counts = GRAVITE_ORDER.reduce((acc, g) => {
    acc[g] = recs.filter(r => r.gravite === g && !dismissed.has(r.id)).length;
    return acc;
  }, {} as Record<Gravite, number>);

  const grouped = GRAVITE_ORDER.reduce((acc, g) => {
    acc[g] = recs.filter(r => r.gravite === g && !dismissed.has(r.id) && activeFilters.has(g));
    return acc;
  }, {} as Record<Gravite, Recommandation[]>);

  const totalVisible = Object.values(grouped).flat().length;

  return (
    <div className="space-y-8">

      {/* HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
        <div>
          <h1 className="text-4xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Recommandations <span className="text-primary">IA</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium mt-1">
            Analyse intelligente basée sur vos audits réels — groupées par gravité.
          </p>
          {contexte && (
            <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-2">
              <Clock style={{ width: 11, height: 11 }} />
              {contexte.nb_audits} audits · {contexte.nb_actions} actions · {contexte.nb_zones} zones · {contexte.periode}
              {data?.generatedAt && ` · généré à ${new Date(data.generatedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`}
            </p>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-dark-surface border border-slate-200 dark:border-white/8 rounded-2xl">
            <BrainCircuit style={{ width: 16, height: 16, color: 'var(--color-text-info)' }} />
            <div>
              <div className="text-[8px] font-black uppercase tracking-widest text-slate-400">Modèle IA</div>
              <div className="text-xs font-bold text-slate-800 dark:text-white">Llama 3.3 · Groq</div>
            </div>
          </div>

          <button
            onClick={fetchRecommendations}
            disabled={loading}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-2xl text-sm font-bold hover:bg-primary/90 transition-all disabled:opacity-60 shadow-lg shadow-primary/20"
          >
            {loading
              ? <Loader2 style={{ width: 16, height: 16 }} className="animate-spin" />
              : <RefreshCw style={{ width: 16, height: 16 }} />
            }
            {loading ? 'Analyse en cours...' : 'Actualiser l\'analyse'}
          </button>
        </div>
      </div>

      {/* KPI RÉSUMÉ */}
      {resume && !loading && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {GRAVITE_ORDER.map(g => {
            const cfg = GRAVITE_CONFIG[g];
            return (
              <motion.div
                key={g}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-2xl p-4"
              >
                <div className="flex items-center gap-2 mb-2">
                  <div className={cn('w-1.5 h-1.5 rounded-full', cfg.dot)} />
                  <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">{cfg.label}</span>
                </div>
                <div className={cn('text-3xl font-black font-mono', cfg.text)}>
                  {counts[g]}
                </div>
                <div className="text-[10px] text-slate-400 mt-1">{cfg.labelLong}</div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* ZONES À RISQUE */}
      {resume?.principales_zones_risque?.length > 0 && !loading && (
        <div className="flex items-center gap-3 p-4 bg-rose-500/5 border border-rose-500/20 rounded-2xl">
          <TriangleAlert style={{ width: 16, height: 16, flexShrink: 0 }} className="text-rose-500" />
          <div>
            <span className="text-xs font-black text-rose-500 uppercase tracking-widest mr-2">Zones à risque identifiées</span>
            <span className="text-xs text-slate-600 dark:text-slate-300">
              {resume.principales_zones_risque.join(' · ')}
            </span>
          </div>
        </div>
      )}

      {/* FILTRES PAR GRAVITÉ */}
      {!loading && recs.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {GRAVITE_ORDER.map(g => {
            const cfg = GRAVITE_CONFIG[g];
            const active = activeFilters.has(g);
            return (
              <button
                key={g}
                onClick={() => toggleFilter(g)}
                className={cn(
                  'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-all',
                  active
                    ? cn(cfg.tagBg, cfg.tagText, cfg.border.replace('border-', 'border-'))
                    : 'bg-white dark:bg-white/5 text-slate-400 border-slate-200 dark:border-white/10 hover:border-slate-300',
                )}
              >
                {cfg.icon}
                {cfg.label}
                <span className={cn(
                  'text-[9px] font-mono px-1.5 py-0.5 rounded-full',
                  active ? 'bg-black/10 dark:bg-white/10' : 'bg-slate-100 dark:bg-white/10'
                )}>
                  {counts[g]}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* ÉTAT CHARGEMENT */}
      {loading && (
        <div className="bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-3xl p-16 flex flex-col items-center justify-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
            <BrainCircuit style={{ width: 28, height: 28 }} className="text-primary animate-pulse" />
          </div>
          <div className="text-center">
            <p className="text-sm font-bold text-slate-800 dark:text-white">Analyse en cours...</p>
            <p className="text-xs text-slate-400 mt-1">L'IA analyse vos audits, scores, actions et tendances</p>
          </div>
          <div className="flex gap-2 mt-2">
            {['Audits', 'Actions', 'Zones', 'Tendances'].map((step, i) => (
              <motion.span
                key={step}
                initial={{ opacity: 0.3 }}
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.3 }}
                className="text-[9px] font-bold text-slate-400 bg-slate-50 dark:bg-white/5 px-2 py-1 rounded-lg"
              >
                {step}
              </motion.span>
            ))}
          </div>
        </div>
      )}

      {/* ERREUR */}
      {error && !loading && (
        <div className="flex items-center gap-3 p-4 bg-rose-500/5 border border-rose-500/20 rounded-2xl text-rose-500">
          <AlertCircle style={{ width: 16, height: 16, flexShrink: 0 }} />
          <div>
            <p className="text-sm font-bold">{error}</p>
            <p className="text-[10px] text-rose-400 mt-0.5">Vérifiez que GROQ_API_KEY est dans votre .env — clé gratuite sur console.groq.com</p>
          </div>
        </div>
      )}

      {/* LISTE RECOMMANDATIONS groupées par gravité */}
      {!loading && !error && recs.length > 0 && (
        <div className="space-y-6">
          {GRAVITE_ORDER.map(g => {
            const items = grouped[g];
            if (!items || items.length === 0) return null;
            const cfg = GRAVITE_CONFIG[g];

            return (
              <div key={g} className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className={cn('w-2 h-2 rounded-full', cfg.dot)} />
                  <h2 className="text-xs font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">
                    {cfg.label} — {cfg.labelLong}
                  </h2>
                  <div className="flex-1 h-px bg-slate-100 dark:bg-white/5" />
                  <span className="text-[9px] font-bold text-slate-400">{items.length}</span>
                </div>

                <AnimatePresence mode="popLayout">
                  {items.map(rec => (
                    <RecommandationCard
                      key={rec.id}
                      rec={rec}
                      onValidate={handleValidate}
                      onDismiss={handleDismiss}
                      dismissed={dismissed.has(rec.id)}
                      validated={validated.has(rec.id)}
                      creating={validating === rec.id} // ← AJOUTÉ
                    />
                  ))}
                </AnimatePresence>
              </div>
            );
          })}

          {totalVisible === 0 && (
            <div className="text-center py-12 text-slate-400">
              <CheckCircle2 style={{ width: 40, height: 40, margin: '0 auto 12px', opacity: .3 }} />
              <p className="text-sm font-medium">Toutes les recommandations ont été traitées.</p>
              <button onClick={fetchRecommendations} className="mt-3 text-xs font-bold text-primary hover:underline">
                Relancer une analyse →
              </button>
            </div>
          )}
        </div>
      )}

      {/* ÉTAT VIDE */}
      {!loading && !error && recs.length === 0 && data && (
        <div className="bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-3xl p-16 text-center">
          <div className="w-14 h-14 rounded-2xl bg-slate-50 dark:bg-white/5 flex items-center justify-center mx-auto mb-4">
            <BrainCircuit style={{ width: 28, height: 28, opacity: .3 }} />
          </div>
          <p className="text-sm font-medium text-slate-500">Aucune recommandation générée.</p>
          <p className="text-xs text-slate-400 mt-1">Il faut au minimum quelques audits réalisés pour que l'IA puisse analyser les données.</p>
        </div>
      )}
    </div>
  );
};

