import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Search, Filter, Eye, Play, MapPin, Clock, Loader2,
  AlertCircle, X, Calendar, Tag, Building2, CheckCircle2,
  QrCode, Camera, Zap, ChevronDown, ChevronUp, LayoutGrid,
  List, Terminal, Wifi, WifiOff, RefreshCw, Lock, Info,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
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
interface MyAudit {
  id: number;
  planifId: number;
  missionId: string;
  typeAudit: string;
  zone: string;
  equipement: string;
  ligne: string;
  date: string;
  statut: string;
  auditStatut: string | null;
  checklistName: string;
  score: number | null;
  passingThreshold: number;
  auditId: number | null;
  managerName: string;
  sshHost: string | null;
  nbCriteres: number;
  nbSsh: number;
}

interface SshInfo {
  ip: string;
  user?: string;
  password?: string;
}

interface QRData {
  ip: string;
  type?: string;
  user?: string;
  token?: string;
  planifId?: number;
}

const TYPE_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  TECHNIQUE:  { bg:'bg-blue-500/10',    text:'text-blue-500',    border:'border-blue-500/20'    },
  SECURITE:   { bg:'bg-rose-500/10',    text:'text-rose-500',    border:'border-rose-500/20'    },
  INTERNE:    { bg:'bg-amber-500/10',   text:'text-amber-500',   border:'border-amber-500/20'   },
  EXTERNE:    { bg:'bg-purple-500/10',  text:'text-purple-500',  border:'border-purple-500/20'  },
  CERTIFICAT: { bg:'bg-emerald-500/10', text:'text-emerald-500', border:'border-emerald-500/20' },
  SOCIAL:     { bg:'bg-pink-500/10',    text:'text-pink-500',    border:'border-pink-500/20'    },
};
const getTC = (t: string) => TYPE_COLORS[t] || { bg:'bg-primary/10', text:'text-primary', border:'border-primary/20' };

const STATUT_CFG: Record<string, { dot: string; bg: string; text: string; label: string }> = {
  PLANIFIE:  { dot:'bg-amber-400',   bg:'bg-amber-400/10',   text:'text-amber-500',   label:'Planifié'  },
  'Planifié':{ dot:'bg-amber-400',   bg:'bg-amber-400/10',   text:'text-amber-500',   label:'Planifié'  },
  EN_COURS:  { dot:'bg-primary',     bg:'bg-primary/10',     text:'text-primary',     label:'En cours'  },
  'En cours':{ dot:'bg-primary',     bg:'bg-primary/10',     text:'text-primary',     label:'En cours'  },
  TERMINE:   { dot:'bg-emerald-500', bg:'bg-emerald-500/10', text:'text-emerald-500', label:'Terminé'   },
  CLOTURE:   { dot:'bg-emerald-500', bg:'bg-emerald-500/10', text:'text-emerald-500', label:'Clôturé'   },
  Alerte:    { dot:'bg-rose-500',    bg:'bg-rose-500/10',    text:'text-rose-500',    label:'Alerte'    },
  ANNULE:    { dot:'bg-slate-400',   bg:'bg-slate-400/10',   text:'text-slate-400',   label:'Annulé'    },
};
const getSC = (s: string) => STATUT_CFG[s] || STATUT_CFG['Planifié'];

// ══════════════════════════════════════════════════════════════
//  HELPERS
// ══════════════════════════════════════════════════════════════
function isAuditToday(dateStr: string): boolean {
  if (!dateStr) return false;
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return dateStr.slice(0, 10) === todayStr;
}

