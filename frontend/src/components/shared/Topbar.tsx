import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Sun, Bell, User, X, CheckCircle2, AlertTriangle, Zap,
  Camera, Lock, Globe, BellRing, ChevronRight, Loader2,
  ShieldCheck, Clock, LogOut,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import api from '../../api';
import { cn } from '../../lib/utils';

// ── Types ─────────────────────────────────────────────────────
interface Notification {
  id:      string;
  type:    'AUDIT' | 'ACTION' | 'ALERTE';
  niveau:  'SUCCESS' | 'WARNING' | 'DANGER' | 'INFO' | 'CRITIQUE';
  titre:   string;
  message: string;
  time:    string;
  lu:      boolean;
}

interface NotifData {
  total:         number;
  nonLues:       number;
  notifications: Notification[];
}

// ── Helpers ───────────────────────────────────────────────────
const niveauStyle: Record<string, { icon: React.ReactNode; dot: string; bg: string }> = {
  SUCCESS:  { icon: <CheckCircle2 className="w-4 h-4 text-emerald-400" />, dot: 'bg-emerald-400', bg: 'bg-emerald-400/10' },
  WARNING:  { icon: <AlertTriangle className="w-4 h-4 text-amber-400" />,  dot: 'bg-amber-400',   bg: 'bg-amber-400/10'  },
  DANGER:   { icon: <AlertTriangle className="w-4 h-4 text-rose-400" />,   dot: 'bg-rose-400',    bg: 'bg-rose-400/10'   },
  INFO:     { icon: <Zap className="w-4 h-4 text-sky-400" />,              dot: 'bg-sky-400',     bg: 'bg-sky-400/10'    },
  CRITIQUE: { icon: <AlertTriangle className="w-4 h-4 text-red-500" />,    dot: 'bg-red-500',     bg: 'bg-red-500/10'    },
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return 'À l\'instant';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}j`;
}

// ── Composant principal ───────────────────────────────────────
export const Topbar: React.FC<{ title: string; actions?: React.ReactNode }> = ({ title, actions }) => {
  const { user, logout } = useAuthStore();
  const [time, setTime] = useState(new Date());

  // Notifications
  const [notifOpen,  setNotifOpen]  = useState(false);
  const [notifData,  setNotifData]  = useState<NotifData | null>(null);
  const [notifLoading, setNotifLoading] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  // Profile panel
  const [profileOpen, setProfileOpen] = useState(false);
  const [activeTab,   setActiveTab]   = useState<'profil' | 'securite' | 'notifs' | 'regional'>('profil');
  const profileRef = useRef<HTMLDivElement>(null);

  // Profile form
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [saving,       setSaving]       = useState(false);
  const [saveFeedback, setSaveFeedback] = useState('');
  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' });
  const [notifPrefs, setNotifPrefs] = useState({ audits: true, actions: true, alertes: true });
  const [regional, setRegional] = useState({ langue: 'fr', timezone: 'Africa/Tunis' });

  // Clock
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Fetch notifications
  const fetchNotifs = useCallback(async () => {
    setNotifLoading(true);
    try {
      const { data } = await api.get<NotifData>('/notifications');
      setNotifData(data);
    } catch { /* silently fail */ }
    finally { setNotifLoading(false); }
  }, []);

  useEffect(() => {
    fetchNotifs();
    const interval = setInterval(fetchNotifs, 30000); // refresh every 30s
    return () => clearInterval(interval);
  }, [fetchNotifs]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node))
        setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node))
        setProfileOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const getWelcome = () => {
    const h = time.getHours();
    if (h < 12) return 'Bonjour';
    if (h < 18) return 'Bon après-midi';
    return 'Bonsoir';
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSavePassword = async () => {
    if (pwForm.next !== pwForm.confirm) { setSaveFeedback('Les mots de passe ne correspondent pas.'); return; }
    if (pwForm.next.length < 8) { setSaveFeedback('Minimum 8 caractères.'); return; }
    setSaving(true);
    try {
      await api.post('/auth/change-password', { currentPassword: pwForm.current, newPassword: pwForm.next });
      setSaveFeedback('✅ Mot de passe mis à jour.');
      setPwForm({ current: '', next: '', confirm: '' });
    } catch { setSaveFeedback('❌ Mot de passe actuel incorrect.'); }
    finally { setSaving(false); setTimeout(() => setSaveFeedback(''), 4000); }
  };

  const nonLues = notifData?.nonLues || 0;

  const profileTabs = [
    { id: 'profil',   label: 'Profil',         icon: User       },
    { id: 'securite', label: 'Sécurité',        icon: Lock       },
    { id: 'notifs',   label: 'Notifications',   icon: BellRing   },
    { id: 'regional', label: 'Régional',        icon: Globe      },
  ] as const;

  return (
    <header className="h-20 bg-white/80 dark:bg-dark-surface/80 backdrop-blur-md border-b border-slate-100 dark:border-white/5 px-8 flex items-center justify-between sticky top-0 z-40">

      {/* Left — Title */}
      <div>
        <h2 className="text-xl font-display font-black tracking-tight text-slate-900 dark:text-white">{title}</h2>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          {getWelcome()}, <span className="text-primary">{user?.name || 'Utilisateur'}</span> ◎{' '}
          {time.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>

      {/* Right — Actions */}
      <div className="flex items-center gap-4">

        {/* Weather */}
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
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] bg-rose-500 text-white text-[9px] font-black rounded-full flex items-center justify-center px-1 border-2 border-white dark:border-dark-surface">
                {nonLues > 9 ? '9+' : nonLues}
              </span>
            )}
          </button>

          {/* Dropdown notifications */}
          {notifOpen && (
            <div className="absolute right-0 top-14 w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-3xl shadow-2xl shadow-black/20 overflow-hidden z-50">
              {/* Header */}
              <div className="px-5 py-4 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white text-sm">Notifications</div>
                  {nonLues > 0 && (
                    <div className="text-[10px] text-slate-400 font-mono">{nonLues} non lue{nonLues > 1 ? 's' : ''}</div>
                  )}
                </div>
                <button onClick={() => setNotifOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* List */}
              <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-white/5">
                {notifLoading ? (
                  <div className="flex items-center justify-center py-8 gap-2 text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="text-xs">Chargement...</span>
                  </div>
                ) : !notifData || notifData.notifications.length === 0 ? (
                  <div className="py-10 text-center">
                    <ShieldCheck className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                    <p className="text-xs text-slate-400 font-medium">Tout est à jour ✓</p>
                  </div>
                ) : (
                  notifData.notifications.map(n => {
                    const style = niveauStyle[n.niveau] || niveauStyle.INFO;
                    return (
                      <div key={n.id} className={cn('px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-white/5 transition-all cursor-default', n.lu ? 'opacity-60' : '')}>
                        <div className="flex items-start gap-3">
                          <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5', style.bg)}>
                            {style.icon}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{n.titre}</span>
                              <span className="text-[9px] font-mono text-slate-400 shrink-0 flex items-center gap-1">
                                <Clock className="w-2.5 h-2.5" />{timeAgo(n.time)}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">{n.message}</p>
                          </div>
                          {!n.lu && <div className={cn('w-2 h-2 rounded-full shrink-0 mt-1.5', style.dot)} />}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer */}
              {notifData && notifData.notifications.length > 0 && (
                <div className="px-5 py-3 border-t border-slate-100 dark:border-white/5 bg-slate-50 dark:bg-white/3">
                  <button
                    onClick={fetchNotifs}
                    className="text-[10px] font-bold text-primary hover:underline w-full text-center"
                  >
                    Actualiser
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── PROFILE ── */}
        <div ref={profileRef} className="relative">
          <button
            onClick={() => { setProfileOpen(v => !v); setNotifOpen(false); }}
            className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white shadow-lg shadow-primary/20 hover:scale-105 transition-transform overflow-hidden"
          >
            {photoPreview
              ? <img src={photoPreview} alt="avatar" className="w-full h-full object-cover" />
              : <User className="w-5 h-5" />
            }
          </button>

          {/* Panel paramètres compte */}
          {profileOpen && (
            <div className="absolute right-0 top-14 w-[420px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-3xl shadow-2xl shadow-black/20 overflow-hidden z-50">

              {/* Header profil */}
              <div className="px-6 py-5 bg-gradient-to-r from-primary/10 to-accent/10 border-b border-slate-100 dark:border-white/5 flex items-center gap-4">
                <div className="relative">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white shadow-lg overflow-hidden">
                    {photoPreview
                      ? <img src={photoPreview} alt="avatar" className="w-full h-full object-cover" />
                      : <User className="w-7 h-7" />
                    }
                  </div>
                  <label className="absolute -bottom-1 -right-1 w-6 h-6 bg-primary rounded-full flex items-center justify-center cursor-pointer hover:bg-primary/80 transition-all shadow">
                    <Camera className="w-3 h-3 text-white" />
                    <input type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
                  </label>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-black text-slate-900 dark:text-white truncate">{user?.name}</div>
                  <div className="text-xs text-slate-500 truncate">{user?.email}</div>
                  <span className="text-[9px] font-bold px-2 py-0.5 bg-primary/10 text-primary rounded-full mt-1 inline-block uppercase tracking-widest">
                    {user?.role}
                  </span>
                </div>
                <button onClick={() => setProfileOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Tabs */}
              <div className="flex border-b border-slate-100 dark:border-white/5">
                {profileTabs.map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      'flex-1 flex flex-col items-center gap-1 py-3 text-[9px] font-bold uppercase tracking-widest transition-all',
                      activeTab === tab.id
                        ? 'text-primary border-b-2 border-primary bg-primary/5'
                        : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
                    )}
                  >
                    <tab.icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Tab content */}
              <div className="p-5 max-h-72 overflow-y-auto space-y-4">

                {/* ── Profil ── */}
                {activeTab === 'profil' && (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nom complet</label>
                      <input
                        defaultValue={user?.name}
                        className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm text-slate-800 dark:text-slate-200 outline-none focus:border-primary transition-all"
                        placeholder="Votre nom"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Email</label>
                      <input
                        defaultValue={user?.email}
                        disabled
                        className="w-full px-3 py-2.5 bg-slate-100 dark:bg-white/3 border border-slate-200 dark:border-white/10 rounded-xl text-sm text-slate-400 outline-none cursor-not-allowed"
                      />
                    </div>
                    <div className="pt-1 p-3 bg-slate-50 dark:bg-white/3 rounded-2xl flex items-center justify-between">
                      <div className="text-xs text-slate-500">Photo de profil</div>
                      <label className="flex items-center gap-2 px-3 py-1.5 bg-primary text-white rounded-lg text-xs font-bold cursor-pointer hover:bg-primary/80 transition-all">
                        <Camera className="w-3 h-3" />
                        Changer
                        <input type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
                      </label>
                    </div>
                  </div>
                )}

                {/* ── Sécurité ── */}
                {activeTab === 'securite' && (
                  <div className="space-y-3">
                    {(['current', 'next', 'confirm'] as const).map((field, i) => (
                      <div key={field} className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                          {field === 'current' ? 'Mot de passe actuel' : field === 'next' ? 'Nouveau mot de passe' : 'Confirmer'}
                        </label>
                        <input
                          type="password"
                          value={pwForm[field]}
                          onChange={e => setPwForm(p => ({ ...p, [field]: e.target.value }))}
                          className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary transition-all dark:text-slate-200"
                          placeholder="••••••••"
                        />
                      </div>
                    ))}
                    {saveFeedback && (
                      <p className={cn('text-xs font-medium', saveFeedback.startsWith('✅') ? 'text-emerald-500' : 'text-rose-500')}>
                        {saveFeedback}
                      </p>
                    )}
                  </div>
                )}

                {/* ── Notifications prefs ── */}
                {activeTab === 'notifs' && (
                  <div className="space-y-3">
                    {([
                      { key: 'audits',  label: 'Audits complétés',    desc: 'Notifier quand un audit est clôturé' },
                      { key: 'actions', label: 'Actions en retard',    desc: 'Alertes sur les actions dépassées' },
                      { key: 'alertes', label: 'Alertes système / IA', desc: 'Alertes générées automatiquement' },
                    ] as const).map(item => (
                      <div key={item.key} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-white/5 rounded-2xl border border-slate-100 dark:border-white/5">
                        <div>
                          <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{item.label}</div>
                          <div className="text-[10px] text-slate-400">{item.desc}</div>
                        </div>
                        <button
                          onClick={() => setNotifPrefs(p => ({ ...p, [item.key]: !p[item.key] }))}
                          className={cn('w-10 h-5 rounded-full relative transition-colors duration-200', notifPrefs[item.key] ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-600')}
                        >
                          <div className={cn('absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all duration-200', notifPrefs[item.key] ? 'right-0.5' : 'left-0.5')} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* ── Régional ── */}
                {activeTab === 'regional' && (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Langue</label>
                      <select
                        value={regional.langue}
                        onChange={e => setRegional(p => ({ ...p, langue: e.target.value }))}
                        className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200"
                      >
                        <option value="fr">Français</option>
                        <option value="en">English</option>
                        <option value="ar">العربية</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Fuseau horaire</label>
                      <select
                        value={regional.timezone}
                        onChange={e => setRegional(p => ({ ...p, timezone: e.target.value }))}
                        className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200"
                      >
                        <option value="Africa/Tunis">Africa/Tunis (UTC+1)</option>
                        <option value="Europe/Paris">Europe/Paris (UTC+1)</option>
                        <option value="UTC">UTC</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer actions */}
              <div className="px-5 py-4 border-t border-slate-100 dark:border-white/5 flex items-center justify-between gap-3">
                <button
                  onClick={logout}
                  className="flex items-center gap-2 text-xs font-bold text-rose-400 hover:text-rose-500 transition-all"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Déconnexion
                </button>
                <button
                  onClick={activeTab === 'securite' ? handleSavePassword : () => {
                    setSaveFeedback('✅ Paramètres sauvegardés.');
                    setTimeout(() => setSaveFeedback(''), 3000);
                  }}
                  disabled={saving}
                  className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl text-xs font-bold hover:bg-primary/80 transition-all disabled:opacity-60"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  Enregistrer
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};