import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Shield, Server, Activity, FileText, HardDrive,
  Package, Wifi, Users, Lock,
  Bell, Play, RefreshCw, Loader2, AlertCircle,
  CheckCircle2, AlertTriangle, Clock, ChevronDown,
  ChevronUp, Zap, Brain, ArrowRight, X,
  TrendingUp, TrendingDown, Minus, BarChart3,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { io as socketIO } from 'socket.io-client';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, ReferenceLine,
} from 'recharts';
import { cn } from '../../lib/utils';
import api from '../../api';

// ══════════════════════════════════════════════════════════════
//  DESIGN TOKENS
// ══════════════════════════════════════════════════════════════
const card  = 'bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-2xl shadow-sm';
const label = 'text-[9px] font-black uppercase tracking-widest';

// ── Types ─────────────────────────────────────────────────────
interface PolicyResult {
  id:          string;
  status:      'OK' | 'WARNING' | 'CRITICAL' | 'PENDING' | 'RUNNING';
  score:       number | null;
  lastRun:     string | null;
  details:     string;
  alerts:      number;
  machineIp?:  string;
  suggestions: string[];
}

interface Policy {
  id:       string;
  label:    string;
  desc:     string;
  icon:     React.FC<any>;
  schedule: string;
  accent:   string;
  weight:   number;
}

interface SocketAlert {
  id:          number;
  name:        string;
  status:      string;
  value:       string;
  severity:    string;
  suggestions: string[];
  timestamp:   string;
}

interface HistoryPoint {
  time:  string;
  cpu?:  number;
  ram?:  number;
  disk?: number;
}

// ── Politiques définies ────────────────────────────────────────
const POLICIES: Policy[] = [
  { id:'ssh',     label:'Sécurité SSH',           desc:'Bruteforce, root login, clés non autorisées', icon:Shield,    schedule:'08:00 / jour',  accent:'#ef4444', weight:30 },
  { id:'health',  label:'État des serveurs',       desc:'CPU, RAM, disque, température',               icon:Server,    schedule:'toutes 10 min', accent:'#3b82f6', weight:20 },
  { id:'uptime',  label:'Disponibilité services',  desc:'HTTP, DB, API, ping machines',                icon:Activity,  schedule:'toutes 5 min',  accent:'#10b981', weight:15 },
  { id:'logs',    label:'Audit des logs',           desc:'auth.log, syslog, anomalies',                 icon:FileText,  schedule:'08:00 / jour',  accent:'#f59e0b', weight:15 },
  { id:'backup',  label:'Vérification backups',     desc:'Présence, taille, checksum',                  icon:HardDrive, schedule:'08:00 / jour',  accent:'#8b5cf6', weight:5  },
  { id:'updates', label:'Gestion des mises à jour', desc:'Paquets obsolètes, CVE critiques',            icon:Package,   schedule:'08:00 / jour',  accent:'#f97316', weight:10 },
  { id:'network', label:'Surveillance réseau',      desc:'Switch, routeurs, bande passante',            icon:Wifi,      schedule:'toutes 5 min',  accent:'#06b6d4', weight:5  },
  { id:'users',   label:'Audit utilisateurs',       desc:'Comptes inactifs, privilèges admin',          icon:Users,     schedule:'02:00 / jour',  accent:'#ec4899', weight:10 },
  { id:'files',   label:'Intégrité fichiers',       desc:'/etc/passwd, sshd_config (sha256)',           icon:Lock,      schedule:'08:00 / jour',  accent:'#14b8a6', weight:10 },
];

// ── Status config ──────────────────────────────────────────────
const STATUS_CFG = {
  OK:       { label:'Conforme',   icon:CheckCircle2,  color:'text-emerald-500', bg:'bg-emerald-500/10 border-emerald-500/20' },
  WARNING:  { label:'Attention',  icon:AlertTriangle, color:'text-amber-500',   bg:'bg-amber-500/10 border-amber-500/20'     },
  CRITICAL: { label:'Critique',   icon:AlertCircle,   color:'text-rose-500',    bg:'bg-rose-500/10 border-rose-500/20'       },
  PENDING:  { label:'En attente', icon:Clock,         color:'text-slate-400',   bg:'bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10' },
  RUNNING:  { label:'En cours',   icon:Loader2,       color:'text-primary',     bg:'bg-primary/10 border-primary/20'         },
};
const getStatus = (s: string) => STATUS_CFG[s as keyof typeof STATUS_CFG] || STATUS_CFG.PENDING;