function getLaunchBlockReason(dateStr: string): string {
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

// ══════════════════════════════════════════════════════════════
//  ✅ NOUVEAU : LAUNCH MODE MODAL — Direct ou SSH
// ══════════════════════════════════════════════════════════════
const LaunchModeModal: React.FC<{
  audit: MyAudit;
  onClose: () => void;
  onDirect: () => void;
  onSSH: () => void;
}> = ({ audit, onClose, onDirect, onSSH }) => {
  const [mode, setMode] = useState<'direct' | 'ssh'>('direct');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-white/8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
              <Play className="w-4 h-4 text-emerald-500" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">Lancer l'audit</h3>
              <p className="text-[10px] text-slate-400">{audit.equipement} — {audit.zone}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/8 rounded-xl transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Info banner */}
          <div className="flex items-start gap-2 p-3 bg-indigo-500/5 border border-indigo-500/15 rounded-xl">
            <Info className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Choisissez le mode de lancement.{' '}
              <span className="font-bold text-slate-700 dark:text-slate-300">Sans SSH</span> : checklist manuelle sur place.{' '}
              <span className="font-bold text-slate-700 dark:text-slate-300">Avec SSH</span> : inspection automatique de la machine cible.
            </p>
          </div>

          {/* Mode cards */}
          <div className="grid grid-cols-2 gap-3">
            {/* Direct */}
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
                  'w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all shrink-0',
                  mode === 'direct' ? 'bg-emerald-500 border-emerald-500' : 'border-slate-300 dark:border-white/20'
                )}>
                  {mode === 'direct' && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                </div>
              </div>
              <div className={cn('text-xs font-black mb-1 transition-colors', mode === 'direct' ? 'text-emerald-500' : 'text-slate-700 dark:text-slate-300')}>
                Sans SSH
              </div>
              <div className="text-[9px] text-slate-400 leading-relaxed mb-2">
                Audit manuel — remplissez la checklist manuellement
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

            {/* SSH */}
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
                  'w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all shrink-0',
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

          {/* SSH déjà configuré */}
          {mode === 'ssh' && audit.sshHost && (
            <div className="flex items-center gap-2 p-3 bg-emerald-500/5 border border-emerald-500/15 rounded-xl">
              <Wifi className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <p className="text-[10px] text-emerald-500 font-bold">
                IP déjà configurée : <span className="font-mono">{audit.sshHost}</span>
              </p>
            </div>
          )}

          {/* Actions */}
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
                mode === 'direct' ? 'bg-emerald-500 shadow-emerald-500/20' : 'bg-violet-500 shadow-violet-500/20'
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
//  QR SCANNER MODAL
// ══════════════════════════════════════════════════════════════
const QRScannerModal: React.FC<{
  onScanned: (data: QRData) => void;
  onClose: () => void;
}> = ({ onScanned, onClose }) => {
  const videoRef  = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef    = useRef<number>(0);
  const [status,    setStatus]    = useState<'init' | 'scanning' | 'error' | 'success' | 'manual'>('init');
  const [errorMsg,  setErrorMsg]  = useState('');
  const [jsQR,      setJsQR]      = useState<any>(null);
  const [manualIp,  setManualIp]  = useState('');
  const [manualUser,setManualUser]= useState('auditeur');

  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js';
    script.onload = () => { setJsQR(() => (window as any).jsQR); };
    script.onerror = () => setErrorMsg('Impossible de charger jsQR');
    document.head.appendChild(script);
    return () => { try { document.head.removeChild(script); } catch {} };
  }, []);

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('error');
      setErrorMsg('API caméra non disponible dans ce navigateur.');
      return;
    }
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
    })
      .then(stream => {
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().then(() => setStatus('scanning'));
        }
      })
      .catch(e => {
        setStatus('error');
        const isHTTP = window.location.protocol === 'http:';
        const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
        if (isHTTP && isLocal) {
          setErrorMsg("Chrome bloque la caméra sur HTTP. Saisissez l'IP manuellement.");
        } else if (e.name === 'NotAllowedError') {
          setErrorMsg("Permission caméra refusée. Autorisez la caméra dans le navigateur.");
        } else {
          setErrorMsg('Caméra non accessible : ' + (e.message || e.name));
        }
      });
    return () => {
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    if (status !== 'scanning' || !jsQR) return;
    const scan = () => {
      const video  = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2) { rafRef.current = requestAnimationFrame(scan); return; }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      canvas.width  = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, canvas.width, canvas.height, { inversionAttempts: 'dontInvert' });
      if (code?.data) {
        setStatus('success');
        if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
        try {
          setTimeout(() => onScanned(JSON.parse(code.data)), 500);
        } catch {
          setTimeout(() => onScanned({ ip: code.data.trim(), user: 'auditeur' }), 500);
        }
        return;
      }
      rafRef.current = requestAnimationFrame(scan);
    };
    rafRef.current = requestAnimationFrame(scan);
    return () => cancelAnimationFrame(rafRef.current);
  }, [status, jsQR, onScanned]);

  const stopCamera = () => {
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    cancelAnimationFrame(rafRef.current);
  };
  const goManual = () => { stopCamera(); setStatus('manual'); };
  const submitManual = () => {
    if (manualIp.trim()) onScanned({ ip: manualIp.trim(), user: manualUser || 'auditeur' });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <motion.div
        initial={{ opacity:0, scale:0.95, y:16 }}
        animate={{ opacity:1, scale:1, y:0 }}
        exit={{ opacity:0, scale:0.95 }}
        className="w-full max-w-sm bg-slate-900 rounded-3xl border border-white/10 shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-white/8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-violet-500/20 border border-violet-500/30 flex items-center justify-center">
              <QrCode className="w-4 h-4 text-violet-400" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">Scanner QR Machine</h3>
              <p className="text-[10px] text-white/40">
                {status === 'manual' ? "Saisie manuelle de l'IP" : 'Pointez la caméra sur le QR code SSH'}
              </p>
            </div>
          </div>
          <button onClick={() => { stopCamera(); onClose(); }}
            className="p-1.5 text-white/40 hover:text-white hover:bg-white/10 rounded-xl transition-all">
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
                  {[['top-0 left-0','border-t-2 border-l-2'],['top-0 right-0','border-t-2 border-r-2'],['bottom-0 left-0','border-b-2 border-l-2'],['bottom-0 right-0','border-b-2 border-r-2']].map(([pos, border], i) => (
                    <div key={i} className={cn('absolute w-8 h-8 border-violet-400 rounded-sm', pos, border)} />
                  ))}
                  <div className="absolute left-1 right-1 h-0.5 bg-violet-400 opacity-80 rounded-full"
                    style={{ animation:'scanLine 2s ease-in-out infinite', boxShadow:'0 0 8px #8b5cf6' }} />
                </div>
                <div className="absolute bottom-4 left-0 right-0 text-center pointer-events-none">
                  <span className="text-[10px] font-bold text-violet-300 bg-black/70 px-3 py-1.5 rounded-full">Recherche QR en cours...</span>
                </div>
                <button onClick={goManual}
                  className="absolute top-3 right-3 px-3 py-1.5 bg-black/60 border border-white/20 text-white/70 rounded-xl text-[10px] font-bold hover:bg-black/80 transition-all">
                  IP manuelle
                </button>
              </div>
            )}

            {status === 'success' && (
              <div className="absolute inset-0 bg-emerald-500/20 flex items-center justify-center">
                <div className="w-16 h-16 bg-emerald-500 rounded-full flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8 text-white" />
                </div>
              </div>
            )}

            {status === 'error' && (
              <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center gap-4 p-6">
                <Camera className="w-10 h-10 text-slate-600" />
                <p className="text-[11px] text-slate-400 text-center leading-relaxed">{errorMsg}</p>
                <button onClick={goManual}
                  className="w-full py-2.5 bg-violet-500/20 border border-violet-500/30 text-violet-300 rounded-xl text-xs font-bold hover:bg-violet-500/30 transition-all">
                  Saisir l'IP manuellement
                </button>
                <button onClick={() => { stopCamera(); onClose(); }}
                  className="w-full py-2 bg-white/5 text-white/40 rounded-xl text-xs hover:bg-white/10 transition-all">
                  Fermer
                </button>
              </div>
            )}

            {status === 'init' && (
              <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center gap-3">
                <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
                <p className="text-[11px] text-white/40">Activation de la caméra...</p>
              </div>
            )}
          </div>
        )}

        {status === 'manual' && (
          <div className="p-6 space-y-4">
            <div className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
              <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-[10px] text-amber-300 leading-relaxed">
                Saisissez l'IP SSH de la machine cible.
              </p>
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
              <button onClick={() => setStatus('init')}
                className="flex-1 py-2.5 bg-white/5 border border-white/10 text-white/50 rounded-xl text-xs font-bold hover:bg-white/10 transition-all">
                Retour caméra
              </button>
              <button onClick={submitManual} disabled={!manualIp.trim()}
                className="flex-1 py-2.5 bg-violet-500 text-white rounded-xl text-xs font-bold hover:bg-violet-600 transition-all disabled:opacity-40">
                Confirmer l'IP
              </button>
            </div>
          </div>
        )}

        {status !== 'manual' && (
          <div className="px-6 py-4 flex items-start gap-3">
            <Info className="w-4 h-4 text-white/30 shrink-0 mt-0.5" />
            <p className="text-[10px] text-white/30 leading-relaxed">
              Format QR : texte brut <span className="font-mono">192.168.x.x</span> ou JSON <span className="font-mono">{'{"ip":"...","user":"..."}'}</span>
            </p>
          </div>
        )}
      </motion.div>
      <style>{`@keyframes scanLine { 0% { top: 4px; } 50% { top: calc(100% - 4px); } 100% { top: 4px; } }`}</style>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  SSH CONNECT MODAL
