// src/pages/admin/AdminUsers.tsx
import React, { useEffect, useState } from 'react';
import {
  Edit2, Trash2, Key, PauseCircle, PlayCircle,
  Loader2, X, Info, Users, Plus, Search, CheckCircle2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { usersApi, User } from '../../api';
import { cn } from '../../lib/utils';
import axios from 'axios';

// ── Helpers ───────────────────────────────────────────────────
const ROLE_STYLE: Record<string, string> = {
  MANAGER:     'bg-violet-50 dark:bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-100 dark:border-violet-500/20',
  AUDITEUR:    'bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-100 dark:border-sky-500/20',
  SUPERVISEUR: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-100 dark:border-amber-500/20',
  ADMIN:       'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-100 dark:border-rose-500/20',
};

const AVATAR_COLORS = [
  'from-violet-500 to-purple-600',
  'from-sky-500 to-blue-600',
  'from-amber-500 to-orange-500',
  'from-emerald-500 to-teal-600',
  'from-rose-500 to-pink-600',
];

const RoleBadge: React.FC<{ role: string }> = ({ role }) => (
  <span className={cn('inline-flex px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-widest', ROLE_STYLE[role] ?? 'bg-slate-100 dark:bg-white/5 text-slate-500')}>
    {role}
  </span>
);

const Avatar: React.FC<{ name: string; index: number; size?: string }> = ({ name, index, size = 'w-9 h-9' }) => {
  const initials = name.trim().split(' ').map(w => w[0] ?? '').join('').slice(0, 2).toUpperCase();
  return (
    <div className={cn('rounded-full flex items-center justify-center text-[11px] font-black text-white shrink-0 bg-gradient-to-br', size, AVATAR_COLORS[index % AVATAR_COLORS.length])}>
      {initials}
    </div>
  );
};

const formatDate = (dateStr?: string) => {
  if (!dateStr) return 'Jamais';
  return new Date(dateStr).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

// ── Input / Select commun ─────────────────────────────────────
const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="space-y-1.5">
    <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">{label}</label>
    {children}
  </div>
);

const inputCls = 'w-full px-4 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-[13px] text-slate-800 dark:text-slate-200 outline-none focus:border-primary dark:focus:border-primary transition-colors';
const selectCls = inputCls;

// ── Modal shell ───────────────────────────────────────────────
const Modal: React.FC<{ title: string; subtitle?: string; onClose: () => void; children: React.ReactNode }> = ({ title, subtitle, onClose, children }) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="fixed inset-0 bg-black/60 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4"
    onClick={e => { if (e.target === e.currentTarget) onClose(); }}
  >
    <motion.div
      initial={{ opacity: 0, scale: 0.96, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: 12 }}
      transition={{ duration: 0.18 }}
      className="w-full max-w-md bg-white dark:bg-[#111318] rounded-2xl border border-slate-100 dark:border-white/10 shadow-2xl overflow-hidden"
    >
      <div className="px-6 py-5 border-b border-slate-50 dark:border-white/[0.05] flex items-center justify-between">
        <div>
          <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">{title}</h2>
          {subtitle && <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-all">
          <X className="w-4 h-4" />
        </button>
      </div>
      {children}
    </motion.div>
  </motion.div>
);

// ══════════════════════════════════════════════════════════════
// PAGE PRINCIPALE
// ══════════════════════════════════════════════════════════════
export const AdminUsers: React.FC = () => {
  const [users,   setUsers]   = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [search,  setSearch]  = useState('');
  const [filterRole, setFilterRole] = useState('ALL');

  // Toast
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'warning' } | null>(null);
  const showToast = (msg: string, type: 'success' | 'warning' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 5000);
  };

  // Modals
  const [isAddOpen,    setIsAddOpen]    = useState(false);
  const [editUser,     setEditUser]     = useState<User | null>(null);
  const [detailUser,   setDetailUser]   = useState<User | null>(null);
  const [resetUser,    setResetUser]    = useState<{ name: string; password: string } | null>(null);

  // Forms
  const [newUser,  setNewUser]  = useState({ name: '', email: '', role: 'AUDITEUR' });
  const [editForm, setEditForm] = useState({ name: '', role: '' });
  const [adding,   setAdding]   = useState(false);
  const [saving,   setSaving]   = useState(false);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setUsers(await usersApi.getAll());
    } catch {
      setError('Impossible de charger les utilisateurs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  // ── Actions ───────────────────────────────────────────────
  const handleToggleActive = async (user: User) => {
    if (!confirm(`${user.is_active ? 'Désactiver' : 'Activer'} le compte de ${user.name} ?`)) return;
    try {
      await usersApi.update(user.id, { is_active: !user.is_active });
      await fetchUsers();
      showToast(`Compte ${user.is_active ? 'désactivé' : 'activé'} — ${user.name}`);
    } catch { showToast('Erreur lors de la mise à jour.', 'warning'); }
  };

  const handleResetPassword = async (user: User) => {
    if (!confirm(`Réinitialiser le mot de passe de ${user.name} ?`)) return;
    try {
      const result = await usersApi.resetPassword(user.id);
      setResetUser({ name: user.name, password: result.temporaryPassword });
    } catch { showToast('Erreur lors de la réinitialisation.', 'warning'); }
  };

  const handleDelete = async (user: User) => {
    if (!confirm(`Supprimer définitivement le compte de ${user.name} ?`)) return;
    const token = localStorage.getItem('accessToken');
    try {
      await axios.delete(`/api/users/${user.id}`, { headers: { Authorization: `Bearer ${token}` } });
      await fetchUsers();
      showToast(`Compte supprimé — ${user.name}`);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Erreur lors de la suppression.', 'warning');
    }
  };

  const handleAddUser = async () => {
    if (!newUser.name.trim() || !newUser.email.trim()) return;
    const token = localStorage.getItem('accessToken');
    setAdding(true);
    try {
      const response = await axios.post('/api/users/add', newUser, { headers: { Authorization: `Bearer ${token}` } });
      setIsAddOpen(false);
      setNewUser({ name: '', email: '', role: 'AUDITEUR' });
      await fetchUsers();
      showToast(`Utilisateur créé — mot de passe : ${response.data.temporaryPassword}`);
    } catch (err: any) {
      showToast(err.response?.data?.message || "Erreur lors de l'ajout.", 'warning');
    } finally { setAdding(false); }
  };

  const handleSaveEdit = async () => {
    if (!editUser) return;
    setSaving(true);
    try {
      await usersApi.update(editUser.id, { name: editForm.name, role: editForm.role as any });
      await fetchUsers();
      setEditUser(null);
      showToast(`Modifications enregistrées — ${editForm.name}`);
    } catch { showToast('Erreur lors de la modification.', 'warning'); }
    finally { setSaving(false); }
  };

  // ── Filtrage ──────────────────────────────────────────────
  const filtered = users.filter(u =>
    (filterRole === 'ALL' || u.role === filterRole) &&
    (u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase()))
  );

  const roles = ['ALL', 'AUDITEUR', 'MANAGER', 'SUPERVISEUR', 'ADMIN'];
  const roleCounts = roles.reduce((acc, r) => {
    acc[r] = r === 'ALL' ? users.length : users.filter(u => u.role === r).length;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="space-y-6">

      {/* ── Toast ── */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
            className={cn('flex items-center gap-3 p-4 rounded-2xl border text-sm font-medium',
              toast.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-700 dark:text-amber-300'
            )}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Toast MDP reset ── */}
      <AnimatePresence>
        {resetUser && (
          <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="flex items-start justify-between gap-4 p-4 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-2xl"
          >
            <div>
              <p className="text-sm font-bold text-amber-800 dark:text-amber-300 mb-1">🔑 MDP réinitialisé pour {resetUser.name}</p>
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Mot de passe temporaire :
                <code className="ml-2 px-2 py-0.5 bg-white dark:bg-black/20 border border-amber-200 dark:border-amber-500/30 rounded-lg font-mono font-bold text-amber-800 dark:text-amber-200">
                  {resetUser.password}
                </code>
              </p>
            </div>
            <button onClick={() => setResetUser(null)} className="text-amber-400 hover:text-amber-600 text-lg font-bold shrink-0">×</button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Header ── */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
        className="flex items-start justify-between gap-4 flex-wrap"
      >
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-9 h-9 rounded-xl bg-violet-50 dark:bg-violet-500/10 flex items-center justify-center">
              <Users className="w-4 h-4 text-violet-500" />
            </div>
            <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              Utilisateurs <span className="text-primary">enregistrés</span>
            </h1>
          </div>
          <p className="text-[13px] text-slate-400 dark:text-slate-500 font-medium ml-12">
            {users.length} compte{users.length > 1 ? 's' : ''} au total
          </p>
        </div>
        <button
          onClick={() => setIsAddOpen(true)}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-2xl text-sm font-bold hover:bg-primary/90 transition-all shadow-lg shadow-primary/20"
        >
          <Plus className="w-4 h-4" /> Ajouter utilisateur
        </button>
      </motion.div>

      {/* ── Filtres + Search ── */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text" placeholder="Rechercher..." value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-[13px] text-slate-800 dark:text-slate-200 placeholder-slate-400 outline-none focus:border-primary transition-colors"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-white dark:bg-white/5 border border-slate-100 dark:border-white/10 rounded-xl">
          {roles.map(r => (
            <button key={r}
              onClick={() => setFilterRole(r)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1.5',
                filterRole === r
                  ? r === 'ALL' ? 'bg-slate-800 dark:bg-white text-white dark:text-slate-900'
                    : ROLE_STYLE[r]?.split(' ').slice(0, 2).join(' ')
                  : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
              )}
            >
              {r === 'ALL' ? 'Tous' : r}
              <span className="font-mono text-[10px] px-1 bg-black/5 dark:bg-white/10 rounded">{roleCounts[r]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── Erreur / Loading ── */}
      {loading && (
        <div className="flex items-center justify-center py-16 gap-3">
          {[0, 150, 300].map(d => (
            <div key={d} className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: `${d}ms` }} />
          ))}
        </div>
      )}
      {error && <div className="p-4 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 rounded-2xl text-rose-600 dark:text-rose-400 text-sm">{error}</div>}

      {/* ── Table ── */}
      {!loading && !error && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          className="bg-white dark:bg-[#111318] border border-slate-100 dark:border-white/[0.06] rounded-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="grid grid-cols-12 gap-4 px-6 py-3 bg-slate-50 dark:bg-white/[0.02] border-b border-slate-100 dark:border-white/5">
            {['Utilisateur', 'Email', 'Rôle', 'Statut', 'Création', 'Dernière connexion', 'Actions'].map((h, i) => (
              <span key={i} className={cn('text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500',
                i === 0 ? 'col-span-2' : i === 1 ? 'col-span-3' : i === 2 ? 'col-span-1' :
                i === 3 ? 'col-span-1' : i === 4 ? 'col-span-1' : i === 5 ? 'col-span-2' : 'col-span-2'
              )}>{h}</span>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="py-16 text-center">
              <Users className="w-10 h-10 text-slate-200 dark:text-slate-700 mx-auto mb-3" />
              <p className="text-[13px] text-slate-400">Aucun utilisateur trouvé.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-50 dark:divide-white/[0.04]">
              {filtered.map((user, idx) => (
                <motion.div key={user.id}
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: idx * 0.04 }}
                  className="grid grid-cols-12 gap-4 px-6 py-4 items-center hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors"
                >
                  {/* Utilisateur */}
                  <div className="col-span-2 flex items-center gap-2.5">
                    <Avatar name={user.name} index={idx} />
                    <span className="text-[13px] font-bold text-slate-900 dark:text-white truncate">{user.name}</span>
                  </div>

                  {/* Email */}
                  <div className="col-span-3">
                    <span className="text-[12px] font-mono text-slate-500 dark:text-slate-400 truncate block">{user.email}</span>
                  </div>

                  {/* Rôle */}
                  <div className="col-span-1"><RoleBadge role={user.role} /></div>

                  {/* Statut */}
                  <div className="col-span-1">
                    <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-widest',
                      user.is_active
                        ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-500/20'
                        : 'bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/10'
                    )}>
                      <span className={cn('w-1 h-1 rounded-full', user.is_active ? 'bg-emerald-500' : 'bg-slate-400')} />
                      {user.is_active ? 'Actif' : 'Inactif'}
                    </span>
                  </div>

                  {/* Création */}
                  <div className="col-span-1">
                    <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">{formatDate(user.created_at)}</span>
                  </div>

                  {/* Dernière connexion */}
                  <div className="col-span-2">
                    <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                      {user.last_login ? formatDate(user.last_login) : '—'}
                    </span>
                  </div>

                  {/* Actions */}
                  <div className="col-span-2 flex items-center gap-1 justify-end">
                    {/* Modifier */}
                    <button onClick={() => { setEditUser(user); setEditForm({ name: user.name, role: user.role }); }}
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-violet-50 dark:hover:bg-violet-500/10 hover:text-violet-600 dark:hover:text-violet-400 transition-all" title="Modifier">
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {/* Reset MDP */}
                    <button onClick={() => handleResetPassword(user)}
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-amber-50 dark:hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400 transition-all" title="Réinitialiser MDP">
                      <Key className="w-3.5 h-3.5" />
                    </button>
                    {/* Toggle actif */}
                    <button onClick={() => handleToggleActive(user)}
                      className={cn('w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 transition-all',
                        user.is_active ? 'hover:bg-amber-50 dark:hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400' : 'hover:bg-emerald-50 dark:hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400'
                      )} title={user.is_active ? 'Désactiver' : 'Activer'}>
                      {user.is_active ? <PauseCircle className="w-3.5 h-3.5" /> : <PlayCircle className="w-3.5 h-3.5" />}
                    </button>
                    {/* Détails */}
                    <button onClick={() => setDetailUser(user)}
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-600 dark:hover:text-slate-300 transition-all" title="Détails">
                      <Info className="w-3.5 h-3.5" />
                    </button>
                    {/* Supprimer */}
                    <button onClick={() => handleDelete(user)}
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 transition-all" title="Supprimer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      )}

      {/* ══ MODALS ══════════════════════════════════════════════ */}
      <AnimatePresence>

        {/* ── Ajouter ── */}
        {isAddOpen && (
          <Modal title="Ajouter un utilisateur" subtitle="Un email avec les identifiants sera envoyé automatiquement" onClose={() => setIsAddOpen(false)}>
            <div className="p-6 space-y-4">
              <Field label="Nom complet">
                <input type="text" placeholder="Jean Dupont" value={newUser.name}
                  onChange={e => setNewUser({ ...newUser, name: e.target.value })}
                  className={inputCls} />
              </Field>
              <Field label="Email">
                <input type="email" placeholder="jean@entreprise.com" value={newUser.email}
                  onChange={e => setNewUser({ ...newUser, email: e.target.value })}
                  className={inputCls} />
              </Field>
              <Field label="Rôle">
                <select value={newUser.role} onChange={e => setNewUser({ ...newUser, role: e.target.value })} className={selectCls}>
                  <option value="AUDITEUR">Auditeur</option>
                  <option value="MANAGER">Manager</option>
                  <option value="SUPERVISEUR">Superviseur</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </Field>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setIsAddOpen(false)}
                  className="flex-1 py-2.5 border border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 rounded-xl text-[13px] font-bold hover:bg-slate-50 dark:hover:bg-white/5 transition-all">
                  Annuler
                </button>
                <button onClick={handleAddUser} disabled={adding}
                  className="flex-1 py-2.5 bg-primary text-white rounded-xl text-[13px] font-bold hover:bg-primary/90 transition-all disabled:opacity-60 flex items-center justify-center gap-2">
                  {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  Créer et envoyer
                </button>
              </div>
            </div>
          </Modal>
        )}

        {/* ── Modifier ── */}
        {editUser && (
          <Modal title="Modifier l'utilisateur" subtitle={editUser.email} onClose={() => setEditUser(null)}>
            <div className="p-6 space-y-4">
              <Field label="Nom complet">
                <input type="text" value={editForm.name}
                  onChange={e => setEditForm({ ...editForm, name: e.target.value })}
                  className={inputCls} />
              </Field>
              <Field label="Rôle">
                <select value={editForm.role} onChange={e => setEditForm({ ...editForm, role: e.target.value })} className={selectCls}>
                  <option value="AUDITEUR">Auditeur</option>
                  <option value="MANAGER">Manager</option>
                  <option value="SUPERVISEUR">Superviseur</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </Field>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setEditUser(null)}
                  className="flex-1 py-2.5 border border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 rounded-xl text-[13px] font-bold hover:bg-slate-50 dark:hover:bg-white/5 transition-all">
                  Annuler
                </button>
                <button onClick={handleSaveEdit} disabled={saving}
                  className="flex-1 py-2.5 bg-primary text-white rounded-xl text-[13px] font-bold hover:bg-primary/90 transition-all disabled:opacity-60 flex items-center justify-center gap-2">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  Enregistrer
                </button>
              </div>
            </div>
          </Modal>
        )}

        {/* ── Détails ── */}
        {detailUser && (
          <Modal title={detailUser.name} subtitle={detailUser.email} onClose={() => setDetailUser(null)}>
            <div className="p-6">
              <div className="flex items-center gap-4 mb-6 p-4 bg-slate-50 dark:bg-white/5 rounded-xl">
                <Avatar name={detailUser.name} index={0} size="w-12 h-12 text-sm" />
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">{detailUser.name}</div>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5">{detailUser.email}</div>
                </div>
              </div>
              <div className="space-y-1">
                {[
                  { label: 'Rôle',                value: <RoleBadge role={detailUser.role} /> },
                  { label: 'Statut',              value: detailUser.is_active ? '✅ Actif' : '⛔ Inactif' },
                  { label: 'Créé le',             value: formatDate(detailUser.created_at) },
                  { label: 'Dernière connexion',  value: detailUser.last_login ? formatDate(detailUser.last_login) : 'Jamais' },
                  { label: 'MDP à changer',       value: detailUser.must_change_password ? 'Oui' : 'Non' },
                ].map(row => (
                  <div key={row.label} className="flex items-center justify-between py-3 border-b border-slate-50 dark:border-white/[0.04] last:border-0">
                    <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">{row.label}</span>
                    <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">{row.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
};