// ══════════════════════════════════════════════════════════════
//  NOTIFICATION TOAST
// ══════════════════════════════════════════════════════════════
function AlertToast({ alert, onClose }: { alert: SocketAlert; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 8000);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0, x: 300, scale: 0.9 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 300, scale: 0.9 }}
      className="flex items-start gap-3 p-4 bg-rose-950 border border-rose-500/40 rounded-2xl shadow-2xl shadow-rose-500/20 max-w-sm w-full"
    >
      <div className="w-8 h-8 rounded-xl bg-rose-500/20 flex items-center justify-center shrink-0">
        <AlertCircle className="w-4 h-4 text-rose-400" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[9px] font-black uppercase tracking-widest text-rose-400">Alerte Critique</span>
          <span className="text-[9px] text-rose-500/60">
            {new Date(alert.timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
        <p className="text-sm font-bold text-rose-200">{alert.name}</p>
        <p className="text-xs text-rose-400 mt-0.5">Valeur : <span className="font-mono font-bold">{alert.value}</span></p>
        {alert.suggestions?.[0] && (
          <p className="text-[10px] text-rose-500/80 mt-1 flex items-center gap-1">
            <ArrowRight className="w-2.5 h-2.5 shrink-0" />
            {alert.suggestions[0]}
          </p>
        )}
      </div>
      <button onClick={onClose} className="text-rose-500/60 hover:text-rose-300 transition-colors shrink-0">
        <X className="w-3.5 h-3.5" />
      </button>
    </motion.div>
  );
}

// ══════════════════════════════════════════════════════════════
//  SCORE GAUGE
// ══════════════════════════════════════════════════════════════
function ScoreGauge({ score }: { score: number }) {
  const color = score >= 80 ? '#10b981' : score >= 50 ? '#f59e0b' : '#ef4444';
  const lbl   = score >= 80 ? 'Excellent' : score >= 50 ? 'Moyen' : 'Critique';
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-28 h-28">
        <svg width="112" height="112" viewBox="0 0 112 112">
          <circle cx="56" cy="56" r="46" fill="none" stroke="rgba(148,163,184,0.15)" strokeWidth="10" />
          <circle cx="56" cy="56" r="46" fill="none" stroke={color} strokeWidth="10"
            strokeDasharray={`${2 * Math.PI * 46}`}
            strokeDashoffset={`${2 * Math.PI * 46 * (1 - score / 100)}`}
            strokeLinecap="round" transform="rotate(-90 56 56)"
            style={{ transition: 'stroke-dashoffset .7s ease' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-black" style={{ color }}>{score}</span>
          <span className="text-[9px] font-bold text-slate-400">/100</span>
        </div>
      </div>
      <span className="text-xs font-bold" style={{ color }}>{lbl}</span>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
//  GRAPHIQUE HISTORIQUE
// ══════════════════════════════════════════════════════════════
const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-900 border border-white/10 rounded-xl p-3 shadow-2xl">
      <p className="text-[10px] font-bold text-slate-400 mb-2">{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-2 text-xs">
          <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-slate-300 font-medium">{p.dataKey.toUpperCase()}</span>
          <span className="font-black ml-2" style={{ color: p.color }}>{p.value}%</span>
        </div>
      ))}
    </div>
  );
};

