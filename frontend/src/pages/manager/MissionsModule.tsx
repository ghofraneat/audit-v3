import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Search, Filter, Download, Eye, Trash2,
  ChevronLeft, ChevronRight, MapPin,
  ClipboardList, Loader2, AlertCircle,
  LayoutGrid, List, X, ChevronDown, ChevronUp,
  Calendar, Tag, Building2, CheckCircle2,
  Flag, Clock, MessageSquare, Send,
  Play, Upload, Trash2 as TrashIcon, Image as ImageIcon,
  Lock, CalendarClock,
  QrCode, Camera, Terminal, Wifi, WifiOff, Zap, Info,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import api, { authApi } from '../../api';
import { AuditExecution } from './AuditExecution';

const card   = 'bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-2xl shadow-sm';
const cardLg = 'bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-3xl shadow-sm';
const label  = 'text-[9px] font-black uppercase tracking-widest';
const pill   = 'text-[9px] font-bold px-2 py-0.5 rounded-full';
const inputCls = 'w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200 transition-colors placeholder:text-slate-400';

interface Mission {
  id: number; missionId: string; title: string;
  typeAudit: string; date: string; zone: string;
  equipement: string; ligne: string;
  auditeur: string; auditeurId: number; manager: string; managerId: number;
  notes: string; auditId: number | null;
  statut: string; score: number | null;
  checklistId: number; nbCriteres: number; passingThreshold: number;
  sshHost?: string; sshUser?: string; equipementId?: number;
}

interface QRData { ip: string; type?: string; user?: string; token?: string; planifId?: number; }

interface SshInfo { ip: string; user?: string; password?: string; }

interface Action {
  id: number; description: string; type: string; statut: string;
  dateLimite: string | null; responsable: string; responsableId: number | null;
  critereRef: string | null; commentaire: string | null; photoUrls: string[];
  isIgnored?: boolean; overdue?: boolean; auditZone?: string; auditDate?: string;
  createdAt?: string;
}

interface FilterOptions { zones: string[]; types: string[]; statuts: string[]; }

const typeColors: Record<string, string> = {
  TECHNIQUE:  'bg-blue-500/10 text-blue-400 border-blue-500/20',
  SECURITE:   'bg-rose-500/10 text-rose-400 border-rose-500/20',
  INTERNE:    'bg-amber-500/10 text-amber-400 border-amber-500/20',
  EXTERNE:    'bg-violet-500/10 text-violet-400 border-violet-500/20',
  CERTIFICAT: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
};

const statutConfig: Record<string, { dot: string; bg: string; text: string }> = {
  'Terminé':  { dot: 'bg-emerald-500', bg: 'bg-emerald-500/10', text: 'text-emerald-400' },
  'En cours': { dot: 'bg-primary',     bg: 'bg-primary/10',     text: 'text-primary'     },
  'Planifié': { dot: 'bg-amber-400',   bg: 'bg-amber-400/10',   text: 'text-amber-500'   },
  'Alerte':   { dot: 'bg-rose-500',    bg: 'bg-rose-500/10',    text: 'text-rose-400'    },
  'Annulé':   { dot: 'bg-slate-400',   bg: 'bg-slate-400/10',   text: 'text-slate-400'   },
};

function normalizeStatut(statut: string): string {
  const map: Record<string, string> = {
    'EN_COURS': 'En cours', 'PLANIFIE': 'Planifié', 'PLANIFIÉ': 'Planifié',
    'TERMINE': 'Terminé',   'TERMINÉ': 'Terminé',   'ALERTE': 'Alerte',
    'ANNULE': 'Annulé',     'ANNULÉ': 'Annulé',
    'En cours': 'En cours', 'Planifié': 'Planifié', 'Terminé': 'Terminé',
    'Alerte': 'Alerte',     'Annulé': 'Annulé',
  };
  return map[statut] || statut;
}

function isAuditToday(dateStr: string): boolean {
  if (!dateStr) return false;
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return dateStr.slice(0, 10) === todayStr;
}

// ✅ NOUVEAU : vérifie si la date de l'audit est passée (strictement avant aujourd'hui)
function isAuditPast(dateStr: string): boolean {
  if (!dateStr) return false;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const auditDate = new Date(dateStr + 'T00:00:00');
  return auditDate < today;
}

