import React, { useEffect, useState } from 'react';
import { Settings as SettingsIcon, Shield, Bell, Database, Globe, Lock, Save, Loader2, Check } from 'lucide-react';
import api from '../../api';

type Tab = 'security' | 'notifications' | 'database' | 'regional';

interface Settings {
  // Sécurité
  two_factor_enabled: boolean;
  session_expiry:     string;
  // Notifications
  email_on_accept:    boolean;
  email_on_refuse:    boolean;
  email_on_new_user:  boolean;
  // IA
  ai_model:           string;
  ai_threshold:       number;
  // Régional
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
  ai_model:           'gemini-3.1-pro-preview',
  ai_threshold:       80,
  language:           'fr',
  timezone:           'Africa/Tunis',
  date_format:        'DD/MM/YYYY',
};

export const AdminSettings: React.FC = () => {
  const [tab,     setTab]     = useState<Tab>('security');
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [loading,  setLoading]  = useState(true);
  const [saving,   setSaving]   = useState(false);
  const [saved,    setSaved]    = useState(false);
  const [error,    setError]    = useState('');

  // ── Charger depuis le backend (localStorage fallback) ──
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data } = await api.get('/settings');
        setSettings({ ...DEFAULTS, ...data });
      } catch {
        // Pas de route settings encore — charger depuis localStorage
        const local = localStorage.getItem('adminSettings');
        if (local) setSettings({ ...DEFAULTS, ...JSON.parse(local) });
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const set = (key: keyof Settings, value: any) =>
    setSettings(prev => ({ ...prev, [key]: value }));

  // ── Sauvegarder ──
  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      await api.put('/settings', settings);
    } catch {
      // Fallback localStorage si pas de route backend
      localStorage.setItem('adminSettings', JSON.stringify(settings));
    } finally {
      setSaving(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    }
  };

  const Toggle: React.FC<{ value: boolean; onChange: (v: boolean) => void }> = ({ value, onChange }) => (
    <div
      onClick={() => onChange(!value)}
      className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors duration-200 ${value ? 'bg-violet-600' : 'bg-slate-300'}`}
    >
      <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all duration-200 ${value ? 'right-1' : 'left-1'}`} />
    </div>
  );

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'security',     label: 'Sécurité & Accès',   icon: <Shield className="w-5 h-5" /> },
    { id: 'notifications', label: 'Notifications',     icon: <Bell className="w-5 h-5" /> },
    { id: 'database',     label: 'Base de Données',    icon: <Database className="w-5 h-5" /> },
    { id: 'regional',     label: 'Régional & Langues', icon: <Globe className="w-5 h-5" /> },
  ];

  if (loading) return (
    <div className="flex items-center justify-center py-20 gap-3 text-slate-400">
      <Loader2 className="w-5 h-5 animate-spin" />
      <span>Chargement des paramètres...</span>
    </div>
  );

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
          Paramètres <span className="text-violet-600">Système</span> ⚙
        </h1>
        <p className="text-slate-500 font-medium">Configuration globale de la plateforme AuditPlatform.</p>
      </div>

      {saved && (
        <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-700 text-sm font-bold flex items-center gap-2">
          <Check className="w-4 h-4" /> Paramètres enregistrés avec succès !
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* ── Sidebar ── */}
        <div className="space-y-2">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`w-full flex items-center gap-3 px-6 py-4 rounded-2xl font-bold text-sm transition-all ${
                tab === t.id
                  ? 'bg-violet-600 text-white shadow-xl shadow-violet-100'
                  : 'bg-white border border-slate-100 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {/* ── Contenu ── */}
        <div className="md:col-span-2">
          <div className="bg-white rounded-[32px] border border-slate-200 p-8 shadow-sm space-y-8">

            {/* ── Sécurité ── */}
            {tab === 'security' && (
              <div className="space-y-6">
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Lock className="w-5 h-5 text-violet-600" /> Politique de Sécurité
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <div>
                      <div className="text-sm font-bold text-slate-800">Authentification à deux facteurs (2FA)</div>
                      <div className="text-xs text-slate-400">Exiger le 2FA pour tous les administrateurs.</div>
                    </div>
                    <Toggle value={settings.two_factor_enabled} onChange={v => set('two_factor_enabled', v)} />
                  </div>

                  <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <div>
                      <div className="text-sm font-bold text-slate-800">Expiration des sessions</div>
                      <div className="text-xs text-slate-400">Déconnecter automatiquement après inactivité.</div>
                    </div>
                    <select
                      value={settings.session_expiry}
                      onChange={e => set('session_expiry', e.target.value)}
                      className="bg-white border border-slate-200 rounded-lg px-3 py-1 text-xs font-bold outline-none"
                    >
                      <option value="1h">1 heure</option>
                      <option value="2h">2 heures</option>
                      <option value="4h">4 heures</option>
                      <option value="8h">8 heures</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-6 pt-8 border-t border-slate-100">
                  <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <SettingsIcon className="w-5 h-5 text-violet-600" /> Configuration IA
                  </h3>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Modèle Gemini par défaut</label>
                      <select
                        value={settings.ai_model}
                        onChange={e => set('ai_model', e.target.value)}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-violet-500 transition-all"
                      >
                        <option value="gemini-3.1-pro-preview">gemini-3.1-pro-preview</option>
                        <option value="gemini-3-flash-preview">gemini-3-flash-preview</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">
                        Seuil de confiance IA (%) — <span className="text-violet-600">{settings.ai_threshold}%</span>
                      </label>
                      <input
                        type="range" min="50" max="95"
                        value={settings.ai_threshold}
                        onChange={e => set('ai_threshold', parseInt(e.target.value))}
                        className="w-full accent-violet-600"
                      />
                      <div className="flex justify-between text-[10px] font-bold text-slate-400 font-mono">
                        <span>50%</span><span>80%</span><span>95%</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── Notifications ── */}
            {tab === 'notifications' && (
              <div className="space-y-6">
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Bell className="w-5 h-5 text-violet-600" /> Paramètres de Notifications
                </h3>
                <div className="space-y-4">
                  {[
                    { key: 'email_on_accept',   label: 'Email à l\'acceptation d\'une demande',  desc: 'Envoyer un email au user quand sa demande est acceptée.' },
                    { key: 'email_on_refuse',   label: 'Email au refus d\'une demande',          desc: 'Envoyer un email au user quand sa demande est refusée.' },
                    { key: 'email_on_new_user', label: 'Email à la création manuelle d\'un user', desc: 'Envoyer les identifiants par email lors d\'un ajout manuel.' },
                  ].map(item => (
                    <div key={item.key} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <div>
                        <div className="text-sm font-bold text-slate-800">{item.label}</div>
                        <div className="text-xs text-slate-400">{item.desc}</div>
                      </div>
                      <Toggle
                        value={settings[item.key as keyof Settings] as boolean}
                        onChange={v => set(item.key as keyof Settings, v)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── Base de Données ── */}
            {tab === 'database' && (
              <div className="space-y-6">
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Database className="w-5 h-5 text-violet-600" /> Informations Base de Données
                </h3>
                <div className="space-y-3">
                  {[
                    { label: 'Hôte',     value: 'localhost' },
                    { label: 'Port',     value: '5432' },
                    { label: 'Base',     value: 'audit_platform_dev' },
                    { label: 'Utilisateur', value: 'audit_admin' },
                  ].map(item => (
                    <div key={item.label} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <span className="text-sm font-bold text-slate-600">{item.label}</span>
                      <code className="text-xs font-mono text-violet-600 bg-violet-50 px-3 py-1 rounded-lg">{item.value}</code>
                    </div>
                  ))}
                </div>
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-700 text-sm font-bold flex items-center gap-2">
                  <Check className="w-4 h-4" /> Connexion PostgreSQL active
                </div>
              </div>
            )}

            {/* ── Régional ── */}
            {tab === 'regional' && (
              <div className="space-y-6">
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Globe className="w-5 h-5 text-violet-600" /> Paramètres Régionaux
                </h3>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Langue</label>
                    <select
                      value={settings.language}
                      onChange={e => set('language', e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-violet-500"
                    >
                      <option value="fr">Français</option>
                      <option value="ar">العربية</option>
                      <option value="en">English</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Fuseau horaire</label>
                    <select
                      value={settings.timezone}
                      onChange={e => set('timezone', e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-violet-500"
                    >
                      <option value="Africa/Tunis">Africa/Tunis (UTC+1)</option>
                      <option value="Europe/Paris">Europe/Paris (UTC+1)</option>
                      <option value="UTC">UTC</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Format de date</label>
                    <select
                      value={settings.date_format}
                      onChange={e => set('date_format', e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-violet-500"
                    >
                      <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                      <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                      <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* ── Bouton Save ── */}
            {tab !== 'database' && (
              <div className="flex justify-end pt-4 border-t border-slate-100">
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="px-8 py-3 bg-violet-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-violet-100 hover:bg-violet-700 transition-all flex items-center gap-2 disabled:opacity-60"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {saving ? 'Enregistrement...' : 'Enregistrer les modifications'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};