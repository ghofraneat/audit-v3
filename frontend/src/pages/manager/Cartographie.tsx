import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import {
  Factory, Layers, Plus, Trash2, X, ChevronRight, ChevronDown,
  Activity, AlertTriangle, Terminal,
  ZoomIn, ZoomOut, RotateCcw, Search, Loader2,
  Check, Power, ChevronLeft, Shield, Clock,
  ClipboardCheck, User, Calendar, Hash, TrendingUp,
  AlertCircle, CheckCircle2, Timer,
  Cpu, Radio, Server, Zap, Droplets, Package,
  Wind, Flame, Box, Cog, Wrench, HardDrive,
  CircuitBoard, Gauge, Thermometer, Wifi, WifiOff,
  Monitor, Database, Network,
  FileText, ExternalLink, Heart, Award,
  BarChart2, Eye, ArrowUpRight,
  ToggleLeft, ToggleRight, PauseCircle, PlayCircle, Settings,
  Download, Filter, Bell, BellOff,
  TrendingDown, BarChart, RefreshCw, MapPin, GitBranch,
  GripVertical, Move, ArrowRight, Sparkles, Volume2,
  CheckCircle, XCircle, Info as InfoIcon,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import api from '../../api';
import { tokenStorage } from '../../api';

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
// HELPERS — couleurs & icônes
// ══════════════════════════════════════════════════════════════
const SC = (s: number | null) =>
  s === null ? '#475569' : s >= 85 ? '#10b981' : s >= 70 ? '#f59e0b' : '#ef4444';

// Map type → icône Lucide
const TYPE_ICON: Record<string, React.FC<{ className?: string }>> = {
  'Automate':    Cpu,
  'Capteur':     Radio,
  'Serveur':     Server,
  'Moteur':      Zap,
  'Pompe':       Droplets,
  'Convoyeur':   Package,
  'Compresseur': Wind,
  'Chaudière':   Flame,
  'Équipement':  CircuitBoard,  // ← icône générique améliorée
};

// Couleur par type
const TYPE_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  'Automate':    { bg: 'bg-blue-500/12',    border: 'border-blue-500/35',    text: 'text-blue-400'    },
  'Capteur':     { bg: 'bg-cyan-500/12',    border: 'border-cyan-500/35',    text: 'text-cyan-400'    },
  'Serveur':     { bg: 'bg-purple-500/12',  border: 'border-purple-500/35',  text: 'text-purple-400'  },
  'Moteur':      { bg: 'bg-yellow-500/12',  border: 'border-yellow-500/35',  text: 'text-yellow-400'  },
  'Pompe':       { bg: 'bg-sky-500/12',     border: 'border-sky-500/35',     text: 'text-sky-400'     },
  'Convoyeur':   { bg: 'bg-orange-500/12',  border: 'border-orange-500/35',  text: 'text-orange-400'  },
  'Compresseur': { bg: 'bg-teal-500/12',    border: 'border-teal-500/35',    text: 'text-teal-400'    },
  'Chaudière':   { bg: 'bg-red-500/12',     border: 'border-red-500/35',     text: 'text-red-400'     },
  'Équipement':  { bg: 'bg-indigo-500/12',  border: 'border-indigo-500/35',  text: 'text-indigo-400'  },
};

// Fallback intelligent basé sur le nom de l'équipement quand le type = "Équipement"
function guessIconFromName(name: string): React.FC<{ className?: string }> {
  const n = name.toLowerCase();
  if (n.includes('banc') || n.includes('bench'))  return Monitor;
  if (n.includes('server') || n.includes('srv'))  return Server;
  if (n.includes('bpo') || n.includes('process')) return Cog;
  if (n.includes('nft') || n.includes('reseau') || n.includes('network')) return Network;
  if (n.includes('fso') || n.includes('optique')) return Wifi;
  if (n.includes('charg') || n.includes('power')) return Zap;
  if (n.includes('base') || n.includes('db') || n.includes('data')) return Database;
  if (n.includes('capteur') || n.includes('sensor')) return Radio;
  if (n.includes('pompe') || n.includes('pump')) return Droplets;
  if (n.includes('moteur') || n.includes('motor')) return Zap;
  if (n.includes('temp') || n.includes('therm')) return Thermometer;
  if (n.includes('pres') || n.includes('gauge')) return Gauge;
  if (n.includes('hard') || n.includes('disk') || n.includes('hdd')) return HardDrive;
  return CircuitBoard;
}

function getEquipIcon(eq: Equipement): React.FC<{ className?: string }> {
  const mapped = TYPE_ICON[eq.type];
  if (mapped && eq.type !== 'Équipement') return mapped;
  // Pour type "Équipement", deviner depuis le nom
  return guessIconFromName(eq.name);
}

function getEquipColors(type: string) {
  return TYPE_COLORS[type] || TYPE_COLORS['Équipement'];
}