function HistoriqueChart({ data }: { data: HistoryPoint[] }) {
  const last    = data[data.length - 1] || {};
  const metrics = [
    { key: 'cpu',  label: 'CPU',    color: '#ef4444', threshold: 85 },
    { key: 'ram',  label: 'RAM',    color: '#f97316', threshold: 80 },
    { key: 'disk', label: 'Disque', color: '#8b5cf6', threshold: 90 },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(card, 'p-5 space-y-4')}
    >
      {/* Header */}
      <div className="flex items-center gap-2">
        <BarChart3 className="w-4 h-4 text-primary" />
        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white">Historique des ressources</h3>
          <p className="text-[10px] text-slate-400">24 dernières heures — {data.length} points</p>
        </div>
      </div>

      {/* KPI pills */}
      <div className="flex gap-2 flex-wrap">
        {metrics.map(m => {
          const val    = last[m.key as keyof HistoryPoint] as number | undefined;
          const isHigh = val !== undefined && val > m.threshold;
          const vals   = data.filter(d => d[m.key as keyof HistoryPoint] !== undefined).map(d => d[m.key as keyof HistoryPoint] as number);
          const diff   = vals.length >= 2 ? vals[vals.length - 1] - vals[0] : 0;
          const TrendIcon = diff > 10 ? TrendingUp : diff < -10 ? TrendingDown : Minus;
          return (
            <div key={m.key} className={cn(
              'flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs',
              isHigh ? 'bg-rose-500/8 border-rose-500/20' : 'bg-slate-50 dark:bg-white/3 border-slate-100 dark:border-white/8'
            )}>
              <span className="w-2 h-2 rounded-full" style={{ background: m.color }} />
              <span className="font-bold text-slate-600 dark:text-slate-300">{m.label}</span>
              <span className={cn('font-black font-mono', isHigh ? 'text-rose-500' : 'text-slate-900 dark:text-white')}>
                {val !== undefined ? `${val}%` : '—'}
              </span>
              {vals.length >= 2 && (
                <TrendIcon className={cn('w-3 h-3', diff > 10 ? 'text-rose-400' : diff < -10 ? 'text-emerald-400' : 'text-slate-400')} />
              )}
              {isHigh && <span className="text-[8px] font-black text-rose-500 uppercase">⚠ Seuil</span>}
            </div>
          );
        })}
      </div>

      {/* Graphique */}
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
          <XAxis dataKey="time" tick={{ fontSize: 9, fill: '#64748b' }} tickLine={false} axisLine={false} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: '#64748b' }} tickLine={false} axisLine={false} tickFormatter={v => `${v}%`} />
          <Tooltip content={<CustomTooltip />} />
          <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '8px' }} formatter={(v: string) => v.toUpperCase()} />
          <ReferenceLine y={85} stroke="#ef4444" strokeDasharray="4 4" strokeOpacity={0.3} />
          <ReferenceLine y={80} stroke="#f97316" strokeDasharray="4 4" strokeOpacity={0.3} />
          <ReferenceLine y={90} stroke="#8b5cf6" strokeDasharray="4 4" strokeOpacity={0.3} />
          <Line type="monotone" dataKey="cpu"  stroke="#ef4444" strokeWidth={2} dot={{ r: 3, fill: '#ef4444' }} activeDot={{ r: 5 }} connectNulls name="cpu"  />
          <Line type="monotone" dataKey="ram"  stroke="#f97316" strokeWidth={2} dot={{ r: 3, fill: '#f97316' }} activeDot={{ r: 5 }} connectNulls name="ram"  />
          <Line type="monotone" dataKey="disk" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 3, fill: '#8b5cf6' }} activeDot={{ r: 5 }} connectNulls name="disk" />
        </LineChart>
      </ResponsiveContainer>
    </motion.div>
  );
}

