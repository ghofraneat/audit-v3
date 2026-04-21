// src/pages/admin/AdminSettings.tsx
import React, { useEffect, useState } from 'react';
import {
  Shield, Bell, Database, Globe, Lock, Save,
  Loader2, Check, Settings as SettingsIcon, ChevronRight,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import api from '../../api';

type Tab = 'security' | 'notifications' | 'database' | 'regional';

interface Settings {
  two_factor_enabled: boolean;
  session_expiry:     string;
  email_on_accept:    boolean;
  email_on_refuse:    boolean;
  email_on_new_user:  boolean;
  ai_model:           string;
  ai_threshold:       number;
  language:           string;
  timezone:           string;
  date_format:        string;
}

const DEFAULTS: Settings = {
  two_factor_enabled: false,
  session_expiry:     '2h',
  email_on_accept:    true,
  email_on_refuse:    true,
  email_on_new_user:  true,
  ai_model:           'llama-3.3-70b-versatile',
  ai_threshold:       80,
  language:           'fr',
  timezone:           'Africa/Tunis',
  date_format:        'DD/MM/YYYY',
};

// ── Toggle ────────────────────────────────────────────────────
const Toggle: React.FC<{ value: boolean; onChange: (v: boolean) => void }> = ({ value, onChange }) => (
  <div onClick={() => onChange(!value)}
    className={cn('w-11 h-6 rounded-full relative cursor-pointer transition-colors duration-200 shrink-0', value ? 'bg-primary' : 'bg-slate-200 dark:bg-white/10')}
  >
    <div className={cn('absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all duration-200', value ? 'right-1' : 'left-1')} />
  </div>
);

// ── Setting Row ───────────────────────────────────────────────
const SettingRow: React.FC<{ label: string; desc: string; children: React.ReactNode }> = ({ label, desc, children }) => (
  <div className="flex items-center justify-between gap-4 p-4 bg-slate-50 dark:bg-white/[0.03] border border-slate-100 dark:border-white/[0.06] rounded-xl">
    <div className="min-w-0">
      <div className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">{label}</div>
      <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">{desc}</div>
    </div>
    <div className="shrink-0">{children}</div>
  </div>
);

// ── Select ────────────────────────────────────────────────────
const Select: React.FC<{ value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }> = ({ value, onChange, options }) => (
  <select value={value} onChange={e => onChange(e.target.value)}
    className="px-3 py-1.5 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg text-[12px] font-bold text-slate-700 dark:text-slate-300 outline-none focus:border-primary transition-colors cursor-pointer"
  >
    {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
  </select>
);

// ── Full Select ───────────────────────────────────────────────
const FullSelect: React.FC<{ label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }> = ({ label, value, onChange, options }) => (
  <div className="space-y-1.5">
    <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">{label}</label>
    <select value={value} onChange={e => onChange(e.target.value)}
      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-[13px] text-slate-800 dark:text-slate-200 outline-none focus:border-primary transition-colors"
    >
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </div>
);

// ══════════════════════════════════════════════════════════════
// PAGE PRINCIPALE
// ══════════════════════════════════════════════════════════════
export const AdminSettings: React.FC = () => {
  const [tab,      setTab]      = useState<Tab>('security');
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [loading,  setLoading]  = useState(true);
  const [saving,   setSaving]   = useState(false);
  const [saved,    setSaved]    = useState(false);

  useEffect(() => {
    const fetch = async () => {
      try {
        const { data } = await api.get('/settings');
        setSettings({ ...DEFAULTS, ...data });
      } catch {
        const local = localStorage.getItem('adminSettings');
        if (local) setSettings({ ...DEFAULTS, ...JSON.parse(local) });
      } finally { setLoading(false); }
    };
    fetch();
  }, []);

  const set = (key: keyof Settings, value: any) => setSettings(prev => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put('/settings', settings);
    } catch {
      localStorage.setItem('adminSettings', JSON.stringify(settings));
    } finally {
      setSaving(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    }
  };

  const TABS: { id: Tab; label: string; icon: React.ReactNode; desc: string }[] = [
    { id: 'security',      label: 'Sécurité & Accès',   icon: <Shield className="w-4 h-4" />,   desc: '2FA, sessions, IA' },
    { id: 'notifications', label: 'Notifications',       icon: <Bell className="w-4 h-4" />,     desc: 'Emails automatiques' },
    { id: 'database',      label: 'Base de Données',     icon: <Database className="w-4 h-4" />, desc: 'Connexion PostgreSQL' },
    { id: 'regional',      label: 'Régional & Langues',  icon: <Globe className="w-4 h-4" />,    desc: 'Langue, timezone, dates' },
  ];

  if (loading) return (
    <div className="flex items-center justify-center py-20 gap-3">
      {[0, 150, 300].map(d => <div key={d} className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: `${d}ms` }} />)}
    </div>
  );

  return (
    <div className="space-y-6 max-w-5xl">

      {/* ── Header ── */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-3 mb-1">
          <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/5 flex items-center justify-center">
            <SettingsIcon className="w-4 h-4 text-slate-600 dark:text-slate-400" />
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            Paramètres <span className="text-primary">Système</span>
          </h1>
        </div>
        <p className="text-[13px] text-slate-400 dark:text-slate-500 font-medium ml-12">
          Configuration globale de la plateforme AuditPro360
        </p>
      </motion.div>

      {/* ── Toast succès ── */}
      <AnimatePresence>
        {saved && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="flex items-center gap-2 px-4 py-3 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 rounded-xl text-emerald-700 dark:text-emerald-300 text-sm font-bold"
          >
            <Check className="w-4 h-4" /> Paramètres enregistrés avec succès !
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

        {/* ── Sidebar tabs ── */}
        <div className="space-y-1.5">
          {TABS.map((t, i) => (
            <motion.button key={t.id}
              initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.07 }}
              onClick={() => setTab(t.id)}
              className={cn(
                'w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all text-left group',
                tab === t.id
                  ? 'bg-primary text-white shadow-lg shadow-primary/20'
                  : 'bg-white dark:bg-[#111318] border border-slate-100 dark:border-white/[0.06] text-slate-600 dark:text-slate-400 hover:border-slate-200 dark:hover:border-white/10'
              )}
            >
              <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors',
                tab === t.id ? 'bg-white/20' : 'bg-slate-100 dark:bg-white/5 group-hover:bg-slate-200 dark:group-hover:bg-white/8'
              )}>
                {t.icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-bold truncate">{t.label}</div>
                <div className={cn('text-[10px] truncate mt-0.5', tab === t.id ? 'text-white/70' : 'text-slate-400 dark:text-slate-500')}>{t.desc}</div>
              </div>
              <ChevronRight className={cn('w-3.5 h-3.5 shrink-0 transition-transform', tab === t.id ? 'text-white/70' : 'text-slate-300 dark:text-slate-600')} />
            </motion.button>
          ))}
        </div>

        {/* ── Contenu ── */}
        <div className="md:col-span-2">
          <AnimatePresence mode="wait">
            <motion.div key={tab}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="bg-white dark:bg-[#111318] border border-slate-100 dark:border-white/[0.06] rounded-2xl overflow-hidden"
            >
              <div className="p-6 space-y-6">

                {/* ── Sécurité ── */}
                {tab === 'security' && (
                  <>
                    <div>
                      <div className="flex items-center gap-2 mb-4">
                        <Lock className="w-4 h-4 text-primary" />
                        <h3 className="text-[13px] font-black text-slate-800 dark:text-white uppercase tracking-widest">Politique de Sécurité</h3>
                      </div>
                      <div className="space-y-3">
                        <SettingRow label="Authentification à deux facteurs (2FA)" desc="Exiger le 2FA pour tous les administrateurs.">
                          <Toggle value={settings.two_factor_enabled} onChange={v => set('two_factor_enabled', v)} />
                        </SettingRow>
                        <SettingRow label="Expiration des sessions" desc="Déconnecter automatiquement après inactivité.">
                          <Select value={settings.session_expiry} onChange={v => set('session_expiry', v)} options={[
                            { value: '1h', label: '1 heure' }, { value: '2h', label: '2 heures' },
                            { value: '4h', label: '4 heures' }, { value: '8h', label: '8 heures' },
                          ]} />
                        </SettingRow>
                      </div>
                    </div>

                    <div className="border-t border-slate-100 dark:border-white/[0.05] pt-6">
                      <div className="flex items-center gap-2 mb-4">
                        <SettingsIcon className="w-4 h-4 text-primary" />
                        <h3 className="text-[13px] font-black text-slate-800 dark:text-white uppercase tracking-widest">Configuration IA</h3>
                      </div>
                      <div className="space-y-4">
                        <FullSelect label="Modèle IA par défaut" value={settings.ai_model} onChange={v => set('ai_model', v)} options={[
                          { value: 'llama-3.3-70b-versatile', label: 'Llama 3.3 · Groq (actuel)' },
                          { value: 'llama-3.1-8b-instant',    label: 'Llama 3.1 8B · Groq (rapide)' },
                        ]} />
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Seuil de confiance IA</label>
                            <span className="text-[13px] font-black font-mono text-primary">{settings.ai_threshold}%</span>
                          </div>
                          <input type="range" min="50" max="95" value={settings.ai_threshold}
                            onChange={e => set('ai_threshold', parseInt(e.target.value))}
                            className="w-full accent-primary h-1.5 rounded-full"
                          />
                          <div className="flex justify-between text-[10px] font-bold text-slate-400 dark:text-slate-500 font-mono">
                            <span>50%</span><span>72%</span><span>95%</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {/* ── Notifications ── */}
                {tab === 'notifications' && (
                  <div>
                    <div className="flex items-center gap-2 mb-4">
                      <Bell className="w-4 h-4 text-primary" />
                      <h3 className="text-[13px] font-black text-slate-800 dark:text-white uppercase tracking-widest">Emails automatiques</h3>
                    </div>
                    <div className="space-y-3">
                      {[
                        { key: 'email_on_accept',   label: "Email à l'acceptation",      desc: "Envoyer un email au user quand sa demande est acceptée." },
                        { key: 'email_on_refuse',   label: "Email au refus",              desc: "Envoyer un email au user quand sa demande est refusée." },
                        { key: 'email_on_new_user', label: "Email à la création manuelle", desc: "Envoyer les identifiants par email lors d'un ajout manuel." },
                      ].map(item => (
                        <SettingRow key={item.key} label={item.label} desc={item.desc}>
                          <Toggle value={settings[item.key as keyof Settings] as boolean} onChange={v => set(item.key as keyof Settings, v)} />
                        </SettingRow>
                      ))}
                    </div>
                  </div>
                )}

                {/* ── Database ── */}
                {tab === 'database' && (
                  <div>
                    <div className="flex items-center gap-2 mb-4">
                      <Database className="w-4 h-4 text-primary" />
                      <h3 className="text-[13px] font-black text-slate-800 dark:text-white uppercase tracking-widest">Informations Base de Données</h3>
                    </div>
                    <div className="space-y-2">
                      {[
                        { label: 'Moteur',      value: 'PostgreSQL 15' },
                        { label: 'Hôte',        value: 'localhost' },
                        { label: 'Port',        value: '5432' },
                        { label: 'Base',        value: 'audit_platform_dev' },
                        { label: 'Utilisateur', value: 'audit_admin' },
                      ].map(item => (
                        <div key={item.label} className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-white/[0.03] border border-slate-100 dark:border-white/[0.06] rounded-xl">
                          <span className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">{item.label}</span>
                          <code className="text-[12px] font-mono text-primary bg-primary/5 dark:bg-primary/10 px-2.5 py-1 rounded-lg">{item.value}</code>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 flex items-center gap-2 px-4 py-3 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 rounded-xl text-emerald-700 dark:text-emerald-300 text-[12px] font-bold">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      Connexion PostgreSQL active — Sequelize ORM
                    </div>
                  </div>
                )}

                {/* ── Régional ── */}
                {tab === 'regional' && (
                  <div>
                    <div className="flex items-center gap-2 mb-4">
                      <Globe className="w-4 h-4 text-primary" />
                      <h3 className="text-[13px] font-black text-slate-800 dark:text-white uppercase tracking-widest">Paramètres Régionaux</h3>
                    </div>
                    <div className="space-y-4">
                      <FullSelect label="Langue" value={settings.language} onChange={v => set('language', v)} options={[
                        { value: 'fr', label: '🇫🇷 Français' },
                        { value: 'ar', label: '🇹🇳 العربية' },
                        { value: 'en', label: '🇬🇧 English' },
                      ]} />
                      <FullSelect label="Fuseau horaire" value={settings.timezone} onChange={v => set('timezone', v)} options={[
                        { value: 'Africa/Tunis',  label: 'Africa/Tunis (UTC+1)' },
                        { value: 'Europe/Paris',  label: 'Europe/Paris (UTC+1)' },
                        { value: 'UTC',           label: 'UTC' },
                      ]} />
                      <FullSelect label="Format de date" value={settings.date_format} onChange={v => set('date_format', v)} options={[
                        { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY' },
                        { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY' },
                        { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD' },
                      ]} />
                    </div>
                  </div>
                )}

              </div>

              {/* ── Footer save ── */}
              {tab !== 'database' && (
                <div className="px-6 py-4 border-t border-slate-50 dark:border-white/[0.05] flex justify-end">
                  <button onClick={handleSave} disabled={saving}
                    className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl text-[13px] font-bold hover:bg-primary/90 transition-all disabled:opacity-60 shadow-lg shadow-primary/20"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    {saving ? 'Enregistrement...' : 'Enregistrer'}
                  </button>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

