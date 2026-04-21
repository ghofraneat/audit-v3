import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  User, Lock, BellRing, Globe, Camera, X,
  Loader2, CheckCircle2, AlertCircle, LogOut,
  Shield, Clock, Mail, Calendar, ChevronRight,
  Eye, EyeOff, Zap, Award, Pencil,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import api from '../../api';
import { useAuthStore } from '../../store/authStore';

// ══════════════════════════════════════════════════════════════
//  TYPES
// ══════════════════════════════════════════════════════════════
interface UserProfile {
  id: number;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
  photo_url: string | null;
  created_at: string;
  last_login: string | null;
  must_change_password: boolean;
  xp: number;
  level: number;
  streak: number;
  badges: string[];
  notif_audits: boolean;
  notif_actions: boolean;
  notif_alertes: boolean;
  langue: string;
  timezone: string;
}

// ══════════════════════════════════════════════════════════════
//  CONSTANTS
// ══════════════════════════════════════════════════════════════
const API_BASE = (import.meta as any).env?.VITE_API_URL?.replace('/api', '') || 'http://localhost:4000';

const inputCls = [
  'w-full px-3 py-2 rounded-lg text-xs outline-none transition-all',
  'bg-white/5 border border-white/8',
  'text-slate-200',
  'focus:border-primary focus:ring-1 focus:ring-primary/10',
  'placeholder:text-slate-600',
].join(' ');

const labelCls = 'text-[9px] font-black uppercase tracking-[0.8px] text-slate-600';

// ══════════════════════════════════════════════════════════════
//  HELPERS
// ══════════════════════════════════════════════════════════════
function getPhotoSrc(photoUrl: string | null): string | null {
  if (!photoUrl) return null;
  return photoUrl.startsWith('http') ? photoUrl : `${API_BASE}${photoUrl}`;
}

function getInitials(name: string): string {
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?';
}

function formatDate(d: string | null): string {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

// ══════════════════════════════════════════════════════════════
//  TOAST
// ══════════════════════════════════════════════════════════════
function Toast({ msg, type }: { msg: string; type: 'success' | 'error' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 4, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4 }}
      className={cn(
        'flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold border mt-2',
        type === 'success'
          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
          : 'bg-rose-500/10 text-rose-400 border-rose-500/20',
      )}
    >
      {type === 'success'
        ? <CheckCircle2 className="w-3 h-3 shrink-0" />
        : <AlertCircle className="w-3 h-3 shrink-0" />}
      {msg}
    </motion.div>
  );
}

// ══════════════════════════════════════════════════════════════
//  TOGGLE
// ══════════════════════════════════════════════════════════════
function Toggle({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <button type="button" onClick={onChange}
      className={cn(
        'relative w-9 h-5 rounded-full transition-colors duration-200 shrink-0',
        checked ? 'bg-primary' : 'bg-white/10',
      )}>
      <div className={cn(
        'absolute top-0.5 w-4 h-4 bg-white rounded-full shadow-sm transition-all duration-200',
        checked ? 'right-0.5' : 'left-0.5',
      )} />
    </button>
  );
}

// ══════════════════════════════════════════════════════════════
//  HOOK — toast
// ══════════════════════════════════════════════════════════════
function useToast() {
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const show = useCallback((msg: string, type: 'success' | 'error') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }, []);
  return { toast, show };
}

