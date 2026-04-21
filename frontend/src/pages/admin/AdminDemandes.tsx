// src/pages/admin/AdminDemandes.tsx
import React, { useEffect, useState } from 'react';
import { Check, X, Eye, Mail, Loader2, X as Close, Inbox, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { registrationApi, RegistrationRequest } from '../../api';
import { cn } from '../../lib/utils';

// ── Role Badge ────────────────────────────────────────────────
const ROLE_STYLE: Record<string, string> = {
  MANAGER:     'bg-violet-50 dark:bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-100 dark:border-violet-500/20',
  AUDITEUR:    'bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-100 dark:border-sky-500/20',
  SUPERVISEUR: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-100 dark:border-amber-500/20',
  ADMIN:       'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-100 dark:border-rose-500/20',
};

const RoleBadge: React.FC<{ role: string }> = ({ role }) => (
  <span className={cn(
    'inline-flex px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-widest',
    ROLE_STYLE[role] ?? 'bg-slate-100 dark:bg-white/5 text-slate-500'
  )}>
    {role}
  </span>
);

// ── Status Badge ──────────────────────────────────────────────
const STATUS_STYLE: Record<string, string> = {
  PENDING:  'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-100 dark:border-amber-500/20',
  ACCEPTED: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-500/20',
  REFUSED:  'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-100 dark:border-rose-500/20',
};
const STATUS_LABEL: Record<string, string> = {
  PENDING: 'En attente', ACCEPTED: 'Accepté', REFUSED: 'Refusé',
};

const StatusBadge: React.FC<{ status: string }> = ({ status }) => (
  <span className={cn(
    'inline-flex px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-widest',
    STATUS_STYLE[status] ?? 'bg-slate-100 dark:bg-white/5 text-slate-500'
  )}>
    {STATUS_LABEL[status] ?? status}
  </span>
);

// ── Initials Avatar ───────────────────────────────────────────
const AVATAR_COLORS = [
  'from-violet-500 to-purple-600',
  'from-sky-500 to-blue-600',
  'from-amber-500 to-orange-500',
  'from-emerald-500 to-teal-600',
  'from-rose-500 to-pink-600',
];
const Avatar: React.FC<{ name: string; index: number }> = ({ name, index }) => {
  const initials = name.trim().split(' ').map(w => w[0] ?? '').join('').slice(0, 2).toUpperCase();
  return (
    <div className={cn(
      'w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-black text-white shrink-0 bg-gradient-to-br',
      AVATAR_COLORS[index % AVATAR_COLORS.length]
    )}>
      {initials}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// PAGE PRINCIPALE
// ══════════════════════════════════════════════════════════════
export const AdminDemandes: React.FC = () => {
  const [demandes,     setDemandes]     = useState<RegistrationRequest[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState('');
  const [search,       setSearch]       = useState('');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'PENDING' | 'ACCEPTED' | 'REFUSED'>('ALL');
  const [tempPassword, setTempPassword] = useState<{ name: string; password: string } | null>(null);
  const [detailItem,   setDetailItem]   = useState<any | null>(null);
  const [resending,    setResending]    = useState<number | null>(null);

  const fetchDemandes = async () => {
    try {
      setLoading(true);
      const [pending, accepted, refused] = await Promise.all([
        registrationApi.getAll('PENDING'),
        registrationApi.getAll('ACCEPTED'),
        registrationApi.getAll('REFUSED'),
      ]);
      setDemandes([...pending, ...accepted, ...refused]);
    } catch {
      setError('Impossible de charger les demandes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDemandes(); }, []);

  const handleAccept = async (id: number, name: string) => {
    if (!confirm(`Accepter la demande de ${name} ?`)) return;
    try {
      const result = await registrationApi.accept(id);
      setTempPassword({ name, password: result.temporaryPassword });
      await fetchDemandes();
    } catch (err: any) {
      alert(err.response?.data?.message || "Erreur lors de l'acceptation.");
    }
  };

  const handleRefuse = async (id: number, name: string) => {
    if (!confirm(`Refuser la demande de ${name} ?`)) return;
    try {
      await registrationApi.refuse(id);
      await fetchDemandes();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Erreur lors du refus.');
    }
  };

  const handleResendEmail = async (item: any) => {
    if (!confirm(`Renvoyer l'email à ${item.email} ?`)) return;
    setResending(item.id);
    try {
      if (item.status === 'ACCEPTED') await registrationApi.resendWelcome(item.id);
      else await registrationApi.resendRefusal(item.id);
      alert(`📧 Email renvoyé à ${item.email}`);
    } catch {
      alert("Erreur lors de l'envoi de l'email.");
    } finally {
      setResending(null);
    }
  };

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });

  // Stats
  const nbPending  = demandes.filter(d => d.status === 'PENDING').length;
  const nbAccepted = demandes.filter(d => d.status === 'ACCEPTED').length;
  const nbRefused  = demandes.filter(d => d.status === 'REFUSED').length;

  // Tableau filtré
  const tableData = demandes
    .map(d => ({
      id:      d.id,
      name:    `${d.first_name} ${d.last_name}`,
      email:   d.email,
      role:    d.requested_role,
      date:    formatDate(d.created_at),
      message: d.justification || '—',
      status:  d.status,
      raw:     d,
    }))
    .filter(d =>
      (filterStatus === 'ALL' || d.status === filterStatus) &&
      (
        d.name.toLowerCase().includes(search.toLowerCase()) ||
        d.email.toLowerCase().includes(search.toLowerCase())
      )
    );

  const FILTERS: { key: typeof filterStatus; label: string; count: number; color: string }[] = [
    { key: 'ALL',      label: 'Toutes',      count: demandes.length, color: 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300' },
    { key: 'PENDING',  label: 'En attente',  count: nbPending,       color: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300' },
    { key: 'ACCEPTED', label: 'Acceptées',   count: nbAccepted,      color: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' },
    { key: 'REFUSED',  label: 'Refusées',    count: nbRefused,       color: 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300' },
  ];

  return (
    <div className="space-y-6">

      {/* ── Toast mot de passe temporaire ── */}
      <AnimatePresence>
        {tempPassword && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="flex items-start justify-between gap-4 p-4 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 rounded-2xl"
          >
            <div>
              <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300 mb-1">
                ✅ Compte créé pour {tempPassword.name}
              </p>
              <p className="text-xs text-emerald-700 dark:text-emerald-400">
                Mot de passe temporaire :
                <code className="ml-2 px-2 py-0.5 bg-white dark:bg-black/20 border border-emerald-200 dark:border-emerald-500/30 rounded-lg font-mono font-bold text-emerald-800 dark:text-emerald-200">
                  {tempPassword.password}
                </code>
              </p>
            </div>
            <button onClick={() => setTempPassword(null)} className="text-emerald-400 hover:text-emerald-600 text-lg font-bold shrink-0">×</button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Header ── */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-start justify-between gap-4 flex-wrap"
      >
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/10 flex items-center justify-center">
              <Inbox className="w-4 h-4 text-sky-500" />
            </div>
            <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              Demandes <span className="text-primary">reçues</span>
            </h1>
          </div>
          <p className="text-[13px] text-slate-400 dark:text-slate-500 font-medium ml-12">
            Gérez les demandes de création de comptes
          </p>
        </div>

        {/* Compteurs rapides */}
        <div className="flex items-center gap-2">
          {nbPending > 0 && (
            <span className="px-3 py-1.5 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-100 dark:border-amber-500/20 rounded-xl text-[11px] font-black uppercase tracking-widest animate-pulse">
              {nbPending} en attente
            </span>
          )}
          <span className="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-500/20 rounded-xl text-[11px] font-black uppercase tracking-widest">
            {nbAccepted} acceptées
          </span>
        </div>
      </motion.div>

      {/* ── Filtres + Recherche ── */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="flex items-center gap-3 flex-wrap"
      >
        {/* Search */}
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Rechercher..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-[13px] text-slate-800 dark:text-slate-200 placeholder-slate-400 outline-none focus:border-primary dark:focus:border-primary transition-colors"
          />
        </div>

        {/* Filter pills */}
        <div className="flex items-center gap-1.5 p-1 bg-white dark:bg-white/5 border border-slate-100 dark:border-white/10 rounded-xl">
          {FILTERS.map(f => (
            <button
              key={f.key}
              onClick={() => setFilterStatus(f.key)}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all',
                filterStatus === f.key
                  ? f.color
                  : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
              )}
            >
              {f.label}
              <span className="font-mono text-[10px] px-1 bg-black/5 dark:bg-white/10 rounded">
                {f.count}
              </span>
            </button>
          ))}
        </div>
      </motion.div>

      {/* ── États loading/error ── */}
      {loading && (
        <div className="flex items-center justify-center py-16 gap-3">
          <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '0ms' }} />
          <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '150ms' }} />
          <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      )}
      {error && (
        <div className="p-4 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 rounded-2xl text-rose-600 dark:text-rose-400 text-sm font-medium">
          {error}
        </div>
      )}

      {/* ── Table ── */}
      {!loading && !error && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="bg-white dark:bg-[#111318] border border-slate-100 dark:border-white/[0.06] rounded-2xl overflow-hidden"
        >
          {/* Table header */}
          <div className="grid grid-cols-12 gap-4 px-6 py-3 bg-slate-50 dark:bg-white/[0.02] border-b border-slate-100 dark:border-white/5">
            {['Demandeur', 'Email', 'Rôle', 'Date', 'Message', 'Statut', 'Actions'].map((h, i) => (
              <span key={i} className={cn(
                'text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500',
                i === 0 ? 'col-span-2' :
                i === 1 ? 'col-span-3' :
                i === 2 ? 'col-span-1' :
                i === 3 ? 'col-span-1' :
                i === 4 ? 'col-span-2' :
                i === 5 ? 'col-span-1' : 'col-span-2'
              )}>
                {h}
              </span>
            ))}
          </div>

          {/* Rows */}
          {tableData.length === 0 ? (
            <div className="py-16 text-center">
              <Inbox className="w-10 h-10 text-slate-200 dark:text-slate-700 mx-auto mb-3" />
              <p className="text-[13px] text-slate-400">Aucune demande trouvée.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-50 dark:divide-white/[0.04]">
              <AnimatePresence>
                {tableData.map((item, idx) => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: idx * 0.04 }}
                    className={cn(
                      'grid grid-cols-12 gap-4 px-6 py-4 items-center transition-colors',
                      'hover:bg-slate-50 dark:hover:bg-white/[0.02]',
                      item.status === 'PENDING' && 'border-l-2 border-l-amber-400'
                    )}
                  >
                    {/* Demandeur */}
                    <div className="col-span-2 flex items-center gap-2.5">
                      <Avatar name={item.name} index={idx} />
                      <span className="text-[13px] font-bold text-slate-900 dark:text-white truncate">
                        {item.name}
                      </span>
                    </div>

                    {/* Email */}
                    <div className="col-span-3">
                      <span className="text-[12px] font-mono text-slate-500 dark:text-slate-400 truncate block">
                        {item.email}
                      </span>
                    </div>

                    {/* Rôle */}
                    <div className="col-span-1">
                      <RoleBadge role={item.role} />
                    </div>

                    {/* Date */}
                    <div className="col-span-1">
                      <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                        {item.date}
                      </span>
                    </div>

                    {/* Message */}
                    <div className="col-span-2">
                      <span className="text-[12px] text-slate-400 dark:text-slate-500 italic truncate block">
                        {item.message}
                      </span>
                    </div>

                    {/* Statut */}
                    <div className="col-span-1">
                      <StatusBadge status={item.status} />
                    </div>

                    {/* Actions */}
                    <div className="col-span-2 flex items-center gap-1.5 justify-end">
                      {item.status === 'PENDING' ? (
                        <>
                          <button
                            onClick={() => handleAccept(item.id, item.name)}
                            className="w-8 h-8 flex items-center justify-center bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-lg hover:bg-emerald-500 hover:text-white dark:hover:bg-emerald-500 dark:hover:text-white transition-all"
                            title="Accepter"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleRefuse(item.id, item.name)}
                            className="w-8 h-8 flex items-center justify-center bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded-lg hover:bg-rose-500 hover:text-white dark:hover:bg-rose-500 dark:hover:text-white transition-all"
                            title="Refuser"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => handleResendEmail(item)}
                          disabled={resending === item.id}
                          className="w-8 h-8 flex items-center justify-center bg-slate-50 dark:bg-white/5 text-slate-400 dark:text-slate-500 rounded-lg hover:bg-primary/10 hover:text-primary transition-all disabled:opacity-40"
                          title="Renvoyer l'email"
                        >
                          {resending === item.id
                            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            : <Mail className="w-3.5 h-3.5" />
                          }
                        </button>
                      )}

                      <button
                        onClick={() => setDetailItem(item)}
                        className="w-8 h-8 flex items-center justify-center bg-slate-50 dark:bg-white/5 text-slate-400 dark:text-slate-500 rounded-lg hover:bg-primary/10 hover:text-primary transition-all"
                        title="Voir détails"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </motion.div>
      )}

      {/* ── Modal détails ── */}
      <AnimatePresence>
        {detailItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
            onClick={e => { if (e.target === e.currentTarget) setDetailItem(null); }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.18 }}
              className="w-full max-w-md bg-white dark:bg-[#111318] rounded-2xl border border-slate-100 dark:border-white/10 shadow-2xl overflow-hidden"
            >
              {/* Modal header */}
              <div className="px-6 py-5 border-b border-slate-50 dark:border-white/[0.05] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar name={detailItem.name} index={0} />
                  <div>
                    <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">{detailItem.name}</h2>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 font-mono">{detailItem.email}</p>
                  </div>
                </div>
                <button
                  onClick={() => setDetailItem(null)}
                  className="w-8 h-8 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-all"
                >
                  <Close className="w-4 h-4" />
                </button>
              </div>

              {/* Modal body */}
              <div className="p-6 space-y-1">
                {[
                  { label: 'Rôle demandé',   value: <RoleBadge role={detailItem.role} /> },
                  { label: 'Date de demande', value: <span className="text-[13px] font-mono text-slate-700 dark:text-slate-300">{detailItem.date}</span> },
                  { label: 'Statut',          value: <StatusBadge status={detailItem.status} /> },
                  { label: 'Justification',   value: <span className="text-[13px] text-slate-600 dark:text-slate-300 italic">{detailItem.message}</span> },
                ].map(row => (
                  <div key={row.label} className="flex items-center justify-between py-3 border-b border-slate-50 dark:border-white/[0.04] last:border-0">
                    <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">{row.label}</span>
                    {row.value}
                  </div>
                ))}
              </div>

              {/* Modal footer — actions si PENDING */}
              {detailItem.status === 'PENDING' && (
                <div className="px-6 pb-6 flex gap-3">
                  <button
                    onClick={() => { handleAccept(detailItem.id, detailItem.name); setDetailItem(null); }}
                    className="flex-1 py-2.5 bg-emerald-500 text-white rounded-xl text-[13px] font-bold hover:bg-emerald-600 transition-all flex items-center justify-center gap-2"
                  >
                    <Check className="w-4 h-4" /> Accepter
                  </button>
                  <button
                    onClick={() => { handleRefuse(detailItem.id, detailItem.name); setDetailItem(null); }}
                    className="flex-1 py-2.5 bg-rose-500 text-white rounded-xl text-[13px] font-bold hover:bg-rose-600 transition-all flex items-center justify-center gap-2"
                  >
                    <X className="w-4 h-4" /> Refuser
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