function getAuditBlockReason(dateStr: string): string {
  if (!dateStr) return 'Date invalide.';
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const auditDate = new Date(dateStr + 'T00:00:00');
  if (auditDate > today) {
    const diff = Math.ceil((auditDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return `Cet audit est prévu dans ${diff} jour${diff > 1 ? 's' : ''}. Vous pourrez le lancer le ${auditDate.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}.`;
  }
  if (auditDate < today) {
    const diff = Math.ceil((today.getTime() - auditDate.getTime()) / (1000 * 60 * 60 * 24));
    return `Cet audit était prévu il y a ${diff} jour${diff > 1 ? 's' : ''}. Contactez votre manager pour le reporter.`;
  }
  return '';
}

function isActionEditable(action: Action): boolean {
  if (action.statut === 'CLOTUREE') return false;
  if (!action.dateLimite) return true;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const deadline = new Date(action.dateLimite + 'T00:00:00');
  return deadline >= today;
}

function getActionBlockReason(action: Action): string {
  if (action.statut === 'CLOTUREE') return 'Cette action est clôturée.';
  if (!action.dateLimite) return '';
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const deadline = new Date(action.dateLimite + 'T00:00:00');
  if (deadline < today) {
    const diff = Math.ceil((today.getTime() - deadline.getTime()) / (1000 * 60 * 60 * 24));
    return `La deadline de cette action était le ${deadline.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })} — dépassée depuis ${diff} jour${diff > 1 ? 's' : ''}. Contactez votre manager.`;
  }
  return '';
}

function daysUntilDeadline(dateLimite: string | null): number | null {
  if (!dateLimite) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const deadline = new Date(dateLimite + 'T00:00:00');
  return Math.ceil((deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

// ══════════════════════════════════════════════════════════════
// BLOCKED TOOLTIP
// ══════════════════════════════════════════════════════════════
const BlockedTooltip: React.FC<{ reason: string; children: React.ReactNode }> = ({ reason, children }) => {
  const [show, setShow] = useState(false);
  return (
    <div className="relative inline-flex" onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)}>
      {children}
      <AnimatePresence>
        {show && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.95 }}
            className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-64 p-3 bg-slate-900 dark:bg-slate-800 text-white text-[10px] rounded-xl shadow-xl border border-white/10 leading-relaxed pointer-events-none"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>{reason}</span>
            </div>
            <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-slate-900 dark:border-t-slate-800" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// SSH STATUS BADGE
// ══════════════════════════════════════════════════════════════
const SSHStatusBadge: React.FC<{ sshInfo: SshInfo | null; sshHost?: string }> = ({ sshInfo, sshHost }) => {
  const ip = sshInfo?.ip || sshHost;
  if (!ip) {
    return (
      <span className="flex items-center gap-1.5 px-2 py-1 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg text-[9px] font-bold text-slate-400">
        <WifiOff className="w-3 h-3" />SSH non configuré
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 px-2 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-[9px] font-bold text-emerald-500">
      <Wifi className="w-3 h-3" />
      <span className="font-mono">{ip}</span>
    </span>
  );
};

// ══════════════════════════════════════════════════════════════
// LAUNCH MODE MODAL
// ══════════════════════════════════════════════════════════════
const LaunchModeModal: React.FC<{
  mission: Mission;
  onClose: () => void;
  onDirect: () => void;
  onSSH: () => void;
}> = ({ mission, onClose, onDirect, onSSH }) => {
  const [mode, setMode] = useState<'direct' | 'ssh'>('direct');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-slate-100 dark:border-white/8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
              <Play className="w-4 h-4 text-emerald-500" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">Lancer l'audit</h3>
              <p className="text-[10px] text-slate-400">{mission.equipement} — {mission.zone}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/8 rounded-xl transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex items-start gap-2 p-3 bg-indigo-500/5 border border-indigo-500/15 rounded-xl">
            <Info className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Choisissez le mode de lancement.{' '}
              <span className="font-bold text-slate-700 dark:text-slate-300">Sans SSH</span> : checklist manuelle sur place.{' '}
              <span className="font-bold text-slate-700 dark:text-slate-300">Avec SSH</span> : inspection automatique de la machine cible.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setMode('direct')}
              className={cn(
                'p-4 rounded-2xl border-2 text-left transition-all',
                mode === 'direct'
                  ? 'bg-emerald-500/10 border-emerald-500/60'
                  : 'bg-slate-50 dark:bg-white/3 border-slate-200 dark:border-white/10 hover:border-emerald-500/30'
              )}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 flex items-center justify-center">
                  <Play className="w-5 h-5 text-emerald-500" />
                </div>
                <div className={cn(
                  'w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all',
                  mode === 'direct' ? 'bg-emerald-500 border-emerald-500' : 'border-slate-300 dark:border-white/20'
                )}>
                  {mode === 'direct' && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                </div>
              </div>
              <div className={cn('text-xs font-black mb-1 transition-colors', mode === 'direct' ? 'text-emerald-500' : 'text-slate-700 dark:text-slate-300')}>
                Sans SSH
              </div>
              <div className="text-[9px] text-slate-400 leading-relaxed mb-2">
                Audit manuel — remplissez la checklist manuellement sur place
              </div>
              <span className={cn(
                'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[8px] font-black border',
                mode === 'direct'
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-500'
                  : 'bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-400'
              )}>
                ⚡ RAPIDE
              </span>
            </button>

            <button
              onClick={() => setMode('ssh')}
              className={cn(
                'p-4 rounded-2xl border-2 text-left transition-all',
                mode === 'ssh'
                  ? 'bg-violet-500/10 border-violet-500/60'
                  : 'bg-slate-50 dark:bg-white/3 border-slate-200 dark:border-white/10 hover:border-violet-500/30'
              )}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-violet-500/15 flex items-center justify-center">
                  <Terminal className="w-5 h-5 text-violet-500" />
                </div>
                <div className={cn(
                  'w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all',
                  mode === 'ssh' ? 'bg-violet-500 border-violet-500' : 'border-slate-300 dark:border-white/20'
                )}>
                  {mode === 'ssh' && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                </div>
              </div>
              <div className={cn('text-xs font-black mb-1 transition-colors', mode === 'ssh' ? 'text-violet-500' : 'text-slate-700 dark:text-slate-300')}>
                Avec SSH
              </div>
              <div className="text-[9px] text-slate-400 leading-relaxed mb-2">
                Connexion à la machine pour inspection automatique
              </div>
              <span className={cn(
                'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[8px] font-black border',
                mode === 'ssh'
                  ? 'bg-violet-500/15 border-violet-500/30 text-violet-500'
                  : 'bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-400'
              )}>
                🔌 AUTOMATIQUE
              </span>
            </button>
          </div>

          {mode === 'ssh' && mission.sshHost && (
            <div className="flex items-center gap-2 p-3 bg-emerald-500/5 border border-emerald-500/15 rounded-xl">
              <Wifi className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <p className="text-[10px] text-emerald-500 font-bold">
                IP déjà configurée : <span className="font-mono">{mission.sshHost}</span>
              </p>
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button
              onClick={onClose}
              className="flex-1 py-2.5 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 rounded-xl text-xs font-bold hover:bg-slate-200 dark:hover:bg-white/8 transition-all"
            >
              Annuler
            </button>
            <button
              onClick={() => { mode === 'direct' ? onDirect() : onSSH(); }}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white shadow-md transition-all hover:opacity-90',
                mode === 'direct'
                  ? 'bg-emerald-500 shadow-emerald-500/20'
                  : 'bg-violet-500 shadow-violet-500/20'
              )}
            >
              {mode === 'direct'
                ? <><Play className="w-3.5 h-3.5" />Lancer directement</>
                : <><Terminal className="w-3.5 h-3.5" />Configurer SSH & Lancer</>
              }
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// QR SCANNER MODAL
// ══════════════════════════════════════════════════════════════
const QRScannerModal: React.FC<{ onScanned: (d: QRData) => void; onClose: () => void }> = ({ onScanned, onClose }) => {
  const videoRef  = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef    = useRef<number>(0);
  const [status,     setStatus]     = useState<'init'|'scanning'|'error'|'success'|'manual'>('init');
  const [errorMsg,   setErrorMsg]   = useState('');
  const [jsQR,       setJsQR]       = useState<any>(null);
  const [manualIp,   setManualIp]   = useState('');
  const [manualUser, setManualUser] = useState('auditeur');

  useEffect(() => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js';
    s.onload = () => setJsQR(() => (window as any).jsQR);
    document.head.appendChild(s);
    return () => { try { document.head.removeChild(s); } catch {} };
  }, []);

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('error'); setErrorMsg('API camera non disponible.'); return;
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } })
      .then(stream => {
        streamRef.current = stream;
        if (videoRef.current) { videoRef.current.srcObject = stream; videoRef.current.play().then(() => setStatus('scanning')); }
      })
      .catch(e => {
        setStatus('error');
        const isHTTP = window.location.protocol === 'http:';
        const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
        if (isHTTP && isLocal) {
          setErrorMsg("Chrome bloque la camera sur HTTP. Saisissez l'IP manuellement.");
        } else if (e.name === 'NotAllowedError') {
          setErrorMsg("Permission camera refusee. Autorisez la camera dans le navigateur.");
        } else {
          setErrorMsg('Camera non accessible : ' + (e.message || e.name));
        }
      });
    return () => { if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop()); cancelAnimationFrame(rafRef.current); };
  }, []);

  useEffect(() => {
    if (status !== 'scanning' || !jsQR) return;
    const scan = () => {
      const v = videoRef.current; const c = canvasRef.current;
      if (!v || !c || v.readyState < 2) { rafRef.current = requestAnimationFrame(scan); return; }
      const ctx = c.getContext('2d'); if (!ctx) return;
      c.width = v.videoWidth; c.height = v.videoHeight;
      ctx.drawImage(v, 0, 0);
      const img = ctx.getImageData(0, 0, c.width, c.height);
      const code = jsQR(img.data, c.width, c.height, { inversionAttempts: 'dontInvert' });
      if (code?.data) {
        setStatus('success');
        if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
        try { setTimeout(() => onScanned(JSON.parse(code.data)), 500); }
        catch { setTimeout(() => onScanned({ ip: code.data.trim(), user: 'auditeur' }), 500); }
        return;
      }
      rafRef.current = requestAnimationFrame(scan);
    };
    rafRef.current = requestAnimationFrame(scan);
    return () => cancelAnimationFrame(rafRef.current);
  }, [status, jsQR, onScanned]);

  const stopCamera = () => { if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop()); cancelAnimationFrame(rafRef.current); };
  const goManual = () => { stopCamera(); setStatus('manual'); };
  const submitManual = () => { if (manualIp.trim()) onScanned({ ip: manualIp.trim(), user: manualUser || 'auditeur' }); };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <motion.div initial={{ opacity:0, scale:0.95, y:16 }} animate={{ opacity:1, scale:1, y:0 }} exit={{ opacity:0, scale:0.95 }}
        className="w-full max-w-sm bg-slate-900 rounded-3xl border border-white/10 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-violet-500/20 border border-violet-500/30 flex items-center justify-center">
              <QrCode className="w-4 h-4 text-violet-400" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">Scanner QR Machine</h3>
              <p className="text-[10px] text-white/40">{status === 'manual' ? "Saisie manuelle de l'IP" : 'Pointez la camera sur le QR code'}</p>
            </div>
          </div>
          <button onClick={() => { stopCamera(); onClose(); }} className="p-1.5 text-white/40 hover:text-white hover:bg-white/10 rounded-xl transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>
        {status !== 'manual' && (
          <div className="relative aspect-square bg-black overflow-hidden">
            <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
            <canvas ref={canvasRef} className="hidden" />
            {status === 'scanning' && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="relative w-56 h-56 pointer-events-none">
                  {[['top-0 left-0','border-t-2 border-l-2'],['top-0 right-0','border-t-2 border-r-2'],['bottom-0 left-0','border-b-2 border-l-2'],['bottom-0 right-0','border-b-2 border-r-2']].map(([pos,border],i) => (
                    <div key={i} className={cn('absolute w-8 h-8 border-violet-400 rounded-sm', pos, border)} />
                  ))}
                  <div className="absolute left-1 right-1 h-0.5 bg-violet-400 opacity-80 rounded-full" style={{ animation:'scanLine 2s ease-in-out infinite', boxShadow:'0 0 8px #8b5cf6' }} />
                </div>
                <div className="absolute bottom-4 left-0 right-0 text-center pointer-events-none">
                  <span className="text-[10px] font-bold text-violet-300 bg-black/70 px-3 py-1.5 rounded-full">Recherche QR...</span>
                </div>
                <button onClick={goManual} className="absolute top-3 right-3 px-3 py-1.5 bg-black/60 border border-white/20 text-white/70 rounded-xl text-[10px] font-bold hover:bg-black/80 transition-all">
                  IP manuelle
                </button>
              </div>
            )}
            {status === 'success' && (
              <div className="absolute inset-0 bg-emerald-500/20 flex items-center justify-center">
                <div className="w-16 h-16 bg-emerald-500 rounded-full flex items-center justify-center"><CheckCircle2 className="w-8 h-8 text-white" /></div>
              </div>
            )}
            {status === 'init' && (
              <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center gap-3">
                <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
                <p className="text-[11px] text-white/40">Activation de la camera...</p>
              </div>
            )}
            {status === 'error' && (
              <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center gap-4 p-6">
                <div className="w-14 h-14 rounded-2xl bg-slate-800 border border-white/10 flex items-center justify-center">
                  <Camera className="w-7 h-7 text-slate-500" />
                </div>
                <p className="text-[11px] text-slate-400 text-center leading-relaxed">{errorMsg}</p>
                <button onClick={goManual} className="w-full py-2.5 bg-violet-500/20 border border-violet-500/30 text-violet-300 rounded-xl text-xs font-bold hover:bg-violet-500/30 transition-all">
                  Saisir l'IP manuellement
                </button>
                <button onClick={() => { stopCamera(); onClose(); }} className="w-full py-2 bg-white/5 text-white/40 rounded-xl text-xs hover:bg-white/10 transition-all">
                  Fermer
                </button>
              </div>
            )}
          </div>
        )}
        {status === 'manual' && (
          <div className="p-6 space-y-4">
            <div className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
              <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-[10px] text-amber-300 leading-relaxed">Saisissez l'IP SSH de la machine cible.</p>
            </div>
            <div className="space-y-1.5">
              <label className="text-[9px] font-black uppercase tracking-widest text-white/40">Adresse IP machine</label>
              <input value={manualIp} onChange={e => setManualIp(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && submitManual()}
                placeholder="192.168.1.50" autoFocus
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-violet-500/60 transition-colors placeholder:text-white/20 font-mono" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[9px] font-black uppercase tracking-widest text-white/40">Utilisateur SSH</label>
              <input value={manualUser} onChange={e => setManualUser(e.target.value)} placeholder="auditeur"
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white outline-none focus:border-violet-500/60 transition-colors placeholder:text-white/20 font-mono" />
            </div>
            <div className="flex gap-2 pt-1">
              <button onClick={() => { setStatus('init'); }} className="flex-1 py-2.5 bg-white/5 border border-white/10 text-white/50 rounded-xl text-xs font-bold hover:bg-white/10 transition-all">
                Retour camera
              </button>
              <button onClick={submitManual} disabled={!manualIp.trim()} className="flex-1 py-2.5 bg-violet-500 text-white rounded-xl text-xs font-bold hover:bg-violet-600 transition-all disabled:opacity-40">
                Confirmer l'IP
              </button>
            </div>
          </div>
        )}
        {status !== 'manual' && (
          <div className="px-6 py-4 flex items-start gap-3">
            <Info className="w-4 h-4 text-white/20 shrink-0 mt-0.5" />
            <p className="text-[10px] text-white/20 leading-relaxed">Format QR : texte brut 192.168.x.x ou JSON avec ip et user</p>
          </div>
        )}
      </motion.div>
      <style>{`@keyframes scanLine { 0%{top:4px} 50%{top:calc(100% - 4px)} 100%{top:4px} }`}</style>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// SSH CONNECT MODAL
// ══════════════════════════════════════════════════════════════
const SSHConnectModal: React.FC<{
  mission: Mission; qrData: QRData | null;
  onClose: () => void; onConnected: (sshInfo: SshInfo) => void;
}> = ({ mission, qrData, onClose, onConnected }) => {
  const [ip,       setIp]       = useState(qrData?.ip || mission.sshHost || '');
  const [user,     setUser]     = useState(qrData?.user || mission.sshUser || 'auditeur');
  const [password, setPassword] = useState('');
  const [testing,  setTesting]  = useState(false);
  const [result,   setResult]   = useState<{success:boolean;output:string;elapsed:number}|null>(null);

  const autoConfirm = !!(qrData?.ip && (mission.sshHost || qrData.user));

  useEffect(() => {
    if (autoConfirm && qrData?.ip) {
      setTimeout(() => onConnected({ ip: qrData.ip, user: qrData.user || 'auditeur' }), 600);
    }
  }, []);

  const handleTest = async () => {
    if (!ip) return;
    setTesting(true); setResult(null);
    try {
      const { data } = await api.post('/ssh/test', { host: ip, username: user, password: password||undefined, equipement_id: mission.equipementId });
      setResult({ success: true, output: data.output || 'Connexion SSH établie ✓', elapsed: data.elapsed || 0 });
    } catch (e: any) {
      setResult({ success: false, output: e.response?.data?.message || 'Connexion échouée', elapsed: 0 });
    } finally { setTesting(false); }
  };

  const handleConfirm = async () => {
    if (mission.equipementId && ip) {
      try { await api.patch(`/equipements/${mission.equipementId}/ssh`, { ssh_host: ip, ssh_user: user }); } catch {}
    }
    onConnected({ ip, user, password: password||undefined });
    onClose();
  };

  if (autoConfirm) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
        <motion.div initial={{ opacity:0, scale:0.96 }} animate={{ opacity:1, scale:1 }}
          className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl p-8 flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8 text-emerald-500" />
          </div>
          <div className="text-center">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">QR scanné !</h3>
            <p className="text-xs text-slate-400 mt-1">IP détectée : <span className="font-mono font-bold text-violet-500">{qrData?.ip}</span></p>
            <p className="text-[10px] text-slate-400 mt-1">Connexion en cours...</p>
          </div>
          <Loader2 className="w-5 h-5 text-primary animate-spin" />
        </motion.div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <motion.div initial={{ opacity:0, scale:0.96, y:12 }} animate={{ opacity:1, scale:1, y:0 }} exit={{ opacity:0, scale:0.96 }}
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 dark:border-white/8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
              <Terminal className="w-4 h-4 text-violet-500" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">Connexion SSH</h3>
              <p className="text-[10px] text-slate-400">{mission.equipement} — {mission.zone}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/8 rounded-xl transition-all"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-6 space-y-4">
          <div className={cn('flex items-center gap-2 p-3 rounded-xl border text-[11px] font-bold',
            ip ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-500' : 'bg-amber-500/5 border-amber-500/15 text-amber-400')}>
            {ip ? <Wifi className="w-4 h-4 shrink-0" /> : <WifiOff className="w-4 h-4 shrink-0" />}
            {ip ? `SSH prêt — ${ip}` : 'Aucune IP configurée — saisissez l\'adresse de la machine'}
          </div>
          {qrData?.ip && (
            <div className="flex items-center gap-2 p-3 bg-violet-500/5 border border-violet-500/15 rounded-xl">
              <QrCode className="w-4 h-4 text-violet-400 shrink-0" />
              <span className="text-[11px] font-bold text-violet-400">QR scanné — IP : {qrData.ip}</span>
            </div>
          )}
          <div className="space-y-1.5">
            <label className="text-[9px] font-black uppercase tracking-widest text-slate-400">Adresse IP machine</label>
            <input value={ip} onChange={e => setIp(e.target.value)} placeholder="192.168.1.50" className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200 transition-colors font-mono" />
          </div>
          <div className="space-y-1.5">
            <label className="text-[9px] font-black uppercase tracking-widest text-slate-400">Utilisateur SSH</label>
            <input value={user} onChange={e => setUser(e.target.value)} placeholder="auditeur" className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200 transition-colors" />
          </div>
          <div className="space-y-1.5">
            <label className="text-[9px] font-black uppercase tracking-widest text-slate-400">Mot de passe (optionnel si clé SSH)</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200 transition-colors" />
          </div>
          {result && (
            <div className={cn('p-3 rounded-xl border font-mono text-[11px]', result.success ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400' : 'bg-rose-500/5 border-rose-500/20 text-rose-400')}>
              <div className="flex items-center gap-2 mb-1 font-bold font-sans text-[10px]">
                {result.success ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                {result.success ? `Connexion réussie (${result.elapsed}ms)` : 'Connexion échouée'}
              </div>
              <div className="whitespace-pre-wrap break-all leading-relaxed opacity-80">{result.output}</div>
            </div>
          )}
          <div className="flex gap-3 pt-2">
            <button onClick={handleTest} disabled={testing || !ip}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-violet-500/10 border border-violet-500/25 text-violet-500 rounded-xl text-xs font-bold hover:bg-violet-500/20 transition-all disabled:opacity-50">
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}Tester la connexion
            </button>
            <button onClick={handleConfirm} disabled={!ip}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-primary text-white rounded-xl text-xs font-bold shadow-md shadow-primary/20 hover:opacity-90 transition-all disabled:opacity-50">
              <CheckCircle2 className="w-3.5 h-3.5" />Confirmer & Lancer
            </button>
          </div>
          <p className="text-[9px] text-slate-400 text-center">Vous pouvez confirmer sans tester si l'IP est correcte</p>
        </div>
      </motion.div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// FILTER BADGE & PANEL
// ══════════════════════════════════════════════════════════════
const FilterBadge: React.FC<{ label: string; value: string; onRemove: () => void }> = ({ label: lbl, value, onRemove }) => (
  <span className="flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 text-primary border border-primary/20 rounded-full text-[9px] font-bold">
    <span className="text-primary/60">{lbl}:</span>{value}
    <button onClick={onRemove} className="ml-0.5 hover:text-rose-400 transition-colors"><X className="w-3 h-3" /></button>
  </span>
);

const FilterPanel: React.FC<{
  filters: { statut: string; zone: string; typeAudit: string; dateFrom: string; dateTo: string };
  options: FilterOptions;
  onChange: (k: string, v: string) => void;
  onClose: () => void;
}> = ({ filters, options, onChange, onClose }) => (
  // ✅ fixed: panel fixed en haut à droite, fond blanc forcé, texte lisible
  <div className="fixed inset-0 z-50 flex items-start justify-end p-4 pt-20 pointer-events-none">
    <motion.div
      initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }}
      className="pointer-events-auto w-80 bg-white border border-slate-200 rounded-2xl shadow-2xl p-5 space-y-4"
      style={{ color: '#1e293b' }}
    >
      <div className="flex items-center justify-between">
        <span className="text-[9px] font-black uppercase tracking-widest text-slate-700">Filtres</span>
        <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 transition-colors"><X className="w-3.5 h-3.5" /></button>
      </div>

      {/* Statut */}
      <div className="space-y-1.5">
        <span className="text-[9px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
          <CheckCircle2 className="w-3 h-3" />Statut
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {options.statuts.map(s => (
            <button key={s} onClick={() => onChange('statut', filters.statut === s ? '' : s)}
              className={cn(
                'px-3 py-1.5 rounded-xl text-[10px] font-bold border transition-all text-left',
                filters.statut === s
                  ? 'bg-primary text-white border-primary'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-primary/50 hover:bg-slate-100'
              )}>
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Zone */}
      <div className="space-y-1.5">
        <span className="text-[9px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
          <Building2 className="w-3 h-3" />Zone
        </span>
        <select
          value={filters.zone}
          onChange={e => onChange('zone', e.target.value)}
          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 outline-none focus:border-primary transition-colors"
          style={{ color: '#1e293b', backgroundColor: '#f8fafc' }}
        >
          <option value="">Toutes les zones</option>
          {options.zones.map(z => <option key={z} value={z} style={{ color: '#1e293b' }}>{z}</option>)}
        </select>
      </div>

      {/* Type */}
      <div className="space-y-1.5">
        <span className="text-[9px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
          <Tag className="w-3 h-3" />Type d'audit
        </span>
        <select
          value={filters.typeAudit}
          onChange={e => onChange('typeAudit', e.target.value)}
          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-primary transition-colors"
          style={{ color: '#1e293b', backgroundColor: '#f8fafc' }}
        >
          <option value="" style={{ color: '#1e293b' }}>Tous les types</option>
          {options.types.map(t => <option key={t} value={t} style={{ color: '#1e293b' }}>{t}</option>)}
        </select>
      </div>

      {/* Période */}
      <div className="space-y-1.5">
        <span className="text-[9px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
          <Calendar className="w-3 h-3" />Période
        </span>
        <div className="grid grid-cols-2 gap-2">
          <input type="date" value={filters.dateFrom} onChange={e => onChange('dateFrom', e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[10px] text-slate-800 outline-none focus:border-primary"
            style={{ color: '#1e293b' }} />
          <input type="date" value={filters.dateTo} onChange={e => onChange('dateTo', e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[10px] text-slate-800 outline-none focus:border-primary"
            style={{ color: '#1e293b' }} />
        </div>
      </div>

      <button
        onClick={() => { onChange('statut',''); onChange('zone',''); onChange('typeAudit',''); onChange('dateFrom',''); onChange('dateTo',''); }}
        className="w-full py-2 text-[10px] font-bold text-rose-500 hover:bg-rose-50 rounded-xl transition-all border border-rose-100">
        Réinitialiser les filtres
      </button>
    </motion.div>
  </div>
);

// ══════════════════════════════════════════════════════════════
// EXPORT PANEL
// ══════════════════════════════════════════════════════════════
const ExportPanel: React.FC<{
  filters: { statut: string; zone: string; typeAudit: string; dateFrom: string; dateTo: string };
  onClose: () => void;
}> = ({ filters, onClose }) => {
  const [exporting, setExporting] = useState(false);
  const doExport = async (format: 'csv' | 'json') => {
    setExporting(true);
    try {
      const params = new URLSearchParams({ format, ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) });
      const response = await api.get(`/missions/export?${params}`, { responseType: 'blob' });
      const ext = format === 'csv' ? 'csv' : 'json';
      const mime = format === 'csv' ? 'text/csv' : 'application/json';
      const blob = new Blob([response.data], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `missions_${new Date().toISOString().slice(0,10)}.${ext}`; a.click();
      URL.revokeObjectURL(url); onClose();
    } catch { alert('Erreur export.'); }
    finally { setExporting(false); }
  };
  return (
    <motion.div initial={{ opacity:0, y:-8 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-8 }}
      className="absolute top-full mt-2 right-0 z-40 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl shadow-xl p-4 space-y-1.5">
      <div className="flex items-center justify-between mb-3">
        <span className={cn(label, 'text-slate-700 dark:text-slate-200')}>Exporter</span>
        <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"><X className="w-3.5 h-3.5" /></button>
      </div>
      {[
        { fmt:'csv'  as const, color:'bg-emerald-500/10 text-emerald-400', title:'Format CSV',  sub:'Compatible Excel'  },
        { fmt:'json' as const, color:'bg-blue-500/10 text-blue-400',       title:'Format JSON', sub:'Pour développeurs' },
      ].map(({ fmt, color, title, sub }) => (
        <button key={fmt} onClick={() => doExport(fmt)} disabled={exporting}
          className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-white/5 rounded-xl transition-all disabled:opacity-50">
          <span className={cn('w-8 h-8 rounded-lg flex items-center justify-center text-[9px] font-black', color)}>{fmt.toUpperCase()}</span>
          <div className="text-left">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-300">{title}</div>
            <div className={cn(label, 'text-slate-400 normal-case font-medium')}>{sub}</div>
          </div>
        </button>
      ))}
      {exporting && <div className="flex items-center justify-center gap-2 text-primary text-xs py-1"><Loader2 className="w-3 h-3 animate-spin" />Export en cours...</div>}
    </motion.div>
  );
};

// ══════════════════════════════════════════════════════════════
// ACTION CARD
// ══════════════════════════════════════════════════════════════
const ActionCard: React.FC<{ action: Action; currentUserId: number | null; onUpdated: () => void }> = ({ action: a, currentUserId, onUpdated }) => {
  const [expanded,    setExpanded]    = useState(a.statut !== 'CLOTUREE');
  const [commentaire, setCommentaire] = useState(a.commentaire || '');
  const [saving,      setSaving]      = useState(false);
  const [cloturing,   setCloturing]   = useState(false);
  const [uploading,   setUploading]   = useState(false);
  const [photoUrls,   setPhotoUrls]   = useState<string[]>(a.photoUrls || []);
  const [previewIdx,  setPreviewIdx]  = useState<number | null>(null);
  const [feedback,    setFeedback]    = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const BASE = (import.meta as any).env?.VITE_API_URL?.replace('/api', '') || 'http://localhost:4000';
  const isClosed    = a.statut === 'CLOTUREE';
  const editable    = isActionEditable(a);
  const blockReason = !editable && !isClosed ? getActionBlockReason(a) : '';
  const canEdit     = editable && !isClosed;
  const daysLeft       = daysUntilDeadline(a.dateLimite);
  const deadlineUrgent = daysLeft !== null && daysLeft >= 0 && daysLeft <= 2;
  const deadlinePassed = daysLeft !== null && daysLeft < 0;

  const saveComment = async () => {
    if (!commentaire.trim() || !canEdit) return;
    setSaving(true);
    try { await api.patch(`/actions/${a.id}/commentaire`, { commentaire }); setFeedback('✅ Sauvegardé'); setTimeout(() => setFeedback(''), 2500); }
    catch { setFeedback('❌ Erreur'); }
    finally { setSaving(false); }
  };

  const handlePhotos = async (files: FileList | null) => {
    if (!files || files.length === 0 || !canEdit) return;
    setUploading(true);
    try {
      const fd = new FormData();
      Array.from(files).forEach(f => fd.append('photos', f));
      const { data } = await api.post(`/upload/action/${a.id}/photos`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      const newUrls = data.urls || [];
      setPhotoUrls(newUrls);
      await api.patch(`/actions/${a.id}/photos`, { urls: newUrls });
    } catch { alert('Erreur upload photo.'); }
    finally { setUploading(false); }
  };

  const handleDeletePhoto = async (url: string) => {
    if (!canEdit) return;
    const filename = url.split('/').pop();
    if (!filename) return;
    try { await api.delete(`/upload/photo/${filename}`); setPhotoUrls(prev => prev.filter(u => u !== url)); } catch {}
  };

  const handleStartWork = async () => {
    if (!canEdit) return;
    try { await api.patch(`/actions/${a.id}/statut`, { statut: 'EN_COURS' }); onUpdated(); } catch { alert('Erreur.'); }
  };

  const handleCloturer = async () => {
    if (!canEdit) return;
    if (!commentaire.trim()) { alert('Veuillez saisir un commentaire avant de clôturer.'); return; }
    if (!confirm('Confirmer la clôture de cette action ?')) return;
    setCloturing(true);
    try {
      await api.patch(`/actions/${a.id}/commentaire`, { commentaire });
      await api.patch(`/actions/${a.id}/statut`, { statut: 'CLOTUREE' });
      onUpdated();
    } catch { alert('Erreur lors de la clôture.'); }
    finally { setCloturing(false); }
  };

  const borderCls = isClosed ? 'border-emerald-500/20 bg-emerald-500/3' : deadlinePassed && !isClosed ? 'border-rose-500/40 bg-rose-500/5' : a.overdue ? 'border-rose-500/25 bg-rose-500/4' : a.statut === 'EN_COURS' ? 'border-amber-500/25 bg-amber-500/3' : 'border-slate-200 dark:border-white/8 bg-white dark:bg-white/3';
  const headerCls = isClosed ? 'bg-emerald-500/8 border-emerald-500/10' : deadlinePassed && !isClosed ? 'bg-rose-500/10 border-rose-500/15' : a.overdue ? 'bg-rose-500/8 border-rose-500/10' : a.statut === 'EN_COURS' ? 'bg-amber-500/8 border-amber-500/10' : 'bg-slate-50 dark:bg-white/3 border-slate-100 dark:border-white/5';
  const dotCls    = isClosed ? 'bg-emerald-400' : deadlinePassed && !isClosed ? 'bg-rose-400 animate-pulse' : a.overdue ? 'bg-rose-400 animate-pulse' : a.statut === 'EN_COURS' ? 'bg-amber-400' : 'bg-sky-400';
  const statusText  = isClosed ? '✅ Clôturée' : deadlinePassed && !isClosed ? '🔒 Deadline dépassée' : a.overdue ? '⚠ En retard' : a.statut === 'EN_COURS' ? 'En cours' : 'Ouverte';
  const statusColor = isClosed ? 'text-emerald-400' : deadlinePassed && !isClosed ? 'text-rose-400' : a.overdue ? 'text-rose-400' : a.statut === 'EN_COURS' ? 'text-amber-400' : 'text-sky-400';

  return (
    <div className={cn('rounded-2xl border overflow-hidden transition-all', borderCls)}>
      <div className={cn('px-4 py-2.5 flex items-center gap-3 border-b', headerCls)}>
        <span className={cn('w-2 h-2 rounded-full shrink-0', dotCls)} />
        <span className={cn('text-[8px] font-black uppercase px-2 py-0.5 rounded-md border shrink-0', a.type === 'CORRECTIVE' ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' : 'bg-violet-500/10 text-violet-400 border-violet-500/20')}>{a.type}</span>
        <span className={cn(label, statusColor, 'shrink-0')}>{statusText}</span>
        {a.auditZone && <span className="text-[8px] text-slate-400 italic flex items-center gap-1 truncate flex-1"><MapPin className="w-2.5 h-2.5 shrink-0" />{a.auditZone}</span>}
        <div className="ml-auto flex items-center gap-2">
          {photoUrls.length > 0 && <span className="text-[8px] font-bold text-blue-400">📷 {photoUrls.length}</span>}
          {commentaire && <span className="text-[8px] font-bold text-primary">💬</span>}
          {!isClosed && daysLeft !== null && (
            <span className={cn('text-[8px] font-black px-1.5 py-0.5 rounded-md', deadlinePassed ? 'bg-rose-500/15 text-rose-400' : deadlineUrgent ? 'bg-amber-500/15 text-amber-400 animate-pulse' : 'bg-slate-100 dark:bg-white/5 text-slate-400')}>
              {deadlinePassed ? `J+${Math.abs(daysLeft)}` : daysLeft === 0 ? "Aujourd'hui !" : `J-${daysLeft}`}
            </span>
          )}
          <button onClick={() => setExpanded(v => !v)} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-all">
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
      <div className="px-4 py-3 flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <p className={cn('text-sm font-semibold leading-snug dark:text-slate-200', isClosed && 'line-through text-slate-400')}>{a.description}</p>
          <div className="flex flex-wrap items-center gap-2 mt-1.5">
            {a.dateLimite && (
              <span className={cn('flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full', deadlinePassed && !isClosed ? 'text-rose-300 bg-rose-500/15' : deadlineUrgent && !isClosed ? 'text-amber-300 bg-amber-500/10' : a.overdue && !isClosed ? 'text-rose-300 bg-rose-500/10' : 'text-slate-400 bg-slate-100 dark:bg-white/5')}>
                <CalendarClock className="w-2.5 h-2.5" />Deadline : {a.dateLimite}{deadlinePassed && !isClosed && ' ⚠'}
              </span>
            )}
            {a.auditDate && <span className="text-[9px] text-slate-400">audit: {a.auditDate}</span>}
          </div>
        </div>
        {a.statut === 'OUVERTE' && (
          canEdit ? (
            <button onClick={handleStartWork} className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[8px] font-black uppercase hover:bg-amber-500/20 transition-all shrink-0">
              <Play className="w-3 h-3" /> Commencer
            </button>
          ) : (
            <BlockedTooltip reason={blockReason || 'Action non modifiable.'}>
              <button disabled className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-300 dark:text-slate-600 text-[8px] font-black uppercase cursor-not-allowed shrink-0">
                <Lock className="w-3 h-3" /> Bloquée
              </button>
            </BlockedTooltip>
          )
        )}
      </div>
      {deadlinePassed && !isClosed && (
        <div className="mx-4 mb-3 flex items-center gap-2 px-3 py-2 bg-rose-500/10 border border-rose-500/20 rounded-xl">
          <Lock className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          <p className="text-[10px] text-rose-400 font-medium leading-snug">La deadline est dépassée. Cette action est en lecture seule.</p>
        </div>
      )}
      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-slate-100 dark:border-white/5">
            <div className="px-4 py-4 space-y-4">
              <div>
                <div className={cn(label, 'text-slate-400 flex items-center gap-1.5 mb-2')}><MessageSquare className="w-3 h-3 text-primary" />Commentaire</div>
                {canEdit ? (
                  <div className="flex gap-2">
                    <textarea value={commentaire} onChange={e => setCommentaire(e.target.value)} rows={3} placeholder="Décrivez les actions réalisées..." className="flex-1 px-3 py-2.5 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-xs outline-none focus:border-primary dark:text-slate-200 resize-none transition-colors" />
                    <button onClick={saveComment} disabled={saving || !commentaire.trim()} className="px-3 py-2 bg-primary/10 border border-primary/20 text-primary rounded-xl text-xs font-bold hover:bg-primary/20 transition-all disabled:opacity-40 flex flex-col items-center gap-1 shrink-0">
                      {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      <span className="text-[8px]">Sauv.</span>
                    </button>
                  </div>
                ) : commentaire ? <div className="px-3 py-2.5 bg-slate-50 dark:bg-white/5 rounded-xl text-xs text-slate-500 italic border border-slate-100 dark:border-white/5">{commentaire}</div> : <p className="text-[10px] text-slate-500 italic">Aucun commentaire.</p>}
                {feedback && <p className={cn('text-[10px] font-bold mt-1', feedback.startsWith('✅') ? 'text-emerald-400' : 'text-rose-400')}>{feedback}</p>}
              </div>
              <div>
                <div className={cn(label, 'text-slate-400 flex items-center gap-1.5 mb-2')}><ImageIcon className="w-3 h-3 text-blue-400" />Photos ({photoUrls.length}/5)</div>
                <div className="flex flex-wrap gap-2">
                  {photoUrls.map((url, i) => (
                    <div key={i} className="relative group w-14 h-14 rounded-lg overflow-hidden border border-slate-200 dark:border-white/10">
                      <img src={`${BASE}${url}`} alt="" className="w-full h-full object-cover cursor-pointer" onClick={() => setPreviewIdx(i)} />
                      {canEdit && <button onClick={() => handleDeletePhoto(url)} className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center"><TrashIcon className="w-4 h-4 text-white" /></button>}
                    </div>
                  ))}
                  {canEdit && photoUrls.length < 5 && (
                    <button onClick={() => inputRef.current?.click()} className="w-14 h-14 flex flex-col items-center justify-center gap-1 bg-slate-50 dark:bg-white/5 border-2 border-dashed border-slate-300 dark:border-white/10 rounded-xl text-slate-400 hover:border-blue-400 hover:text-blue-400 transition-all">
                      {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      <span className="text-[8px] font-bold">Photo</span>
                    </button>
                  )}
                  <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={e => handlePhotos(e.target.files)} />
                </div>
              </div>
              {canEdit && (
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-white/5">
                  <p className="text-[9px] text-slate-400 italic">{!commentaire.trim() ? '⚠ Ajoutez un commentaire avant de clôturer' : '✓ Prêt à clôturer'}</p>
                  <button onClick={handleCloturer} disabled={cloturing || !commentaire.trim()} className="flex items-center gap-2 px-5 py-2.5 bg-emerald-500 text-white rounded-xl text-sm font-bold shadow-lg shadow-emerald-500/20 hover:bg-emerald-600 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
                    {cloturing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}Marquer clôturée
                  </button>
                </div>
              )}
              {isClosed && <div className="flex items-center gap-2 py-2 text-emerald-400 text-xs font-bold"><CheckCircle2 className="w-4 h-4" />Action traitée et clôturée</div>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {previewIdx !== null && (
        <div className="fixed inset-0 z-[300] bg-black/85 flex items-center justify-center p-4" onClick={() => setPreviewIdx(null)}>
          <img src={`${BASE}${photoUrls[previewIdx]}`} alt="" className="max-w-full max-h-[85vh] rounded-2xl object-contain" />
        </div>
      )}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// MES ACTIONS
// ══════════════════════════════════════════════════════════════
const MesActions: React.FC<{ currentUserId: number | null }> = ({ currentUserId }) => {
  const [actions, setActions] = useState<Action[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter,  setFilter]  = useState<'all' | 'OUVERTE' | 'EN_COURS' | 'CLOTUREE'>('all');

  const load = useCallback(async () => {
    if (!currentUserId) return;
    setLoading(true);
    try {
      const { data } = await api.get('/actions', { params: { my: true, responsable_id: currentUserId } });
      const mine = (data.actions || data || []).filter((a: Action) => !a.isIgnored && (a.responsableId === currentUserId || a.responsableId === null));
      setActions(mine);
    } catch { setActions([]); }
    finally { setLoading(false); }
  }, [currentUserId]);

  useEffect(() => { load(); }, [load]);

  const filtered    = filter === 'all' ? actions : actions.filter(a => a.statut === filter);
  const counts      = { all: actions.length, OUVERTE: actions.filter(a => a.statut === 'OUVERTE').length, EN_COURS: actions.filter(a => a.statut === 'EN_COURS').length, CLOTUREE: actions.filter(a => a.statut === 'CLOTUREE').length };
  const overdueCount = actions.filter(a => a.statut !== 'CLOTUREE' && !isActionEditable(a)).length;

  if (loading) return <div className="flex items-center justify-center py-20 gap-3 text-slate-400"><Loader2 className="w-5 h-5 animate-spin text-primary" /><span className="text-sm">Chargement des actions...</span></div>;

  const TABS = [
    { id: 'all' as const,      label: 'Toutes',       active: 'bg-primary text-white border-primary',        inactive: 'text-slate-400 border-slate-200 dark:border-white/10' },
    { id: 'OUVERTE' as const,  label: '🔵 Ouvertes',  active: 'bg-sky-500 text-white border-sky-500',         inactive: 'text-sky-400 border-sky-500/20' },
    { id: 'EN_COURS' as const, label: '🟡 En cours',  active: 'bg-amber-500 text-white border-amber-500',     inactive: 'text-amber-400 border-amber-500/20' },
    { id: 'CLOTUREE' as const, label: '✅ Clôturées', active: 'bg-emerald-500 text-white border-emerald-500', inactive: 'text-emerald-400 border-emerald-500/20' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 p-3 bg-amber-500/5 border border-amber-500/15 rounded-xl">
        <CalendarClock className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
        <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">Vous pouvez travailler sur une action <span className="font-bold text-amber-500">dès son affectation</span> et jusqu'à sa deadline.</p>
      </div>
      {overdueCount > 0 && (
        <div className="flex items-center gap-3 p-3 bg-rose-500/8 border border-rose-500/20 rounded-xl">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <p className="text-[10px] text-rose-400 font-bold">{overdueCount} action{overdueCount > 1 ? 's' : ''} dont la deadline est dépassée.</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {TABS.map(tab => (
          <button key={tab.id} onClick={() => setFilter(tab.id)} className={cn('flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-all', filter === tab.id ? tab.active : cn('bg-white dark:bg-white/5', tab.inactive))}>
            {tab.label}
            <span className={cn('text-[9px] font-mono px-1.5 py-0.5 rounded-full', filter === tab.id ? 'bg-white/20' : 'bg-slate-100 dark:bg-white/10 text-slate-400')}>{counts[tab.id]}</span>
          </button>
        ))}
      </div>
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-400">
          <div className="w-12 h-12 bg-slate-100 dark:bg-white/5 rounded-2xl flex items-center justify-center"><Flag className="w-6 h-6 opacity-30" /></div>
          <p className="text-sm font-medium">{actions.length === 0 ? 'Aucune action ne vous est affectée.' : 'Aucune action dans cette catégorie.'}</p>
        </div>
      ) : (
        <div className="space-y-3">{filtered.map(a => <ActionCard key={a.id} action={a} currentUserId={currentUserId} onUpdated={load} />)}</div>
      )}
    </div>
  );
};
// ══════════════════════════════════════════════════════════════
// HELPER : déterminer si une mission est accessible (lecture ou édition)
// ══════════════════════════════════════════════════════════════
function getMissionAccessibility(m: Mission): {
  canAccess: boolean;
  readOnly: boolean;
  canLaunch: boolean;
  isPast: boolean;
  isTermine: boolean;
  isEnCours: boolean;
  isPlanifie: boolean;
} {
  const statutNorm = normalizeStatut(m.statut);
  const isEnCours  = statutNorm === 'En cours';
  const isPlanifie = statutNorm === 'Planifié';
  const isTermine  = statutNorm === 'Terminé' || statutNorm === 'Annulé' || statutNorm === 'Alerte';
  const canLaunch  = isAuditToday(m.date);
  const isPast     = isAuditPast(m.date);

  // Accès en lecture seule : terminé, annulé, alerte, ou planifié avec date passée
  const readOnly   = isTermine || (isPlanifie && isPast);
  // Accès complet : en cours, ou planifié aujourd'hui
  const canAccess  = isEnCours || canLaunch || readOnly;

  return { canAccess, readOnly, canLaunch, isPast, isTermine, isEnCours, isPlanifie };
}
// ══════════════════════════════════════════════════════════════
// KANBAN VIEW — extrait en dehors du composant principal pour éviter
// la recréation à chaque render (bug : missions toujours vides)
// ══════════════════════════════════════════════════════════════
const KanbanView: React.FC<{
  missions: Mission[];
  onLaunch: (m: Mission) => void;
  onOpenQR: (m: Mission, e: React.MouseEvent) => void;
}> = ({ missions, onLaunch, onOpenQR }) => {
  const cols = [
    { id: 'Planifié', label: 'Planifié', color: 'bg-amber-400'   },
    { id: 'En cours', label: 'En cours', color: 'bg-primary'     },
    { id: 'Alerte',   label: 'Alerte',   color: 'bg-rose-400'    },
    { id: 'Terminé',  label: 'Clôturé',  color: 'bg-emerald-500' },
  ];
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 min-h-[500px]">
      {cols.map(col => {
        // ✅ normalizeStatut convertit EN_COURS→En cours, TERMINE→Terminé etc.
        const colMissions = missions.filter(m => {
          const norm = normalizeStatut(m.statut);
          // La colonne "Terminé" affiche aussi Annulé
          if (col.id === 'Terminé') return norm === 'Terminé' || norm === 'Annulé';
          return norm === col.id;
        });
        return (
          <div key={col.id} className="flex flex-col gap-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <div className={cn('w-2 h-2 rounded-full', col.color)} />
                <span className={cn(label, 'text-slate-400')}>{col.label}</span>
              </div>
              <span className={cn(label, 'text-slate-400 normal-case font-bold font-mono')}>{colMissions.length}</span>
            </div>
            <div className="flex-1 bg-slate-50 dark:bg-white/2 rounded-3xl p-3 border border-slate-100 dark:border-white/5 space-y-3 min-h-32">
              {colMissions.map(m => {
                const { canAccess, readOnly, canLaunch, isPlanifie } = getMissionAccessibility(m);
                const blockReason = isPlanifie && !canLaunch && !readOnly ? getAuditBlockReason(m.date) : '';
                const isToday     = isAuditToday(m.date);
                const statutNorm  = normalizeStatut(m.statut);

                return (
                  <motion.div key={m.id} layout
                    onClick={() => canAccess ? onLaunch(m) : undefined}
                    className={cn(
                      card, 'p-4 transition-all group',
                      canAccess ? 'cursor-pointer hover:border-primary/30 hover:shadow-md' : 'cursor-default opacity-60',
                      isToday && isPlanifie && 'ring-1 ring-emerald-400/30 border-emerald-400/20',
                      readOnly && 'opacity-80',
                    )}>
                    <div className="flex justify-between items-start mb-2.5">
                      <span className={cn('px-2 py-0.5 rounded-lg text-[8px] font-black uppercase border', typeColors[m.typeAudit] || 'bg-slate-500/10 text-slate-400 border-slate-500/20')}>{m.typeAudit}</span>
                      <div className="flex items-center gap-1">
                        {readOnly && (
                          <span className="px-1.5 py-0.5 bg-slate-500/10 border border-slate-500/20 text-slate-400 text-[7px] font-black rounded-md flex items-center gap-0.5">
                            <Eye className="w-2.5 h-2.5" />Lecture
                          </span>
                        )}
                        {isToday && isPlanifie && <span className="px-1.5 py-0.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-[7px] font-black rounded-md">Aujourd'hui</span>}
                        {m.score !== null && <span className={cn('text-xs font-black font-mono', m.score >= m.passingThreshold ? 'text-emerald-400' : 'text-rose-400')}>{m.score}%</span>}
                      </div>
                    </div>
                    <h4 className={cn('text-sm font-bold text-slate-900 dark:text-white mb-2 line-clamp-2', canAccess && 'group-hover:text-primary transition-all')}>{m.title || m.zone}</h4>
                    <div className="flex items-center gap-1 text-[10px] text-slate-400 mb-2">
                      <MapPin className="w-3 h-3 text-primary" />{m.zone}
                    </div>
                    <div className="mb-2">
                      <SSHStatusBadge sshInfo={null} sshHost={m.sshHost} />
                    </div>
                    <div className="pt-2.5 border-t border-slate-50 dark:border-white/5 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-primary/10 flex items-center justify-center text-[9px] font-black text-primary">{m.auditeur.charAt(0).toUpperCase()}</div>
                        <span className="text-[10px] text-slate-500">{m.auditeur}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={e => onOpenQR(m, e)} title="Scanner QR / SSH"
                          className="p-1.5 rounded-lg bg-violet-500/10 text-violet-400 hover:bg-violet-500/20 transition-all relative">
                          <QrCode className="w-3 h-3" />
                          {m.sshHost && <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 bg-emerald-400 rounded-full" />}
                        </button>
                        {readOnly && (
                          <button onClick={e => { e.stopPropagation(); onLaunch(m); }}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 text-slate-400 hover:bg-slate-200 dark:hover:bg-white/10 transition-all" title="Voir l'audit (lecture seule)">
                            <Eye className="w-3 h-3" />
                          </button>
                        )}
                        {isPlanifie && !readOnly && (
                          canLaunch ? (
                            <button onClick={e => { e.stopPropagation(); onLaunch(m); }}
                              className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 transition-all" title="Lancer l'audit">
                              <Play className="w-3 h-3" />
                            </button>
                          ) : (
                            <BlockedTooltip reason={blockReason}>
                              <button disabled className="p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 text-slate-300 dark:text-slate-600 cursor-not-allowed"><Lock className="w-3 h-3" /></button>
                            </BlockedTooltip>
                          )
                        )}
                        <span className="text-[10px] font-mono text-slate-400">{m.date}</span>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
              {colMissions.length === 0 && <div className="flex items-center justify-center h-24 text-[10px] text-slate-300 dark:text-slate-600 italic">Aucune mission</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
};


// ══════════════════════════════════════════════════════════════
// COMPOSANT PRINCIPAL
// ══════════════════════════════════════════════════════════════
export const MissionsModule: React.FC = () => {
  const [activeTab,       setActiveTab]       = useState<'missions' | 'actions'>('missions');
  const [view,            setView]            = useState<'list' | 'kanban'>('list');
  const [search,          setSearch]          = useState('');
  const [page,            setPage]            = useState(1);
  const [data,            setData]            = useState<{ missions: Mission[]; total: number; pages: number; filterOptions: FilterOptions } | null>(null);
  const [loading,         setLoading]         = useState(true);
  const [error,           setError]           = useState('');
  const [selectedId,      setSelectedId]      = useState<number | null>(null);
  const [readOnlyMode,    setReadOnlyMode]     = useState(false);
  const [deleting,        setDeleting]        = useState<number | null>(null);
  const [showFilter,      setShowFilter]      = useState(false);
  const [showExport,      setShowExport]      = useState(false);
  const [showQRScanner,   setShowQRScanner]   = useState(false);
  const [showSSHModal,    setShowSSHModal]    = useState(false);
  const [showLaunchModal, setShowLaunchModal] = useState(false);
  const [launchTarget,    setLaunchTarget]    = useState<Mission | null>(null);
  const [qrMission,       setQrMission]       = useState<Mission | null>(null);
  const [qrData,          setQrData]          = useState<QRData | null>(null);
  const [activeSshInfo,   setActiveSshInfo]   = useState<SshInfo | null>(null);
  const [currentUserId,   setCurrentUserId]   = useState<number | null>(null);
  const [myActionsCount,  setMyActionsCount]  = useState(0);
  const filterRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const [filters, setFilters] = useState({ statut: '', zone: '', typeAudit: '', dateFrom: '', dateTo: '' });
  const activeFiltersCount = Object.values(filters).filter(Boolean).length;

  useEffect(() => {
    authApi.me().then(u => {
      setCurrentUserId(u.id);
      api.get('/actions', { params: { my: true, responsable_id: u.id } }).then(({ data: d }) => {
        const mine = (d.actions || d || []).filter((a: Action) => !a.isIgnored && a.statut !== 'CLOTUREE' && a.responsableId === u.id);
        setMyActionsCount(mine.length);
      }).catch(() => {});
    }).catch(() => {});
  }, []);

  const [allMissions,   setAllMissions]   = useState<Mission[]>([]);

  const fetchMissions = useCallback(async () => {
    setLoading(true);
    try {
      // Vue liste : paginée (10 par page)
      const { data: res } = await api.get('/missions', { params: { search, page, limit: 10, ...filters } });
      setData(res);
      // Vue kanban : toutes les missions sans limite (ignore pagination et filtre statut pour tout voir)
      const { data: all } = await api.get('/missions', { params: { search, limit: 500, zone: filters.zone, typeAudit: filters.typeAudit, dateFrom: filters.dateFrom, dateTo: filters.dateTo } });
      setAllMissions(all.missions || []);
    } catch { setError('Impossible de charger les missions.'); }
    finally { setLoading(false); }
  }, [search, page, filters]);

  useEffect(() => { fetchMissions(); }, [fetchMissions]);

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
    try { await api.delete(`/missions/${id}`); fetchMissions(); }
    catch (e: any) { alert(e.response?.data?.message || 'Impossible de supprimer.'); }
    finally { setDeleting(null); }
  };

  // ✅ CORRIGÉ : gère accès lecture seule pour audits terminés/passés
  const handleLaunchMission = (m: Mission) => {
    const { canAccess, readOnly, isEnCours, isTermine, isPast } = getMissionAccessibility(m);

    if (!canAccess) return;

    // Audit en cours → accès direct avec SSH si configuré
    if (isEnCours) {
      if (m.sshHost) setActiveSshInfo({ ip: m.sshHost, user: m.sshUser || 'auditeur' });
      setReadOnlyMode(false);
      setSelectedId(m.id);
      return;
    }

    // ✅ Audit terminé, annulé, ou planifié avec date passée → lecture seule
    if (readOnly) {
      setActiveSshInfo(null);
      setReadOnlyMode(true);
      setSelectedId(m.id);
      return;
    }

    // Planifié aujourd'hui → modal de lancement
    setLaunchTarget(m);
    setShowLaunchModal(true);
  };

  const handleOpenQR = (m: Mission, e: React.MouseEvent) => {
    e.stopPropagation();
    setQrMission(m); setQrData(null); setShowQRScanner(true);
  };

  const handleQRScanned = (data: QRData) => {
    setQrData(data); setShowQRScanner(false); setShowSSHModal(true);
  };

  const handleSSHConfirmed = async (sshInfo: SshInfo) => {
    setShowSSHModal(false);
    setActiveSshInfo(sshInfo);

    if (qrMission) {
      if (qrMission.equipementId && sshInfo.ip) {
        try { await api.patch(`/equipements/${qrMission.equipementId}/ssh`, { ssh_host: sshInfo.ip, ssh_user: sshInfo.user }); } catch {}
      }
      setReadOnlyMode(false);
      setSelectedId(qrMission.id);
    }
    setQrData(null);
    fetchMissions();
  };

  if (selectedId !== null) {
    return (
      <AuditExecution
        planifId={selectedId}
        onBack={() => { setSelectedId(null); setActiveSshInfo(null); setQrMission(null); setReadOnlyMode(false); fetchMissions(); }}
        sshInfo={activeSshInfo}
        readOnly={readOnlyMode}
      />
    );
  }

  const missions      = data?.missions || [];
  const filterOptions = data?.filterOptions || { zones: [], types: [], statuts: ['Planifié', 'En cours', 'Terminé', 'Alerte', 'Annulé'] };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Gestion des <span className="text-primary">Missions</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {data ? `${data.total} mission${data.total > 1 ? 's' : ''}` : '—'} trouvée{data?.total !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex bg-white dark:bg-dark-surface p-1 rounded-2xl border border-slate-200 dark:border-white/8 gap-0.5">
            <button onClick={() => setActiveTab('missions')} className={cn('flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all', activeTab === 'missions' ? 'bg-primary text-white shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300')}>
              <ClipboardList className="w-3.5 h-3.5" />Missions
            </button>
            <button onClick={() => setActiveTab('actions')} className={cn('flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all', activeTab === 'actions' ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300')}>
              <Flag className="w-3.5 h-3.5" />Mes Actions
              {myActionsCount > 0 && <span className={cn('text-[9px] font-mono px-1.5 py-0.5 rounded-full', activeTab === 'actions' ? 'bg-white/20' : 'bg-amber-500/10 text-amber-500')}>{myActionsCount}</span>}
            </button>
          </div>
          {activeTab === 'missions' && (
            <div className="flex bg-white dark:bg-dark-surface p-1 rounded-2xl border border-slate-200 dark:border-white/8 gap-0.5">
              <button onClick={() => setView('list')} className={cn('flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all', view === 'list' ? 'bg-primary text-white' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300')}><List className="w-3.5 h-3.5" />Liste</button>
              <button onClick={() => setView('kanban')} className={cn('flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all', view === 'kanban' ? 'bg-primary text-white' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300')}><LayoutGrid className="w-3.5 h-3.5" />Kanban</button>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'actions' && (
          <motion.div key="actions" initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-8 }} className={cn(cardLg, 'p-6')}>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/15 flex items-center justify-center"><Flag className="w-5 h-5 text-amber-500" /></div>
              <div><h2 className="text-base font-black text-slate-900 dark:text-white">Mes Actions</h2><p className="text-xs text-slate-400">Actions qui vous ont été affectées par le manager</p></div>
            </div>
            <MesActions currentUserId={currentUserId} />
          </motion.div>
        )}

        {activeTab === 'missions' && (
          <motion.div key="missions" initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-8 }} className={cn(cardLg, 'p-6')}>
            <div className="flex items-start gap-3 p-3 bg-amber-500/5 border border-amber-500/15 rounded-xl mb-4">
              <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Vous ne pouvez lancer ou accéder à un audit <span className="font-bold text-amber-500">que le jour même</span> de sa planification.
                Les audits déjà <span className="font-bold text-primary">en cours</span> restent accessibles à tout moment.
                Les audits <span className="font-bold text-emerald-500">terminés</span> ou dont la date est <span className="font-bold text-slate-500">passée</span> sont consultables en lecture seule.
              </p>
            </div>

            <div className="flex flex-col md:flex-row gap-3 mb-4">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input type="text" placeholder="Rechercher par zone, auditeur, checklist..."
                  value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
                  className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/8 rounded-2xl text-sm outline-none focus:border-primary transition-all dark:text-slate-200" />
              </div>
              <button
                onClick={() => {
                  const list = allMissions.length > 0 ? allMissions : missions;
                  if (list.length > 0) {
                    setQrMission(list[0]);
                    setQrData(null);
                    const isSecure = window.location.protocol === 'https:' || ['127.0.0.1','localhost'].includes(window.location.hostname);
                    if (isSecure && navigator.mediaDevices?.getUserMedia) { setShowQRScanner(true); }
                    else { setShowSSHModal(true); }
                  }
                }}
                className="h-full px-5 py-3 bg-violet-500/10 border border-violet-500/25 rounded-2xl text-xs font-bold text-violet-500 flex items-center gap-2 hover:bg-violet-500/20 transition-all">
                <QrCode className="w-4 h-4" />Scanner QR
              </button>
              <div ref={filterRef} className="relative">
                <button onClick={() => { setShowFilter(v => !v); setShowExport(false); }}
                  className={cn('h-full px-5 py-3 border rounded-2xl text-xs font-bold flex items-center gap-2 transition-all', showFilter || activeFiltersCount > 0 ? 'bg-primary text-white border-primary' : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/8 text-slate-500 hover:bg-slate-50 dark:hover:bg-white/8')}>
                  <Filter className="w-4 h-4" />Filtres
                  {activeFiltersCount > 0 && <span className="w-5 h-5 bg-white/20 rounded-full flex items-center justify-center text-[10px] font-black">{activeFiltersCount}</span>}
                </button>
              </div>
              <div ref={exportRef} className="relative">
                <button onClick={() => { setShowExport(v => !v); setShowFilter(false); }}
                  className="h-full px-5 py-3 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/8 rounded-2xl text-xs font-bold text-slate-500 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-white/8 transition-all">
                  <Download className="w-4 h-4" />Exporter
                </button>
                <AnimatePresence>{showExport && <ExportPanel filters={filters} onClose={() => setShowExport(false)} />}</AnimatePresence>
              </div>
            </div>

            {activeFiltersCount > 0 && (
              <div className="flex flex-wrap gap-2 mb-4">
                {filters.statut    && <FilterBadge label="Statut"  value={filters.statut}    onRemove={() => handleFilter('statut',    '')} />}
                {filters.zone      && <FilterBadge label="Zone"    value={filters.zone}      onRemove={() => handleFilter('zone',      '')} />}
                {filters.typeAudit && <FilterBadge label="Type"    value={filters.typeAudit} onRemove={() => handleFilter('typeAudit', '')} />}
                {filters.dateFrom  && <FilterBadge label="Depuis"  value={filters.dateFrom}  onRemove={() => handleFilter('dateFrom',  '')} />}
                {filters.dateTo    && <FilterBadge label="Jusqu'à" value={filters.dateTo}    onRemove={() => handleFilter('dateTo',    '')} />}
              </div>
            )}

            {error && <div className="flex items-center gap-2 text-rose-400 text-sm py-4 px-3 bg-rose-500/5 rounded-xl border border-rose-500/10 mb-4"><AlertCircle className="w-4 h-4 shrink-0" />{error}</div>}

            {loading ? (
              <div className="flex items-center justify-center py-16 gap-3 text-slate-400"><Loader2 className="w-5 h-5 animate-spin text-primary" /><span className="text-sm">Chargement...</span></div>
            ) : (
              <AnimatePresence mode="wait">
                {view === 'list' ? (
                  <motion.div key="list" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}>
                    {missions.length === 0 ? (
                      <div className="text-center py-16 text-slate-400">
                        <div className="w-12 h-12 bg-slate-100 dark:bg-white/5 rounded-2xl flex items-center justify-center mx-auto mb-3"><ClipboardList className="w-6 h-6 text-slate-300 dark:text-slate-600" /></div>
                        <p className="text-sm">{activeFiltersCount > 0 ? 'Aucune mission correspond aux filtres.' : 'Aucune mission trouvée.'}</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead>
                            <tr className="border-b border-slate-50 dark:border-white/5">
                              {['Mission ID', 'Entité / Zone', 'Auditeur', 'Type', 'Date', 'Statut', 'SSH', 'Score', ''].map(h => (
                                <th key={h} className={cn(label, 'px-5 py-4 text-left text-slate-400 font-bold')}>{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50 dark:divide-white/5">
                            {missions.map(m => {
                              const sc = statutConfig[normalizeStatut(m.statut)] || statutConfig['Planifié'];
                              const { canAccess, readOnly, canLaunch, isPlanifie } = getMissionAccessibility(m);
                              const statutNorm  = normalizeStatut(m.statut);
                              const blockReason = isPlanifie && !canLaunch && !readOnly ? getAuditBlockReason(m.date) : '';
                              const isToday     = isAuditToday(m.date);

                              return (
                                <tr key={m.id}
                                  className={cn(
                                    'transition-all group border-b border-slate-50 dark:border-white/5',
                                    canAccess ? 'hover:bg-slate-50 dark:hover:bg-white/2 cursor-pointer' : 'cursor-default opacity-60',
                                    readOnly && 'opacity-75',
                                  )}
                                  onClick={() => canAccess ? handleLaunchMission(m) : undefined}>
                                  <td className="px-5 py-4"><span className="text-xs font-mono font-bold text-slate-400">{m.missionId}</span></td>
                                  <td className="px-5 py-4">
                                    <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2"><MapPin className="w-3 h-3 text-primary shrink-0" />{m.zone}</div>
                                    <div className="text-[10px] text-slate-400 mt-0.5 pl-5">{m.equipement}</div>
                                  </td>
                                  <td className="px-5 py-4">
                                    <div className="flex items-center gap-2">
                                      <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center text-[10px] font-black text-primary shrink-0">{m.auditeur.charAt(0).toUpperCase()}</div>
                                      <div>
                                        <div className="text-xs font-bold text-slate-700 dark:text-slate-300">{m.auditeur}</div>
                                        <div className="text-[9px] text-slate-400">Manager: {m.manager}</div>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-5 py-4">
                                    <span className={cn('px-2 py-1 rounded-lg text-[9px] font-black uppercase border', typeColors[m.typeAudit] || 'bg-slate-500/10 text-slate-400 border-slate-500/20')}>{m.typeAudit}</span>
                                  </td>
                                  <td className="px-5 py-4">
                                    <div>
                                      <span className="text-xs font-bold text-slate-500">{m.date}</span>
                                      {isToday && isPlanifie && (
                                        <span className="mt-1 flex items-center gap-1 px-1.5 py-0.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-[8px] font-black rounded-md w-fit">
                                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />Aujourd'hui
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="px-5 py-4">
                                    <span className={cn('flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-bold w-fit', sc.bg, sc.text)}>
                                      <span className={cn('w-1.5 h-1.5 rounded-full', sc.dot)} />{statutNorm}
                                    </span>
                                  </td>
                                  <td className="px-5 py-4">
                                    <SSHStatusBadge sshInfo={null} sshHost={m.sshHost} />
                                  </td>
                                  <td className="px-5 py-4">
                                    {m.score !== null
                                      ? <span className={cn('text-sm font-mono font-black', m.score >= m.passingThreshold ? 'text-emerald-500' : 'text-rose-500')}>{m.score}%</span>
                                      : <span className="text-xs text-slate-300 dark:text-slate-600">—</span>}
                                  </td>
                                  <td className="px-5 py-4 text-right" onClick={e => e.stopPropagation()}>
                                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all">
                                      <button onClick={e => handleOpenQR(m, e)} title="Scanner QR / Configurer SSH"
                                        className="p-2 hover:bg-violet-50 dark:hover:bg-violet-500/10 rounded-xl text-slate-400 hover:text-violet-500 transition-all relative">
                                        <QrCode className="w-4 h-4" />
                                        {m.sshHost && <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-emerald-400 rounded-full border border-white dark:border-dark-surface" />}
                                      </button>
                                      {canAccess ? (
                                        // ✅ Icône œil pour lecture seule, icône play/eye pour actif
                                        <button
                                          onClick={() => handleLaunchMission(m)}
                                          title={readOnly ? 'Voir (lecture seule)' : 'Accéder à l\'audit'}
                                          className={cn('p-2 rounded-xl transition-all', readOnly ? 'hover:bg-slate-100 dark:hover:bg-white/5 text-slate-400 hover:text-slate-600' : 'hover:bg-slate-100 dark:hover:bg-white/5 text-slate-400 hover:text-primary')}
                                        >
                                          <Eye className="w-4 h-4" />
                                        </button>
                                      ) : (
                                        <BlockedTooltip reason={blockReason}>
                                          <button disabled className="p-2 rounded-xl text-slate-300 dark:text-slate-600 cursor-not-allowed"><Lock className="w-4 h-4" /></button>
                                        </BlockedTooltip>
                                      )}
                                      <button onClick={() => handleDelete(m.id)} disabled={deleting === m.id} className="p-2 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl text-slate-400 hover:text-rose-500 transition-all">
                                        {deleting === m.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </motion.div>
                ) : (
                  <motion.div key="kanban" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}>
                    <KanbanView missions={allMissions} onLaunch={handleLaunchMission} onOpenQR={handleOpenQR} />
                  </motion.div>
                )}
              </AnimatePresence>
            )}

            {data && data.pages > 1 && (
              <div className="flex items-center justify-between mt-8 pt-5 border-t border-slate-50 dark:border-white/5">
                <span className="text-xs text-slate-400">{missions.length} sur {data.total} missions</span>
                <div className="flex items-center gap-1.5">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="p-2 border border-slate-200 dark:border-white/8 rounded-xl text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5 disabled:opacity-40 transition-all"><ChevronLeft className="w-4 h-4" /></button>
                  {Array.from({ length: Math.min(data.pages, 7) }, (_, i) => i + 1).map(p => (
                    <button key={p} onClick={() => setPage(p)} className={cn('w-8 h-8 rounded-xl text-xs font-bold transition-all', page === p ? 'bg-primary text-white' : 'text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5')}>{p}</button>
                  ))}
                  <button onClick={() => setPage(p => Math.min(data.pages, p + 1))} disabled={page === data.pages} className="p-2 border border-slate-200 dark:border-white/8 rounded-xl text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5 disabled:opacity-40 transition-all"><ChevronRight className="w-4 h-4" /></button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODALS */}
      <AnimatePresence>
        {/* Panel filtre — fixed, fond blanc, texte lisible */}
        {showFilter && (
          <FilterPanel
            filters={filters}
            options={filterOptions}
            onChange={handleFilter}
            onClose={() => setShowFilter(false)}
          />
        )}
        {showLaunchModal && launchTarget && (
          <LaunchModeModal
            mission={launchTarget}
            onClose={() => { setShowLaunchModal(false); setLaunchTarget(null); }}
            onDirect={() => {
              setShowLaunchModal(false);
              setActiveSshInfo(null);
              setReadOnlyMode(false);
              setSelectedId(launchTarget.id);
              setLaunchTarget(null);
            }}
            onSSH={() => {
              setShowLaunchModal(false);
              setQrMission(launchTarget);
              setQrData(null);
              setShowSSHModal(true);
              setLaunchTarget(null);
            }}
          />
        )}

        {showQRScanner && (
          <QRScannerModal
            onScanned={handleQRScanned}
            onClose={() => { setShowQRScanner(false); setQrMission(null); }}
          />
        )}

        {showSSHModal && qrMission && (
          <SSHConnectModal
            mission={qrMission}
            qrData={qrData}
            onClose={() => { setShowSSHModal(false); setQrMission(null); setQrData(null); }}
            onConnected={handleSSHConfirmed}
          />
        )}
      </AnimatePresence>
    </div>
  );
};