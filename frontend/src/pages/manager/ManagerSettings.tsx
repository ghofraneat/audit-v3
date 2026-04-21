import React, { useState, useEffect } from 'react';
import {
  User, Bell, Shield, Globe, Moon, Sun, Save,
  Camera, Mail, Phone, Briefcase, Building2,
  Eye, EyeOff, Check, AlertCircle, Loader2,
  Palette, Monitor, Smartphone, Volume2, VolumeX,
  Lock, Key, RefreshCw, LogOut,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import api from '../../api';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';

// ── Design tokens ─────────────────────────────────────────────
const card = 'bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-2xl';
const lbl  = 'text-[10px] font-black uppercase tracking-widest text-slate-400';
const inp  = 'w-full px-4 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all';

// ── Tabs ──────────────────────────────────────────────────────
const TABS = [
  { id: 'profil',       label: 'Profil',        icon: User    },
  { id: 'securite',     label: 'Sécurité',       icon: Shield  },
  { id: 'notifications',label: 'Notifications',  icon: Bell    },
  { id: 'apparence',    label: 'Apparence',      icon: Palette },
];

// ══════════════════════════════════════════════════════════════
//  SECTION PROFIL
// ══════════════════════════════════════════════════════════════
function ProfilSection({ user }: { user: any }) {
  const [form, setForm]       = useState({ name: user?.name || '', telephone: '', poste: '', departement: '' });
  const [saving, setSaving]   = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError]     = useState('');

  const handleSave = async () => {
    setSaving(true); setError(''); setSuccess(false);
    try {
      await api.put('/users/me', form);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (e: any) {
      setError(e.response?.data?.message || 'Erreur lors de la sauvegarde');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Avatar */}
      <div className={cn(card, 'p-6')}>
        <p className={lbl}>Photo de profil</p>
        <div className="flex items-center gap-5 mt-4">
          <div className="relative">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white text-2xl font-black">
              {user?.name?.[0]?.toUpperCase() || 'G'}
            </div>
            <button className="absolute -bottom-1 -right-1 w-7 h-7 bg-primary rounded-lg flex items-center justify-center shadow-lg">
              <Camera className="w-3.5 h-3.5 text-white" />
            </button>
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">{user?.name}</p>
            <p className="text-xs text-slate-400 mt-0.5">{user?.email}</p>
            <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 bg-primary/10 text-primary text-[10px] font-black rounded-lg uppercase">
              {user?.role}
            </span>
          </div>
        </div>
      </div>

      {/* Informations personnelles */}
      <div className={cn(card, 'p-6 space-y-4')}>
        <p className={lbl}>Informations personnelles</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <User className="w-3 h-3" /> Nom complet
            </label>
            <input className={inp} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Votre nom" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Mail className="w-3 h-3" /> Email
            </label>
            <input className={cn(inp, 'opacity-60 cursor-not-allowed')} value={user?.email || ''} disabled />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Phone className="w-3 h-3" /> Téléphone
            </label>
            <input className={inp} value={form.telephone} onChange={e => setForm(f => ({ ...f, telephone: e.target.value }))} placeholder="+216 XX XXX XXX" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Briefcase className="w-3 h-3" /> Poste
            </label>
            <input className={inp} value={form.poste} onChange={e => setForm(f => ({ ...f, poste: e.target.value }))} placeholder="Manager Qualité" />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Building2 className="w-3 h-3" /> Département
            </label>
            <input className={inp} value={form.departement} onChange={e => setForm(f => ({ ...f, departement: e.target.value }))} placeholder="Département Qualité & Audit" />
          </div>
        </div>

        {/* Feedback */}
        <AnimatePresence>
          {(success || error) && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className={cn('flex items-center gap-2 p-3 rounded-xl text-xs font-bold',
                success ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                        : 'bg-rose-500/10 text-rose-500 border border-rose-500/20')}>
              {success ? <Check className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
              {success ? 'Profil mis à jour avec succès !' : error}
            </motion.div>
          )}
        </AnimatePresence>

        <button onClick={handleSave} disabled={saving}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl text-sm font-bold hover:opacity-90 transition-all disabled:opacity-60">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? 'Sauvegarde...' : 'Sauvegarder'}
        </button>
      </div>

      {/* Infos compte */}
      <div className={cn(card, 'p-6')}>
        <p className={lbl}>Informations du compte</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
          {[
            { label: 'Membre depuis', value: user?.created_at ? new Date(user.created_at).toLocaleDateString('fr-FR') : '—' },
            { label: 'Rôle', value: user?.role || '—' },
            { label: 'Statut', value: user?.is_active ? 'Actif' : 'Inactif' },
            { label: 'Niveau', value: `Niv. ${user?.level || 1} · ${user?.xp || 0} XP` },
          ].map(k => (
            <div key={k.label} className="bg-slate-50 dark:bg-white/3 rounded-xl p-3">
              <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">{k.label}</p>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">{k.value}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
//  SECTION SÉCURITÉ
// ══════════════════════════════════════════════════════════════
function SecuriteSection() {
  const [form, setForm]       = useState({ current: '', newPwd: '', confirm: '' });
  const [show, setShow]       = useState({ current: false, new: false, confirm: false });
  const [saving, setSaving]   = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError]     = useState('');

  const strength = (pwd: string) => {
    let s = 0;
    if (pwd.length >= 8) s++;
    if (/[A-Z]/.test(pwd)) s++;
    if (/[0-9]/.test(pwd)) s++;
    if (/[^A-Za-z0-9]/.test(pwd)) s++;
    return s;
  };

  const handleChange = async () => {
    if (form.newPwd !== form.confirm) { setError('Les mots de passe ne correspondent pas'); return; }
    if (form.newPwd.length < 6) { setError('Minimum 6 caractères'); return; }
    setSaving(true); setError(''); setSuccess(false);
    try {
      await api.post('/auth/change-password', { currentPassword: form.current, newPassword: form.newPwd });
      setSuccess(true);
      setForm({ current: '', newPwd: '', confirm: '' });
      setTimeout(() => setSuccess(false), 3000);
    } catch (e: any) {
      setError(e.response?.data?.message || 'Erreur lors du changement');
    } finally {
      setSaving(false);
    }
  };

  const s = strength(form.newPwd);
  const strengthColors = ['bg-slate-200', 'bg-rose-500', 'bg-amber-500', 'bg-blue-500', 'bg-emerald-500'];
  const strengthLabels = ['', 'Faible', 'Moyen', 'Fort', 'Très fort'];

  return (
    <div className="space-y-6">
      {/* Changer mot de passe */}
      <div className={cn(card, 'p-6 space-y-4')}>
        <p className={lbl}>Changer le mot de passe</p>

        {[
          { key: 'current', label: 'Mot de passe actuel',    showKey: 'current' as const },
          { key: 'newPwd',  label: 'Nouveau mot de passe',   showKey: 'new' as const     },
          { key: 'confirm', label: 'Confirmer le mot de passe', showKey: 'confirm' as const },
        ].map(f => (
          <div key={f.key} className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Key className="w-3 h-3" /> {f.label}
            </label>
            <div className="relative">
              <input
                type={show[f.showKey] ? 'text' : 'password'}
                className={inp}
                value={form[f.key as keyof typeof form]}
                onChange={e => setForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                placeholder="••••••••"
              />
              <button onClick={() => setShow(s => ({ ...s, [f.showKey]: !s[f.showKey] }))}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors">
                {show[f.showKey] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        ))}

        {/* Force mot de passe */}
        {form.newPwd && (
          <div className="space-y-1">
            <div className="flex gap-1">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className={cn('h-1 flex-1 rounded-full transition-all', i <= s ? strengthColors[s] : 'bg-slate-100 dark:bg-white/10')} />
              ))}
            </div>
            <p className="text-[10px] text-slate-400">{strengthLabels[s]}</p>
          </div>
        )}

        <AnimatePresence>
          {(success || error) && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className={cn('flex items-center gap-2 p-3 rounded-xl text-xs font-bold',
                success ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                        : 'bg-rose-500/10 text-rose-500 border border-rose-500/20')}>
              {success ? <Check className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
              {success ? 'Mot de passe changé avec succès !' : error}
            </motion.div>
          )}
        </AnimatePresence>

        <button onClick={handleChange} disabled={saving || !form.current || !form.newPwd || !form.confirm}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl text-sm font-bold hover:opacity-90 transition-all disabled:opacity-60">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
          {saving ? 'Changement...' : 'Changer le mot de passe'}
        </button>
      </div>

      {/* Sessions */}
      <div className={cn(card, 'p-6')}>
        <p className={lbl}>Session active</p>
        <div className="flex items-center justify-between mt-4 p-3 bg-emerald-500/5 border border-emerald-500/20 rounded-xl">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">Session actuelle</p>
              <p className="text-[10px] text-slate-400">Navigateur web · {new Date().toLocaleString('fr-FR')}</p>
            </div>
          </div>
          <span className="text-[10px] font-black text-emerald-500 uppercase">Active</span>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
//  SECTION NOTIFICATIONS
// ══════════════════════════════════════════════════════════════
function NotificationsSection() {
  const [prefs, setPrefs] = useState({
    notif_audits:   true,
    notif_actions:  true,
    notif_alertes:  true,
    notif_rapports: false,
    notif_ssh:      true,
    notif_email:    true,
    son:            true,
  });
  const [saving, setSaving]   = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put('/users/me', prefs);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch {}
    finally { setSaving(false); }
  };

  const Toggle = ({ k, label, desc }: { k: keyof typeof prefs; label: string; desc: string }) => (
    <div className="flex items-center justify-between py-3 border-b border-slate-50 dark:border-white/5 last:border-0">
      <div>
        <p className="text-sm font-bold text-slate-900 dark:text-white">{label}</p>
        <p className="text-[11px] text-slate-400 mt-0.5">{desc}</p>
      </div>
      <button onClick={() => setPrefs(p => ({ ...p, [k]: !p[k] }))}
        className={cn('w-11 h-6 rounded-full transition-all relative', prefs[k] ? 'bg-primary' : 'bg-slate-200 dark:bg-white/10')}>
        <span className={cn('absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all', prefs[k] ? 'left-5' : 'left-0.5')} />
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className={cn(card, 'p-6')}>
        <p className={lbl}>Préférences de notifications</p>
        <div className="mt-4">
          <Toggle k="notif_audits"   label="Audits planifiés"      desc="Recevoir des alertes pour les nouveaux audits assignés" />
          <Toggle k="notif_actions"  label="Actions correctives"   desc="Être notifié des nouvelles actions à traiter" />
          <Toggle k="notif_alertes"  label="Alertes critiques"     desc="Notifications immédiates pour les alertes de niveau critique" />
          <Toggle k="notif_rapports" label="Rapports générés"      desc="Notification quand un rapport est disponible" />
          <Toggle k="notif_ssh"      label="Alertes SSH/Politiques" desc="Notifications des politiques de monitoring automatique" />
          <Toggle k="notif_email"    label="Notifications email"   desc="Recevoir les alertes critiques par email" />
          <Toggle k="son"            label="Sons de notification"  desc="Activer les sons pour les alertes importantes" />
        </div>

        <AnimatePresence>
          {success && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="flex items-center gap-2 p-3 mt-4 rounded-xl text-xs font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <Check className="w-3.5 h-3.5" /> Préférences sauvegardées !
            </motion.div>
          )}
        </AnimatePresence>

        <button onClick={handleSave} disabled={saving}
          className="flex items-center gap-2 px-5 py-2.5 mt-4 bg-primary text-white rounded-xl text-sm font-bold hover:opacity-90 transition-all disabled:opacity-60">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Sauvegarder
        </button>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
//  SECTION APPARENCE
// ══════════════════════════════════════════════════════════════
function ApparenceSection() {
  const { isDarkMode, toggleDarkMode } = useThemeStore();

  return (
    <div className="space-y-6">
      <div className={cn(card, 'p-6')}>
        <p className={lbl}>Thème de l'interface</p>
        <div className="grid grid-cols-2 gap-4 mt-4">
          {[
            { id: 'light', label: 'Clair', icon: Sun,     active: !isDarkMode },
            { id: 'dark',  label: 'Sombre', icon: Moon,   active: isDarkMode  },
          ].map(t => (
            <button key={t.id} onClick={() => { if (t.id === 'light' && isDarkMode) toggleDarkMode(); if (t.id === 'dark' && !isDarkMode) toggleDarkMode(); }}
              className={cn('flex flex-col items-center gap-3 p-5 rounded-2xl border-2 transition-all',
                t.active ? 'border-primary bg-primary/5' : 'border-slate-100 dark:border-white/8 hover:border-slate-200 dark:hover:border-white/15')}>
              <t.icon className={cn('w-6 h-6', t.active ? 'text-primary' : 'text-slate-400')} />
              <span className={cn('text-sm font-bold', t.active ? 'text-primary' : 'text-slate-600 dark:text-slate-300')}>{t.label}</span>
              {t.active && <span className="text-[9px] font-black text-primary uppercase">Actif</span>}
            </button>
          ))}
        </div>
      </div>

      <div className={cn(card, 'p-6')}>
        <p className={lbl}>Langue</p>
        <div className="mt-4">
          <select className={inp}>
            <option value="fr">🇫🇷 Français</option>
            <option value="ar">🇹🇳 العربية</option>
            <option value="en">🇬🇧 English</option>
          </select>
        </div>
      </div>

      <div className={cn(card, 'p-6')}>
        <p className={lbl}>À propos</p>
        <div className="mt-4 space-y-2">
          {[
            { label: 'Application',  value: 'AuditPro360' },
            { label: 'Version',      value: 'v2.1.0' },
            { label: 'Environnement',value: 'Production' },
            { label: 'Plateforme',   value: 'AVS/BBS CMS2' },
          ].map(k => (
            <div key={k.label} className="flex items-center justify-between py-2 border-b border-slate-50 dark:border-white/5 last:border-0">
              <span className="text-xs text-slate-400">{k.label}</span>
              <span className="text-xs font-bold text-slate-900 dark:text-white">{k.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
//  COMPOSANT PRINCIPAL
// ══════════════════════════════════════════════════════════════
export const ManagerSettings: React.FC = () => {
  const [activeTab, setActiveTab] = useState('profil');
  const { user } = useAuthStore();
  const [userData, setUserData]   = useState<any>(null);

  useEffect(() => {
    api.get('/users/me').then(({ data }) => setUserData(data)).catch(() => setUserData(user));
  }, [user]);

  return (
    <div className="space-y-6 pb-12">

      {/* Header */}
      <div>
        <h1 className="text-3xl font-display font-black tracking-tight text-slate-900 dark:text-white">
          Paramètres
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Gérez votre compte, sécurité et préférences
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 flex-wrap">
        {TABS.map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            className={cn('flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all border',
              activeTab === t.id
                ? 'bg-primary text-white border-primary shadow-md shadow-primary/20'
                : 'bg-white dark:bg-dark-surface text-slate-600 dark:text-slate-300 border-slate-100 dark:border-white/8 hover:border-slate-200 dark:hover:border-white/15')}>
            <t.icon className="w-3.5 h-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Contenu */}
      <AnimatePresence mode="wait">
        <motion.div key={activeTab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .15 }}>
          {activeTab === 'profil'        && <ProfilSection user={userData || user} />}
          {activeTab === 'securite'      && <SecuriteSection />}
          {activeTab === 'notifications' && <NotificationsSection />}
          {activeTab === 'apparence'     && <ApparenceSection />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};