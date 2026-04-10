import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Factory, Layers, Plus, Trash2, X, ChevronRight,
  Activity, AlertTriangle, Terminal,
  ZoomIn, ZoomOut, RotateCcw, Search, Loader2,
  Check, Power, ChevronLeft, Shield, Clock,
  ClipboardCheck, User, Calendar, Hash, TrendingUp,
  AlertCircle, CheckCircle2, Timer,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import api from '../../api';

// ══════════════════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════════════════
interface LastAudit {
  id: number;
  score: number | null;
  statut: string | null;
  type: string | null;
  date: string | null;
  auditeur: string | null;
}

interface Equipement {
  id: number; zoneId: number; ligneId: number | null;
  name: string; identifier: string; type: string; statut: string;
  description: string | null; sshHost: string | null; sshUser: string | null; sshPort: number;
  lastScore: number | null; lastAuditDate: string | null;
  criteresSsh: number; sshExecutes: number; actionsOuvertes: number;
}
interface Ligne {
  id: number; zoneId: number; name: string; code: string;
  statut: string; scoreMoyen: number; nbEquipements: number; missionsActives: number;
  totalAudits: number; actionsOuvertes: number;
  lastAudit: LastAudit | null;
  nextAuditDate: string | null;
  equipements: Equipement[];
}
interface Zone {
  id: number; name: string; code: string; description: string;
  color: string; scoreMoyen: number; totalMissions: number;
  missionsActives: number; nbEquipements: number;
  lignes: Ligne[];
  equipementsSansLigne: Equipement[];
}
interface Stats {
  totalZones: number; totalLignes: number; totalEquipements: number;
  auditsActifs: number; scoreGlobal: number; actionsRetard: number;
}

// ══════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════
const SC = (s: number | null) =>
  s === null ? '#475569' : s >= 85 ? '#10b981' : s >= 70 ? '#f59e0b' : '#ef4444';

const EQUIP_ICONS: Record<string, string> = {
  'Automate': '⚙', 'Capteur': '📡', 'Serveur': '🖥', 'Moteur': '⚡',
  'Pompe': '💧', 'Convoyeur': '📦', 'Compresseur': '🔄', 'Chaudière': '🔥', 'Équipement': '🔲',
};

function statutRing(s: string) {
  if (s === 'OK')          return { border: 'border-emerald-500/50', glow: 'shadow-emerald-500/20', dot: 'bg-emerald-400', pulse: false };
  if (s === 'Warning')     return { border: 'border-amber-500/50',   glow: 'shadow-amber-500/20',   dot: 'bg-amber-400',   pulse: false };
  if (s === 'Error')       return { border: 'border-rose-500/60',    glow: 'shadow-rose-500/30',    dot: 'bg-rose-400',    pulse: true  };
  if (s === 'MAINTENANCE') return { border: 'border-violet-500/50',  glow: 'shadow-violet-500/20',  dot: 'bg-violet-400',  pulse: false };
  return { border: 'border-slate-700', glow: '', dot: 'bg-slate-500', pulse: false };
}

