import React, { useState, useEffect } from 'react';
import api from '../../api';
import {
  Users, MessageSquare, ChevronDown, ChevronRight,
  Search, Activity, CheckCircle, AlertCircle,
  Zap, BarChart2, User, X, Eye, Loader2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';

// ══════════════════════════════════════════════════════════════
// DESIGN TOKENS — identiques au Tracker + Planification
// ══════════════════════════════════════════════════════════════
const card   = 'bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-2xl shadow-sm';
const cardLg = 'bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-3xl shadow-sm';
const label  = 'text-[9px] font-black uppercase tracking-widest';
const pill   = 'text-[9px] font-bold px-2 py-0.5 rounded-full';
const inputCls = 'w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200 transition-colors placeholder:text-slate-400';

// ══════════════════════════════════════════════════════════════
// API HOOK
// ══════════════════════════════════════════════════════════════
function useEquipes() {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);

  useEffect(() => {
    api.get('/equipes')
      .then(r => { setData(r.data); setLoading(false); })
      .catch(e => {
        setError(e.response?.data?.error || e.response?.data?.message || e.message);
        setLoading(false);
      });
  }, []);

  return { data, loading, error };
}

// ══════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════
function getInitials(name = '') {
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}
function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}
function timeAgo(d) {
  if (!d) return '—';
  const diff = Date.now() - new Date(d).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "Aujourd'hui";
  if (days === 1) return 'Hier';
  if (days < 7)  return `Il y a ${days}j`;
  if (days < 30) return `Il y a ${Math.floor(days / 7)}sem`;
  return `Il y a ${Math.floor(days / 30)}mois`;
}