function statutRing(s: string) {
  if (s === 'OK')          return { border: 'border-emerald-500/50', glow: 'shadow-emerald-500/20', dot: 'bg-emerald-400', pulse: false };
  if (s === 'Warning')     return { border: 'border-amber-500/50',   glow: 'shadow-amber-500/20',   dot: 'bg-amber-400',   pulse: false };
  if (s === 'Error')       return { border: 'border-rose-500/60',    glow: 'shadow-rose-500/30',    dot: 'bg-rose-400',    pulse: true  };
  if (s === 'MAINTENANCE') return { border: 'border-violet-500/50',  glow: 'shadow-violet-500/20',  dot: 'bg-violet-400',  pulse: false };
  return { border: 'border-slate-700', glow: '', dot: 'bg-slate-500', pulse: false };
}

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
// MODAL DÉTAIL AUDIT + SANTÉ ÉQUIPEMENTS
// ══════════════════════════════════════════════════════════════
const AuditDetailModal: React.FC<{
  ligne: Ligne;
  onClose: () => void;
  onNavigateToAudit: (id: number) => void;
}> = ({ ligne, onClose, onNavigateToAudit }) => {
  const { lastAudit, equipements, name, scoreMoyen, totalAudits, actionsOuvertes, missionsActives } = ligne;

  const scoreColor = SC(lastAudit?.score ?? null);
  const canNavigate = !!lastAudit;

  const healthStats = {
    ok:          equipements.filter(e => e.statut === 'OK').length,
    warning:     equipements.filter(e => e.statut === 'Warning').length,
    error:       equipements.filter(e => e.statut === 'Error').length,
    maintenance: equipements.filter(e => e.statut === 'MAINTENANCE').length,
  };

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <motion.div
        initial={{ scale: 0.93, opacity: 0, y: 16 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.93, opacity: 0, y: 16 }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-[#0a0f1e] border border-white/8 rounded-3xl shadow-2xl overflow-hidden"
      >
        {/* ── HEADER ── */}
        <div className="relative px-6 py-5 border-b border-white/6 shrink-0 flex items-center gap-4"
          style={{ background: `linear-gradient(135deg, ${scoreColor}12 0%, transparent 60%)` }}>
          {/* Score ring */}
          <div className="relative w-14 h-14 shrink-0">
            <svg viewBox="0 0 56 56" className="w-14 h-14 -rotate-90">
              <circle cx="28" cy="28" r="22" fill="none" stroke="#1e293b" strokeWidth="6" />
              <motion.circle cx="28" cy="28" r="22" fill="none"
                stroke={scoreColor} strokeWidth="6" strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 22}`}
                initial={{ strokeDashoffset: 2 * Math.PI * 22 }}
                animate={{ strokeDashoffset: 2 * Math.PI * 22 * (1 - (lastAudit?.score ?? 0) / 100) }}
                transition={{ duration: 1.2, ease: 'easeOut' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xs font-black font-mono leading-none" style={{ color: scoreColor }}>
                {lastAudit?.score !== null && lastAudit?.score !== undefined ? `${lastAudit.score}%` : '—'}
              </span>
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-black text-white uppercase tracking-wider truncate">{name}</h2>
              {lastAudit && <AuditStatutBadge statut={lastAudit.statut} />}
            </div>
            <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest mt-0.5">
              Détail audit · {equipements.length} équipement{equipements.length !== 1 ? 's' : ''}
            </p>
          </div>
          {canNavigate && (
            <button
              onClick={() => onNavigateToAudit(lastAudit!.id)}
              className="group flex items-center gap-2 px-4 py-2 bg-primary/10 border border-primary/30 text-primary rounded-xl text-[10px] font-black uppercase hover:bg-primary hover:text-slate-950 transition-all shrink-0">
              <Eye className="w-3.5 h-3.5" />
              Audit #{lastAudit!.id}
              <ArrowUpRight className="w-3 h-3 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </button>
          )}
          <button onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:text-white hover:bg-white/8 transition-all shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ── BODY SCROLLABLE ── */}
        <div className="flex-1 overflow-y-auto">

          {/* Section principale — 2 colonnes */}
          <div className="grid grid-cols-5 gap-0 divide-x divide-white/5">

            {/* Colonne gauche — infos audit */}
            <div className="col-span-3 p-5 space-y-4">

              {lastAudit ? (
                <>
                  {/* Grille infos */}
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { icon: <Hash className="w-3.5 h-3.5 text-slate-500" />,          label: 'ID Audit',  value: `#${lastAudit.id}`,     mono: true,  color: 'text-primary' },
                      { icon: <ClipboardCheck className="w-3.5 h-3.5 text-slate-500" />, label: 'Type',      value: lastAudit.type || '—',  mono: false, color: 'text-slate-200' },
                      { icon: <Calendar className="w-3.5 h-3.5 text-slate-500" />,       label: 'Date',      value: lastAudit.date ? new Date(lastAudit.date).toLocaleDateString('fr-FR', { day:'2-digit', month:'long', year:'numeric' }) : '—', mono: false, color: 'text-slate-200' },
                      { icon: <User className="w-3.5 h-3.5 text-slate-500" />,           label: 'Auditeur',  value: lastAudit.auditeur || '—', mono: false, color: 'text-slate-200' },
                    ].map((row, i) => (
                      <div key={i} className="flex items-start gap-3 p-3 bg-white/3 border border-white/5 rounded-xl">
                        <span className="mt-0.5 shrink-0">{row.icon}</span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[8px] text-slate-500 font-bold uppercase tracking-widest mb-0.5">{row.label}</div>
                          <div className={cn('text-xs font-bold truncate', row.mono && 'font-mono', row.color)}>{row.value}</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Barre conformité */}
                  <div className="p-4 bg-white/3 border border-white/5 rounded-xl">
                    <div className="flex justify-between text-[9px] mb-2">
                      <span className="text-slate-500 font-bold uppercase tracking-widest">Conformité</span>
                      <span className="font-black font-mono" style={{ color: scoreColor }}>
                        {lastAudit.score !== null ? `${lastAudit.score}%` : '—'}
                      </span>
                    </div>
                    <div className="relative h-3 bg-slate-800/80 rounded-full overflow-hidden">
                      {/* Fond dégradé rouge→vert */}
                      <div className="absolute inset-0 opacity-15 rounded-full"
                        style={{ background: 'linear-gradient(90deg,#ef4444,#f59e0b,#10b981)' }} />
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${lastAudit.score ?? 0}%` }}
                        transition={{ duration: 1.2, ease: 'easeOut' }}
                        className="absolute top-0 left-0 h-full rounded-full"
                        style={{ background: `linear-gradient(90deg,${scoreColor}70,${scoreColor})` }}
                      />
                    </div>
                  </div>

                  {/* Stats ligne */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { icon: <BarChart2 className="w-4 h-4" />,     label: 'Total audits', v: totalAudits,     c: 'text-slate-200', bg: 'bg-white/3 border-white/6' },
                      { icon: <Activity className="w-4 h-4" />,      label: 'En cours',     v: missionsActives, c: missionsActives > 0 ? 'text-amber-400' : 'text-slate-500', bg: missionsActives > 0 ? 'bg-amber-500/8 border-amber-500/20' : 'bg-white/3 border-white/6' },
                      { icon: <AlertTriangle className="w-4 h-4" />, label: 'Actions NC',   v: actionsOuvertes, c: actionsOuvertes > 0 ? 'text-rose-400' : 'text-slate-500', bg: actionsOuvertes > 0 ? 'bg-rose-500/8 border-rose-500/20' : 'bg-white/3 border-white/6' },
                    ].map((s, i) => (
                      <div key={i} className={cn('flex items-center gap-3 p-3 border rounded-xl', s.bg)}>
                        <span className={cn('shrink-0', s.c)}>{s.icon}</span>
                        <div>
                          <div className={cn('text-xl font-black font-mono leading-none', s.c)}>{s.v}</div>
                          <div className="text-[7px] text-slate-500 font-bold uppercase mt-0.5">{s.label}</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Activité récente */}
                  <div className="p-4 bg-white/3 border border-white/5 rounded-xl">
                    <div className="flex items-center gap-2 mb-3">
                      <GitBranch className="w-3.5 h-3.5 text-slate-500" />
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Activité récente</span>
                    </div>
                    <div className="relative pl-5">
                      <div className="absolute left-1.5 top-1 bottom-1 w-px bg-white/8" />
                      <div className="flex items-start gap-3 mb-3">
                        <div className="absolute left-0 w-3 h-3 rounded-full bg-primary border-2 border-[#0a0f1e] mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <div className="text-[10px] font-bold text-white">
                            Audit #{lastAudit.id} {lastAudit.statut === 'CLOTURE' ? 'clôturé' : 'en cours'}
                          </div>
                          {lastAudit.auditeur && (
                            <div className="text-[8px] text-slate-500 mt-0.5">par {lastAudit.auditeur}</div>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {lastAudit.score !== null && (
                            <span className="text-[10px] font-black font-mono" style={{ color: scoreColor }}>{lastAudit.score}%</span>
                          )}
                          {lastAudit.date && (
                            <span className="text-[8px] text-slate-600 font-mono">
                              {new Date(lastAudit.date).toLocaleDateString('fr-FR', { day:'2-digit', month:'short' })}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="absolute left-0 w-3 h-3 rounded-full bg-slate-700 border-2 border-[#0a0f1e]" />
                        <div className="text-[8px] text-slate-600 italic">
                          {totalAudits > 1 ? `+ ${totalAudits - 1} audit(s) antérieur(s)` : 'Premier audit de cette ligne'}
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <ClipboardCheck className="w-10 h-10 text-slate-700 mb-3" />
                  <p className="text-sm font-bold text-slate-500">Aucun audit effectué</p>
                  <p className="text-[9px] text-slate-600 mt-1">Planifiez le premier audit de cette ligne</p>
                </div>
              )}
            </div>

            {/* Colonne droite — santé équipements */}
            <div className="col-span-2 flex flex-col">
              {/* Header colonne */}
              <div className="flex items-center gap-2 px-4 py-3 border-b border-white/5 bg-white/2 shrink-0">
                <Heart className="w-3.5 h-3.5 text-rose-400" />
                <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Équipements</span>
                <span className="ml-auto text-[8px] text-slate-500 font-mono bg-white/5 px-2 py-0.5 rounded-full">
                  {equipements.length}
                </span>
              </div>

              {/* Barre résumé statuts */}
              <div className="grid grid-cols-4 border-b border-white/5 shrink-0">
                {[
                  { label: 'OK',   count: healthStats.ok,          dot: 'bg-emerald-400', cls: 'text-emerald-400', bg: 'bg-emerald-500/5'  },
                  { label: 'Warn', count: healthStats.warning,     dot: 'bg-amber-400',   cls: 'text-amber-400',   bg: 'bg-amber-500/5'    },
                  { label: 'Err',  count: healthStats.error,       dot: 'bg-rose-400',    cls: 'text-rose-400',    bg: 'bg-rose-500/5',    },
                  { label: 'Maint',count: healthStats.maintenance, dot: 'bg-violet-400',  cls: 'text-violet-400',  bg: 'bg-violet-500/5'   },
                ].map((s, i) => (
                  <div key={i} className={cn('flex flex-col items-center py-2.5 border-r border-white/5 last:border-r-0', s.bg)}>
                    <div className={cn('w-2 h-2 rounded-full mb-1', s.dot, s.label === 'Err' && s.count > 0 && 'animate-pulse')} />
                    <span className={cn('text-base font-black font-mono leading-none', s.cls)}>{s.count}</span>
                    <span className="text-[7px] text-slate-500 font-bold uppercase mt-0.5">{s.label}</span>
                  </div>
                ))}
              </div>

              {/* Liste équipements */}
              <div className="flex-1 overflow-y-auto divide-y divide-white/3">
                {equipements.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10">
                    <CircuitBoard className="w-6 h-6 text-slate-700 mb-2" />
                    <p className="text-[9px] text-slate-600 italic text-center px-4">Aucun équipement</p>
                  </div>
                ) : (
                  equipements.map((eq, i) => {
                    const r2     = statutRing(eq.statut);
                    const IconC  = getEquipIcon(eq);
                    const colors = getEquipColors(eq.type);
                    return (
                      <div key={eq.id}
                        className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-white/3 transition-all group/eq">
                        <div className={cn('w-8 h-8 rounded-xl border flex items-center justify-center shrink-0', colors.bg, colors.border)}>
                          <IconC className={cn('w-4 h-4', colors.text)} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-[10px] font-bold text-white truncate">{eq.name}</div>
                          <div className="text-[8px] text-slate-500 truncate">
                            {eq.type}
                            {eq.actionsOuvertes > 0 && <span className="text-amber-400 ml-1">· ⚠ {eq.actionsOuvertes}</span>}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-0.5 shrink-0">
                          {eq.lastScore !== null && (
                            <span className="text-[10px] font-black font-mono" style={{ color: SC(eq.lastScore) }}>{eq.lastScore}%</span>
                          )}
                          <div className={cn('w-2 h-2 rounded-full', r2.dot, r2.pulse && 'animate-pulse')} />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ── FOOTER ── */}
        <div className="px-6 py-3 border-t border-white/6 flex items-center justify-between shrink-0 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <Award className="w-3.5 h-3.5 text-primary" />
            <span className="text-[9px] text-slate-500 font-bold uppercase tracking-widest">
              Score ligne :
              <span className="font-black font-mono ml-1" style={{ color: SC(scoreMoyen) }}>
                {scoreMoyen > 0 ? `${scoreMoyen}%` : '—'}
              </span>
            </span>
            {lastAudit?.type && (
              <>
                <div className="w-px h-3 bg-white/10" />
                <span className="text-[9px] text-slate-500 font-bold uppercase">{lastAudit.type}</span>
              </>
            )}
          </div>
          <button onClick={onClose}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 text-slate-300 rounded-xl text-xs font-bold hover:bg-white/10 hover:text-white transition-all">
            <X className="w-3.5 h-3.5" />Fermer
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// AUDIT INFO BANNER — cliquable
// ══════════════════════════════════════════════════════════════
const AuditInfoBanner: React.FC<{
  ligne: Ligne;
  onOpenAuditDetail: () => void;
}> = ({ ligne, onOpenAuditDetail }) => {
  const { lastAudit, nextAuditDate, totalAudits, actionsOuvertes, missionsActives } = ligne;

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 }}
      className="mb-3 grid grid-cols-2 lg:grid-cols-4 gap-2"
    >
      {/* Dernier audit — CLIQUABLE */}
      <button
        onClick={onOpenAuditDetail}
        className="col-span-2 lg:col-span-2 bg-slate-900/80 border border-white/6 hover:border-primary/40 hover:bg-slate-900 rounded-2xl p-3.5 flex gap-3 items-start text-left transition-all duration-200 group/audit cursor-pointer"
      >
        <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 group-hover/audit:bg-primary/20 group-hover/audit:border-primary/40 flex items-center justify-center shrink-0 mt-0.5 transition-all">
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
            <span className="ml-auto text-[8px] text-slate-600 group-hover/audit:text-primary font-bold flex items-center gap-1 transition-colors">
              <Eye className="w-2.5 h-2.5" />Ouvrir l'audit
            </span>
          </div>

          {lastAudit ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              <div className="flex items-center gap-1.5">
                <Hash className="w-2.5 h-2.5 text-slate-600 shrink-0" />
                <span className="text-[9px] text-slate-500">ID :</span>
                <span className="text-[9px] font-black text-white font-mono">#{lastAudit.id}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <TrendingUp className="w-2.5 h-2.5 text-slate-600 shrink-0" />
                <span className="text-[9px] text-slate-500">Score :</span>
                <span className="text-[9px] font-black font-mono" style={{ color: SC(lastAudit.score) }}>
                  {lastAudit.score !== null ? `${lastAudit.score}%` : '—'}
                </span>
              </div>
              {lastAudit.type && (
                <div className="flex items-center gap-1.5">
                  <ClipboardCheck className="w-2.5 h-2.5 text-slate-600 shrink-0" />
                  <span className="text-[9px] text-slate-500">Type :</span>
                  <span className="text-[9px] font-bold text-slate-300 truncate">{lastAudit.type}</span>
                </div>
              )}
              {lastAudit.date && (
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-2.5 h-2.5 text-slate-600 shrink-0" />
                  <span className="text-[9px] text-slate-500">Date :</span>
                  <span className="text-[9px] font-bold text-slate-300">
                    {new Date(lastAudit.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: '2-digit' })}
                  </span>
                </div>
              )}
              {lastAudit.auditeur && (
                <div className="flex items-center gap-1.5 col-span-2">
                  <User className="w-2.5 h-2.5 text-slate-600 shrink-0" />
                  <span className="text-[9px] text-slate-500">Auditeur :</span>
                  <span className="text-[9px] font-bold text-slate-300 truncate">{lastAudit.auditeur}</span>
                </div>
              )}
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
      </button>

      {/* Compteurs */}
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

      {/* Prochain audit */}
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
// NOTIFICATION TOAST — alertes temps réel socket.io
// ══════════════════════════════════════════════════════════════
interface ToastNotif {
  id: string;
  type: 'error' | 'warning' | 'info' | 'success';
  title: string;
  body: string;
  ts: number;
}

const ToastContainer: React.FC<{ toasts: ToastNotif[]; onDismiss: (id: string) => void }> = ({ toasts, onDismiss }) => {
  const cfg = {
    error:   { bg: 'bg-rose-950/95 border-rose-500/40',    icon: <XCircle className="w-4 h-4 text-rose-400 shrink-0" />,    bar: 'bg-rose-500'   },
    warning: { bg: 'bg-amber-950/95 border-amber-500/40',  icon: <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />, bar: 'bg-amber-500' },
    success: { bg: 'bg-emerald-950/95 border-emerald-500/40', icon: <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />, bar: 'bg-emerald-500' },
    info:    { bg: 'bg-blue-950/95 border-blue-500/40',    icon: <InfoIcon className="w-4 h-4 text-blue-400 shrink-0" />,     bar: 'bg-blue-500'   },
  };
  return (
    <div className="fixed bottom-6 right-6 z-[400] flex flex-col gap-2 pointer-events-none" style={{ maxWidth: 360 }}>
      <AnimatePresence>
        {toasts.map(t => {
          const c = cfg[t.type];
          return (
            <motion.div key={t.id}
              initial={{ x: 120, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 120, opacity: 0 }}
              transition={{ type: 'spring', damping: 20, stiffness: 300 }}
              className={cn('relative pointer-events-auto rounded-2xl border backdrop-blur-xl p-4 shadow-2xl overflow-hidden', c.bg)}
            >
              {/* Barre de progression auto-dismiss */}
              <motion.div className={cn('absolute bottom-0 left-0 h-0.5', c.bar)}
                initial={{ width: '100%' }} animate={{ width: '0%' }}
                transition={{ duration: 6, ease: 'linear' }}
                onAnimationComplete={() => onDismiss(t.id)}
              />
              <div className="flex items-start gap-3">
                {c.icon}
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-black text-white">{t.title}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5 line-clamp-2">{t.body}</div>
                  <div className="text-[8px] text-slate-600 mt-1">{new Date(t.ts).toLocaleTimeString('fr-FR')}</div>
                </div>
                <button onClick={() => onDismiss(t.id)} className="text-slate-600 hover:text-white transition-colors shrink-0 p-1">
                  <X className="w-3 h-3" />
                </button>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// TIMELINE MODAL — historique complet d'une ligne
// ══════════════════════════════════════════════════════════════
interface AuditHistEntry {
  id: number; score: number | null; statut: string;
  type_audit: string | null; completed_at: string | null; auditeur: string | null;
}

const TimelineModal: React.FC<{
  ligne: Ligne;
  onClose: () => void;
  onNavigate: (id: number) => void;
}> = ({ ligne, onClose, onNavigate }) => {
  const [history, setHistory]   = useState<AuditHistEntry[]>([]);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    setLoading(true);
    // Charge l'historique des audits de tous les équipements de la ligne
    api.get(`/audit`, { params: { ligne_id: ligne.id, limit: 20, statut: 'CLOTURE' } })
      .then(r => {
        // Adapter selon la structure retournée par ton API
        const data = Array.isArray(r.data) ? r.data : (r.data?.audits || r.data?.data || []);
        setHistory(data);
      })
      .catch(() => setHistory([]))
      .finally(() => setLoading(false));
  }, [ligne.id]);

  const statutCfg: Record<string, { cls: string; dot: string; label: string }> = {
    CLOTURE:  { cls: 'text-emerald-400', dot: 'bg-emerald-400', label: 'Clôturé'  },
    EN_COURS: { cls: 'text-amber-400',   dot: 'bg-amber-400',   label: 'En cours' },
    PLANIFIE: { cls: 'text-blue-400',    dot: 'bg-blue-400',    label: 'Planifié' },
  };

  // Score moyen calculé localement sur l'historique
  const avgScore = useMemo(() => {
    const scored = history.filter(h => h.score !== null);
    if (!scored.length) return null;
    return Math.round(scored.reduce((a, h) => a + (h.score ?? 0), 0) / scored.length);
  }, [history]);

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <motion.div
        initial={{ scale: 0.93, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.93, opacity: 0, y: 20 }}
        transition={{ type: 'spring', damping: 26, stiffness: 280 }}
        className="w-full max-w-xl max-h-[85vh] flex flex-col bg-slate-950 border border-white/10 rounded-3xl shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-white/6 shrink-0"
          style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.08), transparent)' }}>
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-2xl bg-indigo-500/12 border border-indigo-500/25 flex items-center justify-center shrink-0">
              <GitBranch className="w-5 h-5 text-indigo-400" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-sm font-black text-white uppercase tracking-wider truncate">{ligne.name}</h2>
              <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest mt-0.5">
                Historique des audits · {ligne.totalAudits} total
              </p>
            </div>
            {avgScore !== null && (
              <div className="px-3 py-1.5 rounded-xl border shrink-0"
                style={{ background: SC(avgScore) + '15', borderColor: SC(avgScore) + '35' }}>
                <div className="text-sm font-black font-mono" style={{ color: SC(avgScore) }}>{avgScore}%</div>
                <div className="text-[7px] text-slate-500 text-center font-bold uppercase">moy.</div>
              </div>
            )}
            <button onClick={onClose} className="p-2 rounded-xl text-slate-500 hover:text-white hover:bg-white/8 transition-all shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Corps scrollable */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 text-primary animate-spin" />
            </div>
          ) : history.length === 0 ? (
            <div className="text-center py-16">
              <GitBranch className="w-10 h-10 text-slate-700 mx-auto mb-3" />
              <p className="text-[11px] text-slate-500 font-bold uppercase tracking-wide">Aucun historique trouvé</p>
              <p className="text-[9px] text-slate-600 mt-1">Les audits clôturés apparaîtront ici</p>
            </div>
          ) : (
            <div className="relative">
              {/* Ligne verticale timeline */}
              <div className="absolute left-4 top-2 bottom-2 w-px bg-white/6" />
              <div className="space-y-4">
                {history.map((h, i) => {
                  const cfg = statutCfg[h.statut] || { cls: 'text-slate-400', dot: 'bg-slate-500', label: h.statut };
                  return (
                    <motion.div key={h.id}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.04 }}
                      className="flex items-start gap-4 group/tl"
                    >
                      {/* Dot */}
                      <div className={cn('w-8 h-8 rounded-full border-2 border-slate-900 flex items-center justify-center shrink-0 z-10', cfg.dot.replace('bg-', 'bg-') + '/20')}
                        style={{ minWidth: 32 }}>
                        <div className={cn('w-3 h-3 rounded-full', cfg.dot)} />
                      </div>

                      {/* Card */}
                      <div className="flex-1 min-w-0 bg-white/3 border border-white/5 rounded-2xl p-4 hover:bg-white/5 hover:border-white/10 transition-all">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1.5">
                              <span className="text-xs font-black text-white font-mono">#{h.id}</span>
                              <span className={cn('text-[8px] font-bold uppercase px-2 py-0.5 rounded-full border', 
                                h.statut === 'CLOTURE' ? 'border-emerald-500/20 bg-emerald-500/8 text-emerald-400'
                                : h.statut === 'EN_COURS' ? 'border-amber-500/20 bg-amber-500/8 text-amber-400'
                                : 'border-blue-500/20 bg-blue-500/8 text-blue-400')}>
                                {cfg.label}
                              </span>
                              {h.type_audit && (
                                <span className="text-[8px] text-slate-500 font-bold">{h.type_audit}</span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 flex-wrap">
                              {h.auditeur && (
                                <div className="flex items-center gap-1.5">
                                  <User className="w-2.5 h-2.5 text-slate-600" />
                                  <span className="text-[9px] text-slate-400">{h.auditeur}</span>
                                </div>
                              )}
                              {h.completed_at && (
                                <div className="flex items-center gap-1.5">
                                  <Calendar className="w-2.5 h-2.5 text-slate-600" />
                                  <span className="text-[9px] text-slate-400">
                                    {new Date(h.completed_at).toLocaleDateString('fr-FR', { day:'2-digit', month:'short', year:'numeric' })}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {h.score !== null && (
                              <div className="text-right">
                                <div className="text-sm font-black font-mono" style={{ color: SC(h.score) }}>{h.score}%</div>
                                <div className="h-1 w-12 bg-slate-800 rounded-full overflow-hidden mt-1">
                                  <div className="h-full rounded-full" style={{ width: `${h.score}%`, background: SC(h.score) }} />
                                </div>
                              </div>
                            )}
                            <button
                              onClick={() => onNavigate(h.id)}
                              className="opacity-0 group-hover/tl:opacity-100 p-2 bg-primary/10 border border-primary/25 text-primary rounded-xl hover:bg-primary/20 transition-all"
                              title="Ouvrir cet audit">
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
                {/* Pied de timeline */}
                <div className="flex items-center gap-4">
                  <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0 z-10">
                    <div className="w-2 h-2 rounded-full bg-slate-600" />
                  </div>
                  <span className="text-[9px] text-slate-600 italic">Début de l'historique</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-[9px] text-slate-500 font-bold uppercase">{ligne.totalAudits} audit(s) · {ligne.actionsOuvertes} NC ouverte(s)</span>
          </div>
          <button onClick={onClose}
            className="flex items-center gap-2 px-5 py-2.5 bg-white/5 border border-white/10 text-slate-300 rounded-xl text-xs font-bold hover:bg-white/10 transition-all">
            <X className="w-3.5 h-3.5" />Fermer
          </button>
        </div>
      </motion.div>
    </div>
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
          {/* Heatmap bar — dégradé rouge→orange→vert */}
          <div className="relative h-2.5 bg-slate-800 rounded-full overflow-hidden">
            <div className="absolute inset-0 rounded-full opacity-20"
              style={{ background: 'linear-gradient(90deg, #ef4444 0%, #f59e0b 50%, #10b981 100%)' }} />
            <motion.div
              initial={{ width: 0 }} animate={{ width: `${zone.scoreMoyen}%` }}
              transition={{ duration: 1.2, delay: idx * 0.1 + 0.4, ease: 'easeOut' }}
              className="absolute top-0 left-0 h-full rounded-full"
              style={{ background: `linear-gradient(90deg, #ef444440, ${SC(zone.scoreMoyen)})` }}
            />
            {/* Curseur */}
            {zone.scoreMoyen > 0 && (
              <motion.div
                initial={{ left: '0%' }} animate={{ left: `calc(${zone.scoreMoyen}% - 5px)` }}
                transition={{ duration: 1.2, delay: idx * 0.1 + 0.4, ease: 'easeOut' }}
                className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border-2 border-slate-900 shadow"
                style={{ background: SC(zone.scoreMoyen) }}
              />
            )}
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

        {/* Icônes Lucide miniatures */}
        <div className="flex items-center gap-1.5 flex-wrap mb-4">
          {allEq.slice(0, 10).map((e, i) => {
            const IconComp = getEquipIcon(e);
            const colors   = getEquipColors(e.type);
            const r        = statutRing(e.statut);
            return (
              <div key={i} title={`${e.name} — ${e.statut}`}
                className={cn('relative w-6 h-6 rounded-lg border flex items-center justify-center', colors.bg, colors.border)}>
                <IconComp className={cn('w-3 h-3', colors.text)} />
                <div className={cn('absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full border border-slate-900', r.dot)} />
              </div>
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
// LIGNE RAIL — icônes Lucide + banner cliquable
// ══════════════════════════════════════════════════════════════
const LigneRail: React.FC<{
  ligne: Ligne; idx: number;
  onSelect: () => void; onAddEq: () => void;
  onOpenAuditDetail: () => void;
  onToggleStatut: () => void;
  onDropEq?: (eqId: number, toLigneId: number) => void;
  onOpenTimeline: () => void;
  allLignes: Ligne[];
}> = ({ ligne, idx, onSelect, onAddEq, onOpenAuditDetail, onToggleStatut, onDropEq, onOpenTimeline, allLignes }) => {
  const r = statutRing(ligne.statut);
  const isActive = ligne.statut === 'ACTIVE';
  const [dragOver, setDragOver] = useState(false);
  const [draggingEqId, setDraggingEqId] = useState<number | null>(null);

  return (
    <motion.div
      initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }}
      transition={{ delay: idx * 0.08, type: 'spring', stiffness: 220, damping: 24 }}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3 px-1 flex-wrap gap-2">
        <div className="flex items-center gap-3 flex-wrap">
          <div className={cn('w-2.5 h-2.5 rounded-full shadow-md shrink-0', r.dot, r.pulse && 'animate-pulse')} />
          <span className="text-xs font-black text-white uppercase tracking-wider">{ligne.name}</span>
          {ligne.code && (
            <span className="text-[8px] font-mono text-slate-600 bg-slate-900 px-2 py-0.5 rounded-full border border-white/5">{ligne.code}</span>
          )}
          <span className={cn('text-[8px] font-bold uppercase px-2 py-0.5 rounded-full border',
            ligne.statut === 'ACTIVE'        ? 'border-emerald-500/20 bg-emerald-500/8 text-emerald-400'
            : ligne.statut === 'MAINTENANCE' ? 'border-violet-500/20 bg-violet-500/8 text-violet-400'
            : 'border-amber-500/20 bg-amber-500/8 text-amber-400')}>
            {ligne.statut}
          </span>
          {ligne.scoreMoyen > 0 && (
            <span className="text-xs font-black font-mono" style={{ color: SC(ligne.scoreMoyen) }}>{ligne.scoreMoyen}%</span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {/* Toggle ACTIVE / ARRET */}
          <button
            onClick={e => { e.stopPropagation(); onToggleStatut(); }}
            title={isActive ? 'Désactiver la ligne' : 'Activer la ligne'}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 border rounded-xl text-[9px] font-bold uppercase transition-all',
              isActive
                ? 'bg-emerald-500/8 border-emerald-500/25 text-emerald-400 hover:bg-rose-500/10 hover:border-rose-500/30 hover:text-rose-400'
                : 'bg-amber-500/8 border-amber-500/25 text-amber-400 hover:bg-emerald-500/10 hover:border-emerald-500/30 hover:text-emerald-400'
            )}>
            {isActive
              ? <><PauseCircle className="w-3 h-3" />Active</>
              : <><PlayCircle className="w-3 h-3" />Arrêt</>
            }
          </button>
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

      {/* Audit Info Banner — cliquable */}
      <AuditInfoBanner ligne={ligne} onOpenAuditDetail={onOpenAuditDetail} />

      {/* Rail équipements — drag & drop zone */}
      <div
        className={cn(
          'relative bg-slate-900/60 border rounded-2xl p-6 overflow-hidden transition-all duration-200',
          dragOver ? 'border-primary/50 bg-primary/5 shadow-lg shadow-primary/10' : 'border-white/5'
        )}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={e => {
          e.preventDefault();
          setDragOver(false);
          const eqId = parseInt(e.dataTransfer.getData('eqId') || '0');
          if (eqId && onDropEq) onDropEq(eqId, ligne.id);
        }}
      >
        {dragOver && (
          <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none">
            <div className="flex items-center gap-2 px-4 py-2 bg-primary/20 border border-primary/40 rounded-xl backdrop-blur">
              <Move className="w-4 h-4 text-primary" />
              <span className="text-xs font-black text-primary uppercase">Déposer ici</span>
            </div>
          </div>
        )}
        {/* Flux animé */}
        <div className="absolute left-0 right-0 pointer-events-none"
          style={{ top: '50%', height: '2px', background: 'linear-gradient(90deg,transparent,#1e293b 10%,#1e293b 90%,transparent)' }}>
          <motion.div className="absolute top-0 bottom-0 w-24 rounded-full"
            style={{ background: 'linear-gradient(90deg,transparent,rgba(16,185,129,0.4),transparent)' }}
            animate={{ left: ['-20%', '120%'] }}
            transition={{ repeat: Infinity, duration: 4, ease: 'linear', repeatDelay: 1 }} />
        </div>

        {/* Nœuds */}
        <div className="absolute left-4 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-800 border-2 border-orange-500/60 flex items-center justify-center z-10">
          <Power className="w-3 h-3 text-orange-400" />
        </div>
        <div className="absolute right-4 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-800 border-2 border-primary/60 flex items-center justify-center z-10">
          <Check className="w-3 h-3 text-primary" />
        </div>

        {/* Équipements — icônes Lucide */}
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
              const IconComp = getEquipIcon(eq);
              const colors   = getEquipColors(eq.type);

              // La bordure du statut prime sur la couleur du type
              const borderClass =
                eq.statut === 'OK'          ? 'border-emerald-500/50' :
                eq.statut === 'Warning'     ? 'border-amber-500/50'   :
                eq.statut === 'Error'       ? 'border-rose-500/60'    :
                eq.statut === 'MAINTENANCE' ? 'border-violet-500/50'  :
                colors.border;

              const bgClass =
                eq.statut === 'OK'          ? 'bg-emerald-500/6 hover:bg-emerald-500/12' :
                eq.statut === 'Warning'     ? 'bg-amber-500/6 hover:bg-amber-500/12'     :
                eq.statut === 'Error'       ? 'bg-rose-500/6 hover:bg-rose-500/12'       :
                `${colors.bg} hover:brightness-125`;

              return (
                <motion.div key={eq.id}
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06 }}
                  className={cn('flex flex-col items-center gap-2 group/eq', draggingEqId === eq.id && 'opacity-40')}
                  draggable
                  onDragStart={e => {
                    e.dataTransfer.setData('eqId', String(eq.id));
                    setDraggingEqId(eq.id);
                  }}
                  onDragEnd={() => setDraggingEqId(null)}
                >
                  {/* Poignée drag */}
                  <div className="opacity-0 group-hover/eq:opacity-100 transition-opacity cursor-grab active:cursor-grabbing">
                    <GripVertical className="w-3 h-3 text-slate-600" />
                  </div>
                  <div className="w-px h-2 bg-gradient-to-b from-slate-700 to-slate-800" />
                  <div className={cn(
                    'relative w-16 h-16 rounded-2xl border-2 flex items-center justify-center transition-all duration-300 shadow-lg cursor-grab active:cursor-grabbing group-hover/eq:scale-110',
                    r2.glow, borderClass, bgClass,
                  )}>
                    {/* Icône Lucide grande et claire */}
                    <IconComp className={cn('w-8 h-8', colors.text)} />

                    {/* Dot statut */}
                    <div className={cn('absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full border-2 border-slate-900 shadow', r2.dot, r2.pulse && 'animate-pulse')} />

                    {/* SSH */}
                    {eq.sshHost && (
                      <div className="absolute -bottom-1.5 -right-1.5 w-4 h-4 rounded-full bg-violet-500 border-2 border-slate-900 flex items-center justify-center">
                        <Terminal className="w-2 h-2 text-white" />
                      </div>
                    )}

                    {/* Actions */}
                    {eq.actionsOuvertes > 0 && (
                      <div className="absolute -bottom-1.5 -left-1.5 w-4 h-4 rounded-full bg-amber-500 border-2 border-slate-900 flex items-center justify-center">
                        <span className="text-[7px] font-black text-white">{eq.actionsOuvertes}</span>
                      </div>
                    )}
                  </div>

                  <div className="text-center">
                    <div className="text-[8px] font-bold text-slate-300 uppercase tracking-wide max-w-[72px] truncate">{eq.name}</div>
                    <div className="text-[7px] text-slate-500">{eq.type}</div>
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
  onDeleteEquipement: (eqId: number, eqName: string) => void;
  onAddLigne: () => void;
  onAddEquipement: (ligneId: number) => void;
  onToggleLigne: (ligne: Ligne) => void;
}> = ({ zone, onClose, onDelete, onDeleteEquipement, onAddLigne, onAddEquipement, onToggleLigne }) => {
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

      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {selLigne && (
          <>
            {/* Statut toggle + stats */}
            <div className="bg-white/3 border border-white/5 rounded-2xl p-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={cn('w-2 h-2 rounded-full', selLigne.statut === 'ACTIVE' ? 'bg-emerald-400' : selLigne.statut === 'MAINTENANCE' ? 'bg-violet-400' : 'bg-amber-400')} />
                <div>
                  <div className="text-[9px] text-slate-500 font-bold uppercase">Statut ligne</div>
                  <div className={cn('text-xs font-black', selLigne.statut === 'ACTIVE' ? 'text-emerald-400' : selLigne.statut === 'MAINTENANCE' ? 'text-violet-400' : 'text-amber-400')}>
                    {selLigne.statut}
                  </div>
                </div>
              </div>
              <button
                onClick={() => onToggleLigne(selLigne)}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 border rounded-xl text-[9px] font-bold uppercase transition-all',
                  selLigne.statut === 'ACTIVE'
                    ? 'bg-rose-500/8 border-rose-500/25 text-rose-400 hover:bg-rose-500/15'
                    : 'bg-emerald-500/8 border-emerald-500/25 text-emerald-400 hover:bg-emerald-500/15'
                )}>
                {selLigne.statut === 'ACTIVE'
                  ? <><PauseCircle className="w-3 h-3" />Désactiver</>
                  : <><PlayCircle className="w-3 h-3" />Activer</>
                }
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { l: 'Équipements', v: selLigne.nbEquipements, color: 'text-slate-200' },
                { l: 'Score',       v: selLigne.scoreMoyen > 0 ? `${selLigne.scoreMoyen}%` : '—', hex: SC(selLigne.scoreMoyen) },
              ].map((k, i) => (
                <div key={i} className="bg-white/3 border border-white/5 rounded-xl p-3 text-center">
                  <div className={cn('text-sm font-black', k.color || '')} style={k.hex ? { color: k.hex } : {}}>{k.v}</div>
                  <div className="text-[7px] text-slate-500 font-bold uppercase mt-0.5">{k.l}</div>
                </div>
              ))}
            </div>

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
                  const IconComp = getEquipIcon(eq);
                  const colors   = getEquipColors(eq.type);
                  return (
                    <div key={eq.id} className="group/eqrow flex items-center gap-3 p-3 bg-white/3 border border-white/5 rounded-xl hover:bg-white/5 hover:border-white/10 transition-all">
                      <div className={cn('w-8 h-8 rounded-xl border flex items-center justify-center shrink-0', colors.bg, colors.border)}>
                        <IconComp className={cn('w-4 h-4', colors.text)} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold text-white truncate">{eq.name}</div>
                        <div className="text-[8px] text-slate-500">
                          {eq.type}{eq.sshHost ? ' · SSH' : ''}{eq.actionsOuvertes > 0 ? ` · ⚠ ${eq.actionsOuvertes}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {eq.lastScore !== null && <span className="text-xs font-black" style={{ color: SC(eq.lastScore) }}>{eq.lastScore}%</span>}
                        <div className={cn('w-2 h-2 rounded-full', r.dot, r.pulse && 'animate-pulse')} />
                        <button
                          onClick={() => onDeleteEquipement(eq.id, eq.name)}
                          className="opacity-0 group-hover/eqrow:opacity-100 p-1 rounded-lg text-slate-600 hover:text-rose-400 hover:bg-rose-500/10 transition-all"
                          title="Supprimer l'équipement">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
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
                          {l.nbEquipements} équip. · {l.statut}{l.lastAudit ? ` · #${l.lastAudit.id}` : ''}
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
                    const IconComp = getEquipIcon(eq);
                    const colors   = getEquipColors(eq.type);
                    return (
                      <div key={eq.id} className="flex items-center gap-3 p-3 bg-white/3 border border-white/5 rounded-xl">
                        <div className={cn('w-8 h-8 rounded-xl border flex items-center justify-center shrink-0', colors.bg, colors.border)}>
                          <IconComp className={cn('w-4 h-4', colors.text)} />
                        </div>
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
// CUSTOM SELECT — dark theme, pas de dropdown blanc natif
// ══════════════════════════════════════════════════════════════
const CustomSelect: React.FC<{
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  className?: string;
}> = ({ value, onChange, options, className }) => {
  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const current = options.find(o => o.value === value);

  const handleOpen = () => {
    if (!open && btnRef.current) setRect(btnRef.current.getBoundingClientRect());
    setOpen(v => !v);
  };

  useEffect(() => {
    if (!open) return;
    const upd = () => { if (btnRef.current) setRect(btnRef.current.getBoundingClientRect()); };
    window.addEventListener('scroll', upd, true);
    window.addEventListener('resize', upd);
    return () => { window.removeEventListener('scroll', upd, true); window.removeEventListener('resize', upd); };
  }, [open]);

  const DROP_H = 220;
  const spaceBelow = rect ? window.innerHeight - rect.bottom - 8 : 999;
  const goUp = rect ? spaceBelow < DROP_H && rect.top > DROP_H : false;
  const dropStyle: React.CSSProperties = rect ? {
    position: 'fixed',
    ...(goUp ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
    left: rect.left, width: rect.width,
    maxHeight: Math.min(DROP_H, goUp ? rect.top - 8 : spaceBelow),
    zIndex: 99999,
  } : {};

  return (
    <div className={cn('relative', className)}>
      <button ref={btnRef} type="button" onClick={handleOpen}
        className="w-full flex items-center justify-between px-3 py-2.5 bg-slate-800 border border-white/10 rounded-xl text-sm text-white hover:border-primary/40 transition-colors outline-none">
        <span className={current ? 'text-white' : 'text-slate-500'}>{current?.label || value}</span>
        <ChevronDown className={cn('w-3.5 h-3.5 text-slate-400 transition-transform shrink-0', open && 'rotate-180')} />
      </button>

      {open && createPortal(
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 99998 }} onClick={() => setOpen(false)} />
          <div style={dropStyle} className="bg-slate-800 border border-white/15 rounded-2xl shadow-2xl overflow-hidden">
            <div style={{ maxHeight: dropStyle.maxHeight }} className="overflow-y-auto">
              {options.map((opt, idx) => (
                <button key={`${opt.value}-${idx}`} type="button"
                  onClick={() => { onChange(opt.value); setOpen(false); }}
                  className={cn('w-full flex items-center gap-2 px-3 py-2.5 text-sm text-left transition-colors border-b border-white/5 last:border-0',
                    opt.value === value ? 'bg-primary/15 text-primary font-bold' : 'text-slate-200 hover:bg-white/8 hover:text-white')}>
                  <span className="w-4 shrink-0 flex items-center justify-center text-primary">
                    {opt.value === value && <Check className="w-3 h-3" />}
                  </span>
                  <span className="truncate">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
        </>,
        document.body
      )}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// MODAL CRÉATION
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

  const STATUT_OPTIONS = [
    { value: 'ACTIVE',      label: '🟢 Active' },
    { value: 'ARRET',       label: '🔴 À l\'arrêt' },
    { value: 'MAINTENANCE', label: '🟣 Maintenance' },
  ];

  const TYPE_OPTIONS = [
    { value: 'Équipement',  label: '⬡ Équipement' },
    { value: 'Automate',    label: '⚙ Automate' },
    { value: 'Capteur',     label: '📡 Capteur' },
    { value: 'Moteur',      label: '⚡ Moteur' },
    { value: 'Pompe',       label: '💧 Pompe' },
    { value: 'Convoyeur',   label: '📦 Convoyeur' },
    { value: 'Serveur',     label: '🖥 Serveur' },
    { value: 'Compresseur', label: '🌀 Compresseur' },
    { value: 'Chaudière',   label: '🔥 Chaudière' },
  ];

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
            className="w-full px-4 py-3 bg-slate-800 border border-white/10 rounded-2xl text-sm text-white outline-none focus:border-primary placeholder:text-slate-500 transition-colors" />
          <input value={f.code || ''} onChange={e => setF((p: any) => ({ ...p, code: e.target.value }))}
            placeholder="Code (ex: Z-AVS)"
            className="w-full px-4 py-3 bg-slate-800 border border-white/10 rounded-2xl text-sm text-white outline-none focus:border-primary placeholder:text-slate-500 transition-colors" />

          {type === 'zone' && (
            <>
              <textarea value={f.description} onChange={e => setF((p: any) => ({ ...p, description: e.target.value }))}
                placeholder="Description..." rows={2}
                className="w-full px-4 py-3 bg-slate-800 border border-white/10 rounded-2xl text-sm text-white outline-none focus:border-primary placeholder:text-slate-500 resize-none transition-colors" />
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
            <div>
              <label className="text-[9px] text-slate-500 font-bold uppercase tracking-widest block mb-1.5 px-1">Statut</label>
              <CustomSelect
                value={f.statut}
                onChange={v => setF((p: any) => ({ ...p, statut: v }))}
                options={STATUT_OPTIONS}
              />
            </div>
          )}

          {type === 'equipement' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <input value={f.identifier || ''} onChange={e => setF((p: any) => ({ ...p, identifier: e.target.value }))}
                  placeholder="Identifiant"
                  className="px-3 py-2.5 bg-slate-800 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-primary placeholder:text-slate-500 transition-colors" />
                <div>
                  <CustomSelect
                    value={f.type}
                    onChange={v => setF((p: any) => ({ ...p, type: v }))}
                    options={TYPE_OPTIONS}
                  />
                </div>
              </div>

              <button onClick={() => setSshOpen(v => !v)}
                className="text-[10px] text-violet-400 font-bold flex items-center gap-1.5 hover:text-violet-300 transition-all">
                <Terminal className="w-3 h-3" />{sshOpen ? '▲ Masquer SSH' : '▼ Configurer SSH'}
              </button>
              <AnimatePresence>
                {sshOpen && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <div className="space-y-2 p-4 bg-violet-500/5 border border-violet-500/15 rounded-2xl">
                      <input value={f.ssh_host || ''} onChange={e => setF((p: any) => ({ ...p, ssh_host: e.target.value }))}
                        placeholder="Host (192.168.x.x)"
                        className="w-full px-3 py-2 bg-slate-800 border border-white/10 rounded-xl text-xs text-white font-mono outline-none focus:border-violet-400 placeholder:text-slate-500 transition-colors" />
                      <div className="grid grid-cols-2 gap-2">
                        <input value={f.ssh_user || ''} onChange={e => setF((p: any) => ({ ...p, ssh_user: e.target.value }))}
                          placeholder="Utilisateur"
                          className="px-3 py-2 bg-slate-800 border border-white/10 rounded-xl text-xs text-white font-mono outline-none focus:border-violet-400 placeholder:text-slate-500 transition-colors" />
                        <input value={f.ssh_port || '22'} onChange={e => setF((p: any) => ({ ...p, ssh_port: e.target.value }))}
                          placeholder="Port"
                          className="px-3 py-2 bg-slate-800 border border-white/10 rounded-xl text-xs text-white font-mono outline-none focus:border-violet-400 placeholder:text-slate-500 transition-colors" />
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
// COMPOSANT PRINCIPAL
// ══════════════════════════════════════════════════════════════
type View = 'factory' | 'zone';

export const Cartographie: React.FC = () => {
  const navigate = useNavigate();

  const [rawData,           setRawData]           = useState<{ zones: Zone[]; stats: Stats } | null>(null);
  const [loading,           setLoading]           = useState(true);
  const [error,             setError]             = useState<string | null>(null);
  const [view,              setView]              = useState<View>('factory');
  const [selZone,           setSelZone]           = useState<Zone | null>(null);
  const [zoom,              setZoom]              = useState(1);
  const [search,            setSearch]            = useState('');
  const [modal,             setModal]             = useState<{ type: 'zone' | 'ligne' | 'equipement'; ligneId?: number } | null>(null);
  const [saving,            setSaving]            = useState(false);
  const [panelOpen,         setPanelOpen]         = useState(false);
  const [auditDetailLigne,  setAuditDetailLigne]  = useState<Ligne | null>(null);
  const [filterStatut,      setFilterStatut]      = useState<string>('ALL');   // ALL | OK | Warning | Error | MAINTENANCE
  const [filterScore,       setFilterScore]       = useState<string>('ALL');   // ALL | high | mid | low
  const [showFilters,       setShowFilters]       = useState(false);
  const [exportLoading,     setExportLoading]     = useState(false);
  const [liveMode,          setLiveMode]          = useState(false);
  const [toasts,            setToasts]            = useState<any[]>([]);
  const [timelineLigne,     setTimelineLigne]     = useState<Ligne | null>(null);
  const socketRef = useRef<any>(null);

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

  // Live mode — refresh automatique toutes les 30s
  useEffect(() => {
    if (!liveMode) return;
    const interval = setInterval(() => load(), 30_000);
    return () => clearInterval(interval);
  }, [liveMode, load]);

  // ── Socket.io — notifications temps réel ──────────────────
  useEffect(() => {
    const token = tokenStorage.getAccess();
    if (!token) return;

    // Connexion dynamique — pas besoin d'installer socket.io-client si déjà dans le projet
    let socket: any;
    try {
      // Utilise l'instance socket globale si disponible (définie dans main.tsx ou App.tsx)
      const globalSocket = (window as any).__auditSocket;
      if (globalSocket) {
        socket = globalSocket;
      } else {
        // Import dynamique en fallback
        import('socket.io-client').then(({ io }) => {
          socket = io(window.location.origin, {
            auth: { token },
            transports: ['websocket'],
          });
          socket.emit('register', 'me');
          socketRef.current = socket;
          socket.on('politique:alert', (data: any) => {
            addToast('error', `⚠ Politique FAIL — ${data.name}`, `Valeur actuelle : ${data.value ?? '—'}`, );
          });
          socket.on('equipement:statut', (data: any) => {
            if (data.statut === 'Error') addToast('error', `Équipement en erreur`, data.name || 'Équipement inconnu');
            else if (data.statut === 'Warning') addToast('warning', `Avertissement équipement`, data.name || '');
          });
        }).catch(() => {});
      }
    } catch {}
    return () => { if (socketRef.current) socketRef.current.off('politique:alert'); };
  }, []);

  const addToast = (type: 'error'|'warning'|'info'|'success', title: string, body: string) => {
    const id = Math.random().toString(36).slice(2);
    setToasts(prev => [...prev.slice(-4), { id, type, title, body, ts: Date.now() }]);
  };

  const dismissToast = (id: string) => setToasts(prev => prev.filter(t => t.id !== id));

  // ── Drag & drop équipement vers une autre ligne ─────────────
  const handleDropEquipement = async (eqId: number, toLigneId: number) => {
    // Trouver la ligne source
    const allLignes = currentZone?.lignes || [];
    const srcLigne  = allLignes.find(l => l.equipements.some(e => e.id === eqId));
    if (!srcLigne || srcLigne.id === toLigneId) return;
    const eq = srcLigne.equipements.find(e => e.id === eqId);
    if (!eq) return;
    try {
      await api.put(`/cartographie/equipements/${eqId}`, {
        name:       eq.name,
        identifier: eq.identifier,
        type:       eq.type,
        statut:     eq.statut,
        ssh_host:   eq.sshHost,
        ssh_user:   eq.sshUser,
        ssh_port:   eq.sshPort,
        ligne_id:   toLigneId,
      });
      addToast('success', 'Équipement déplacé', `${eq.name} → ${allLignes.find(l => l.id === toLigneId)?.name || ''}`);
      await load();
    } catch (e: any) {
      addToast('error', 'Erreur déplacement', e.response?.data?.message || 'Impossible de déplacer');
    }
  };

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

  const handleDeleteEquipement = async (eqId: number, eqName: string) => {
    if (!confirm(`Supprimer l'équipement "${eqName}" ?`)) return;
    try {
      await api.delete(`/cartographie/equipements/${eqId}`);
      await load();
    } catch (e: any) { alert(e.response?.data?.message || 'Erreur lors de la suppression.'); }
  };

  const handleToggleLigne = async (ligne: Ligne) => {
    const next = ligne.statut === 'ACTIVE' ? 'ARRET' : 'ACTIVE';
    const label = next === 'ACTIVE' ? 'activer' : 'désactiver';
    if (!confirm(`Voulez-vous ${label} la ligne "${ligne.name}" ?`)) return;
    try {
      await api.put(`/cartographie/lignes/${ligne.id}`, {
        name:   ligne.name,
        code:   ligne.code,
        statut: next,
      });
      await load();
    } catch (e: any) { alert(e.response?.data?.message || 'Erreur lors de la mise à jour.'); }
  };

  // ── Export rapport PDF ──────────────────────────────────────
  const handleExportPDF = async () => {
    setExportLoading(true);
    try {
      // Génération HTML → impression navigateur (pas de lib externe nécessaire)
      const z = rawData?.zones || [];
      const s = rawData?.stats;
      const scoreColor = (sc: number | null) =>
        sc === null ? '#475569' : sc >= 85 ? '#10b981' : sc >= 70 ? '#f59e0b' : '#ef4444';

      const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8"/>
  <title>Rapport Cartographie — ${new Date().toLocaleDateString('fr-FR')}</title>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family: system-ui, sans-serif; background:#fff; color:#1e293b; padding:40px; }
    h1 { font-size:24px; font-weight:900; color:#0f172a; margin-bottom:4px; letter-spacing:-0.5px; }
    .subtitle { font-size:11px; color:#64748b; text-transform:uppercase; letter-spacing:2px; margin-bottom:32px; }
    .stats-row { display:flex; gap:16px; margin-bottom:32px; }
    .stat-box { flex:1; background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:16px; text-align:center; }
    .stat-val { font-size:24px; font-weight:900; }
    .stat-lbl { font-size:9px; color:#94a3b8; text-transform:uppercase; letter-spacing:1px; margin-top:4px; }
    .zone-block { margin-bottom:28px; border:1px solid #e2e8f0; border-radius:16px; overflow:hidden; }
    .zone-header { padding:14px 20px; display:flex; align-items:center; justify-content:space-between; }
    .zone-name { font-size:13px; font-weight:900; text-transform:uppercase; letter-spacing:1px; }
    .score-pill { font-size:13px; font-weight:900; padding:4px 12px; border-radius:999px; }
    .ligne-row { padding:10px 20px; border-top:1px solid #f1f5f9; display:flex; align-items:center; gap:12px; background:#fafafa; }
    .ligne-name { font-size:11px; font-weight:700; flex:1; }
    .badge { font-size:9px; font-weight:700; padding:2px 8px; border-radius:999px; text-transform:uppercase; }
    .eq-list { padding:8px 20px 12px 48px; display:flex; flex-wrap:wrap; gap:6px; background:#fff; border-top:1px solid #f1f5f9; }
    .eq-chip { font-size:9px; font-weight:700; padding:3px 10px; border-radius:999px; background:#f1f5f9; color:#475569; border:1px solid #e2e8f0; }
    .footer { margin-top:40px; padding-top:16px; border-top:1px solid #e2e8f0; font-size:10px; color:#94a3b8; display:flex; justify-content:space-between; }
    @media print { body { padding:20px; } }
  </style>
</head>
<body>
  <h1>Rapport Cartographie</h1>
  <div class="subtitle">Généré le ${new Date().toLocaleDateString('fr-FR', { weekday:'long', year:'numeric', month:'long', day:'numeric' })} à ${new Date().toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' })}</div>
  <div class="stats-row">
    ${[
      { l:'Zones',       v: s?.totalZones       || 0, c:'#3b82f6' },
      { l:'Lignes',      v: s?.totalLignes      || 0, c:'#8b5cf6' },
      { l:'Équipements', v: s?.totalEquipements || 0, c:'#06b6d4' },
      { l:'Score global', v: (s?.scoreGlobal || 0)+'%', c: scoreColor(s?.scoreGlobal || 0) },
      { l:'Retards',     v: s?.actionsRetard    || 0, c: (s?.actionsRetard||0)>0?'#ef4444':'#10b981' },
    ].map(st => `<div class="stat-box"><div class="stat-val" style="color:${st.c}">${st.v}</div><div class="stat-lbl">${st.l}</div></div>`).join('')}
  </div>
  ${z.map(zone => `
  <div class="zone-block">
    <div class="zone-header" style="background:${zone.color}15; border-bottom:2px solid ${zone.color}40">
      <div>
        <div class="zone-name" style="color:${zone.color}">${zone.name}</div>
        ${zone.code ? `<div style="font-size:9px;color:#94a3b8;margin-top:2px">${zone.code}</div>` : ''}
      </div>
      <div class="score-pill" style="background:${scoreColor(zone.scoreMoyen)}20;color:${scoreColor(zone.scoreMoyen)}">
        ${zone.scoreMoyen > 0 ? zone.scoreMoyen+'%' : '—'}
      </div>
    </div>
    ${zone.lignes.map(l => `
    <div>
      <div class="ligne-row">
        <div style="width:8px;height:8px;border-radius:50%;background:${l.statut==='ACTIVE'?'#10b981':l.statut==='MAINTENANCE'?'#8b5cf6':'#f59e0b'}"></div>
        <div class="ligne-name">${l.name}${l.code ? ` <span style="color:#94a3b8;font-weight:400">(${l.code})</span>` : ''}</div>
        <span class="badge" style="background:${l.statut==='ACTIVE'?'#dcfce7':l.statut==='MAINTENANCE'?'#ede9fe':'#fef3c7'};color:${l.statut==='ACTIVE'?'#166534':l.statut==='MAINTENANCE'?'#6b21a8':'#92400e'}">${l.statut}</span>
        ${l.scoreMoyen > 0 ? `<span style="font-size:11px;font-weight:900;color:${scoreColor(l.scoreMoyen)}">${l.scoreMoyen}%</span>` : ''}
        <span style="font-size:9px;color:#94a3b8">${l.nbEquipements} équip.</span>
        ${l.totalAudits > 0 ? `<span style="font-size:9px;color:#94a3b8">${l.totalAudits} audit(s)</span>` : ''}
      </div>
      ${l.equipements.length > 0 ? `<div class="eq-list">${l.equipements.map(e => `<span class="eq-chip">${e.name}${e.lastScore !== null ? ' — '+e.lastScore+'%' : ''}</span>`).join('')}</div>` : ''}
    </div>`).join('')}
    ${zone.equipementsSansLigne.length > 0 ? `
    <div class="eq-list" style="border-top:1px solid #f1f5f9">
      <span style="font-size:9px;color:#94a3b8;font-weight:700;text-transform:uppercase;align-self:center">Sans ligne :</span>
      ${zone.equipementsSansLigne.map(e => `<span class="eq-chip">${e.name}</span>`).join('')}
    </div>` : ''}
  </div>`).join('')}
  <div class="footer">
    <span>AuditPro360 — Rapport auto-généré</span>
    <span>${z.length} zones · ${s?.totalEquipements||0} équipements · Score global ${s?.scoreGlobal||0}%</span>
  </div>
</body>
</html>`;

      const win = window.open('', '_blank');
      if (win) {
        win.document.write(html);
        win.document.close();
        setTimeout(() => { win.focus(); win.print(); }, 500);
      }
    } finally {
      setExportLoading(false);
    }
  };

  // ── Navigation vers l'audit clôturé ──────────────────────────
  // Adapte le rôle dans l'URL selon l'utilisateur connecté si besoin
  // ── Navigation vers audit clôturé ──────────────────────────
  // Route existante : /manager/historique (filtre par audit ID via state)
  const handleNavigateToAudit = (auditId: number) => {
    setAuditDetailLigne(null);
    setTimelineLigne(null);
    // Passe l'auditId dans le state react-router pour que Historique puisse filtrer
    navigate('/manager/historique', { state: { auditId } });
  };

  const goToZone      = (zone: Zone) => { setSelZone(zone); setView('zone'); setPanelOpen(true); };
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

  const zones       = rawData?.zones || [];
  const stats       = rawData?.stats;

  // Filtres combinés : texte + statut équipements + score
  const filtered = zones.filter(z => {
    if (search && !z.name.toLowerCase().includes(search.toLowerCase()) && !z.code?.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterStatut !== 'ALL') {
      const allEq = z.lignes.flatMap(l => l.equipements).concat(z.equipementsSansLigne);
      if (!allEq.some(e => e.statut === filterStatut)) return false;
    }
    if (filterScore !== 'ALL') {
      const s = z.scoreMoyen;
      if (filterScore === 'high' && s < 85) return false;
      if (filterScore === 'mid'  && (s < 70 || s >= 85)) return false;
      if (filterScore === 'low'  && s >= 70) return false;
    }
    return true;
  });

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
          {/* Badge alerte si erreurs */}
          {zones.some(z => z.lignes.flatMap(l => l.equipements).concat(z.equipementsSansLigne).some(e => e.statut === 'Error')) && (
            <div className="flex items-center gap-1.5 px-2 py-1 bg-rose-500/10 border border-rose-500/20 rounded-lg mr-2">
              <div className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
              <span className="text-[8px] text-rose-400 font-black uppercase">Alertes actives</span>
            </div>
          )}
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

        <div className="flex items-center gap-2 flex-wrap">
          {/* Recherche */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Zone..."
              className="pl-9 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white outline-none focus:border-primary w-32 placeholder:text-slate-600 transition-colors" />
          </div>

          {/* Bouton Filtres */}
          <button onClick={() => setShowFilters(v => !v)}
            className={cn('flex items-center gap-1.5 px-3 py-2 border rounded-xl text-xs font-bold transition-all',
              showFilters || filterStatut !== 'ALL' || filterScore !== 'ALL'
                ? 'bg-primary/15 border-primary/30 text-primary'
                : 'bg-white/5 border-white/10 text-slate-400 hover:text-white')}>
            <Filter className="w-3.5 h-3.5" />
            Filtres
            {(filterStatut !== 'ALL' || filterScore !== 'ALL') && (
              <span className="w-1.5 h-1.5 rounded-full bg-primary" />
            )}
          </button>

          {/* Zoom */}
          <div className="flex bg-white/5 border border-white/10 rounded-xl overflow-hidden">
            <button onClick={() => setZoom(v => Math.max(0.5, v - 0.15))} className="p-2 hover:bg-white/10 text-slate-400 hover:text-white border-r border-white/10 transition-all"><ZoomOut className="w-3.5 h-3.5" /></button>
            <span className="px-3 text-xs font-mono text-slate-400 flex items-center min-w-[44px] justify-center">{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom(v => Math.min(2, v + 0.15))} className="p-2 hover:bg-white/10 text-slate-400 hover:text-white border-l border-white/10 transition-all"><ZoomIn className="w-3.5 h-3.5" /></button>
            <button onClick={() => setZoom(1)} className="p-2 hover:bg-white/10 text-slate-400 hover:text-white border-l border-white/10 transition-all"><RotateCcw className="w-3 h-3" /></button>
          </div>

          {/* Live mode */}
          <button onClick={() => setLiveMode(v => !v)}
            title={liveMode ? 'Désactiver le refresh auto' : 'Activer le refresh auto (30s)'}
            className={cn('p-2 border rounded-xl transition-all',
              liveMode ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400' : 'bg-white/5 border-white/10 text-slate-500 hover:text-white')}>
            {liveMode ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          </button>

          {/* Export PDF */}
          <button onClick={handleExportPDF} disabled={exportLoading}
            className="flex items-center gap-1.5 px-3 py-2 bg-white/5 border border-white/10 text-slate-400 hover:text-white hover:bg-white/10 rounded-xl text-xs font-bold transition-all disabled:opacity-50">
            {exportLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            Export
          </button>

          {/* Nouvelle zone */}
          <button onClick={() => setModal({ type: 'zone' })}
            className="flex items-center gap-2 px-4 py-2 bg-primary/12 border border-primary/25 text-primary rounded-xl text-xs font-black uppercase hover:bg-primary hover:text-slate-950 transition-all">
            <Plus className="w-3.5 h-3.5" />Zone
          </button>
        </div>
      </div>

      {/* PANNEAU FILTRES */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="relative z-40 overflow-hidden shrink-0 bg-slate-950/90 backdrop-blur border-b border-white/5"
          >
            <div className="flex items-center gap-6 px-6 py-3 flex-wrap">
              {/* Filtre statut équipement */}
              <div className="flex items-center gap-2">
                <span className="text-[9px] text-slate-500 font-black uppercase tracking-widest">Statut équip.</span>
                <div className="flex gap-1">
                  {[
                    { v: 'ALL',         l: 'Tous',        cls: 'bg-white/5 border-white/10 text-slate-400' },
                    { v: 'OK',          l: 'OK',          cls: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400' },
                    { v: 'Warning',     l: 'Warning',     cls: 'bg-amber-500/10 border-amber-500/25 text-amber-400' },
                    { v: 'Error',       l: 'Erreur',      cls: 'bg-rose-500/10 border-rose-500/25 text-rose-400' },
                    { v: 'MAINTENANCE', l: 'Maintenance', cls: 'bg-violet-500/10 border-violet-500/25 text-violet-400' },
                  ].map(opt => (
                    <button key={opt.v}
                      onClick={() => setFilterStatut(opt.v)}
                      className={cn('px-3 py-1 border rounded-lg text-[9px] font-bold uppercase transition-all',
                        filterStatut === opt.v ? opt.cls + ' ring-1 ring-current' : 'bg-white/3 border-white/8 text-slate-500 hover:text-slate-300')}>
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>

              <div className="w-px h-5 bg-white/8" />

              {/* Filtre score */}
              <div className="flex items-center gap-2">
                <span className="text-[9px] text-slate-500 font-black uppercase tracking-widest">Score zone</span>
                <div className="flex gap-1">
                  {[
                    { v: 'ALL',  l: 'Tous',    cls: 'bg-white/5 border-white/10 text-slate-400' },
                    { v: 'high', l: '≥ 85%',   cls: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400' },
                    { v: 'mid',  l: '70–84%',  cls: 'bg-amber-500/10 border-amber-500/25 text-amber-400' },
                    { v: 'low',  l: '< 70%',   cls: 'bg-rose-500/10 border-rose-500/25 text-rose-400' },
                  ].map(opt => (
                    <button key={opt.v}
                      onClick={() => setFilterScore(opt.v)}
                      className={cn('px-3 py-1 border rounded-lg text-[9px] font-bold uppercase transition-all',
                        filterScore === opt.v ? opt.cls + ' ring-1 ring-current' : 'bg-white/3 border-white/8 text-slate-500 hover:text-slate-300')}>
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>

              <div className="w-px h-5 bg-white/8" />

              {/* Reset */}
              {(filterStatut !== 'ALL' || filterScore !== 'ALL') && (
                <button
                  onClick={() => { setFilterStatut('ALL'); setFilterScore('ALL'); }}
                  className="flex items-center gap-1 px-3 py-1 bg-rose-500/8 border border-rose-500/20 text-rose-400 rounded-lg text-[9px] font-bold hover:bg-rose-500/15 transition-all">
                  <X className="w-3 h-3" />Réinitialiser
                </button>
              )}

              {/* Résultat */}
              <span className="ml-auto text-[9px] text-slate-500 font-mono">
                {filtered.length} / {zones.length} zone{zones.length !== 1 ? 's' : ''}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CORPS */}
      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 overflow-auto">
          <motion.div animate={{ scale: zoom }} transition={{ type: 'spring', stiffness: 200, damping: 25 }} className="origin-top-left">
            <AnimatePresence mode="wait">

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
                    <div className="ml-auto flex items-center gap-3">
                      {liveMode && (
                        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                          <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          <span className="text-[9px] text-emerald-400 font-bold uppercase tracking-widest">Live 30s</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                        <span className="text-[9px] text-primary font-bold uppercase tracking-widest">Monitoring actif</span>
                      </div>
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
                  {/* Légende icônes */}
                  <div className="flex items-center gap-5 mt-8 flex-wrap">
                    {[
                      { Icon: Cpu,          label: 'Automate',   cls: 'text-blue-400'   },
                      { Icon: Radio,        label: 'Capteur',    cls: 'text-cyan-400'   },
                      { Icon: Server,       label: 'Serveur',    cls: 'text-purple-400' },
                      { Icon: Zap,          label: 'Moteur',     cls: 'text-yellow-400' },
                      { Icon: Droplets,     label: 'Pompe',      cls: 'text-sky-400'    },
                      { Icon: CircuitBoard, label: 'Équipement', cls: 'text-indigo-400' },
                    ].map(({ Icon, label, cls }, i) => (
                      <div key={i} className="flex items-center gap-1.5">
                        <Icon className={cn('w-3 h-3', cls)} />
                        <span className="text-[9px] text-slate-500 font-bold uppercase tracking-widest">{label}</span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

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
                        onAddEq={() => setModal({ type: 'equipement', ligneId: l.id })}
                        onOpenAuditDetail={() => setAuditDetailLigne(l)}
                        onToggleStatut={() => handleToggleLigne(l)}
                        onDropEq={handleDropEquipement}
                        onOpenTimeline={() => setTimelineLigne(l)}
                        allLignes={currentZone.lignes}
                      />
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
              onDeleteEquipement={handleDeleteEquipement}
              onAddLigne={() => setModal({ type: 'ligne' })}
              onAddEquipement={(ligneId) => setModal({ type: 'equipement', ligneId })}
              onToggleLigne={handleToggleLigne}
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
        {auditDetailLigne && (
          <AuditDetailModal
            ligne={auditDetailLigne}
            onClose={() => setAuditDetailLigne(null)}
            onNavigateToAudit={handleNavigateToAudit}
          />
        )}
        {saving && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        )}
        {timelineLigne && (
          <TimelineModal
            ligne={timelineLigne}
            onClose={() => setTimelineLigne(null)}
            onNavigate={handleNavigateToAudit}
          />
        )}
      </AnimatePresence>

      {/* TOASTS notifications temps réel */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};