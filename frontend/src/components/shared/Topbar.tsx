import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Sun, Bell, X, CheckCircle2, AlertTriangle, Zap,
  Loader2, ShieldCheck, Clock, CheckCheck,
  Calendar, Flag, Terminal, Info,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import api from '../../api';
import { cn } from '../../lib/utils';
import { ProfilPanel, ProfilPhotoButton } from './profil';

// ── Types ─────────────────────────────────────────────────────
interface Notification {
  id:       string;
  alerteId?: number;
  type:     string;
  niveau:   'SUCCESS' | 'WARNING' | 'DANGER' | 'INFO' | 'CRITIQUE';
  titre:    string;
  message:  string;
  time:     string;
  lu:       boolean;
  planifId?: number;
  auditId?:  number;
  zone?:     string;
}
interface NotifData { total:number; nonLues:number; notifications:Notification[]; }

// ── Config visuelle par niveau ────────────────────────────────
const NIVEAU_CFG: Record<string, { icon: React.ReactNode; dot: string; bg: string; border: string }> = {
  SUCCESS:  { icon: <CheckCircle2 className="w-4 h-4 text-emerald-400"/>, dot:'bg-emerald-400', bg:'bg-emerald-400/10', border:'border-emerald-400/20' },
  WARNING:  { icon: <AlertTriangle className="w-4 h-4 text-amber-400"/>,  dot:'bg-amber-400',   bg:'bg-amber-400/10',   border:'border-amber-400/20'  },
  DANGER:   { icon: <AlertTriangle className="w-4 h-4 text-rose-400"/>,   dot:'bg-rose-400',    bg:'bg-rose-400/10',    border:'border-rose-400/20'   },
  CRITIQUE: { icon: <AlertTriangle className="w-4 h-4 text-red-500"/>,    dot:'bg-red-500',     bg:'bg-red-500/10',     border:'border-red-500/20'    },
  INFO:     { icon: <Info className="w-4 h-4 text-sky-400"/>,             dot:'bg-sky-400',     bg:'bg-sky-400/10',     border:'border-sky-400/20'    },
};

