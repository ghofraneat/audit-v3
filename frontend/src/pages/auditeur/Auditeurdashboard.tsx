// src/pages/auditeur/AuditeurDashboard.tsx
// Dashboard auditeur — missions en temps réel + lancer audit + envoyer actions
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Bell, Play, CheckCircle2, Clock, AlertTriangle, Send,
  ChevronRight, Loader2, X, ClipboardList, Calendar,
  MapPin, User, Zap, Plus, RefreshCw,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import api from '../../api';
import { useSocket } from '../../hooks/useSocket';

// ── Types ─────────────────────────────────────────────────────
interface Mission {
  id: number;
  mission_id: string;
  title: string;
  type_audit: string;
  date: string;
  plan_statut: string;
  zone: string;
  equipement: string;
  auditeur: string;
  auditeur_id: number;
  manager: string;
  manager_id: number;
  audit_id: number | null;
  audit_statut: string | null;
  score: number | null;
  started_at: string | null;
  checklist_id: number;
  nb_criteres: number;
}

interface Notification {
  id: string;
  type: 'nouvelle_mission' | 'mission_annulee' | 'rappel';
  message: string;
  planifId?: number;
  checklistName?: string;
  datePlanifiee?: string;
  manager?: string;
  criteres?: any[];
  lue: boolean;
  timestamp: Date;
}

interface ActionForm {
  description: string;
  type: string;
  responsable_id: string;
  date_limite: string;
  critere_ref: string;
}

// ── Composant Notification Toast ──────────────────────────────
const NotifToast: React.FC<{ notif: Notification; onClose: () => void; onAction: () => void }> = ({ notif, onClose, onAction }) => (
  <motion.div
    initial={{ x: 400, opacity: 0 }}
    animate={{ x: 0, opacity: 1 }}
    exit={{ x: 400, opacity: 0 }}
    className="fixed top-6 right-6 z-50 w-80 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
  >
    <div className={cn('h-1', notif.type === 'nouvelle_mission' ? 'bg-primary' : 'bg-rose-500')} />
    <div className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
            notif.type === 'nouvelle_mission' ? 'bg-primary/10' : 'bg-rose-500/10')}>
            {notif.type === 'nouvelle_mission' ? <ClipboardList className="w-5 h-5 text-primary" /> : <X className="w-5 h-5 text-rose-500" />}
          </div>
          <div>
            <p className="text-xs font-bold text-slate-900 dark:text-white">
              {notif.type === 'nouvelle_mission' ? 'Nouvelle mission assignée !' : 'Mission annulée'}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed">{notif.message}</p>
          </div>
        </div>
        <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 rounded-lg">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      {notif.type === 'nouvelle_mission' && (
        <div className="mt-3 flex gap-2">
          <button onClick={onAction}
            className="flex-1 py-2 bg-primary text-white rounded-xl text-[10px] font-bold hover:bg-primary/90 transition-all">
            Voir la mission
          </button>
          <button onClick={onClose}
            className="px-3 py-2 bg-slate-100 dark:bg-white/5 text-slate-500 rounded-xl text-[10px] font-bold">
            Plus tard
          </button>
        </div>
      )}
    </div>
  </motion.div>
);