// ══════════════════════════════════════════════════════════════
const SSHConnectModal: React.FC<{
  audit: MyAudit;
  qrData: QRData | null;
  onClose: () => void;
  onConnected: (sshInfo: SshInfo) => void;
}> = ({ audit, qrData, onClose, onConnected }) => {
  const [ip,       setIp]       = useState(qrData?.ip || audit.sshHost || '');
  const [user,     setUser]     = useState(qrData?.user || 'auditeur');
  const [password, setPassword] = useState('');
  const [testing,  setTesting]  = useState(false);
  const [result,   setResult]   = useState<{ success: boolean; output: string; elapsed: number } | null>(null);

  // Auto-confirm si QR contient l'IP
  const autoConfirm = !!(qrData?.ip);
  useEffect(() => {
    if (autoConfirm) {
      setTimeout(() => {
        onConnected({ ip: qrData!.ip, user: qrData?.user || 'auditeur' });
        onClose();
      }, 600);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
            <p className="text-xs text-slate-400 mt-1">IP : <span className="font-mono font-bold text-violet-500">{qrData?.ip}</span></p>
            <p className="text-[10px] text-slate-400 mt-1">Connexion en cours...</p>
          </div>
          <Loader2 className="w-5 h-5 text-primary animate-spin" />
        </motion.div>
      </div>
    );
  }

  const handleTest = async () => {
    if (!ip || !user) return;
    setTesting(true); setResult(null);
    try {
      const { data } = await api.post('/ssh/test', { host: ip, username: user, password: password || undefined, planifId: audit.planifId });
      setResult({ success: true, output: data.output || 'Connexion SSH établie ✓', elapsed: data.elapsed || 0 });
    } catch (e: any) {
      setResult({ success: false, output: e.response?.data?.message || 'Connexion échouée', elapsed: 0 });
    } finally { setTesting(false); }
  };

  const handleConfirm = async () => {
    try { await api.patch(`/planification/${audit.planifId}/ssh-host`, { sshHost: ip, sshUser: user }); } catch {}
    onConnected({ ip, user, password: password || undefined });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <motion.div
        initial={{ opacity:0, scale:0.96, y:12 }} animate={{ opacity:1, scale:1, y:0 }} exit={{ opacity:0, scale:0.96 }}
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-slate-100 dark:border-white/8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
              <Terminal className="w-4 h-4 text-violet-500" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">Connexion SSH</h3>
              <p className="text-[10px] text-slate-400">{audit.equipement} — {audit.zone}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/8 rounded-xl transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 space-y-4">
          {/* Statut IP */}
          <div className={cn('flex items-center gap-2 p-3 rounded-xl border text-[11px] font-bold',
            ip ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-500' : 'bg-amber-500/5 border-amber-500/15 text-amber-400')}>
            {ip ? <Wifi className="w-4 h-4 shrink-0" /> : <WifiOff className="w-4 h-4 shrink-0" />}
            {ip ? `SSH prêt — ${ip}` : "Aucune IP configurée — saisissez l'adresse de la machine"}
          </div>
          {qrData && (
            <div className="flex items-center gap-2 p-3 bg-violet-500/5 border border-violet-500/15 rounded-xl">
              <QrCode className="w-4 h-4 text-violet-400 shrink-0" />
              <span className="text-[11px] font-bold text-violet-400">QR scanné — IP : {qrData.ip}</span>
            </div>
          )}
          <div className="space-y-1.5">
            <label className={cn(label, 'text-slate-400')}>Adresse IP machine</label>
            <input value={ip} onChange={e => setIp(e.target.value)} placeholder="192.168.1.50"
              className={cn(inputCls, 'font-mono')} />
          </div>
          <div className="space-y-1.5">
            <label className={cn(label, 'text-slate-400')}>Utilisateur SSH</label>
            <input value={user} onChange={e => setUser(e.target.value)} placeholder="auditeur" className={inputCls} />
          </div>
          <div className="space-y-1.5">
            <label className={cn(label, 'text-slate-400')}>Mot de passe (optionnel si clé SSH)</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" className={inputCls} />
          </div>
          {result && (
            <div className={cn('p-3 rounded-xl border font-mono text-[11px]',
              result.success ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400' : 'bg-rose-500/5 border-rose-500/20 text-rose-400')}>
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
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
              Tester la connexion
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
//  TOOLTIP blocage lancement
// ══════════════════════════════════════════════════════════════
const BlockedLaunchTooltip: React.FC<{ reason: string; children: React.ReactNode }> = ({ reason, children }) => {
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
//  AUDIT ROW (table)
// ══════════════════════════════════════════════════════════════
const AuditRow: React.FC<{
  audit: MyAudit;
  onLaunchClick: (a: MyAudit) => void;
  onView:        (a: MyAudit) => void;
  onScan:        (a: MyAudit) => void;
}> = ({ audit: a, onLaunchClick, onView, onScan }) => {
  const tc      = getTC(a.typeAudit);
  const sc      = getSC(a.auditStatut || a.statut);
  const cloture = (a.auditStatut || a.statut) === 'CLOTURE' || (a.auditStatut || a.statut) === 'TERMINE';
  const enCours = a.auditStatut === 'EN_COURS' || a.statut === 'EN_COURS';
  const planifie = !enCours && !cloture;
  const canLaunchToday = isAuditToday(a.date);
  const blockReason    = planifie && !canLaunchToday ? getLaunchBlockReason(a.date) : '';
  const isToday = isAuditToday(a.date);

  return (
    <motion.tr
      initial={{ opacity:0, y:4 }} animate={{ opacity:1, y:0 }}
      className="border-b border-slate-50 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/2 transition-all group cursor-pointer"
      onClick={() => onView(a)}
    >
      <td className="px-5 py-4">
        <span className={cn('px-2.5 py-1 rounded-xl text-[9px] font-black uppercase border', tc.bg, tc.text, tc.border)}>
          {a.typeAudit}
        </span>
      </td>
      <td className="px-5 py-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
          <span>{a.zone}</span>
          {a.ligne && <span className="text-[10px] font-mono text-slate-400">{a.ligne}</span>}
        </div>
        <div className="text-[10px] text-slate-400 mt-0.5 pl-5">{a.equipement}</div>
      </td>
      <td className="px-5 py-4">
        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <Clock className="w-3 h-3 text-slate-400" />
          <span className="font-mono">{a.date}</span>
        </div>
        {isToday && planifie && (
          <span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-[8px] font-black rounded-md">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Aujourd'hui
          </span>
        )}
      </td>
      <td className="px-5 py-4">
        <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 font-mono leading-tight">
          {a.checklistName?.slice(0, 22)}{a.checklistName?.length > 22 ? '…' : ''}
        </div>
        <div className="text-[9px] text-slate-400 mt-0.5">{a.nbCriteres} critères {a.nbSsh > 0 && `· ${a.nbSsh} SSH`}</div>
      </td>
      <td className="px-5 py-4">
        <span className={cn('flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-bold w-fit', sc.bg, sc.text)}>
          <span className={cn('w-1.5 h-1.5 rounded-full', sc.dot, enCours && 'animate-pulse')} />
          {sc.label}
        </span>
      </td>
      <td className="px-5 py-4">
        {a.score !== null
          ? <span className={cn('text-sm font-black font-mono', a.score >= a.passingThreshold ? 'text-emerald-500' : 'text-rose-500')}>{a.score}%</span>
          : <span className="text-xs text-slate-300 dark:text-slate-600">—</span>
        }
      </td>
      <td className="px-5 py-4" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
          {/* ✅ Bouton QR — uniquement pour planifié lançable aujourd'hui */}
          {planifie && (
            canLaunchToday ? (
              <button onClick={() => onScan(a)} title="Scanner QR machine"
                className="flex items-center gap-1 px-2.5 py-1.5 bg-violet-500/10 border border-violet-500/20 text-violet-500 rounded-xl text-[9px] font-black hover:bg-violet-500/20 transition-all">
                <QrCode className="w-3.5 h-3.5" />SSH
              </button>
            ) : (
              <BlockedLaunchTooltip reason={blockReason}>
                <button disabled className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-300 dark:text-slate-600 rounded-xl text-[9px] font-black cursor-not-allowed">
                  <QrCode className="w-3.5 h-3.5" />SSH
                </button>
              </BlockedLaunchTooltip>
            )
          )}
          {/* ✅ Bouton Lancer — ouvre LaunchModeModal */}
          {planifie && (
            canLaunchToday ? (
              <button onClick={() => onLaunchClick(a)} title="Lancer l'audit"
                className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 rounded-xl text-[9px] font-black hover:bg-emerald-500/20 transition-all">
                <Play className="w-3.5 h-3.5" />Lancer
              </button>
            ) : (
              <BlockedLaunchTooltip reason={blockReason}>
                <button disabled className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-300 dark:text-slate-600 rounded-xl text-[9px] font-black cursor-not-allowed">
                  <Lock className="w-3.5 h-3.5" />Lancer
                </button>
              </BlockedLaunchTooltip>
            )
          )}
          {enCours && (
            <button onClick={() => onView(a)}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-xl text-[9px] font-black hover:bg-amber-500/20 transition-all">
              <Play className="w-3.5 h-3.5" />Continuer
            </button>
          )}
          <button onClick={() => onView(a)} title="Voir détails"
            className="p-2 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl text-slate-400 hover:text-primary transition-all">
            <Eye className="w-4 h-4" />
          </button>
        </div>
      </td>
    </motion.tr>
  );
};

// ══════════════════════════════════════════════════════════════
//  KANBAN VIEW
// ══════════════════════════════════════════════════════════════
const KanbanAudits: React.FC<{
  audits: MyAudit[];
  onLaunchClick: (a: MyAudit) => void;
  onView: (a: MyAudit) => void;
  onScan: (a: MyAudit) => void;
}> = ({ audits, onLaunchClick, onView, onScan }) => {
  const cols = [
    { key:'planifie', label:'Planifié', color:'bg-amber-400',  filter:(a:MyAudit) => !a.auditStatut || a.statut==='PLANIFIE' || a.statut==='Planifié' },
    { key:'en_cours', label:'En cours', color:'bg-primary',    filter:(a:MyAudit) => a.auditStatut==='EN_COURS'||a.statut==='EN_COURS'||a.statut==='En cours' },
    { key:'alerte',   label:'Alerte',   color:'bg-rose-500',   filter:(a:MyAudit) => a.statut==='Alerte' },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      {cols.map(col => {
        const items = audits.filter(col.filter);
        return (
          <div key={col.key} className="flex flex-col gap-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <div className={cn('w-2 h-2 rounded-full', col.color)} />
                <span className={cn(label, 'text-slate-400')}>{col.label}</span>
              </div>
              <span className={cn(label, 'text-slate-400 normal-case font-mono')}>{items.length}</span>
            </div>
            <div className="flex-1 bg-slate-50 dark:bg-white/2 rounded-3xl p-3 border border-slate-100 dark:border-white/5 space-y-3 min-h-32">
              {items.map(a => {
                const tc          = getTC(a.typeAudit);
                const enCours     = a.auditStatut==='EN_COURS'||a.statut==='EN_COURS';
                const planifie    = !enCours && (a.auditStatut !== 'CLOTURE') && (a.auditStatut !== 'TERMINE');
                const canLaunch   = isAuditToday(a.date);
                const blockReason = planifie && !canLaunch ? getLaunchBlockReason(a.date) : '';
                const isToday     = isAuditToday(a.date);
                return (
                  <motion.div key={a.id} layout onClick={() => onView(a)}
                    className={cn(card, 'p-4 cursor-pointer hover:border-primary/30 hover:shadow-md transition-all group', isToday && planifie && 'ring-1 ring-emerald-400/30 border-emerald-400/20')}>
                    <div className="flex justify-between items-start mb-2">
                      <span className={cn('px-2 py-0.5 rounded-lg text-[8px] font-black uppercase border', tc.bg, tc.text, tc.border)}>
                        {a.typeAudit}
                      </span>
                      <div className="flex items-center gap-1">
                        {isToday && planifie && (
                          <span className="px-1.5 py-0.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-[7px] font-black rounded-md">
                            Aujourd'hui
                          </span>
                        )}
                        {a.nbSsh > 0 && <span className="text-[8px] text-violet-400 font-bold">⚡{a.nbSsh}</span>}
                      </div>
                    </div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white mb-2 line-clamp-2 group-hover:text-primary transition-colors">
                      {a.checklistName}
                    </p>
                    <div className="flex items-center gap-1 text-[10px] text-slate-400 mb-3">
                      <MapPin className="w-3 h-3 text-primary" />{a.zone} — {a.equipement}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono text-slate-400">{a.date}</span>
                      <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                        {/* ✅ Bouton SSH/QR dans kanban */}
                        {planifie && (
                          canLaunch ? (
                            <button onClick={() => onScan(a)}
                              className="p-1.5 rounded-lg bg-violet-500/10 text-violet-500 hover:bg-violet-500/20 transition-all" title="Scanner QR SSH">
                              <QrCode className="w-3 h-3" />
                            </button>
                          ) : (
                            <BlockedLaunchTooltip reason={blockReason}>
                              <button disabled className="p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 text-slate-300 dark:text-slate-600 cursor-not-allowed">
                                <QrCode className="w-3 h-3" />
                              </button>
                            </BlockedLaunchTooltip>
                          )
                        )}
                        {/* ✅ Bouton Lancer → LaunchModeModal dans kanban */}
                        {canLaunch || enCours ? (
                          <button onClick={() => enCours ? onView(a) : onLaunchClick(a)}
                            className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 transition-all">
                            <Play className="w-3 h-3" />
                          </button>
                        ) : planifie ? (
                          <BlockedLaunchTooltip reason={blockReason}>
                            <button disabled className="p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 text-slate-300 dark:text-slate-600 cursor-not-allowed">
                              <Lock className="w-3 h-3" />
                            </button>
                          </BlockedLaunchTooltip>
                        ) : null}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
              {items.length === 0 && (
                <div className="flex items-center justify-center h-24 text-[10px] text-slate-300 dark:text-slate-600 italic">
                  Aucun audit
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  COMPOSANT PRINCIPAL
// ══════════════════════════════════════════════════════════════
export const MesAudits: React.FC = () => {
  const [audits,     setAudits]     = useState<MyAudit[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState('');
  const [search,     setSearch]     = useState('');
  const [view,       setView]       = useState<'list' | 'kanban'>('list');
  const [filterType, setFilterType] = useState('');
  const [showFilter, setShowFilter] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  const [selectedPlanifId, setSelectedPlanifId] = useState<number | null>(null);
  const [activeSshInfo,    setActiveSshInfo]    = useState<SshInfo | null>(null);

  // ✅ States pour les modals
  const [showLaunchModal, setShowLaunchModal] = useState(false);
  const [launchTarget,    setLaunchTarget]    = useState<MyAudit | null>(null);
  const [showQR,          setShowQR]          = useState(false);
  const [scanTarget,      setScanTarget]      = useState<MyAudit | null>(null);
  const [qrData,          setQrData]          = useState<QRData | null>(null);
  const [showSSHModal,    setShowSSHModal]    = useState(false);
  const [launching,       setLaunching]       = useState<number | null>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) setShowFilter(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/planification', {
        params: { year: new Date().getFullYear(), month: 0 }
      });
      const allPlanifs: MyAudit[] = (data.planifications || [])
        .filter((p: any) => {
          const s = p.auditStatut || p.statut;
          return s !== 'CLOTURE' && s !== 'TERMINE' && s !== 'Terminé' && s !== 'ANNULE';
        })
        .map((p: any) => ({
          id:               p.id,
          planifId:         p.id,
          missionId:        `AUD-${String(p.id).padStart(4, '0')}`,
          typeAudit:        p.typeAudit,
          zone:             p.zone || 'N/A',
          equipement:       p.equipement || 'N/A',
          ligne:            p.ligne || '',
          date:             p.dateStr || p.date || '',
          statut:           p.statut,
          auditStatut:      p.auditStatut || null,
          checklistName:    p.checklistName || '—',
          score:            p.score,
          passingThreshold: p.passingThreshold || 70,
          auditId:          p.auditId || null,
          managerName:      p.managerName || p.manager || '—',
          sshHost:          p.sshHost || null,
          nbCriteres:       p.nbCriteres || 0,
          nbSsh:            p.nbSsh || 0,
        }));
      setAudits(allPlanifs);
    } catch (e: any) {
      setError('Impossible de charger les missions.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // ✅ Lance l'audit avec sshInfo optionnel
  const doLaunch = async (a: MyAudit, sshInfo?: SshInfo) => {
    if (a.auditStatut === 'EN_COURS' || a.auditId) {
      setActiveSshInfo(sshInfo || null);
      setSelectedPlanifId(a.planifId);
      return;
    }
    if (!isAuditToday(a.date)) return;
    setLaunching(a.planifId);
    try {
      const body: Record<string, any> = {};
      if (sshInfo?.password) body.ssh_password = sshInfo.password;
      await api.post(`/planification/${a.planifId}/lancer`, body);
      setActiveSshInfo(sshInfo || null);
      setSelectedPlanifId(a.planifId);
    } catch (e: any) {
      alert(e.response?.data?.message || 'Erreur lancement.');
    } finally { setLaunching(null); }
  };

  // ✅ Clic "Lancer" → ouvre LaunchModeModal (sauf si déjà EN_COURS)
  const handleLaunchClick = (a: MyAudit) => {
    if (a.auditStatut === 'EN_COURS' || a.auditId) {
      // Audit déjà en cours → accès direct
      if (a.sshHost) setActiveSshInfo({ ip: a.sshHost, user: 'auditeur' });
      setSelectedPlanifId(a.planifId);
      return;
    }
    if (!isAuditToday(a.date)) return;
    setLaunchTarget(a);
    setShowLaunchModal(true);
  };

  // ✅ Clic "SSH/Scan" → ouvre QR Scanner puis SSH modal
  const handleScanClick = (a: MyAudit) => {
    if (!isAuditToday(a.date) && a.auditStatut !== 'EN_COURS') return;
    setScanTarget(a); setQrData(null); setShowQR(true);
  };

  const handleQRScanned = (data: QRData) => {
    setShowQR(false); setQrData(data); setShowSSHModal(true);
  };

  const handleSSHConnected = (sshInfo: SshInfo) => {
    setShowSSHModal(false);
    const target = scanTarget || launchTarget;
    if (target) doLaunch(target, sshInfo);
    setScanTarget(null); setQrData(null);
  };

  const allTypes = [...new Set(audits.map(a => a.typeAudit))];
  const filtered = audits.filter(a => {
    const q = search.toLowerCase();
    const matchSearch = !q || a.zone.toLowerCase().includes(q) || a.equipement.toLowerCase().includes(q) || a.checklistName.toLowerCase().includes(q) || a.typeAudit.toLowerCase().includes(q);
    const matchType = !filterType || a.typeAudit === filterType;
    return matchSearch && matchType;
  });

  const todayCount   = audits.filter(a => isAuditToday(a.date) && a.auditStatut !== 'CLOTURE').length;
  const activeCount  = audits.filter(a => !(a.auditStatut === 'CLOTURE' || a.auditStatut === 'TERMINE')).length;
  const enCoursCount = audits.filter(a => a.auditStatut === 'EN_COURS').length;

  if (selectedPlanifId !== null) {
    return (
      <AuditExecution
        planifId={selectedPlanifId}
        sshInfo={activeSshInfo}
        onBack={() => { setSelectedPlanifId(null); setActiveSshInfo(null); load(); }}
      />
    );
  }

  return (
    <div className="space-y-6 pb-12">

      {/* HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Mes <span className="text-primary">Audits</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Missions assignées par votre manager — hors audits clôturés.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className={cn(card, 'flex items-center gap-4 px-4 py-2.5')}>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span className={cn(label, 'text-slate-400 normal-case')}>{activeCount} assigné{activeCount>1?'s':''}</span>
            </div>
            {todayCount > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className={cn(label, 'text-emerald-500 normal-case')}>{todayCount} aujourd'hui</span>
              </div>
            )}
            {enCoursCount > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                <span className={cn(label, 'text-primary normal-case')}>{enCoursCount} en cours</span>
              </div>
            )}
          </div>

          <div className="flex bg-white dark:bg-dark-surface p-1 rounded-2xl border border-slate-200 dark:border-white/8 gap-0.5">
            <button onClick={() => setView('list')}
              className={cn('flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all',
                view==='list' ? 'bg-primary text-white' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300')}>
              <List className="w-3.5 h-3.5" />Liste
            </button>
            <button onClick={() => setView('kanban')}
              className={cn('flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all',
                view==='kanban' ? 'bg-primary text-white' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300')}>
              <LayoutGrid className="w-3.5 h-3.5" />Kanban
            </button>
          </div>
        </div>
      </div>

      {/* CONTENU */}
      <div className={cn(cardLg, 'p-6')}>

        {/* Barre recherche + filtre */}
        <div className="flex flex-col md:flex-row gap-3 mb-5">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input type="text" placeholder="Rechercher zone, équipement, checklist..."
              value={search} onChange={e => setSearch(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/8 rounded-2xl text-sm outline-none focus:border-primary transition-all dark:text-slate-200" />
          </div>

          <div ref={filterRef} className="relative">
            <button onClick={() => setShowFilter(v => !v)}
              className={cn('h-full px-5 py-3 border rounded-2xl text-xs font-bold flex items-center gap-2 transition-all',
                filterType ? 'bg-primary text-white border-primary' : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/8 text-slate-500 hover:bg-slate-50 dark:hover:bg-white/8')}>
              <Filter className="w-4 h-4" />
              {filterType || 'Filtrer'}
              {filterType && <button onClick={e => { e.stopPropagation(); setFilterType(''); }} className="ml-1 hover:text-rose-300"><X className="w-3 h-3" /></button>}
            </button>
            <AnimatePresence>
              {showFilter && (
                <motion.div initial={{ opacity:0, y:-8 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-8 }}
                  className="absolute top-full mt-2 right-0 z-40 w-52 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl shadow-xl p-4 space-y-2">
                  <span className={cn(label, 'text-slate-600 dark:text-slate-300 block mb-2')}>Type d'audit</span>
                  <button onClick={() => { setFilterType(''); setShowFilter(false); }}
                    className={cn('w-full px-3 py-1.5 rounded-xl text-[10px] font-bold border text-left transition-all',
                      !filterType ? 'bg-primary text-white border-primary' : 'border-slate-200 dark:border-white/10 text-slate-500 hover:border-primary/40')}>
                    Tous les types
                  </button>
                  {allTypes.map(t => {
                    const tc = getTC(t);
                    return (
                      <button key={t} onClick={() => { setFilterType(t); setShowFilter(false); }}
                        className={cn('w-full px-3 py-1.5 rounded-xl text-[10px] font-bold border text-left transition-all',
                          filterType===t ? cn(tc.bg, tc.text, tc.border) : 'border-slate-200 dark:border-white/10 text-slate-500 hover:border-primary/40')}>
                        {t}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button onClick={() => { setScanTarget(null); setQrData(null); setShowQR(true); }}
            className="flex items-center gap-2 px-4 py-3 bg-violet-500/10 border border-violet-500/20 text-violet-500 rounded-2xl text-xs font-bold hover:bg-violet-500/20 transition-all">
            <QrCode className="w-4 h-4" />Scanner QR
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-rose-400 text-sm p-3 bg-rose-500/5 rounded-xl border border-rose-500/10 mb-4">
            <AlertCircle className="w-4 h-4 shrink-0" />{error}
          </div>
        )}

        {!loading && (
          <div className="flex items-start gap-3 p-3 bg-amber-500/5 border border-amber-500/15 rounded-xl mb-4">
            <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Vous ne pouvez lancer un audit <span className="font-bold text-amber-500">que le jour même</span> de sa planification.
              Les audits déjà <span className="font-bold text-primary">en cours</span> restent accessibles à tout moment.
              Choisissez entre <span className="font-bold text-emerald-500">mode manuel</span> ou <span className="font-bold text-violet-500">SSH automatique</span>.
            </p>
          </div>
        )}

        {/* Liste / Kanban */}
        {loading ? (
          <div className="flex items-center justify-center py-16 gap-3 text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
            <span className="text-sm">Chargement...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-400">
            <div className="w-12 h-12 bg-slate-100 dark:bg-white/5 rounded-2xl flex items-center justify-center">
              <Calendar className="w-6 h-6 text-slate-300 dark:text-slate-600" />
            </div>
            <p className="text-sm font-medium">
              {audits.length === 0 ? 'Aucune mission assignée.' : 'Aucun audit correspond à la recherche.'}
            </p>
            {audits.length === 0 && (
              <p className="text-xs text-center max-w-xs text-slate-400">
                Votre manager vous assignera des missions depuis la page Planification.
              </p>
            )}
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {view === 'list' ? (
              <motion.div key="list" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-50 dark:border-white/5">
                        {['Type', 'Zone / Ligne', 'Date', 'Checklist', 'Statut', 'Score', 'Actions'].map(h => (
                          <th key={h} className={cn(label, 'px-5 py-4 text-left text-slate-400 font-bold')}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map(a => (
                        <AuditRow key={a.id} audit={a}
                          onLaunchClick={handleLaunchClick}
                          onView={a2 => { setActiveSshInfo(null); setSelectedPlanifId(a2.planifId); }}
                          onScan={handleScanClick} />
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            ) : (
              <motion.div key="kanban" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}>
                <KanbanAudits audits={filtered}
                  onLaunchClick={handleLaunchClick}
                  onView={a => { setActiveSshInfo(null); setSelectedPlanifId(a.planifId); }}
                  onScan={handleScanClick} />
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>

      {/* ══ MODALS ══ */}
      <AnimatePresence>
        {/* ✅ Modal choix du mode de lancement */}
        {showLaunchModal && launchTarget && (
          <LaunchModeModal
            audit={launchTarget}
            onClose={() => { setShowLaunchModal(false); setLaunchTarget(null); }}
            onDirect={() => {
              // Lancement sans SSH
              setShowLaunchModal(false);
              doLaunch(launchTarget, undefined);
              setLaunchTarget(null);
            }}
            onSSH={() => {
              // Passer au modal SSH
              setShowLaunchModal(false);
              setScanTarget(launchTarget);
              setQrData(null);
              setShowSSHModal(true);
              setLaunchTarget(null);
            }}
          />
        )}

        {/* Modal QR Scanner */}
        {showQR && (
          <QRScannerModal
            onScanned={handleQRScanned}
            onClose={() => { setShowQR(false); setScanTarget(null); }}
          />
        )}

        {/* Modal SSH Connect */}
        {showSSHModal && (scanTarget || launchTarget) && (
          <SSHConnectModal
            audit={(scanTarget || launchTarget)!}
            qrData={qrData}
            onClose={() => { setShowSSHModal(false); setQrData(null); setScanTarget(null); }}
            onConnected={handleSSHConnected}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