// ══════════════════════════════════════════════════════════════
//  FIELD ROW compact
// ══════════════════════════════════════════════════════════════
function FieldRow({
  icon: Icon, label, value, editable = false, muted = false,
}: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
  editable?: boolean;
  muted?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5 py-2 border-b border-white/[0.04] last:border-0 group">
      <div className="w-6 h-6 rounded-full bg-white/[0.03] border border-white/6 flex items-center justify-center shrink-0">
        <Icon className="w-2.5 h-2.5 text-slate-600" />
      </div>
      <div className="flex-1 min-w-0">
        <div className={labelCls}>{label}</div>
        <div className={cn('text-[11px] font-bold truncate mt-0.5', muted ? 'text-slate-600' : 'text-slate-300')}>
          {value}
        </div>
      </div>
      {editable && (
        <div className="w-5 h-5 rounded-md bg-white/4 border border-white/6 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all text-slate-500">
          <Pencil className="w-2 h-2" />
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
//  SECTION WRAPPER compact
// ══════════════════════════════════════════════════════════════
function SectionBlock({ icon: Icon, title, children }: {
  icon: React.ElementType; title: string; children: React.ReactNode;
}) {
  return (
    <div className="px-3.5 py-2.5">
      <div className="flex items-center gap-2 mb-2.5">
        <div className="w-6 h-6 rounded-lg bg-primary/10 flex items-center justify-center">
          <Icon className="w-3 h-3 text-primary" />
        </div>
        <span className="text-[12px] font-black text-slate-200">{title}</span>
      </div>
      {children}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
//  SECTION: PROFIL
// ══════════════════════════════════════════════════════════════
function SectionProfil({ profile, onSaved }: { profile: UserProfile; onSaved: (p: UserProfile) => void }) {
  const [name, setName] = useState(profile.name);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const { toast, show } = useToast();

  const handleSave = async () => {
    if (!name.trim()) { show('Le nom ne peut pas être vide.', 'error'); return; }
    setSaving(true);
    try {
      const { data } = await api.put<UserProfile>('/users/me', { name: name.trim() });
      onSaved(data); show('Profil mis à jour.', 'success'); setEditing(false);
    } catch (e: any) {
      show(e.response?.data?.message || 'Erreur.', 'error');
    } finally { setSaving(false); }
  };

  return (
    <SectionBlock icon={User} title="Informations détaillées">
      {/* Nom éditable */}
      <div className="flex items-center gap-2.5 py-2 border-b border-white/[0.04] group">
        <div className="w-6 h-6 rounded-full bg-white/[0.03] border border-white/6 flex items-center justify-center shrink-0">
          <User className="w-2.5 h-2.5 text-slate-600" />
        </div>
        <div className="flex-1 min-w-0">
          <div className={labelCls}>Nom complet</div>
          {editing ? (
            <input value={name} onChange={e => setName(e.target.value)} autoFocus
              className="w-full bg-white/5 border border-primary/30 rounded-md px-1.5 py-0.5 text-[11px] font-bold text-slate-200 outline-none mt-0.5" />
          ) : (
            <div className="text-[11px] font-bold text-slate-300 truncate mt-0.5">{profile.name}</div>
          )}
        </div>
        <button onClick={() => editing ? handleSave() : setEditing(true)} disabled={saving}
          className="w-5 h-5 rounded-md bg-white/4 border border-white/6 flex items-center justify-center text-slate-500 hover:text-primary hover:border-primary/30 transition-all">
          {saving ? <Loader2 className="w-2 h-2 animate-spin" /> : editing ? <CheckCircle2 className="w-2 h-2 text-emerald-400" /> : <Pencil className="w-2 h-2" />}
        </button>
      </div>
      {editing && (
        <button onClick={() => { setEditing(false); setName(profile.name); }}
          className="text-[9px] font-bold text-slate-600 hover:text-slate-400 transition-all mt-0.5 ml-8">
          Annuler
        </button>
      )}

      <FieldRow icon={Mail} label="Adresse email" value={profile.email} muted />
      <FieldRow icon={Calendar} label="Membre depuis" value={formatDate(profile.created_at)} muted />
      <FieldRow icon={Clock} label="Dernière connexion" value={formatDate(profile.last_login)} muted />

      {profile.badges && profile.badges.length > 0 && (
        <div className="pt-2">
          <div className={labelCls + ' mb-1.5'}>Badges</div>
          <div className="flex flex-wrap gap-1">
            {profile.badges.map((b, i) => (
              <span key={i} className="flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-md">
                <Award className="w-2.5 h-2.5" />{b}
              </span>
            ))}
          </div>
        </div>
      )}
      <AnimatePresence>{toast && <Toast msg={toast.msg} type={toast.type} />}</AnimatePresence>
    </SectionBlock>
  );
}

// ══════════════════════════════════════════════════════════════
//  SECTION: SÉCURITÉ
// ══════════════════════════════════════════════════════════════
function SectionSecurite({ profile }: { profile: UserProfile }) {
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [showPw, setShowPw] = useState({ current: false, next: false, confirm: false });
  const [saving, setSaving] = useState(false);
  const { toast, show } = useToast();

  const strength = (pw: string) => {
    let s = 0;
    if (pw.length >= 8) s++; if (/[A-Z]/.test(pw)) s++;
    if (/[0-9]/.test(pw)) s++; if (/[^A-Za-z0-9]/.test(pw)) s++;
    return s;
  };
  const sColors = ['bg-rose-500', 'bg-orange-500', 'bg-amber-500', 'bg-emerald-400', 'bg-emerald-500'];
  const sLabels = ['Très faible', 'Faible', 'Moyen', 'Fort', 'Très fort'];
  const s = strength(form.next);

  const handleSave = async () => {
    if (!form.current) { show('Saisissez le mot de passe actuel.', 'error'); return; }
    if (form.next.length < 8) { show('Minimum 8 caractères.', 'error'); return; }
    if (form.next !== form.confirm) { show('Les mots de passe ne correspondent pas.', 'error'); return; }
    setSaving(true);
    try {
      await api.post('/auth/change-password', { currentPassword: form.current, newPassword: form.next });
      show('Mot de passe mis à jour.', 'success');
      setForm({ current: '', next: '', confirm: '' });
    } catch (e: any) {
      show(e.response?.data?.message || 'Mot de passe incorrect.', 'error');
    } finally { setSaving(false); }
  };

  return (
    <SectionBlock icon={Shield} title="Sécurité">
      {profile.must_change_password && (
        <div className="flex items-start gap-2 p-2.5 bg-amber-500/8 border border-amber-500/20 rounded-lg mb-3">
          <AlertCircle className="w-3 h-3 text-amber-500 shrink-0 mt-0.5" />
          <p className="text-[10px] font-medium text-amber-400">Changement de mot de passe requis.</p>
        </div>
      )}
      <div className="space-y-2.5">
        {(['current', 'next', 'confirm'] as const).map(field => (
          <div key={field} className="space-y-1">
            <label className={labelCls}>
              {field === 'current' ? 'Mot de passe actuel' : field === 'next' ? 'Nouveau' : 'Confirmer'}
            </label>
            <div className="relative">
              <Lock className="absolute left-2.5 top-1/2 -translate-y-1/2 w-2.5 h-2.5 text-slate-600" />
              <input type={showPw[field] ? 'text' : 'password'} value={form[field]}
                onChange={e => setForm(p => ({ ...p, [field]: e.target.value }))}
                className={cn(inputCls, 'pl-7 pr-8')} placeholder="••••••••" />
              <button type="button" onClick={() => setShowPw(p => ({ ...p, [field]: !p[field] }))}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-300 transition-colors">
                {showPw[field] ? <EyeOff className="w-2.5 h-2.5" /> : <Eye className="w-2.5 h-2.5" />}
              </button>
            </div>
            {field === 'next' && form.next.length > 0 && (
              <div className="flex gap-1 mt-1">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className={cn('flex-1 h-0.5 rounded-full transition-all', i < s ? sColors[s] : 'bg-white/8')} />
                ))}
                <span className={cn('text-[9px] font-bold ml-1', s >= 3 ? 'text-emerald-400' : s >= 2 ? 'text-amber-400' : 'text-rose-400')}>
                  {sLabels[s]}
                </span>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mt-2.5 p-2.5 bg-white/[0.02] rounded-lg border border-white/5 space-y-1">
        {[
          { label: '8 caractères minimum', ok: form.next.length >= 8 },
          { label: 'Une majuscule', ok: /[A-Z]/.test(form.next) },
          { label: 'Un chiffre', ok: /[0-9]/.test(form.next) },
        ].map(r => (
          <div key={r.label} className="flex items-center gap-1.5">
            <div className={cn('w-3 h-3 rounded-full flex items-center justify-center', r.ok ? 'bg-emerald-500/15' : 'bg-white/8')}>
              <div className={cn('w-1.5 h-1.5 rounded-full', r.ok ? 'bg-emerald-400' : 'bg-white/20')} />
            </div>
            <span className={cn('text-[10px] font-medium', r.ok ? 'text-emerald-400' : 'text-slate-600')}>{r.label}</span>
          </div>
        ))}
      </div>

      <AnimatePresence>{toast && <Toast msg={toast.msg} type={toast.type} />}</AnimatePresence>

      <button onClick={handleSave} disabled={saving || !form.current || !form.next || !form.confirm}
        className="mt-3 w-full flex items-center justify-center gap-1.5 py-2 bg-primary text-white rounded-lg text-xs font-bold hover:bg-primary/85 transition-all disabled:opacity-50">
        {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Shield className="w-3 h-3" />}
        Changer le mot de passe
      </button>
    </SectionBlock>
  );
}

// ══════════════════════════════════════════════════════════════
//  SECTION: NOTIFICATIONS
// ══════════════════════════════════════════════════════════════
function SectionNotifications({ profile, onSaved }: { profile: UserProfile; onSaved: (p: UserProfile) => void }) {
  const [prefs, setPrefs] = useState({
    notif_audits: profile.notif_audits,
    notif_actions: profile.notif_actions,
    notif_alertes: profile.notif_alertes,
  });
  const [saving, setSaving] = useState(false);
  const { toast, show } = useToast();

  const handleSave = async () => {
    setSaving(true);
    try {
      const { data } = await api.put<UserProfile>('/users/me', prefs);
      onSaved(data); show('Préférences sauvegardées.', 'success');
    } catch { show('Erreur.', 'error'); }
    finally { setSaving(false); }
  };

  const items = [
    { key: 'notif_audits' as const, label: 'Audits complétés', desc: 'Quand un audit est clôturé', Icon: CheckCircle2 },
    { key: 'notif_actions' as const, label: 'Actions en retard', desc: 'Alertes sur les délais', Icon: AlertCircle },
    { key: 'notif_alertes' as const, label: 'Alertes système', desc: 'Notifications automatiques', Icon: BellRing },
  ];

  return (
    <SectionBlock icon={BellRing} title="Notifications">
      <div className="space-y-0">
        {items.map(({ key, label, desc, Icon }) => (
          <div key={key} className="flex items-center justify-between py-2 border-b border-white/[0.04] last:border-0">
            <div className="flex items-center gap-2.5">
              <div className="w-6 h-6 rounded-full bg-white/[0.03] border border-white/6 flex items-center justify-center shrink-0">
                <Icon className="w-2.5 h-2.5 text-slate-600" />
              </div>
              <div>
                <div className="text-[11px] font-bold text-slate-300">{label}</div>
                <div className="text-[9px] text-slate-600">{desc}</div>
              </div>
            </div>
            <Toggle checked={prefs[key]} onChange={() => setPrefs(p => ({ ...p, [key]: !p[key] }))} />
          </div>
        ))}
      </div>
      <AnimatePresence>{toast && <Toast msg={toast.msg} type={toast.type} />}</AnimatePresence>
      <button onClick={handleSave} disabled={saving}
        className="mt-3 w-full flex items-center justify-center gap-1.5 py-2 bg-primary text-white rounded-lg text-xs font-bold hover:bg-primary/85 transition-all disabled:opacity-60">
        {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <ChevronRight className="w-3 h-3" />}
        Enregistrer
      </button>
    </SectionBlock>
  );
}

// ══════════════════════════════════════════════════════════════
//  SECTION: RÉGIONAL
// ══════════════════════════════════════════════════════════════
function SectionRegional({ profile, onSaved }: { profile: UserProfile; onSaved: (p: UserProfile) => void }) {
  const [lang, setLang] = useState(profile.langue || 'fr');
  const [tz, setTz] = useState(profile.timezone || 'Africa/Tunis');
  const [saving, setSaving] = useState(false);
  const { toast, show } = useToast();

  const handleSave = async () => {
    setSaving(true);
    try {
      const { data } = await api.put<UserProfile>('/users/me', { langue: lang, timezone: tz });
      onSaved(data); show('Paramètres sauvegardés.', 'success');
    } catch { show('Erreur.', 'error'); }
    finally { setSaving(false); }
  };

  return (
    <SectionBlock icon={Globe} title="Région & langue">
      <div className="space-y-2.5">
        <div className="space-y-1">
          <label className={labelCls}>Langue</label>
          <select value={lang} onChange={e => setLang(e.target.value)} className={cn(inputCls, 'cursor-pointer')}>
            <option value="fr">🇫🇷 Français</option>
            <option value="en">🇬🇧 English</option>
            <option value="ar">🇸🇦 العربية</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className={labelCls}>Fuseau horaire</label>
          <select value={tz} onChange={e => setTz(e.target.value)} className={cn(inputCls, 'cursor-pointer')}>
            <option value="Africa/Tunis">🌍 Africa/Tunis (UTC+1)</option>
            <option value="Europe/Paris">🇫🇷 Europe/Paris (UTC+1/+2)</option>
            <option value="Europe/London">🇬🇧 Europe/London (UTC+0/+1)</option>
            <option value="UTC">🌐 UTC (UTC+0)</option>
            <option value="America/New_York">🇺🇸 America/New_York (UTC-5/-4)</option>
          </select>
        </div>
        <div className="p-2.5 bg-white/[0.02] rounded-lg border border-white/5">
          <p className={cn(labelCls, 'mb-1')}>Heure locale</p>
          <p className="text-[11px] font-bold text-slate-300">
            {new Date().toLocaleString('fr-FR', { timeZone: tz, dateStyle: 'full', timeStyle: 'short' })}
          </p>
        </div>
      </div>
      <AnimatePresence>{toast && <Toast msg={toast.msg} type={toast.type} />}</AnimatePresence>
      <button onClick={handleSave} disabled={saving}
        className="mt-3 w-full flex items-center justify-center gap-1.5 py-2 bg-primary text-white rounded-lg text-xs font-bold hover:bg-primary/85 transition-all disabled:opacity-60">
        {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <ChevronRight className="w-3 h-3" />}
        Enregistrer
      </button>
    </SectionBlock>
  );
}

// ══════════════════════════════════════════════════════════════
//  PROFIL PANEL — export principal
// ══════════════════════════════════════════════════════════════
export const ProfilPanel: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { user, logout } = useAuthStore();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [activeSection, setActiveSection] = useState<'profil' | 'securite' | 'notifs' | 'regional'>('profil');
  const panelRef = useRef<HTMLDivElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<UserProfile>('/users/me');
      setProfile(data);
    } catch {
      if (user) setProfile({
        id: (user as any).id || 0,
        name: user.name || '', email: user.email || '', role: user.role || '',
        is_active: true, photo_url: null,
        created_at: new Date().toISOString(), last_login: null,
        must_change_password: false, xp: 0, level: 1, streak: 0, badges: [],
        notif_audits: true, notif_actions: true, notif_alertes: true,
        langue: 'fr', timezone: 'Africa/Tunis',
      });
    } finally { setLoading(false); }
  }, [user]);

  useEffect(() => { if (open) fetchProfile(); }, [open, fetchProfile]);

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open, onClose]);

  const handlePhotoUpload = async (file: File) => {
    if (!profile) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('photo', file);
      const { data } = await api.post<{ photoUrl: string }>('/users/me/photo', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setProfile(prev => prev ? { ...prev, photo_url: data.photoUrl } : prev);
    } catch { /* silent */ }
    finally { setUploading(false); }
  };

  const photoSrc = profile?.photo_url ? getPhotoSrc(profile.photo_url) : null;
  const initials = getInitials(profile?.name || user?.name || '');

  const ACTIONS = [
    { id: 'profil'    as const, Icon: User,     title: 'Profil'         },
    { id: 'securite'  as const, Icon: Lock,     title: 'Sécurité'       },
    { id: 'notifs'    as const, Icon: BellRing, title: 'Notifications'  },
    { id: 'regional'  as const, Icon: Globe,    title: 'Régional'       },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={panelRef}
          initial={{ opacity: 0, scale: 0.96, y: -8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: -8 }}
          transition={{ type: 'spring', damping: 30, stiffness: 380 }}
          className="absolute right-0 top-14 w-[320px] bg-slate-900 border border-white/[0.06] rounded-2xl shadow-2xl shadow-black/40 overflow-hidden z-50"
        >
          {/* ── Close ── */}
          <div className="flex justify-end px-3 pt-3">
            <button onClick={onClose}
              className="w-6 h-6 rounded-full bg-white/[0.04] border border-white/[0.06] flex items-center justify-center text-slate-500 hover:text-slate-300 hover:bg-white/[0.08] transition-all">
              <X className="w-3 h-3" />
            </button>
          </div>

          {/* ── Avatar centré compact ── */}
          <div className="flex flex-col items-center px-4 pt-1 pb-3">
            <div className="relative w-[72px] h-[72px] mb-2.5">
              {loading
                ? <div className="w-full h-full rounded-full bg-white/5 animate-pulse" />
                : (
                  <div className="w-full h-full rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white text-xl font-black border-[2.5px] border-white/10 overflow-hidden">
                    {photoSrc
                      ? <img src={photoSrc} alt="profil" className="w-full h-full object-cover" />
                      : initials}
                  </div>
                )}
              {/* Caméra */}
              <button onClick={() => photoInputRef.current?.click()} disabled={uploading}
                className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-slate-900 border border-white/10 flex items-center justify-center text-slate-500 hover:text-slate-200 transition-all disabled:opacity-60">
                {uploading ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Camera className="w-2.5 h-2.5" />}
              </button>
              <input ref={photoInputRef} type="file" accept="image/*" className="hidden"
                onChange={e => { const f = e.target.files?.[0]; if (f) handlePhotoUpload(f); }} />
              {/* Online dot */}
              <span className="absolute bottom-0 left-0 w-3 h-3 bg-emerald-400 rounded-full border-2 border-slate-900" />
            </div>

            <div className="text-[13px] font-black text-slate-100 tracking-tight text-center leading-tight">
              {profile?.name || user?.name || '...'}
            </div>
            <div className="text-[10px] text-slate-600 mt-0.5 text-center">
              {profile?.role || user?.role}
              {profile?.is_active !== false && (
                <span className="ml-1.5 text-[9px] font-bold text-emerald-500">● Actif</span>
              )}
            </div>

            {/* XP pill compact */}
            <div className="flex items-center gap-1 mt-1.5 px-2.5 py-0.5 bg-amber-500/8 border border-amber-500/15 rounded-full">
              <Zap className="w-2.5 h-2.5 text-amber-500" />
              <span className="text-[9px] font-black text-amber-500">
                Niv. {profile?.level ?? 1} · {profile?.xp ?? 0} XP
              </span>
            </div>
          </div>

          {/* ── Rangée icônes actions ── */}
          <div className="flex items-center justify-center gap-1.5 px-4 pb-3 border-b border-white/[0.05]">
            {ACTIONS.map(({ id, Icon, title }) => (
              <button key={id} onClick={() => setActiveSection(id)} title={title}
                className={cn(
                  'w-8 h-8 rounded-full border flex items-center justify-center transition-all',
                  activeSection === id
                    ? 'bg-primary/12 border-primary/35 text-primary'
                    : 'bg-white/[0.03] border-white/[0.07] text-slate-600 hover:bg-primary/8 hover:border-primary/20 hover:text-primary/80',
                )}>
                <Icon className="w-3 h-3" />
              </button>
            ))}
            <button title="Historique"
              className="w-8 h-8 rounded-full bg-white/[0.03] border border-white/[0.07] flex items-center justify-center text-slate-600 hover:bg-white/[0.06] hover:text-slate-400 transition-all">
              <Clock className="w-3 h-3" />
            </button>
          </div>

          {/* ── Contenu section active ── */}
          <div className="max-h-[260px] overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center py-8 gap-2 text-slate-500">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                <span className="text-xs">Chargement...</span>
              </div>
            ) : profile ? (
              <AnimatePresence mode="wait">
                <motion.div key={activeSection}
                  initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.12 }}>
                  {activeSection === 'profil'   && <SectionProfil profile={profile} onSaved={setProfile} />}
                  {activeSection === 'securite' && <SectionSecurite profile={profile} />}
                  {activeSection === 'notifs'   && <SectionNotifications profile={profile} onSaved={setProfile} />}
                  {activeSection === 'regional' && <SectionRegional profile={profile} onSaved={setProfile} />}
                </motion.div>
              </AnimatePresence>
            ) : (
              <div className="text-center py-6 text-xs text-slate-600">Impossible de charger le profil.</div>
            )}
          </div>

          {/* ── Footer ── */}
          <div className="flex items-center justify-between px-3.5 py-2 border-t border-white/[0.05] bg-white/[0.01]">
            <button onClick={() => { logout(); onClose(); }}
              className="flex items-center gap-1.5 text-[10px] font-bold text-rose-400 hover:text-rose-300 transition-all">
              <LogOut className="w-3 h-3" />
              Déconnexion
            </button>
            <div className="flex items-center gap-1">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span className="text-[9px] font-bold text-slate-600">Session active</span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

// ══════════════════════════════════════════════════════════════
//  PHOTO BUTTON — Topbar
// ══════════════════════════════════════════════════════════════
export const ProfilPhotoButton: React.FC<{ onClick: () => void }> = ({ onClick }) => {
  const { user } = useAuthStore();
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [name, setName] = useState('');

  useEffect(() => {
    api.get<UserProfile>('/users/me')
      .then(r => { setPhotoUrl(r.data.photo_url); setName(r.data.name); })
      .catch(() => { setName(user?.name || ''); });
  }, [user]);

  const photoSrc = getPhotoSrc(photoUrl);
  const initials = getInitials(name || user?.name || '');

  return (
    <button onClick={onClick}
      className="relative w-10 h-10 rounded-full overflow-hidden flex items-center justify-center text-white text-sm font-black bg-gradient-to-br from-primary to-accent border-[2.5px] border-primary/35 hover:border-primary/70 hover:scale-105 transition-all shadow-lg shadow-primary/20">
      {photoSrc
        ? <img src={photoSrc} alt="profil" className="w-full h-full object-cover" />
        : initials}
      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-dark-surface" />
    </button>
  );
};