// ── Modal Lancer Audit + Envoyer Action ───────────────────────
const ModalAuditActions: React.FC<{
  mission: Mission;
  userId: number;
  onClose: () => void;
  onRefresh: () => void;
}> = ({ mission, userId, onClose, onRefresh }) => {
  const [launching, setLaunching] = useState(false);
  const [sendingAction, setSendingAction] = useState(false);
  const [auditId, setAuditId] = useState<number | null>(mission.audit_id);
  const [auditStatut, setAuditStatut] = useState(mission.audit_statut);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [teamMembers, setTeamMembers] = useState<{id:number;name:string;role:string}[]>([]);
  const [actionForm, setActionForm] = useState<ActionForm>({
    description: '', type: 'CORRECTIVE', responsable_id: '', date_limite: '', critere_ref: '',
  });

  useEffect(() => {
    // Charger les membres pour assigner une action
    api.get('/users?roles=AUDITEUR,MANAGER').then(r => setTeamMembers(r.data?.users || [])).catch(()=>{});
  }, []);

  const lancerAudit = async () => {
    setLaunching(true);
    setError('');
    try {
      const { data } = await api.post(`/audit-execution/${mission.id}/lancer`);
      setAuditId(data.auditId);
      setAuditStatut('EN_COURS');
      setSuccess('✅ Audit lancé avec succès !');
      onRefresh();
    } catch (e: any) {
      setError(e.response?.data?.message || 'Erreur lors du lancement.');
    } finally {
      setLaunching(false);
    }
  };

  const envoyerAction = async () => {
    if (!actionForm.description.trim()) { setError('Description requise.'); return; }
    if (!auditId) { setError('Lancez d\'abord l\'audit.'); return; }
    setSendingAction(true);
    setError('');
    try {
      await api.post(`/audit-execution/${auditId}/actions`, {
        ...actionForm,
        responsable_id: actionForm.responsable_id ? parseInt(actionForm.responsable_id) : null,
      });
      setSuccess('✅ Action envoyée au manager !');
      setActionForm({ description: '', type: 'CORRECTIVE', responsable_id: '', date_limite: '', critere_ref: '' });
      onRefresh();
    } catch (e: any) {
      setError(e.response?.data?.message || 'Erreur.');
    } finally {
      setSendingAction(false);
    }
  };

  const canLaunch = !auditId && mission.plan_statut !== 'ANNULE';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-[32px] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-white/5 flex items-start justify-between bg-gradient-to-r from-primary/5 to-transparent">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white">{mission.title}</h3>
            <div className="flex items-center gap-3 mt-1 text-[10px] text-slate-500">
              <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{mission.zone}</span>
              <span className="flex items-center gap-1"><User className="w-3 h-3" />{mission.manager}</span>
              <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />
                {new Date(mission.date).toLocaleDateString('fr-FR')}
              </span>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
          {/* Statut audit */}
          <div className={cn('p-4 rounded-2xl border flex items-center gap-4',
            auditStatut === 'EN_COURS' ? 'bg-amber-500/5 border-amber-500/20'
            : auditStatut === 'CLOTURE' ? 'bg-emerald-500/5 border-emerald-500/20'
            : 'bg-slate-50 dark:bg-white/3 border-slate-200 dark:border-white/5')}>
            <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center',
              auditStatut === 'EN_COURS' ? 'bg-amber-500/10'
              : auditStatut === 'CLOTURE' ? 'bg-emerald-500/10'
              : 'bg-slate-100 dark:bg-white/5')}>
              {auditStatut === 'EN_COURS' ? <Zap className="w-5 h-5 text-amber-500" />
                : auditStatut === 'CLOTURE' ? <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                : <Clock className="w-5 h-5 text-slate-400" />}
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {auditStatut === 'EN_COURS' ? 'Audit en cours'
                  : auditStatut === 'CLOTURE' ? 'Audit clôturé'
                  : 'Audit non démarré'}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {mission.nb_criteres} critères · {mission.type_audit}
                {mission.score !== null && ` · Score: ${mission.score}%`}
              </p>
            </div>
            {/* Bouton lancer */}
            {canLaunch && (
              <button onClick={lancerAudit} disabled={launching}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl text-xs font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all disabled:opacity-60">
                {launching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                Lancer l'audit
              </button>
            )}
            {auditId && auditStatut === 'EN_COURS' && (
              <a href={`/auditeur/audit/${mission.id}`}
                className="flex items-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-xl text-xs font-bold hover:bg-amber-500/90 transition-all">
                Continuer <ChevronRight className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          {/* Checklist rapide */}
          <div>
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">
              Checklist — {mission.title}
            </h4>
            <div className="p-3 bg-slate-50 dark:bg-white/3 rounded-xl border border-slate-100 dark:border-white/5 text-xs text-slate-600 dark:text-slate-300">
              {mission.nb_criteres} critères à vérifier dans la checklist.
              {auditId ? (
                <a href={`/auditeur/audit/${mission.id}`}
                  className="ml-2 text-primary font-bold hover:underline">
                  Voir les critères →
                </a>
              ) : (
                <span className="ml-2 text-slate-400">Lancez l'audit pour accéder aux critères.</span>
              )}
            </div>
          </div>

          {/* Formulaire action corrective */}
          <div className="border-t border-slate-100 dark:border-white/5 pt-5">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Send className="w-3.5 h-3.5" />Envoyer une action au manager
            </h4>
            <div className="space-y-3">
              <textarea
                value={actionForm.description}
                onChange={e => setActionForm(p => ({ ...p, description: e.target.value }))}
                placeholder="Décrivez l'action corrective à effectuer..."
                rows={3}
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-xs outline-none focus:border-primary dark:text-slate-200 resize-none"
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Type</label>
                  <select value={actionForm.type} onChange={e => setActionForm(p => ({ ...p, type: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-xs outline-none dark:text-slate-200">
                    <option value="CORRECTIVE">Corrective</option>
                    <option value="PREVENTIVE">Préventive</option>
                    <option value="AMELIORATION">Amélioration</option>
                  </select>
                </div>
                <div>
                  <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Date limite</label>
                  <input type="date" value={actionForm.date_limite} onChange={e => setActionForm(p => ({ ...p, date_limite: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-xs outline-none dark:text-slate-200" />
                </div>
              </div>
              <div>
                <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Assigner à</label>
                <select value={actionForm.responsable_id} onChange={e => setActionForm(p => ({ ...p, responsable_id: e.target.value }))}
                  className="mt-1 w-full px-3 py-2 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-xs outline-none dark:text-slate-200">
                  <option value="">Non assigné</option>
                  {teamMembers.map(m => <option key={m.id} value={m.id}>{m.name} ({m.role})</option>)}
                </select>
              </div>
              <button onClick={envoyerAction} disabled={sendingAction || !actionForm.description.trim()}
                className="w-full py-2.5 bg-primary text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 hover:bg-primary/90 transition-all disabled:opacity-60 shadow-lg shadow-primary/20">
                {sendingAction ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                Envoyer l'action au manager
              </button>
            </div>
          </div>

          {/* Messages */}
          {error && (
            <div className="flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0" />{error}
            </div>
          )}
          {success && (
            <div className="flex items-center gap-2 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 text-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0" />{success}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  PAGE PRINCIPALE — Dashboard Auditeur
// ══════════════════════════════════════════════════════════════
export const AuditeurDashboard: React.FC<{ user: { id: number; name: string; role: string } }> = ({ user }) => {
  const [missions,        setMissions]        = useState<Mission[]>([]);
  const [loading,         setLoading]         = useState(true);
  const [notifs,          setNotifs]          = useState<Notification[]>([]);
  const [activeToast,     setActiveToast]     = useState<Notification | null>(null);
  const [selectedMission, setSelectedMission] = useState<Mission | null>(null);
  const [unreadCount,     setUnreadCount]     = useState(0);
  const [showNotifPanel,  setShowNotifPanel]  = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Connexion Socket.io
  const { on, off } = useSocket(user.id);

  // Charger les missions
  const fetchMissions = useCallback(async () => {
    try {
      const { data } = await api.get('/missions');
      setMissions(data.missions || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchMissions(); }, [fetchMissions]);

  // Écouter les événements Socket.io
  useEffect(() => {
    const handleNouvelleMission = (data: any) => {
      console.log('📬 Nouvelle mission reçue:', data);

      // Ajouter la notif
      const notif: Notification = {
        id: `notif-${Date.now()}`,
        type: 'nouvelle_mission',
        message: data.message,
        planifId: data.planifId,
        checklistName: data.checklistName,
        datePlanifiee: data.datePlanifiee,
        manager: data.manager,
        criteres: data.criteres,
        lue: false,
        timestamp: new Date(),
      };

      setNotifs(prev => [notif, ...prev]);
      setUnreadCount(c => c + 1);
      setActiveToast(notif);

      // Rafraîchir la liste des missions
      fetchMissions();

      // Auto-fermer le toast après 8s
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setActiveToast(null), 8000);
    };

    const handleMissionAnnulee = (data: any) => {
      const notif: Notification = {
        id: `notif-${Date.now()}`,
        type: 'mission_annulee',
        message: data.message,
        planifId: data.planifId,
        lue: false,
        timestamp: new Date(),
      };
      setNotifs(prev => [notif, ...prev]);
      setUnreadCount(c => c + 1);
      setActiveToast(notif);
      fetchMissions();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setActiveToast(null), 6000);
    };

    const cleanupNouvelle = on('nouvelle_mission', handleNouvelleMission);
    const cleanupAnnulee  = on('mission_annulee',  handleMissionAnnulee);

    return () => {
      off('nouvelle_mission', handleNouvelleMission);
      off('mission_annulee',  handleMissionAnnulee);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [on, off, fetchMissions]);

  const marquerLues = () => {
    setNotifs(prev => prev.map(n => ({ ...n, lue: true })));
    setUnreadCount(0);
  };

  // Stats rapides
  const stats = {
    total:     missions.length,
    enCours:   missions.filter(m => m.audit_statut === 'EN_COURS').length,
    planifies: missions.filter(m => !m.audit_id && m.plan_statut === 'PLANIFIE').length,
    clotures:  missions.filter(m => m.audit_statut === 'CLOTURE').length,
  };

  const TYPE_COLORS: Record<string, string> = {
    TECHNIQUE:  'bg-blue-500/10 text-blue-400 border-blue-500/20',
    SECURITE:   'bg-rose-500/10 text-rose-400 border-rose-500/20',
    INTERNE:    'bg-amber-500/10 text-amber-400 border-amber-500/20',
    EXTERNE:    'bg-purple-500/10 text-purple-400 border-purple-500/20',
    CERTIFICAT: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    SOCIAL:     'bg-pink-500/10 text-pink-400 border-pink-500/20',
  };

  return (
    <div className="space-y-8">
      {/* Toast notification */}
      <AnimatePresence>
        {activeToast && (
          <NotifToast
            notif={activeToast}
            onClose={() => setActiveToast(null)}
            onAction={() => {
              setActiveToast(null);
              const mission = missions.find(m => m.id === activeToast.planifId);
              if (mission) setSelectedMission(mission);
            }}
          />
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Bonjour, <span className="text-primary">{user.name.split(' ')[0]}</span> 👋
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium mt-1">
            {stats.planifies > 0 ? `${stats.planifies} mission(s) en attente de démarrage` : 'Toutes vos missions sont à jour.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Bouton notifs */}
          <button
            onClick={() => { setShowNotifPanel(p => !p); marquerLues(); }}
            className="relative p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl hover:border-primary/30 transition-all shadow-sm"
          >
            <Bell className="w-5 h-5 text-slate-600 dark:text-slate-300" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-primary text-white text-[9px] font-black rounded-full flex items-center justify-center animate-pulse">
                {unreadCount}
              </span>
            )}
          </button>
          {/* Rafraîchir */}
          <button onClick={fetchMissions}
            className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl hover:border-primary/30 transition-all shadow-sm">
            <RefreshCw className={cn('w-5 h-5 text-slate-500', loading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* Panel notifications */}
      <AnimatePresence>
        {showNotifPanel && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Notifications</h3>
              <button onClick={() => setShowNotifPanel(false)} className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"><X className="w-4 h-4" /></button>
            </div>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-50 dark:divide-white/5">
              {notifs.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">Aucune notification</div>
              ) : notifs.map(n => (
                <div key={n.id} className={cn('px-5 py-3.5 flex items-start gap-3 hover:bg-slate-50 dark:hover:bg-white/3 transition-all', !n.lue && 'bg-primary/3')}>
                  <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5',
                    n.type === 'nouvelle_mission' ? 'bg-primary/10' : 'bg-rose-500/10')}>
                    {n.type === 'nouvelle_mission' ? <ClipboardList className="w-4 h-4 text-primary" /> : <X className="w-4 h-4 text-rose-500" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{n.message}</p>
                    <p className="text-[9px] text-slate-400 mt-0.5">
                      {n.timestamp.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  {!n.lue && <span className="w-2 h-2 bg-primary rounded-full mt-1.5 shrink-0" />}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total missions',  value: stats.total,     icon: ClipboardList, color: 'text-primary',       bg: 'bg-primary/10' },
          { label: 'En cours',        value: stats.enCours,   icon: Zap,           color: 'text-amber-500',     bg: 'bg-amber-500/10' },
          { label: 'À démarrer',      value: stats.planifies, icon: Clock,         color: 'text-blue-400',      bg: 'bg-blue-500/10' },
          { label: 'Clôturés',        value: stats.clotures,  icon: CheckCircle2,  color: 'text-emerald-400',   bg: 'bg-emerald-500/10' },
        ].map(kpi => (
          <div key={kpi.label} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', kpi.bg)}>
                <kpi.icon className={cn('w-5 h-5', kpi.color)} />
              </div>
              <div>
                <p className="text-2xl font-black text-slate-900 dark:text-white">{kpi.value}</p>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{kpi.label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Liste missions */}
      <div className="bg-white dark:bg-slate-900 rounded-[32px] border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden">
        <div className="px-8 py-6 border-b border-slate-100 dark:border-white/5">
          <h2 className="text-lg font-display font-black text-slate-900 dark:text-white">Mes Missions</h2>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : missions.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <ClipboardList className="w-12 h-12 text-slate-200 dark:text-slate-700 mx-auto" />
            <p className="text-slate-400 font-medium">Aucune mission assignée pour le moment.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-50 dark:divide-white/5">
            {missions.map(mission => (
              <motion.div
                key={mission.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="px-8 py-5 flex items-center gap-5 hover:bg-slate-50 dark:hover:bg-white/2 transition-all group cursor-pointer"
                onClick={() => setSelectedMission(mission)}
              >
                {/* Statut indicateur */}
                <div className={cn('w-2 h-10 rounded-full shrink-0',
                  mission.audit_statut === 'EN_COURS' ? 'bg-amber-400'
                  : mission.audit_statut === 'CLOTURE' ? 'bg-emerald-400'
                  : 'bg-primary/30')} />

                {/* Info mission */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-black text-slate-900 dark:text-white truncate">{mission.title}</span>
                    <span className={cn('px-2 py-0.5 rounded text-[8px] font-black border shrink-0', TYPE_COLORS[mission.type_audit] || '')}>
                      {mission.type_audit}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-[10px] text-slate-400">
                    <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{mission.zone}</span>
                    <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />
                      {new Date(mission.date).toLocaleDateString('fr-FR')}
                    </span>
                    <span className="flex items-center gap-1"><User className="w-3 h-3" />{mission.manager}</span>
                  </div>
                </div>

                {/* Score si clôturé */}
                {mission.score !== null && (
                  <div className={cn('text-lg font-black shrink-0', mission.score >= 70 ? 'text-emerald-400' : 'text-rose-400')}>
                    {mission.score}%
                  </div>
                )}

                {/* Badge statut */}
                <span className={cn('px-3 py-1.5 rounded-xl text-[9px] font-black border shrink-0',
                  mission.audit_statut === 'EN_COURS' ? 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                  : mission.audit_statut === 'CLOTURE' ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                  : 'bg-primary/10 text-primary border-primary/20')}>
                  {mission.audit_statut === 'EN_COURS' ? '⚡ EN COURS'
                    : mission.audit_statut === 'CLOTURE' ? '✅ CLÔTURÉ'
                    : '📋 PLANIFIÉ'}
                </span>

                <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-primary transition-all shrink-0" />
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Modal détail mission */}
      <AnimatePresence>
        {selectedMission && (
          <ModalAuditActions
            mission={selectedMission}
            userId={user.id}
            onClose={() => setSelectedMission(null)}
            onRefresh={fetchMissions}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default AuditeurDashboard;