// ── Tag status ─────────────────────────────────────────────────
const TAG_CFG = {
  CONFORME:     { cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20', label: 'Conforme'     },
  NON_CONFORME: { cls: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',             label: 'Non conforme' },
  NA:           { cls: 'bg-slate-100 dark:bg-white/5 text-slate-500 border-slate-200 dark:border-white/10', label: 'N/A'       },
  CORRECTIVE:   { cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',         label: 'Corrective'  },
  PREVENTIVE:   { cls: 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20',     label: 'Préventive'  },
  OUVERTE:      { cls: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20',                 label: 'Ouverte'     },
  EN_COURS:     { cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',         label: 'En cours'    },
  CLOTUREE:     { cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20', label: 'Clôturée'    },
};

function Tag({ val }) {
  const cfg = TAG_CFG[val] || { cls: 'bg-slate-100 dark:bg-white/5 text-slate-500 border-slate-200', label: val };
  return (
    <span className={cn('text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-lg border', cfg.cls)}>
      {cfg.label}
    </span>
  );
}

// ── Avatar ─────────────────────────────────────────────────────
const AVATAR_COLORS = [
  'bg-primary',  'bg-violet-500', 'bg-rose-500',
  'bg-amber-500','bg-emerald-500','bg-sky-500',
];
function avatarBg(name = '') {
  return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length];
}

function Avatar({ name = '', size = 40, ring = false }) {
  return (
    <div
      className={cn(
        'rounded-xl flex items-center justify-center font-black text-white shrink-0 transition-all',
        avatarBg(name),
        ring && 'ring-2 ring-white dark:ring-slate-900 ring-offset-1',
      )}
      style={{ width: size, height: size, fontSize: size * 0.33 }}
    >
      {getInitials(name)}
    </div>
  );
}

// ── Score Ring ─────────────────────────────────────────────────
function ScoreRing({ score = 0, size = 52 }) {
  const r    = (size - 8) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const color = score >= 85 ? '#10b981' : score >= 70 ? '#f59e0b' : '#ef4444';
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor"
          strokeWidth="5" className="text-slate-100 dark:text-white/5" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color}
          strokeWidth="5" strokeDasharray={`${dash} ${circ}`} strokeLinecap="round" />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="font-black" style={{ color, fontSize: size * 0.2 }}>{score}%</span>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// COMMENT CARD
// ══════════════════════════════════════════════════════════════
function CommentCard({ c }) {
  return (
    <div className="group flex gap-3 p-3.5 rounded-2xl hover:bg-slate-50 dark:hover:bg-white/3 transition-all">
      <Avatar name={c.auditeur_name || '?'} size={34} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 mb-1 flex-wrap">
          <span className="text-xs font-black text-slate-800 dark:text-slate-100">{c.auditeur_name || 'Inconnu'}</span>
          {c.reponse && <Tag val={c.reponse} />}
          {c.source === 'ACTION' && (
            <span className={cn(pill, 'bg-violet-500/10 text-violet-500 border border-violet-500/20')}>Action</span>
          )}
        </div>
        <p className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed mb-1.5 line-clamp-2 italic">
          "{c.texte}"
        </p>
        <div className="flex items-center gap-3 flex-wrap">
          {c.zone && c.zone !== 'N/A' && (
            <span className={cn(label, 'text-slate-400 normal-case font-medium')}>📍 {c.zone}</span>
          )}
          {c.critere && (
            <span className={cn(label, 'text-slate-400 normal-case font-medium truncate max-w-[140px]')} title={c.critere}>
              🔍 {c.critere}
            </span>
          )}
          <span className={cn(label, 'text-slate-400 normal-case font-medium ml-auto')}>{timeAgo(c.date)}</span>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// AUDITEUR CARD
// ══════════════════════════════════════════════════════════════
function AuditeurCard({ a, commentaires, onClick }) {
  const nbComments = commentaires.filter(c => c.auditeur_id === a.id).length;
  const score      = parseInt(a.score_moyen) || 0;

  return (
    <motion.div
      whileHover={{ y: -2 }}
      onClick={() => onClick(a)}
      className={cn(card, 'p-4 cursor-pointer hover:border-primary/30 hover:shadow-md transition-all group')}
    >
      {/* Header */}
      <div className="flex items-start gap-3 mb-3">
        <Avatar name={a.name} size={40} ring />
        <div className="flex-1 min-w-0">
          <div className="font-black text-slate-900 dark:text-white text-sm truncate">{a.name}</div>
          <div className="text-[10px] text-slate-400 truncate">{a.email}</div>
          <div className="flex items-center gap-1 mt-1">
            <div className={cn('w-1.5 h-1.5 rounded-full', a.is_active ? 'bg-emerald-400' : 'bg-slate-300')} />
            <span className={cn(label, a.is_active ? 'text-emerald-500' : 'text-slate-400')}>
              {a.is_active ? 'Actif' : 'Inactif'}
            </span>
          </div>
        </div>
        {score > 0 && <ScoreRing score={score} size={44} />}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-1.5 mb-3">
        {[
          { val: a.nb_audits || 0,   lbl: 'Audits',   color: 'text-slate-700 dark:text-slate-200' },
          { val: a.nb_clotures || 0, lbl: 'Clôturés', color: 'text-emerald-500'                   },
          { val: nbComments,          lbl: 'Cmntrs',   color: 'text-primary'                       },
        ].map((s, i) => (
          <div key={i} className="text-center bg-slate-50 dark:bg-white/3 border border-slate-100 dark:border-white/5 rounded-xl py-2">
            <div className={cn('text-base font-black', s.color)}>{s.val}</div>
            <div className={cn(label, 'text-slate-400 mt-0.5')}>{s.lbl}</div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-white/5">
        <div className="flex items-center gap-1.5">
          <div className="w-5 h-5 rounded-lg bg-amber-500/10 flex items-center justify-center">
            <Zap className="w-3 h-3 text-amber-500" />
          </div>
          <span className={cn(label, 'text-amber-500')}>Niv. {a.level || 1}</span>
          <span className={cn(label, 'text-slate-400 normal-case font-medium')}>· {a.xp || 0} xp</span>
        </div>
        <span className={cn(label, 'text-slate-400 flex items-center gap-1 group-hover:text-primary transition-colors')}>
          <Eye className="w-2.5 h-2.5" />Détails
        </span>
      </div>
    </motion.div>
  );
}

// ══════════════════════════════════════════════════════════════
// MANAGER SECTION
// ══════════════════════════════════════════════════════════════
function ManagerSection({ manager, auditeurs, commentaires }) {
  const [open,     setOpen]     = useState(true);
  const [selected, setSelected] = useState(null);

  const myAuditeurs = auditeurs.filter(a => a.manager_id === manager.id);
  const myComments  = commentaires.filter(c => myAuditeurs.some(a => a.id === c.auditeur_id));

  return (
    <div className={cn(cardLg, 'overflow-hidden mb-4')}>
      {/* Manager row */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-4 p-5 hover:bg-slate-50 dark:hover:bg-white/2 transition-all text-left"
      >
        <Avatar name={manager.name} size={48} ring />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            <span className="text-sm font-black text-slate-900 dark:text-white">{manager.name}</span>
            <span className={cn(pill, 'bg-primary/10 text-primary border border-primary/20')}>Manager</span>
            <span className={cn(pill,
              manager.is_active
                ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                : 'bg-slate-100 dark:bg-white/5 text-slate-400 border-slate-200 dark:border-white/10'
            )}>
              {manager.is_active ? '● Actif' : '○ Inactif'}
            </span>
          </div>
          <div className="text-[11px] text-slate-400">{manager.email}</div>
        </div>

        {/* Compteurs */}
        <div className="flex items-center gap-4 mr-2 shrink-0">
          <div className="text-center">
            <div className="text-xl font-black text-slate-800 dark:text-white">{myAuditeurs.length}</div>
            <div className={cn(label, 'text-slate-400')}>Auditeurs</div>
          </div>
          <div className="w-px h-8 bg-slate-100 dark:bg-white/5" />
          <div className="text-center">
            <div className="text-xl font-black text-primary">{myComments.length}</div>
            <div className={cn(label, 'text-slate-400')}>Cmntrs</div>
          </div>
        </div>

        <div className="w-7 h-7 rounded-xl bg-slate-100 dark:bg-white/5 flex items-center justify-center shrink-0">
          {open
            ? <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            : <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
          }
        </div>
      </button>

      {/* Body */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="border-t border-slate-100 dark:border-white/5">
              {myAuditeurs.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  Aucun auditeur assigné à ce manager.
                </div>
              ) : (
                <div className="p-5 space-y-5">
                  {/* Auditeurs grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                    {myAuditeurs.map(a => (
                      <AuditeurCard key={a.id} a={a} commentaires={commentaires} onClick={setSelected} />
                    ))}
                  </div>

                  {/* Commentaires équipe */}
                  {myComments.length > 0 && (
                    <div className="bg-slate-50 dark:bg-white/2 border border-slate-100 dark:border-white/5 rounded-2xl p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-6 h-6 rounded-lg bg-slate-200 dark:bg-white/8 flex items-center justify-center">
                          <MessageSquare className="w-3 h-3 text-slate-500" />
                        </div>
                        <span className={cn(label, 'text-slate-500')}>Commentaires récents</span>
                        <span className={cn(pill, 'bg-white dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-white/10 ml-auto')}>
                          {myComments.length}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-0.5">
                        {myComments.slice(0, 6).map((c, i) => (
                          <CommentCard key={i} c={c} />
                        ))}
                      </div>
                      {myComments.length > 6 && (
                        <div className="text-center mt-2 pt-2 border-t border-slate-100 dark:border-white/5">
                          <span className={cn(label, 'text-primary normal-case font-bold cursor-pointer hover:underline')}>
                            + {myComments.length - 6} autres commentaires
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal auditeur */}
      <AnimatePresence>
        {selected && (
          <AuditeurModal auditeur={selected} commentaires={commentaires} onClose={() => setSelected(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// AUDITEUR MODAL
// ══════════════════════════════════════════════════════════════
function AuditeurModal({ auditeur: a, commentaires, onClose }) {
  const myComments = commentaires.filter(c => c.auditeur_id === a.id);
  const score      = parseInt(a.score_moyen) || 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 12 }}
        animate={{ scale: 1,    opacity: 1, y: 0  }}
        exit={{    scale: 0.95, opacity: 0, y: 12 }}
        transition={{ type: 'spring', damping: 28, stiffness: 360 }}
        className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-slate-100 dark:border-white/8 flex items-start gap-4">
          <Avatar name={a.name} size={56} ring />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h2 className="text-base font-black text-slate-900 dark:text-white">{a.name}</h2>
              <span className={cn(pill, 'bg-primary/10 text-primary border border-primary/20')}>Auditeur</span>
            </div>
            <div className="text-[11px] text-slate-400 mb-3">{a.email}</div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 bg-amber-500/8 border border-amber-500/15 px-2.5 py-1.5 rounded-xl">
                <Zap className="w-3 h-3 text-amber-500" />
                <span className={cn(label, 'text-amber-500')}>Niveau {a.level || 1}</span>
                <span className={cn(label, 'text-amber-400 normal-case font-medium')}>· {a.xp || 0} xp</span>
              </div>
              <div className="flex items-center gap-1.5 bg-emerald-500/8 border border-emerald-500/15 px-2.5 py-1.5 rounded-xl">
                <Activity className="w-3 h-3 text-emerald-500" />
                <span className={cn(label, 'text-emerald-500')}>{a.streak || 0} jours streak</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {score > 0 && <ScoreRing score={score} size={60} />}
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-700 dark:hover:text-white transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* KPI bar */}
        <div className="grid grid-cols-3 border-b border-slate-100 dark:border-white/8">
          {[
            { lbl: 'Audits totaux', val: a.nb_audits || 0,   icon: BarChart2,     color: 'text-slate-700 dark:text-slate-200' },
            { lbl: 'Clôturés',      val: a.nb_clotures || 0, icon: CheckCircle,   color: 'text-emerald-500'                   },
            { lbl: 'Commentaires',  val: myComments.length,  icon: MessageSquare, color: 'text-primary'                       },
          ].map(({ lbl, val, icon: Icon, color }) => (
            <div key={lbl} className="py-4 text-center border-r border-slate-100 dark:border-white/8 last:border-0">
              <Icon className={cn('w-4 h-4 mx-auto mb-1', color)} />
              <div className={cn('text-xl font-black', color)}>{val}</div>
              <div className={cn(label, 'text-slate-400 mt-0.5')}>{lbl}</div>
            </div>
          ))}
        </div>

        {/* Commentaires */}
        <div className="flex-1 overflow-y-auto p-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-white/5 flex items-center justify-center">
              <MessageSquare className="w-3 h-3 text-slate-500" />
            </div>
            <span className={cn(label, 'text-slate-500')}>Commentaires</span>
            <span className={cn(pill, 'bg-slate-100 dark:bg-white/5 text-slate-400 border border-slate-200 dark:border-white/10')}>
              {myComments.length}
            </span>
          </div>

          {myComments.length === 0 ? (
            <div className="text-center text-slate-400 py-8 text-xs">
              Aucun commentaire pour cet auditeur.
            </div>
          ) : (
            <div className="space-y-1.5">
              {myComments.map((c, i) => (
                <div key={i} className="p-3.5 bg-slate-50 dark:bg-white/2 rounded-2xl hover:bg-slate-100 dark:hover:bg-white/4 transition-colors">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    {c.reponse && <Tag val={c.reponse} />}
                    {c.source === 'ACTION' && (
                      <span className={cn(pill, 'bg-violet-500/10 text-violet-500 border border-violet-500/20')}>Action</span>
                    )}
                    <span className={cn(label, 'text-slate-400 normal-case font-medium ml-auto')}>{formatDate(c.date)}</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed italic">"{c.texte}"</p>
                  {(c.zone || c.critere) && (
                    <div className="flex items-center gap-3 mt-2 flex-wrap">
                      {c.zone && c.zone !== 'N/A' && (
                        <span className={cn(label, 'text-slate-400 normal-case font-medium')}>📍 {c.zone}</span>
                      )}
                      {c.critere && (
                        <span className={cn(label, 'text-slate-400 normal-case font-medium truncate')}>🔍 {c.critere}</span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// ALL COMMENTAIRES TAB
// ══════════════════════════════════════════════════════════════
function AllCommentaires({ commentaires, search }) {
  const filtered = commentaires.filter(c =>
    !search ||
    c.texte?.toLowerCase().includes(search) ||
    c.auditeur_name?.toLowerCase().includes(search) ||
    c.zone?.toLowerCase().includes(search)
  );

  return (
    <div className={cn(cardLg, 'overflow-hidden')}>
      <div className="px-5 py-4 border-b border-slate-100 dark:border-white/8 flex items-center gap-2">
        <div className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-white/5 flex items-center justify-center">
          <MessageSquare className="w-3 h-3 text-slate-500" />
        </div>
        <span className={cn(label, 'text-slate-700 dark:text-slate-200')}>Tous les commentaires</span>
        <span className={cn(pill, 'bg-slate-100 dark:bg-white/5 text-slate-400 border border-slate-200 dark:border-white/10 ml-auto')}>
          {filtered.length}
        </span>
      </div>
      <div className="divide-y divide-slate-50 dark:divide-white/5 max-h-[600px] overflow-y-auto px-2 py-1">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">Aucun commentaire trouvé.</div>
        ) : (
          filtered.map((c, i) => <CommentCard key={i} c={c} />)
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// PAGE PRINCIPALE
// ══════════════════════════════════════════════════════════════
export const Equipes = () => {
  const { data, loading, error } = useEquipes();
  const [tab,    setTab]    = useState('equipes');
  const [search, setSearch] = useState('');

  // ── Loading ────────────────────────────────────────────────
  if (loading) return (
    <div className="flex items-center justify-center py-40">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-primary" />
        <span className={cn(label, 'text-slate-400')}>Chargement des équipes...</span>
      </div>
    </div>
  );

  // ── Error ──────────────────────────────────────────────────
  if (error) return (
    <div className="flex items-center justify-center py-40">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 bg-rose-500/10 rounded-2xl flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6 text-rose-500" />
        </div>
        <p className="text-sm font-bold text-slate-600 dark:text-slate-400">Erreur : {error}</p>
      </div>
    </div>
  );

  const { managers = [], auditeurs = [], commentaires = [], stats = {} } = data || {};
  const sansManager = auditeurs.filter(a => !a.manager_id || !managers.find(m => m.id === a.manager_id));

  const TABS = [
    { id: 'equipes',      label: 'Équipes',      icon: Users,         count: managers.length     },
    { id: 'commentaires', label: 'Commentaires', icon: MessageSquare, count: commentaires.length },
  ];

  // ── KPIs config ────────────────────────────────────────────
  const kpis = [
    { label: 'Managers',     val: stats.nb_managers      || managers.length,                                   color: 'text-primary',    bg: 'bg-primary/5 border-primary/15'         },
    { label: 'Auditeurs',    val: stats.nb_auditeurs     || auditeurs.length,                                  color: 'text-sky-500',    bg: 'bg-sky-500/5 border-sky-500/15'         },
    { label: 'Actifs',       val: stats.auditeurs_actifs || auditeurs.filter(a => a.is_active).length,         color: 'text-emerald-500', bg: 'bg-emerald-500/5 border-emerald-500/15' },
    { label: 'Commentaires', val: commentaires.length,                                                         color: 'text-amber-500',  bg: 'bg-amber-500/5 border-amber-500/15'     },
  ];

  return (
    <div className="space-y-6 pb-12">

      {/* ══ HEADER ══════════════════════════════════════════════ */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Équipes <span className="text-primary">&amp; Commentaires</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Vue d'ensemble des managers, auditeurs et leurs retours terrain.
          </p>
        </div>

        {/* KPI pills */}
        <div className="flex items-center gap-2 flex-wrap">
          {kpis.map((k, i) => (
            <div key={i} className={cn('rounded-2xl border px-4 py-2.5 flex items-center gap-2', k.bg)}>
              <span className={cn('text-xl font-black', k.color)}>{k.val}</span>
              <span className={cn(label, 'text-slate-500 normal-case font-bold')}>{k.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ══ TABS + SEARCH ═══════════════════════════════════════ */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        {/* Tabs */}
        <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-white/5 p-1 rounded-2xl border border-slate-200 dark:border-white/8">
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all',
                tab === t.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300',
              )}
            >
              <t.icon className="w-3.5 h-3.5" />
              {t.label}
              <span className={cn(
                'text-[8px] font-black px-1.5 py-0.5 rounded-md',
                tab === t.id
                  ? 'bg-primary/10 text-primary'
                  : 'bg-slate-200 dark:bg-white/10 text-slate-400',
              )}>{t.count}</span>
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value.toLowerCase())}
            placeholder={tab === 'equipes' ? 'Rechercher un membre...' : 'Rechercher un commentaire...'}
            className={cn(inputCls, 'pl-8 pr-8')}
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* ══ CONTENU ═════════════════════════════════════════════ */}

      {/* ── ÉQUIPES ── */}
      {tab === 'equipes' && (
        <div className="space-y-0">
          {managers
            .filter(m =>
              !search ||
              m.name.toLowerCase().includes(search) ||
              auditeurs.filter(a => a.manager_id === m.id).some(a => a.name.toLowerCase().includes(search))
            )
            .map(m => (
              <ManagerSection key={m.id} manager={m} auditeurs={auditeurs} commentaires={commentaires} />
            ))
          }

          {/* Auditeurs sans manager */}
          {sansManager.length > 0 && (
            <div className="rounded-3xl border-2 border-dashed border-slate-200 dark:border-white/10 overflow-hidden">
              <div className="p-5 bg-slate-50 dark:bg-white/2">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-white/8 flex items-center justify-center">
                    <User className="w-4 h-4 text-slate-500" />
                  </div>
                  <div>
                    <div className="font-black text-slate-700 dark:text-slate-300 text-sm">Auditeurs non assignés</div>
                    <div className={cn(label, 'text-slate-400 normal-case font-medium')}>
                      {sansManager.length} auditeur{sansManager.length > 1 ? 's' : ''} sans manager
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {sansManager.map(a => (
                    <AuditeurCard key={a.id} a={a} commentaires={commentaires} onClick={() => {}} />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Empty state */}
          {managers.length === 0 && auditeurs.length === 0 && (
            <div className="text-center py-20 text-slate-400">
              <div className="w-16 h-16 bg-slate-100 dark:bg-white/5 rounded-3xl flex items-center justify-center mx-auto mb-4">
                <Users className="w-8 h-8 text-slate-300 dark:text-slate-600" />
              </div>
              <p className="text-sm font-bold">Aucune équipe trouvée.</p>
            </div>
          )}
        </div>
      )}

      {/* ── COMMENTAIRES ── */}
      {tab === 'commentaires' && (
        <AllCommentaires commentaires={commentaires} search={search} />
      )}
    </div>
  );
};

export default Equipes;