// Badge statut d'audit
const AuditStatutBadge: React.FC<{ statut: string | null }> = ({ statut }) => {
  if (!statut) return null;
  const cfg: Record<string, { icon: React.ReactNode; cls: string; label: string }> = {
    CLOTURE:  { icon: <CheckCircle2 className="w-2.5 h-2.5" />, cls: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400', label: 'Clôturé' },
    EN_COURS: { icon: <Activity className="w-2.5 h-2.5" />,     cls: 'border-amber-500/30 bg-amber-500/10 text-amber-400',       label: 'En cours' },
    PLANIFIE: { icon: <Timer className="w-2.5 h-2.5" />,        cls: 'border-blue-500/30 bg-blue-500/10 text-blue-400',          label: 'Planifié' },
  };
  const c = cfg[statut] || { icon: <AlertCircle className="w-2.5 h-2.5" />, cls: 'border-slate-500/30 bg-slate-500/10 text-slate-400', label: statut };
  return (
    <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[8px] font-bold uppercase tracking-wide', c.cls)}>
      {c.icon}{c.label}
    </span>
  );
};

// ══════════════════════════════════════════════════════════════
// AUDIT INFO BANNER — affiché dans chaque ligne de production
// ══════════════════════════════════════════════════════════════
const AuditInfoBanner: React.FC<{ ligne: Ligne }> = ({ ligne }) => {
  const { lastAudit, nextAuditDate, totalAudits, actionsOuvertes, missionsActives } = ligne;

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 }}
      className="mb-3 grid grid-cols-2 lg:grid-cols-4 gap-2"
    >
      {/* ── Dernier audit ── */}
      <div className="col-span-2 lg:col-span-2 bg-slate-900/80 border border-white/6 rounded-2xl p-3.5 flex gap-3 items-start">
        <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
          <ClipboardCheck className="w-4 h-4 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Dernier audit</span>
            {lastAudit ? (
              <AuditStatutBadge statut={lastAudit.statut} />
            ) : (
              <span className="text-[8px] text-slate-600 italic">Aucun audit effectué</span>
            )}
          </div>

          {lastAudit ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              {/* ID */}
              <div className="flex items-center gap-1.5">
                <Hash className="w-2.5 h-2.5 text-slate-600 shrink-0" />
                <span className="text-[9px] text-slate-500">ID :</span>
                <span className="text-[9px] font-black text-white font-mono">#{lastAudit.id}</span>
              </div>
              {/* Score */}
              <div className="flex items-center gap-1.5">
                <TrendingUp className="w-2.5 h-2.5 text-slate-600 shrink-0" />
                <span className="text-[9px] text-slate-500">Score :</span>
                <span className="text-[9px] font-black font-mono" style={{ color: SC(lastAudit.score) }}>
                  {lastAudit.score !== null ? `${lastAudit.score}%` : '—'}
                </span>
              </div>
              {/* Type */}
              {lastAudit.type && (
                <div className="flex items-center gap-1.5">
                  <ClipboardCheck className="w-2.5 h-2.5 text-slate-600 shrink-0" />
                  <span className="text-[9px] text-slate-500">Type :</span>
                  <span className="text-[9px] font-bold text-slate-300 truncate">{lastAudit.type}</span>
                </div>
              )}
              {/* Date */}
              {lastAudit.date && (
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-2.5 h-2.5 text-slate-600 shrink-0" />
                  <span className="text-[9px] text-slate-500">Date :</span>
                  <span className="text-[9px] font-bold text-slate-300">
                    {new Date(lastAudit.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: '2-digit' })}
                  </span>
                </div>
              )}
              {/* Auditeur */}
              {lastAudit.auditeur && (
                <div className="flex items-center gap-1.5 col-span-2">
                  <User className="w-2.5 h-2.5 text-slate-600 shrink-0" />
                  <span className="text-[9px] text-slate-500">Auditeur :</span>
                  <span className="text-[9px] font-bold text-slate-300 truncate">{lastAudit.auditeur}</span>
                </div>
              )}

              {/* Score bar */}
              {lastAudit.score !== null && (
                <div className="col-span-2 mt-1">
                  <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${lastAudit.score}%` }}
                      transition={{ duration: 1, ease: 'easeOut' }}
                      className="h-full rounded-full"
                      style={{ background: SC(lastAudit.score) }}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-[9px] text-slate-600 italic mt-1">Planifiez le premier audit de cette ligne</p>
          )}
        </div>
      </div>

      {/* ── Compteurs ── */}
      <div className="bg-slate-900/80 border border-white/6 rounded-2xl p-3.5 flex flex-col justify-between">
        <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-2">Statistiques</span>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <ClipboardCheck className="w-3 h-3 text-slate-600" />
              <span className="text-[9px] text-slate-400">Total audits</span>
            </div>
            <span className="text-xs font-black text-white font-mono">{totalAudits}</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Activity className="w-3 h-3 text-amber-500" />
              <span className="text-[9px] text-slate-400">En cours</span>
            </div>
            <span className={cn('text-xs font-black font-mono', missionsActives > 0 ? 'text-amber-400' : 'text-slate-600')}>
              {missionsActives}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="w-3 h-3 text-rose-500" />
              <span className="text-[9px] text-slate-400">Actions NC</span>
            </div>
            <span className={cn('text-xs font-black font-mono', actionsOuvertes > 0 ? 'text-rose-400' : 'text-slate-600')}>
              {actionsOuvertes}
            </span>
          </div>
        </div>
      </div>

      {/* ── Prochain audit ── */}
      <div className={cn(
        'bg-slate-900/80 border rounded-2xl p-3.5 flex flex-col justify-between',
        nextAuditDate ? 'border-blue-500/20' : 'border-white/6'
      )}>
        <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-2">Prochain audit</span>
        {nextAuditDate ? (
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Calendar className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span className="text-xs font-black text-blue-300">
                {new Date(nextAuditDate).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
              </span>
            </div>
            <div className="text-[8px] text-slate-500">
              {new Date(nextAuditDate).toLocaleDateString('fr-FR', { year: 'numeric' })}
            </div>
            {/* Countdown */}
            {(() => {
              const diff = Math.ceil((new Date(nextAuditDate).getTime() - Date.now()) / 86400000);
              return diff >= 0 ? (
                <div className={cn('mt-2 text-[8px] font-black px-2 py-0.5 rounded-lg inline-block',
                  diff <= 3  ? 'bg-rose-500/15 text-rose-400' :
                  diff <= 7  ? 'bg-amber-500/15 text-amber-400' :
                  'bg-blue-500/15 text-blue-400'
                )}>
                  {diff === 0 ? "Aujourd'hui !" : `J-${diff}`}
                </div>
              ) : null;
            })()}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center flex-1 gap-1.5">
            <Timer className="w-5 h-5 text-slate-700" />
            <span className="text-[8px] text-slate-600 italic text-center">Non planifié</span>
          </div>
        )}
      </div>
    </motion.div>
  );
};

// ══════════════════════════════════════════════════════════════
// ZONE CARD
// ══════════════════════════════════════════════════════════════
const ZoneCard: React.FC<{ zone: Zone; idx: number; onSelect: () => void }> = ({ zone, idx, onSelect }) => {
  const allEq    = zone.lignes.flatMap(l => l.equipements).concat(zone.equipementsSansLigne);
  const hasError = allEq.some(e => e.statut === 'Error');

  return (
    <motion.button
      onClick={onSelect}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: idx * 0.07, type: 'spring', stiffness: 200, damping: 22 }}
      whileHover={{ y: -5, scale: 1.015 }}
      whileTap={{ scale: 0.97 }}
      className="relative text-left group overflow-hidden rounded-3xl border-2 border-slate-800 bg-slate-950/80 hover:border-slate-600 transition-all duration-300"
    >
      <div className="absolute top-0 left-0 right-0 h-px opacity-0 group-hover:opacity-100 transition-opacity duration-500"
        style={{ background: `linear-gradient(90deg, transparent, ${zone.color}, transparent)` }} />
      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
        style={{ background: `radial-gradient(ellipse at 30% 0%, ${zone.color}10, transparent 60%)` }} />

      {hasError && (
        <div className="absolute top-4 right-4 z-20">
          <div className="relative w-6 h-6">
            <div className="absolute inset-0 rounded-full bg-rose-500 animate-ping opacity-50" />
            <div className="relative w-6 h-6 rounded-full bg-rose-500 flex items-center justify-center">
              <AlertTriangle className="w-3 h-3 text-white" />
            </div>
          </div>
        </div>
      )}

      <div className="relative z-10 p-6">
        <div className="flex items-start gap-4 mb-5">
          <div className="w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-110"
            style={{ background: `${zone.color}18`, borderColor: `${zone.color}40` }}>
            <Factory className="w-6 h-6" style={{ color: zone.color }} />
          </div>
          <div className="flex-1 min-w-0 pt-0.5">
            <div className="text-xs font-black text-white uppercase tracking-widest truncate">{zone.name}</div>
            {zone.code && <div className="text-[9px] font-mono text-slate-500 mt-0.5">{zone.code}</div>}
            {zone.description && <div className="text-[9px] text-slate-600 mt-1 line-clamp-1">{zone.description}</div>}
          </div>
        </div>

        <div className="mb-4">
          <div className="flex justify-between items-baseline mb-1.5">
            <span className="text-[8px] text-slate-500 uppercase font-bold tracking-widest">Conformité</span>
            <span className="text-base font-black font-mono" style={{ color: SC(zone.scoreMoyen) }}>
              {zone.scoreMoyen > 0 ? `${zone.scoreMoyen}%` : '—'}
            </span>
          </div>
          <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }} animate={{ width: `${zone.scoreMoyen}%` }}
              transition={{ duration: 1.2, delay: idx * 0.1 + 0.4, ease: 'easeOut' }}
              className="h-full rounded-full" style={{ background: SC(zone.scoreMoyen) }}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-4">
          {[
            { v: zone.lignes.length,    l: 'Lignes'  },
            { v: zone.nbEquipements,    l: 'Équip.'  },
            { v: zone.missionsActives,  l: 'Audits', hi: zone.missionsActives > 0 },
          ].map((s, i) => (
            <div key={i} className="text-center bg-black/20 rounded-xl py-2">
              <div className={cn('text-sm font-black font-mono', s.hi ? 'text-primary' : 'text-slate-200')}>{s.v}</div>
              <div className="text-[7px] text-slate-500 font-bold uppercase tracking-wider">{s.l}</div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap mb-4">
          {allEq.slice(0, 10).map((e, i) => {
            const r = statutRing(e.statut);
            return (
              <div key={i} className={cn('w-2.5 h-2.5 rounded-full shadow-sm', r.dot, r.pulse && 'animate-pulse')}
                title={`${e.name} — ${e.statut}`} />
            );
          })}
          {allEq.length > 10 && <span className="text-[8px] text-slate-600 font-mono">+{allEq.length - 10}</span>}
          {allEq.length === 0 && <span className="text-[8px] text-slate-600 italic">Vide</span>}
        </div>

        <div className="flex items-center justify-end gap-1.5 text-[9px] text-slate-600 group-hover:text-primary transition-colors font-bold uppercase tracking-widest">
          Ouvrir <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
        </div>
      </div>
    </motion.button>
  );
};

// ══════════════════════════════════════════════════════════════
// LIGNE RAIL — avec AuditInfoBanner
// ══════════════════════════════════════════════════════════════
const LigneRail: React.FC<{
  ligne: Ligne; idx: number;
  onSelect: () => void; onAddEq: () => void;
}> = ({ ligne, idx, onSelect, onAddEq }) => {
  const r = statutRing(ligne.statut);

  return (
    <motion.div
      initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }}
      transition={{ delay: idx * 0.08, type: 'spring', stiffness: 220, damping: 24 }}
    >
      {/* Header ligne */}
      <div className="flex items-center justify-between mb-3 px-1 flex-wrap gap-2">
        <div className="flex items-center gap-3 flex-wrap">
          <div className={cn('w-2.5 h-2.5 rounded-full shadow-md shrink-0', r.dot, r.pulse && 'animate-pulse')} />
          <span className="text-xs font-black text-white uppercase tracking-wider">{ligne.name}</span>
          {ligne.code && (
            <span className="text-[8px] font-mono text-slate-600 bg-slate-900 px-2 py-0.5 rounded-full border border-white/5">{ligne.code}</span>
          )}
          <span className={cn('text-[8px] font-bold uppercase px-2 py-0.5 rounded-full border',
            ligne.statut === 'ACTIVE'      ? 'border-emerald-500/20 bg-emerald-500/8 text-emerald-400'
            : ligne.statut === 'MAINTENANCE' ? 'border-violet-500/20 bg-violet-500/8 text-violet-400'
            : 'border-amber-500/20 bg-amber-500/8 text-amber-400')}>
            {ligne.statut}
          </span>
          {ligne.scoreMoyen > 0 && (
            <span className="text-xs font-black font-mono" style={{ color: SC(ligne.scoreMoyen) }}>{ligne.scoreMoyen}%</span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button onClick={onSelect}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white/3 border border-white/8 text-slate-400 hover:text-white hover:border-primary/40 rounded-xl text-[9px] font-bold uppercase transition-all">
            <Layers className="w-3 h-3" />Détails
          </button>
          <button onClick={e => { e.stopPropagation(); onAddEq(); }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/8 border border-primary/20 text-primary rounded-xl text-[9px] font-bold uppercase hover:bg-primary/15 transition-all">
            <Plus className="w-3 h-3" />Équip.
          </button>
        </div>
      </div>

      {/* ══ AUDIT INFO BANNER ══ */}
      <AuditInfoBanner ligne={ligne} />

      {/* Rail équipements */}
      <div className="relative bg-slate-900/60 border border-white/5 rounded-2xl p-6 overflow-hidden">
        {/* Flux animé */}
        <div className="absolute left-0 right-0 pointer-events-none"
          style={{ top: '50%', height: '2px', background: 'linear-gradient(90deg,transparent,#1e293b 10%,#1e293b 90%,transparent)' }}>
          <motion.div className="absolute top-0 bottom-0 w-24 rounded-full"
            style={{ background: 'linear-gradient(90deg,transparent,rgba(16,185,129,0.4),transparent)' }}
            animate={{ left: ['-20%', '120%'] }}
            transition={{ repeat: Infinity, duration: 4, ease: 'linear', repeatDelay: 1 }} />
        </div>

        {/* Nœuds entrée/sortie */}
        <div className="absolute left-4 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-800 border-2 border-orange-500/60 flex items-center justify-center z-10">
          <Power className="w-3 h-3 text-orange-400" />
        </div>
        <div className="absolute right-4 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-800 border-2 border-primary/60 flex items-center justify-center z-10">
          <Check className="w-3 h-3 text-primary" />
        </div>

        {/* Équipements */}
        <div className="relative z-10 flex items-center justify-center gap-6 py-2 px-10 flex-wrap min-h-[80px]">
          {ligne.equipements.length === 0 ? (
            <button onClick={onAddEq}
              className="flex flex-col items-center gap-2 text-slate-600 hover:text-slate-400 transition-all">
              <div className="w-16 h-16 rounded-2xl border-2 border-dashed border-slate-700 hover:border-primary/40 flex items-center justify-center transition-all">
                <Plus className="w-5 h-5" />
              </div>
              <span className="text-[8px] font-bold uppercase">Ajouter</span>
            </button>
          ) : (
            ligne.equipements.map((eq, i) => {
              const r2 = statutRing(eq.statut);
              return (
                <motion.div key={eq.id}
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06 }}
                  className="flex flex-col items-center gap-2 group/eq">
                  <div className="w-px h-4 bg-gradient-to-b from-slate-700 to-slate-800" />
                  <div className={cn(
                    'relative w-16 h-16 rounded-2xl border-2 flex items-center justify-center transition-all duration-300 shadow-lg cursor-default',
                    r2.glow, r2.border,
                    eq.statut === 'OK'          ? 'bg-emerald-500/5 hover:bg-emerald-500/10'
                    : eq.statut === 'Warning'   ? 'bg-amber-500/5 hover:bg-amber-500/10'
                    : eq.statut === 'Error'     ? 'bg-rose-500/5 hover:bg-rose-500/10'
                    : 'bg-white/3 hover:bg-white/5',
                    'group-hover/eq:scale-110',
                  )}>
                    <span className="text-2xl leading-none">{EQUIP_ICONS[eq.type] || '🔲'}</span>
                    <div className={cn('absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full border-2 border-slate-900 shadow', r2.dot, r2.pulse && 'animate-pulse')} />
                    {eq.sshHost && (
                      <div className="absolute -bottom-1.5 -right-1.5 w-4 h-4 rounded-full bg-violet-500 border-2 border-slate-900 flex items-center justify-center">
                        <Terminal className="w-2 h-2 text-white" />
                      </div>
                    )}
                    {eq.actionsOuvertes > 0 && (
                      <div className="absolute -bottom-1.5 -left-1.5 w-4 h-4 rounded-full bg-amber-500 border-2 border-slate-900 flex items-center justify-center">
                        <span className="text-[7px] font-black text-white">{eq.actionsOuvertes}</span>
                      </div>
                    )}
                  </div>
                  <div className="text-center">
                    <div className="text-[8px] font-bold text-slate-300 uppercase tracking-wide max-w-[72px] truncate">{eq.name}</div>
                    <div className="text-[7px] text-slate-600">{eq.type}</div>
                    {eq.lastScore !== null && (
                      <div className="text-[8px] font-black font-mono" style={{ color: SC(eq.lastScore) }}>{eq.lastScore}%</div>
                    )}
                  </div>
                </motion.div>
              );
            })
          )}
        </div>
      </div>
    </motion.div>
  );
};

// ══════════════════════════════════════════════════════════════
// SIDE PANEL
// ══════════════════════════════════════════════════════════════
const SidePanel: React.FC<{
  zone: Zone; onClose: () => void;
  onDelete: (type: string, id: number) => void;
  onAddLigne: () => void;
  onAddEquipement: (ligneId: number) => void;
}> = ({ zone, onClose, onDelete, onAddLigne, onAddEquipement }) => {
  const [selLigne, setSelLigne] = useState<Ligne | null>(null);
  const allEq    = zone.lignes.flatMap(l => l.equipements);
  const erreurs  = allEq.filter(e => e.statut === 'Error').length;
  const warnings = allEq.filter(e => e.statut === 'Warning').length;

  useEffect(() => { setSelLigne(null); }, [zone.id]);

  return (
    <motion.div
      key={zone.id}
      initial={{ x: 380, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 380, opacity: 0 }}
      transition={{ type: 'spring', damping: 28, stiffness: 260 }}
      className="w-[360px] shrink-0 flex flex-col bg-slate-950/98 border-l border-white/5 overflow-hidden"
    >
      {/* Header */}
      <div className="p-5 border-b border-white/5 shrink-0"
        style={{ background: `linear-gradient(135deg,${zone.color}12,transparent)` }}>
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
            style={{ background: `${zone.color}20`, borderColor: `${zone.color}40` }}>
            {selLigne ? <Layers className="w-5 h-5" style={{ color: zone.color }} /> : <Factory className="w-5 h-5" style={{ color: zone.color }} />}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              {selLigne && (
                <button onClick={() => setSelLigne(null)} className="text-slate-500 hover:text-slate-300 transition-all shrink-0">
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              )}
              <h3 className="text-sm font-black text-white truncate uppercase tracking-wide">
                {selLigne?.name || zone.name}
              </h3>
            </div>
            <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest mt-0.5">
              {selLigne ? `Ligne · ${zone.name}` : `Zone · ${zone.lignes.length} ligne(s)`}
            </p>
          </div>
          <button onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:text-white hover:bg-white/5 transition-all shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Contenu scrollable */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">

        {/* ── Vue ligne ── */}
        {selLigne && (
          <>
            <div className="grid grid-cols-3 gap-2">
              {[
                { l: 'Équipements', v: selLigne.nbEquipements, color: 'text-slate-200' },
                { l: 'Score',       v: selLigne.scoreMoyen > 0 ? `${selLigne.scoreMoyen}%` : '—', hex: SC(selLigne.scoreMoyen) },
                { l: 'Statut',      v: selLigne.statut, color: selLigne.statut === 'ACTIVE' ? 'text-emerald-400' : 'text-amber-400' },
              ].map((k, i) => (
                <div key={i} className="bg-white/3 border border-white/5 rounded-xl p-3 text-center">
                  <div className={cn('text-sm font-black', k.color || '')} style={k.hex ? { color: k.hex } : {}}>{k.v}</div>
                  <div className="text-[7px] text-slate-500 font-bold uppercase mt-0.5">{k.l}</div>
                </div>
              ))}
            </div>

            {/* Audit info dans le panel aussi */}
            {selLigne.lastAudit && (
              <div className="bg-white/3 border border-white/5 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2 mb-2">
                  <ClipboardCheck className="w-3.5 h-3.5 text-primary" />
                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Dernier audit</span>
                  <AuditStatutBadge statut={selLigne.lastAudit.statut} />
                </div>
                {[
                  { icon: <Hash className="w-3 h-3" />, l: 'ID', v: `#${selLigne.lastAudit.id}` },
                  { icon: <TrendingUp className="w-3 h-3" />, l: 'Score', v: selLigne.lastAudit.score !== null ? `${selLigne.lastAudit.score}%` : '—', hex: SC(selLigne.lastAudit.score) },
                  { icon: <ClipboardCheck className="w-3 h-3" />, l: 'Type', v: selLigne.lastAudit.type || '—' },
                  { icon: <Calendar className="w-3 h-3" />, l: 'Date', v: selLigne.lastAudit.date ? new Date(selLigne.lastAudit.date).toLocaleDateString('fr-FR') : '—' },
                  { icon: <User className="w-3 h-3" />, l: 'Auditeur', v: selLigne.lastAudit.auditeur || '—' },
                ].map((row, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="text-slate-600">{row.icon}</span>
                    <span className="text-[9px] text-slate-500 w-14 shrink-0">{row.l}</span>
                    <span className="text-[9px] font-bold truncate" style={row.hex ? { color: row.hex } : { color: '#cbd5e1' }}>{row.v}</span>
                  </div>
                ))}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[9px] text-slate-500 uppercase font-bold">Équipements ({selLigne.equipements.length})</span>
                <button onClick={() => onAddEquipement(selLigne.id)}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-primary/10 border border-primary/20 text-primary rounded-lg text-[9px] font-bold hover:bg-primary/20 transition-all">
                  <Plus className="w-2.5 h-2.5" />Ajouter
                </button>
              </div>
              <div className="space-y-1.5">
                {selLigne.equipements.map(eq => {
                  const r = statutRing(eq.statut);
                  return (
                    <div key={eq.id} className="flex items-center gap-3 p-3 bg-white/3 border border-white/5 rounded-xl hover:bg-white/5 transition-all">
                      <div className={cn('w-2.5 h-2.5 rounded-full shrink-0', r.dot, r.pulse && 'animate-pulse')} />
                      <span className="text-lg leading-none">{EQUIP_ICONS[eq.type] || '🔲'}</span>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold text-white truncate">{eq.name}</div>
                        <div className="text-[8px] text-slate-500">
                          {eq.type}
                          {eq.sshHost ? ' · SSH' : ''}
                          {eq.actionsOuvertes > 0 ? ` · ⚠ ${eq.actionsOuvertes} action(s)` : ''}
                        </div>
                      </div>
                      {eq.lastScore !== null && (
                        <span className="text-xs font-black shrink-0" style={{ color: SC(eq.lastScore) }}>{eq.lastScore}%</span>
                      )}
                    </div>
                  );
                })}
                {selLigne.equipements.length === 0 && (
                  <p className="text-[10px] text-slate-600 italic text-center py-4">Aucun équipement</p>
                )}
              </div>
            </div>

            <button onClick={() => onDelete('ligne', selLigne.id)}
              className="w-full py-2.5 border border-rose-500/20 text-rose-400 rounded-xl text-xs font-bold hover:bg-rose-500/8 transition-all flex items-center justify-center gap-2">
              <Trash2 className="w-3.5 h-3.5" />Supprimer la ligne
            </button>
          </>
        )}

        {/* ── Vue zone ── */}
        {!selLigne && (
          <>
            <div className="grid grid-cols-2 gap-2">
              {[
                { l: 'Conformité',     v: zone.scoreMoyen > 0 ? `${zone.scoreMoyen}%` : '—', hex: SC(zone.scoreMoyen), icon: <Shield className="w-4 h-4" /> },
                { l: 'Audits actifs',  v: zone.missionsActives, color: 'text-primary',   icon: <Activity className="w-4 h-4" /> },
                { l: 'Erreurs',        v: erreurs,  color: erreurs > 0  ? 'text-rose-400'  : 'text-slate-500', icon: <AlertTriangle className="w-4 h-4" /> },
                { l: 'Avertissements', v: warnings, color: warnings > 0 ? 'text-amber-400' : 'text-slate-500', icon: <Clock className="w-4 h-4" /> },
              ].map((k, i) => (
                <div key={i} className="flex items-center gap-3 p-3.5 bg-white/3 border border-white/5 rounded-2xl">
                  <div className={cn('p-1.5 bg-white/5 rounded-lg shrink-0', k.color || '')} style={k.hex ? { color: k.hex } : {}}>
                    {k.icon}
                  </div>
                  <div>
                    <div className={cn('text-lg font-black leading-none', k.color || '')} style={k.hex ? { color: k.hex } : {}}>{k.v}</div>
                    <div className="text-[8px] text-slate-500 font-bold uppercase mt-0.5">{k.l}</div>
                  </div>
                </div>
              ))}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[9px] text-slate-500 uppercase font-bold">Lignes ({zone.lignes.length})</span>
                <button onClick={onAddLigne}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-primary/10 border border-primary/20 text-primary rounded-lg text-[9px] font-bold hover:bg-primary/20 transition-all">
                  <Plus className="w-2.5 h-2.5" />Ajouter
                </button>
              </div>
              <div className="space-y-1.5">
                {zone.lignes.map(l => {
                  const r = statutRing(l.statut);
                  return (
                    <motion.button key={l.id} onClick={() => setSelLigne(l)} whileHover={{ x: 3 }}
                      className="w-full flex items-center gap-3 p-3 bg-white/3 border border-white/5 rounded-xl hover:border-white/15 hover:bg-white/5 transition-all text-left">
                      <div className={cn('w-2.5 h-2.5 rounded-full shrink-0', r.dot)} />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold text-white truncate">{l.name}</div>
                        <div className="text-[8px] text-slate-500">
                          {l.nbEquipements} équip. · {l.statut}
                          {l.lastAudit ? ` · #${l.lastAudit.id}` : ''}
                        </div>
                      </div>
                      <span className="text-xs font-black shrink-0" style={{ color: SC(l.scoreMoyen) }}>
                        {l.scoreMoyen > 0 ? `${l.scoreMoyen}%` : '—'}
                      </span>
                      <ChevronRight className="w-3 h-3 text-slate-600 shrink-0" />
                    </motion.button>
                  );
                })}
                {zone.lignes.length === 0 && (
                  <p className="text-[10px] text-slate-600 italic text-center py-4">Aucune ligne</p>
                )}
              </div>
            </div>

            {zone.equipementsSansLigne.length > 0 && (
              <div>
                <span className="text-[9px] text-slate-500 uppercase font-bold block mb-2">
                  Équipements directs ({zone.equipementsSansLigne.length})
                </span>
                <div className="space-y-1.5">
                  {zone.equipementsSansLigne.map(eq => {
                    const r = statutRing(eq.statut);
                    return (
                      <div key={eq.id} className="flex items-center gap-3 p-3 bg-white/3 border border-white/5 rounded-xl">
                        <div className={cn('w-2.5 h-2.5 rounded-full shrink-0', r.dot)} />
                        <span className="text-base leading-none">{EQUIP_ICONS[eq.type] || '🔲'}</span>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold text-white truncate">{eq.name}</div>
                          <div className="text-[8px] text-slate-500">{eq.type}</div>
                        </div>
                        {eq.lastScore !== null && (
                          <span className="text-xs font-black shrink-0" style={{ color: SC(eq.lastScore) }}>{eq.lastScore}%</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <button onClick={() => onDelete('zone', zone.id)}
              className="w-full py-2.5 border border-rose-500/20 text-rose-400 rounded-xl text-xs font-bold hover:bg-rose-500/8 transition-all flex items-center justify-center gap-2">
              <Trash2 className="w-3.5 h-3.5" />Supprimer la zone
            </button>
          </>
        )}
      </div>
    </motion.div>
  );
};

// ══════════════════════════════════════════════════════════════
// MODAL CRÉATION (inchangée)
// ══════════════════════════════════════════════════════════════
const ModalCreate: React.FC<{
  type: 'zone' | 'ligne' | 'equipement';
  zoneId?: number; ligneId?: number;
  onSave: (d: any) => void; onClose: () => void;
}> = ({ type, zoneId, ligneId, onSave, onClose }) => {
  const [f, setF] = useState<any>(
    type === 'zone'       ? { name: '', code: '', description: '', color: '#10b981' }
    : type === 'ligne'    ? { zone_id: zoneId, name: '', code: '', statut: 'ACTIVE' }
    : { zone_id: zoneId, ligne_id: ligneId || null, name: '', identifier: '', type: 'Équipement', ssh_host: '', ssh_user: '', ssh_port: '22' }
  );
  const [sshOpen, setSshOpen] = useState(false);
  const COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ef4444', '#06b6d4'];

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <motion.div
        initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.94, opacity: 0 }}
        className="w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl shadow-2xl p-7"
      >
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-sm font-black text-white flex items-center gap-2 uppercase tracking-wider">
            <Plus className="w-4 h-4 text-primary" />
            {type === 'zone' ? 'Nouvelle zone' : type === 'ligne' ? 'Nouvelle ligne' : 'Nouvel équipement'}
          </h3>
          <button onClick={onClose} className="p-2 rounded-xl text-slate-500 hover:text-white hover:bg-white/5 transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <input value={f.name} onChange={e => setF((p: any) => ({ ...p, name: e.target.value }))}
            placeholder="Nom *"
            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-sm text-white outline-none focus:border-primary placeholder:text-slate-600 transition-colors" />
          <input value={f.code || ''} onChange={e => setF((p: any) => ({ ...p, code: e.target.value }))}
            placeholder="Code (ex: Z-AVS)"
            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-sm text-white outline-none focus:border-primary placeholder:text-slate-600 transition-colors" />

          {type === 'zone' && (
            <>
              <textarea value={f.description} onChange={e => setF((p: any) => ({ ...p, description: e.target.value }))}
                placeholder="Description..." rows={2}
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-sm text-white outline-none focus:border-primary placeholder:text-slate-600 resize-none transition-colors" />
              <div className="flex items-center gap-3 px-1">
                <span className="text-xs text-slate-400 font-bold">Couleur :</span>
                {COLORS.map(c => (
                  <button key={c} onClick={() => setF((p: any) => ({ ...p, color: c }))}
                    className={cn('w-7 h-7 rounded-full border-2 transition-all', f.color === c ? 'border-white scale-125' : 'border-transparent hover:scale-110')}
                    style={{ background: c }} />
                ))}
              </div>
            </>
          )}

          {type === 'ligne' && (
            <select value={f.statut} onChange={e => setF((p: any) => ({ ...p, statut: e.target.value }))}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-sm text-white outline-none focus:border-primary transition-colors">
              <option value="ACTIVE">Active</option>
              <option value="ARRET">À l'arrêt</option>
              <option value="MAINTENANCE">Maintenance</option>
            </select>
          )}

          {type === 'equipement' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <input value={f.identifier || ''} onChange={e => setF((p: any) => ({ ...p, identifier: e.target.value }))}
                  placeholder="Identifiant"
                  className="px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-primary placeholder:text-slate-600 transition-colors" />
                <select value={f.type} onChange={e => setF((p: any) => ({ ...p, type: e.target.value }))}
                  className="px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-primary transition-colors">
                  {['Équipement', 'Automate', 'Capteur', 'Moteur', 'Pompe', 'Convoyeur', 'Serveur', 'Compresseur', 'Chaudière'].map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <button onClick={() => setSshOpen(v => !v)}
                className="text-[10px] text-violet-400 font-bold flex items-center gap-1.5 hover:text-violet-300 transition-all">
                <Terminal className="w-3 h-3" />{sshOpen ? '▲ Masquer SSH' : '▼ Configurer SSH'}
              </button>
              <AnimatePresence>
                {sshOpen && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden">
                    <div className="space-y-2 p-4 bg-violet-500/5 border border-violet-500/15 rounded-2xl">
                      <input value={f.ssh_host || ''} onChange={e => setF((p: any) => ({ ...p, ssh_host: e.target.value }))}
                        placeholder="Host (192.168.x.x)"
                        className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white font-mono outline-none focus:border-violet-400 placeholder:text-slate-600 transition-colors" />
                      <div className="grid grid-cols-2 gap-2">
                        <input value={f.ssh_user || ''} onChange={e => setF((p: any) => ({ ...p, ssh_user: e.target.value }))}
                          placeholder="Utilisateur"
                          className="px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white font-mono outline-none focus:border-violet-400 placeholder:text-slate-600 transition-colors" />
                        <input value={f.ssh_port || '22'} onChange={e => setF((p: any) => ({ ...p, ssh_port: e.target.value }))}
                          placeholder="Port"
                          className="px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white font-mono outline-none focus:border-violet-400 placeholder:text-slate-600 transition-colors" />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}
        </div>

        <div className="flex gap-3 mt-6">
          <button onClick={onClose}
            className="flex-1 py-3 border border-white/10 text-slate-400 rounded-2xl text-sm font-bold hover:bg-white/5 transition-all">
            Annuler
          </button>
          <button onClick={() => onSave(f)} disabled={!f.name?.trim()}
            className="flex-1 py-3 bg-primary text-slate-950 rounded-2xl text-sm font-black hover:bg-primary/90 transition-all disabled:opacity-40 flex items-center justify-center gap-2">
            <Check className="w-4 h-4" />Créer
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// COMPOSANT PRINCIPAL (inchangé sauf types)
// ══════════════════════════════════════════════════════════════
type View = 'factory' | 'zone';

export const Cartographie: React.FC = () => {
  const [rawData,    setRawData]    = useState<{ zones: Zone[]; stats: Stats } | null>(null);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState<string | null>(null);
  const [view,       setView]       = useState<View>('factory');
  const [selZone,    setSelZone]    = useState<Zone | null>(null);
  const [zoom,       setZoom]       = useState(1);
  const [search,     setSearch]     = useState('');
  const [modal,      setModal]      = useState<{ type: 'zone' | 'ligne' | 'equipement'; ligneId?: number } | null>(null);
  const [saving,     setSaving]     = useState(false);
  const [panelOpen,  setPanelOpen]  = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const { data } = await api.get('/cartographie');
      setRawData(data);
    } catch (e: any) {
      setError(e.response?.data?.message || e.message || 'Impossible de charger la cartographie.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async (formData: any) => {
    if (!modal) return;
    setSaving(true);
    try {
      const ep = modal.type === 'zone' ? 'zones' : modal.type === 'ligne' ? 'lignes' : 'equipements';
      await api.post(`/cartographie/${ep}`, formData);
      await load(); setModal(null);
    } catch (e: any) { alert(e.response?.data?.message || 'Erreur lors de la création.'); }
    finally { setSaving(false); }
  };

  const handleDelete = async (type: string, id: number) => {
    if (!confirm('Supprimer cet élément ?')) return;
    try {
      const ep = type === 'zone' ? 'zones' : type === 'ligne' ? 'lignes' : 'equipements';
      await api.delete(`/cartographie/${ep}/${id}`);
      if (type === 'zone') { setSelZone(null); setView('factory'); setPanelOpen(false); }
      await load();
    } catch (e: any) { alert(e.response?.data?.message || 'Erreur lors de la suppression.'); }
  };

  const goToZone    = (zone: Zone) => { setSelZone(zone); setView('zone'); setPanelOpen(true); };
  const backToFactory = () => { setView('factory'); setSelZone(null); setPanelOpen(false); };

  if (loading) return (
    <div className="h-[calc(100vh-140px)] flex items-center justify-center bg-[#020617] rounded-[40px] border border-white/5">
      <div className="text-center space-y-4">
        <Activity className="w-8 h-8 text-primary animate-pulse mx-auto" />
        <p className="text-xs text-slate-500 font-mono uppercase tracking-[0.3em]">Chargement cartographie...</p>
      </div>
    </div>
  );

  if (error) return (
    <div className="h-[calc(100vh-140px)] flex items-center justify-center bg-[#020617] rounded-[40px] border border-white/5">
      <div className="text-center space-y-4">
        <AlertTriangle className="w-8 h-8 text-rose-400 mx-auto" />
        <p className="text-sm text-slate-400">{error}</p>
        <button onClick={load} className="px-5 py-2.5 bg-primary/10 border border-primary/25 text-primary rounded-xl text-xs font-bold hover:bg-primary/20 transition-all">Réessayer</button>
      </div>
    </div>
  );

  const zones    = rawData?.zones || [];
  const stats    = rawData?.stats;
  const filtered = zones.filter(z => !search || z.name.toLowerCase().includes(search.toLowerCase()) || z.code?.toLowerCase().includes(search.toLowerCase()));
  const currentZone = selZone ? zones.find(z => z.id === selZone.id) || null : null;

  return (
    <div className="relative h-[calc(100vh-140px)] w-full bg-[#020617] overflow-hidden rounded-[40px] border border-white/5 flex flex-col">
      <div className="absolute inset-0 pointer-events-none"
        style={{ opacity: 0.025, backgroundImage: 'linear-gradient(#334155 1px,transparent 1px),linear-gradient(90deg,#334155 1px,transparent 1px)', backgroundSize: '48px 48px' }} />

      {/* TOP BAR */}
      <div className="relative z-50 flex items-center justify-between px-6 py-4 bg-slate-950/85 backdrop-blur-xl border-b border-white/5 shrink-0 gap-4 flex-wrap">
        <div className="flex items-center gap-2 bg-black/40 border border-white/8 rounded-2xl px-4 py-2">
          <button onClick={backToFactory}
            className={cn('flex items-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all px-2.5 py-1.5 rounded-xl',
              view === 'factory' ? 'bg-primary/15 text-primary' : 'text-slate-500 hover:text-white hover:bg-white/5')}>
            <Factory className="w-3.5 h-3.5" />Usine
          </button>
          {currentZone && (
            <>
              <ChevronRight className="w-3 h-3 text-slate-700" />
              <span className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white px-2.5 py-1.5 bg-white/5 rounded-xl">
                <Layers className="w-3.5 h-3.5 text-primary" />{currentZone.name}
              </span>
            </>
          )}
        </div>

        <div className="hidden lg:flex items-center gap-1 bg-black/30 border border-white/5 rounded-2xl px-4 py-2">
          {[
            { l: 'Zones',   v: stats?.totalZones       || 0, color: 'text-slate-200' },
            { l: 'Lignes',  v: stats?.totalLignes      || 0, color: 'text-slate-200' },
            { l: 'Équip.',  v: stats?.totalEquipements || 0, color: 'text-slate-200' },
            { l: 'Score',   v: `${stats?.scoreGlobal   || 0}%`, hex: SC(stats?.scoreGlobal || 0) },
            { l: 'Retards', v: stats?.actionsRetard    || 0, color: (stats?.actionsRetard || 0) > 0 ? 'text-rose-400' : 'text-slate-500' },
          ].map((s, i) => (
            <React.Fragment key={i}>
              {i > 0 && <div className="w-px h-5 bg-white/5 mx-2" />}
              <div className="text-center px-2">
                <div className={cn('text-sm font-black leading-none', s.color || '')} style={(s as any).hex ? { color: (s as any).hex } : {}}>{s.v}</div>
                <div className="text-[7px] text-slate-500 font-bold uppercase mt-0.5">{s.l}</div>
              </div>
            </React.Fragment>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Zone..."
              className="pl-9 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white outline-none focus:border-primary w-36 placeholder:text-slate-600 transition-colors" />
          </div>
          <div className="flex bg-white/5 border border-white/10 rounded-xl overflow-hidden">
            <button onClick={() => setZoom(v => Math.max(0.5, v - 0.15))} className="p-2 hover:bg-white/10 text-slate-400 hover:text-white border-r border-white/10 transition-all"><ZoomOut className="w-3.5 h-3.5" /></button>
            <span className="px-3 text-xs font-mono text-slate-400 flex items-center min-w-[44px] justify-center">{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom(v => Math.min(2, v + 0.15))} className="p-2 hover:bg-white/10 text-slate-400 hover:text-white border-l border-white/10 transition-all"><ZoomIn className="w-3.5 h-3.5" /></button>
            <button onClick={() => setZoom(1)} className="p-2 hover:bg-white/10 text-slate-400 hover:text-white border-l border-white/10 transition-all"><RotateCcw className="w-3 h-3" /></button>
          </div>
          <button onClick={() => setModal({ type: 'zone' })}
            className="flex items-center gap-2 px-4 py-2 bg-primary/12 border border-primary/25 text-primary rounded-xl text-xs font-black uppercase hover:bg-primary hover:text-slate-950 transition-all">
            <Plus className="w-3.5 h-3.5" />Nouvelle zone
          </button>
        </div>
      </div>

      {/* CORPS */}
      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 overflow-auto">
          <motion.div animate={{ scale: zoom }} transition={{ type: 'spring', stiffness: 200, damping: 25 }} className="origin-top-left">
            <AnimatePresence mode="wait">

              {/* VUE USINE */}
              {view === 'factory' && (
                <motion.div key="factory"
                  initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
                  transition={{ duration: 0.3 }} className="p-8 pb-16">
                  <div className="flex items-center gap-4 mb-8">
                    <div className="w-10 h-10 rounded-2xl bg-primary/12 border border-primary/25 flex items-center justify-center">
                      <Factory className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h2 className="text-lg font-black text-white uppercase tracking-widest">Vue Usine</h2>
                      <p className="text-[9px] text-slate-500 font-bold uppercase">
                        {zones.length} zone{zones.length !== 1 ? 's' : ''} · {stats?.totalEquipements || 0} équipements
                      </p>
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                      <span className="text-[9px] text-primary font-bold uppercase tracking-widest">Monitoring actif</span>
                    </div>
                  </div>
                  <div className="grid gap-5" style={{ gridTemplateColumns: `repeat(${Math.min(filtered.length + 1, 3)}, minmax(260px, 310px))` }}>
                    {filtered.map((z, i) => <ZoneCard key={z.id} zone={z} idx={i} onSelect={() => goToZone(z)} />)}
                    <motion.button onClick={() => setModal({ type: 'zone' })}
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: filtered.length * 0.07 }}
                      whileHover={{ scale: 1.015, y: -4 }} whileTap={{ scale: 0.97 }}
                      className="min-h-[280px] rounded-3xl border-2 border-dashed border-slate-800 hover:border-primary/30 hover:bg-primary/3 flex flex-col items-center justify-center gap-4 text-slate-600 hover:text-primary transition-all">
                      <div className="w-12 h-12 rounded-2xl border-2 border-dashed border-current flex items-center justify-center">
                        <Plus className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-black uppercase tracking-widest">Nouvelle zone</span>
                    </motion.button>
                  </div>
                  {filtered.length === 0 && (
                    <div className="text-center py-20 text-slate-600">
                      <Factory className="w-10 h-10 mx-auto mb-4 opacity-20" />
                      <p className="text-sm font-bold uppercase tracking-widest">{search ? 'Aucune zone trouvée' : 'Aucune zone créée'}</p>
                    </div>
                  )}
                  <div className="flex items-center gap-6 mt-8 flex-wrap">
                    {[
                      { c: 'bg-emerald-400', l: 'OK' }, { c: 'bg-amber-400', l: 'Avertissement' },
                      { c: 'bg-rose-400 animate-pulse', l: 'Erreur' }, { c: 'bg-violet-400', l: 'Maintenance' },
                    ].map((leg, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <div className={cn('w-2.5 h-2.5 rounded-full', leg.c)} />
                        <span className="text-[9px] text-slate-500 font-bold uppercase tracking-widest">{leg.l}</span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* VUE ZONE */}
              {view === 'zone' && currentZone && (
                <motion.div key={`zone-${currentZone.id}`}
                  initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }}
                  transition={{ duration: 0.3 }} className="p-8 pb-16">
                  <div className="flex items-center gap-4 mb-8 flex-wrap">
                    <button onClick={backToFactory}
                      className="p-2.5 bg-white/5 border border-white/10 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-all">
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div className="w-10 h-10 rounded-2xl border flex items-center justify-center"
                      style={{ background: `${currentZone.color}20`, borderColor: `${currentZone.color}40` }}>
                      <Factory className="w-5 h-5" style={{ color: currentZone.color }} />
                    </div>
                    <div>
                      <h2 className="text-lg font-black text-white uppercase tracking-widest">{currentZone.name}</h2>
                      <p className="text-[9px] text-slate-500 font-bold uppercase">
                        {currentZone.lignes.length} ligne{currentZone.lignes.length !== 1 ? 's' : ''} · {currentZone.nbEquipements} équipements
                      </p>
                    </div>
                    {currentZone.scoreMoyen > 0 && (
                      <div className="ml-auto px-4 py-2 rounded-2xl border"
                        style={{ background: `${SC(currentZone.scoreMoyen)}15`, borderColor: `${SC(currentZone.scoreMoyen)}35` }}>
                        <span className="text-xl font-black font-mono" style={{ color: SC(currentZone.scoreMoyen) }}>{currentZone.scoreMoyen}%</span>
                        <div className="text-[8px] text-slate-500 font-bold uppercase text-center">conformité</div>
                      </div>
                    )}
                    <button onClick={() => setModal({ type: 'ligne' })}
                      className="flex items-center gap-2 px-4 py-2 bg-primary/10 border border-primary/25 text-primary rounded-xl text-xs font-bold hover:bg-primary/20 transition-all">
                      <Plus className="w-3.5 h-3.5" />Nouvelle ligne
                    </button>
                  </div>

                  <div className="space-y-10">
                    {currentZone.lignes.length === 0 && (
                      <div className="text-center py-20 text-slate-600">
                        <Layers className="w-10 h-10 mx-auto mb-4 opacity-20" />
                        <p className="text-sm font-bold uppercase tracking-widest">Aucune ligne de production</p>
                        <button onClick={() => setModal({ type: 'ligne' })}
                          className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-primary/10 border border-primary/25 text-primary rounded-xl text-xs font-bold hover:bg-primary/20 transition-all">
                          <Plus className="w-3.5 h-3.5" />Créer une ligne
                        </button>
                      </div>
                    )}
                    {currentZone.lignes.map((l, i) => (
                      <LigneRail key={l.id} ligne={l} idx={i}
                        onSelect={() => setPanelOpen(true)}
                        onAddEq={() => setModal({ type: 'equipement', ligneId: l.id })} />
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>

        {/* SIDE PANEL */}
        <AnimatePresence>
          {panelOpen && currentZone && view === 'zone' && (
            <SidePanel
              zone={currentZone} onClose={() => setPanelOpen(false)}
              onDelete={handleDelete}
              onAddLigne={() => setModal({ type: 'ligne' })}
              onAddEquipement={(ligneId) => setModal({ type: 'equipement', ligneId })}
            />
          )}
        </AnimatePresence>
      </div>

      {/* MODALS */}
      <AnimatePresence>
        {modal && (
          <ModalCreate type={modal.type} zoneId={currentZone?.id} ligneId={modal.ligneId}
            onSave={handleCreate} onClose={() => setModal(null)} />
        )}
        {saving && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};