// ══════════════════════════════════════════════════════════════
//  POLICY CARD
// ══════════════════════════════════════════════════════════════
function PolicyCard({ policy, result, onRun, running, isNew }: {
  policy:  Policy;
  result:  PolicyResult | null;
  onRun:   (id: string) => void;
  running: boolean;
  isNew:   boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const Icon       = policy.icon;
  const sc         = result ? getStatus(result.status) : getStatus('PENDING');
  const StatusIcon = sc.icon;

  useEffect(() => {
    if (isNew && result?.status === 'CRITICAL') setExpanded(true);
  }, [isNew, result?.status]);

  return (
    <motion.div layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      className={cn(card, 'overflow-hidden transition-all', isNew && result?.status === 'CRITICAL' && 'ring-1 ring-rose-500/30')}
    >
      <div className="p-4 flex items-center gap-4">
        <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0" style={{ background: `${policy.accent}15` }}>
          <Icon style={{ color: policy.accent, width: 18, height: 18 }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold text-slate-900 dark:text-white">{policy.label}</span>
            <span className={cn('flex items-center gap-1 px-1.5 py-0.5 rounded-lg text-[8px] font-black uppercase border', sc.bg, sc.color)}>
              <StatusIcon className={cn('w-2.5 h-2.5', result?.status === 'RUNNING' && 'animate-spin')} />
              {sc.label}
            </span>
            {isNew && result?.status === 'CRITICAL' && (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}
                className="px-1.5 py-0.5 bg-rose-500 text-white rounded-md text-[8px] font-black uppercase animate-pulse">
                Nouveau !
              </motion.span>
            )}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">{policy.desc}</div>
          <div className="flex items-center gap-3 mt-1 flex-wrap">
            <span className="flex items-center gap-1 text-[9px] text-slate-400"><Clock className="w-2.5 h-2.5" />{policy.schedule}</span>
            {result?.lastRun && (
              <span className="text-[9px] text-slate-400">
                Dernier run : {new Date(result.lastRun).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            {result?.alerts !== undefined && result.alerts > 0 && (
              <span className="flex items-center gap-1 text-[9px] font-bold text-rose-500">
                <Bell className="w-2.5 h-2.5" />{result.alerts} alerte{result.alerts > 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {result?.score !== null && result?.score !== undefined && (
            <span className={cn('text-lg font-black font-mono',
              result.score >= 80 ? 'text-emerald-500' : result.score >= 50 ? 'text-amber-500' : 'text-rose-500')}>
              {result.score}%
            </span>
          )}
          <button onClick={() => onRun(policy.id)} disabled={running}
            className="p-2 rounded-xl bg-primary/8 border border-primary/15 text-primary hover:bg-primary/15 transition-all disabled:opacity-50">
            {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <button onClick={() => setExpanded(v => !v)}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 text-slate-400 transition-all">
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {result?.score !== undefined && result.score !== null && (
        <div className="h-0.5 bg-slate-100 dark:bg-white/5">
          <div className={cn('h-full transition-all duration-700',
            result.score >= 80 ? 'bg-emerald-500' : result.score >= 50 ? 'bg-amber-500' : 'bg-rose-500')}
            style={{ width: `${result.score}%` }} />
        </div>
      )}

      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }} transition={{ duration: .2 }}
            className="overflow-hidden border-t border-slate-50 dark:border-white/5">
            <div className="p-4 space-y-3">
              {result?.details && (
                <div className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-white/3 rounded-xl p-3 font-mono leading-relaxed whitespace-pre-line">
                  {result.details}
                </div>
              )}
              {result?.suggestions && result.suggestions.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <Brain className="w-3 h-3 text-violet-400" />
                    <span className={cn(label, 'text-violet-400')}>
                      {result.status === 'CRITICAL' ? '🤖 Diagnostic IA' : 'Suggestions IA'}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {result.suggestions.map((s, i) => (
                      <div key={i} className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                        <ArrowRight className="w-3 h-3 text-violet-400 shrink-0 mt-0.5" />
                        {s}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-50 dark:border-white/5">
                <span>Poids dans score global</span>
                <span className="font-bold text-slate-600 dark:text-slate-300">{policy.weight}%</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ══════════════════════════════════════════════════════════════
//  COMPOSANT PRINCIPAL
// ══════════════════════════════════════════════════════════════
export const PolitiquesManager: React.FC = () => {
  const [results,     setResults]     = useState<Record<string, PolicyResult>>({});
  const [loading,     setLoading]     = useState(true);
  const [running,     setRunning]     = useState<Record<string, boolean>>({});
  const [globalScore, setGlobalScore] = useState<number | null>(null);
  const [machines,    setMachines]    = useState<string[]>([]);
  const [selMachine,  setSelMachine]  = useState('');
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [toasts,      setToasts]      = useState<SocketAlert[]>([]);
  const [newAlerts,   setNewAlerts]   = useState<Set<string>>(new Set());
  const [history,     setHistory]     = useState<HistoryPoint[]>([]);
  const socketRef = useRef<any>(null);

  // ── Charger les résultats ──────────────────────────────────
  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const { data } = await api.get('/politiques/results', {
        params: selMachine ? { ip: selMachine } : {},
      });
      const byId: Record<string, PolicyResult> = {};
      (data.results || []).forEach((r: PolicyResult) => { byId[r.id] = r; });
      setResults(byId);
      setMachines(data.machines || []);
      setGlobalScore(data.globalScore ?? null);
      setLastRefresh(new Date());
    } catch (e: any) {
      console.error('[Politiques]', e.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [selMachine]);

  // ── Charger l'historique ───────────────────────────────────
  const loadHistory = useCallback(async () => {
    try {
      const { data } = await api.get('/politiques/history');
      setHistory(data.history || []);
    } catch (e: any) {
      console.error('[History]', e.message);
    }
  }, []);

  // ── Auto-refresh toutes les 30 secondes ───────────────────
  useEffect(() => {
    load();
    loadHistory();
    const interval  = setInterval(() => load(true), 30_000);
    const interval2 = setInterval(() => loadHistory(), 60_000);
    return () => { clearInterval(interval); clearInterval(interval2); };
  }, [load, loadHistory]);

  // ── Socket.io — notifications temps réel ─────────────────
  useEffect(() => {
    const SOCKET_URL = (import.meta as any).env?.VITE_API_URL?.replace('/api', '') || 'http://127.0.0.1:4000';
    const socket     = socketIO(SOCKET_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('politique:alert', (data: SocketAlert) => {
      setToasts(prev => [...prev, { ...data, timestamp: data.timestamp || new Date().toISOString() }]);
      setNewAlerts(prev => {
        const next = new Set(prev);
        const policyMap: Record<string, string> = {
          'Sécurité SSH': 'ssh', 'État des serveurs': 'health',
          'Disponibilité services': 'uptime', 'Audit des logs': 'logs',
          'Espace disque': 'backup', 'Mémoire RAM': 'updates',
          'Conformité réseau': 'network', 'Intégrité fichiers': 'files',
        };
        next.add(policyMap[data.name] || 'health');
        return next;
      });
      setTimeout(() => { load(true); loadHistory(); }, 1000);
    });

    socket.on('politique:done', () => {
      load(true);
      loadHistory();
    });

    return () => { socket.disconnect(); };
  }, [load, loadHistory]);

  const removeToast = useCallback((idx: number) => {
    setToasts(prev => prev.filter((_, i) => i !== idx));
  }, []);

  const handleRun = async (policyId: string) => {
    setRunning(p => ({ ...p, [policyId]: true }));
    setNewAlerts(prev => { const n = new Set(prev); n.delete(policyId); return n; });
    try {
      await api.post(`/politiques/run/${policyId}`, { ip: selMachine || undefined });
      setTimeout(() => { load(true); loadHistory(); }, 3000);
    } catch (e: any) {
      alert(e.response?.data?.message || 'Erreur lancement politique.');
    } finally {
      setTimeout(() => setRunning(p => ({ ...p, [policyId]: false })), 3000);
    }
  };

  const handleRunAll = async () => {
    POLICIES.forEach(p => setRunning(prev => ({ ...prev, [p.id]: true })));
    setNewAlerts(new Set());
    try {
      await api.post('/politiques/run-all', { ip: selMachine || undefined });
      setTimeout(() => { load(true); loadHistory(); }, 5000);
    } catch (e: any) {
      alert(e.response?.data?.message || 'Erreur.');
    } finally {
      setTimeout(() => setRunning({}), 5000);
    }
  };

  const critiques = Object.values(results).filter(r => r.status === 'CRITICAL').length;
  const warnings  = Object.values(results).filter(r => r.status === 'WARNING').length;
  const ok        = Object.values(results).filter(r => r.status === 'OK').length;

  return (
    <div className="space-y-6 pb-12">

      {/* ══ TOASTS ══════════════════════════════════════════════ */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-3 pointer-events-none">
        <AnimatePresence>
          {toasts.map((toast, idx) => (
            <div key={idx} className="pointer-events-auto">
              <AlertToast alert={toast} onClose={() => removeToast(idx)} />
            </div>
          ))}
        </AnimatePresence>
      </div>

      {/* ══ HEADER ══════════════════════════════════════════════ */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Politiques <span className="text-primary">Automatisées</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Surveillance continue — {POLICIES.length} politiques actives
            <span className="ml-2 text-emerald-400 font-bold text-[10px]">● Live</span>
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {machines.length > 0 && (
            <select value={selMachine} onChange={e => setSelMachine(e.target.value)}
              className="px-3 py-2 bg-white dark:bg-dark-surface border border-slate-200 dark:border-white/10 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 outline-none">
              <option value="">Toutes les machines</option>
              {machines.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          )}
          <button onClick={() => { load(); loadHistory(); }} disabled={loading}
            className={cn(card, 'p-2.5 text-slate-400 hover:text-primary transition-all')}>
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin text-primary')} />
          </button>
          <button onClick={handleRunAll}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-2xl text-xs font-bold shadow-md shadow-primary/20 hover:opacity-90 transition-all">
            <Zap className="w-3.5 h-3.5" />Tout lancer
          </button>
        </div>
      </div>

      {/* ══ KPIs GLOBAUX ════════════════════════════════════════ */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 items-start">
        <div className={cn(card, 'p-5 flex items-center justify-center col-span-2 lg:col-span-1')}>
          {globalScore !== null
            ? <ScoreGauge score={globalScore} />
            : <div className="text-center py-4">
                <div className="text-3xl font-black text-slate-300 dark:text-slate-600">—</div>
                <div className={cn(label, 'text-slate-400 mt-1')}>Score global</div>
              </div>
          }
        </div>
        {[
          { l: 'Critiques', v: critiques,       c: 'text-rose-500'                    },
          { l: 'Warnings',  v: warnings,         c: 'text-amber-500'                   },
          { l: 'Conformes', v: ok,               c: 'text-emerald-500'                 },
          { l: 'Total',     v: POLICIES.length,  c: 'text-slate-900 dark:text-white'   },
        ].map(k => (
          <div key={k.l} className={cn(card, 'p-5 text-center')}>
            <div className={cn('text-3xl font-black', k.c)}>{k.v}</div>
            <div className={cn(label, 'text-slate-400 mt-1')}>{k.l}</div>
          </div>
        ))}
      </div>

      {/* ══ GRAPHIQUE HISTORIQUE ════════════════════════════════ */}
      {history.length > 0 && <HistoriqueChart data={history} />}

      {/* ══ ALERTES CRITIQUES ═══════════════════════════════════ */}
      <AnimatePresence>
        {critiques > 0 && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="flex items-start gap-3 p-4 bg-rose-500/8 border border-rose-500/20 rounded-2xl">
            <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-rose-500">
                {critiques} politique{critiques > 1 ? 's' : ''} critique{critiques > 1 ? 's' : ''} détectée{critiques > 1 ? 's' : ''}
              </p>
              <p className="text-xs text-rose-400 mt-0.5">
                Action immédiate requise. Cliquez sur ∨ pour voir le diagnostic IA.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ══ LISTE DES POLITIQUES ════════════════════════════════ */}
      {loading ? (
        <div className="space-y-3">
          {POLICIES.map(p => (
            <div key={p.id} className={cn(card, 'p-4 animate-pulse')}>
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-white/8" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-40 bg-slate-100 dark:bg-white/8 rounded-lg" />
                  <div className="h-3 w-60 bg-slate-100 dark:bg-white/8 rounded-lg" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {POLICIES.map(p => (
            <PolicyCard
              key={p.id}
              policy={p}
              result={results[p.id] || null}
              onRun={handleRun}
              running={running[p.id] || false}
              isNew={newAlerts.has(p.id)}
            />
          ))}
        </div>
      )}

      {/* Timestamp */}
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-slate-400 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Auto-refresh toutes les 30s
        </span>
        <span className="text-[10px] text-slate-400 font-mono">
          Mis à jour : {lastRefresh.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </span>
      </div>
    </div>
  );
};