// ── Icône par type de notification ───────────────────────────
const TYPE_ICON: Record<string, React.ReactNode> = {
  RAPPEL_J7:        <Calendar className="w-4 h-4 text-sky-400"/>,
  RAPPEL_JOUR:      <Bell className="w-4 h-4 text-amber-400"/>,
  PLANIF_CREEE:     <Calendar className="w-4 h-4 text-primary"/>,
  AUDIT_CLOTURE:    <CheckCircle2 className="w-4 h-4 text-emerald-400"/>,
  SCORE_FAIBLE:     <AlertTriangle className="w-4 h-4 text-amber-400"/>,
  SCORE_CRITIQUE:   <AlertTriangle className="w-4 h-4 text-red-500"/>,
  ACTION_ASSIGNEE:  <Flag className="w-4 h-4 text-amber-400"/>,
  ACTION_RETARD:    <Clock className="w-4 h-4 text-rose-400"/>,
  SSH_ECHEC:        <Terminal className="w-4 h-4 text-rose-400"/>,
  SSH_NON_CONFORME: <Terminal className="w-4 h-4 text-amber-400"/>,
  PROCHAIN_AUDIT:   <Calendar className="w-4 h-4 text-primary"/>,
  BIENVENUE:        <CheckCircle2 className="w-4 h-4 text-emerald-400"/>,
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return "À l'instant";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}j`;
}

// ══════════════════════════════════════════════════════════════
//  TOPBAR
// ══════════════════════════════════════════════════════════════
export const Topbar: React.FC<{ title: string; actions?: React.ReactNode }> = ({ title, actions }) => {
  const { user } = useAuthStore();
  const [time, setTime] = useState(new Date());

  // Notifs
  const [notifOpen,    setNotifOpen]    = useState(false);
  const [notifData,    setNotifData]    = useState<NotifData | null>(null);
  const [notifLoading, setNotifLoading] = useState(false);
  const [markingAll,   setMarkingAll]   = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  // Profil
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const fetchNotifs = useCallback(async () => {
    setNotifLoading(true);
    try { const { data } = await api.get<NotifData>('/notifications'); setNotifData(data); }
    catch { /* silent */ }
    finally { setNotifLoading(false); }
  }, []);

  useEffect(() => {
    fetchNotifs();
    const iv = setInterval(fetchNotifs, 30000);
    return () => clearInterval(iv);
  }, [fetchNotifs]);

  // Fermeture sur clic extérieur
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  // Marquer une notif comme lue
  const markLue = async (n: Notification) => {
    if (!n.alerteId) return;
    try {
      await api.patch(`/notifications/${n.alerteId}/lue`);
      setNotifData(prev => prev ? {
        ...prev,
        nonLues: Math.max(0, prev.nonLues - 1),
        notifications: prev.notifications.map(x => x.id === n.id ? { ...x, lu: true } : x),
      } : prev);
    } catch {}
  };

  // Tout marquer comme lu
  const markAllLues = async () => {
    setMarkingAll(true);
    try {
      await api.patch('/notifications/tout-lire');
      setNotifData(prev => prev ? {
        ...prev,
        nonLues: 0,
        notifications: prev.notifications.map(x => ({ ...x, lu: true })),
      } : prev);
    } catch {}
    finally { setMarkingAll(false); }
  };

  const getWelcome = () => {
    const h = time.getHours();
    if (h < 12) return 'Bonjour';
    if (h < 18) return 'Bon après-midi';
    return 'Bonsoir';
  };

  const nonLues = notifData?.nonLues || 0;

  return (
    <header className="h-20 bg-white/80 dark:bg-dark-surface/80 backdrop-blur-md border-b border-slate-100 dark:border-white/5 px-8 flex items-center justify-between sticky top-0 z-40">

      {/* Titre */}
      <div>
        <h2 className="text-xl font-display font-black tracking-tight text-slate-900 dark:text-white">{title}</h2>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          {getWelcome()}, <span className="text-primary">{user?.name || 'Utilisateur'}</span> ◎{' '}
          {time.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>

      <div className="flex items-center gap-4">

        {/* Météo */}
        <div className="flex items-center gap-3 px-4 py-2 bg-slate-50 dark:bg-white/5 rounded-2xl border border-slate-100 dark:border-white/5">
          <Sun className="w-4 h-4 text-amber-500" />
          <div className="flex flex-col">
            <span className="text-xs font-black text-slate-700 dark:text-slate-200 leading-none">24°C</span>
            <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Ensoleillé</span>
          </div>
        </div>

        {actions}

        {/* ── NOTIFICATIONS ── */}
        <div ref={notifRef} className="relative">
          <button
            onClick={() => { setNotifOpen(v => !v); setProfileOpen(false); }}
            className="p-2.5 bg-slate-50 dark:bg-white/5 text-slate-400 rounded-xl hover:text-primary hover:bg-primary/10 transition-all relative"
          >
            <Bell className="w-5 h-5" />
            {nonLues > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] bg-rose-500 text-white text-[9px] font-black rounded-full flex items-center justify-center px-1 border-2 border-white dark:border-dark-surface animate-pulse">
                {nonLues > 9 ? '9+' : nonLues}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-14 w-[400px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-3xl shadow-2xl shadow-black/20 overflow-hidden z-50">

              {/* Header */}
              <div className="px-5 py-4 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white text-sm">Notifications</div>
                  <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                    {nonLues > 0
                      ? `${nonLues} non lue${nonLues > 1 ? 's' : ''}`
                      : 'Tout est à jour'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {nonLues > 0 && (
                    <button
                      onClick={markAllLues}
                      disabled={markingAll}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 text-[10px] font-bold text-primary hover:bg-primary/10 rounded-xl transition-all disabled:opacity-50"
                    >
                      {markingAll
                        ? <Loader2 className="w-3 h-3 animate-spin" />
                        : <CheckCheck className="w-3 h-3" />}
                      Tout lire
                    </button>
                  )}
                  <button onClick={() => setNotifOpen(false)}
                    className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/8 rounded-lg transition-all">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Liste */}
              <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-50 dark:divide-white/5">
                {notifLoading ? (
                  <div className="flex items-center justify-center py-10 gap-2 text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    <span className="text-xs">Chargement...</span>
                  </div>
                ) : !notifData || notifData.notifications.length === 0 ? (
                  <div className="py-12 text-center">
                    <ShieldCheck className="w-10 h-10 text-slate-200 dark:text-slate-700 mx-auto mb-3" />
                    <p className="text-xs font-bold text-slate-400">Tout est à jour ✓</p>
                    <p className="text-[10px] text-slate-300 dark:text-slate-600 mt-1">Aucune notification en attente</p>
                  </div>
                ) : (
                  notifData.notifications.map(n => {
                    const cfg    = NIVEAU_CFG[n.niveau] || NIVEAU_CFG.INFO;
                    const typeIcon = TYPE_ICON[n.type];
                    return (
                      <div
                        key={n.id}
                        onClick={() => !n.lu && markLue(n)}
                        className={cn(
                          'px-4 py-3.5 transition-all cursor-pointer group',
                          n.lu
                            ? 'opacity-55 hover:opacity-70'
                            : 'hover:bg-slate-50 dark:hover:bg-white/4',
                        )}
                      >
                        <div className="flex items-start gap-3">
                          {/* Icône */}
                          <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 border', cfg.bg, cfg.border)}>
                            {typeIcon || cfg.icon}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-black text-slate-800 dark:text-slate-200 leading-tight line-clamp-1">
                                {n.titre}
                              </span>
                              <span className="text-[9px] font-mono text-slate-400 shrink-0 flex items-center gap-1 mt-0.5">
                                <Clock className="w-2.5 h-2.5" />{timeAgo(n.time)}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2 leading-relaxed">
                              {n.message}
                            </p>
                            {n.zone && n.zone !== 'N/A' && (
                              <span className="text-[9px] text-slate-400 mt-1 block">📍 {n.zone}</span>
                            )}
                          </div>

                          {/* Dot non lu */}
                          {!n.lu && (
                            <div className={cn('w-2 h-2 rounded-full shrink-0 mt-2', cfg.dot)} />
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer */}
              {notifData && notifData.notifications.length > 0 && (
                <div className="px-5 py-3 border-t border-slate-100 dark:border-white/5 bg-slate-50/50 dark:bg-white/2 flex items-center justify-between">
                  <span className="text-[10px] text-slate-400">
                    {notifData.total} notification{notifData.total > 1 ? 's' : ''}
                  </span>
                  <button onClick={fetchNotifs}
                    className="text-[10px] font-bold text-primary hover:underline flex items-center gap-1">
                    <Loader2 className="w-3 h-3" />Actualiser
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Profil */}
        <div ref={profileRef} className="relative">
          <ProfilPhotoButton onClick={() => { setProfileOpen(v => !v); setNotifOpen(false); }} />
          <ProfilPanel open={profileOpen} onClose={() => setProfileOpen(false)} />
        </div>
      </div>
    </header>
  );
};


