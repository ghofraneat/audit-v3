// src/pages/admin/AdminDashboard.tsx
import React, { useEffect, useState } from 'react';
import { Users, UserPlus, ShieldCheck, AlertCircle, TrendingUp, Activity, Crown, ArrowUpRight, Circle } from 'lucide-react';
import axios from 'axios';
import { motion } from 'motion/react';
import { cn } from '../../lib/utils';

interface DashboardStats {
  totalUsers: number;
  pendingRequests: number;
  activeAccounts: number;
  refusedRequests: number;
  roleDistribution: Array<{ label: string; count: number; color: string; pct: number }>;
  recentActivities: Array<{ icon: string; title: string; desc: string; time: string }>;
}

// ── KPI Card ──────────────────────────────────────────────────
const StatCard: React.FC<{
  label: string;
  value: number;
  icon: React.ReactNode;
  accent: string;
  accentBg: string;
  accentText: string;
  delay?: number;
}> = ({ label, value, icon, accent, accentBg, accentText, delay = 0 }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.4, delay }}
    className="relative group bg-white dark:bg-[#111318] border border-slate-100 dark:border-white/[0.06] rounded-2xl p-6 overflow-hidden hover:border-slate-200 dark:hover:border-white/10 transition-all duration-300 hover:shadow-lg dark:hover:shadow-black/20"
  >
    {/* Accent glow */}
    <div className={cn('absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500', accent)} />

    <div className="relative flex items-start justify-between mb-6">
      <div className={cn('w-11 h-11 rounded-xl flex items-center justify-center', accentBg)}>
        <span className={cn('w-5 h-5', accentText)}>{icon}</span>
      </div>
      <ArrowUpRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-slate-400 dark:group-hover:text-slate-500 transition-colors" />
    </div>

    <div className={cn('text-4xl font-black font-mono tracking-tight mb-1', accentText)}>
      {value}
    </div>
    <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
      {label}
    </div>
  </motion.div>
);

// ── Role Bar ──────────────────────────────────────────────────
const ROLE_COLORS: Record<string, { bar: string; dot: string; text: string }> = {
  AUDITEUR:    { bar: 'bg-sky-500',     dot: 'bg-sky-400',     text: 'text-sky-500' },
  MANAGER:     { bar: 'bg-violet-500',  dot: 'bg-violet-400',  text: 'text-violet-500' },
  SUPERVISEUR: { bar: 'bg-amber-500',   dot: 'bg-amber-400',   text: 'text-amber-500' },
  ADMIN:       { bar: 'bg-rose-500',    dot: 'bg-rose-400',    text: 'text-rose-500' },
};

const RoleBar: React.FC<{ label: string; count: number; pct: number; delay: number }> = ({ label, count, pct, delay }) => {
  const cfg = ROLE_COLORS[label] ?? { bar: 'bg-slate-500', dot: 'bg-slate-400', text: 'text-slate-500' };
  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.35, delay }}
      className="group"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2.5">
          <div className={cn('w-1.5 h-1.5 rounded-full', cfg.dot)} />
          <span className="text-[12px] font-semibold text-slate-600 dark:text-slate-300 tracking-wide">{label}</span>
        </div>
        <span className={cn('text-[13px] font-black font-mono', cfg.text)}>{count}</span>
      </div>
      <div className="h-1 bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, delay: delay + 0.2, ease: 'easeOut' }}
          className={cn('h-full rounded-full', cfg.bar)}
        />
      </div>
    </motion.div>
  );
};

// ── Activity Item ─────────────────────────────────────────────
const ActivityItem: React.FC<{
  icon: string;
  title: string;
  desc: string;
  time: string;
  index: number;
}> = ({ icon, title, desc, time, index }) => {
  const isAccepted = title.includes('ACCEPTED');
  const isRefused  = title.includes('REFUSED');

  return (
    <motion.div
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3, delay: 0.4 + index * 0.07 }}
      className="flex items-start gap-4 py-3.5 px-5 hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors group"
    >
      {/* Status indicator */}
      <div className={cn(
        'w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-sm mt-0.5',
        isAccepted ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-500' :
        isRefused  ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-500' :
                     'bg-slate-50 dark:bg-white/5 text-slate-500'
      )}>
        {icon}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className={cn(
            'text-[10px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-md',
            isAccepted ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' :
            isRefused  ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400' :
                         'bg-slate-100 dark:bg-white/5 text-slate-500'
          )}>
            {isAccepted ? 'Accepté' : isRefused ? 'Refusé' : 'Système'}
          </span>
        </div>
        <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 truncate">{desc}</p>
        <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 font-mono">{time}</p>
      </div>
    </motion.div>
  );
};

// ══════════════════════════════════════════════════════════════
// PAGE PRINCIPALE
// ══════════════════════════════════════════════════════════════
export const AdminDashboard: React.FC = () => {
  const [stats, setStats]   = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState<string | null>(null);

  useEffect(() => {
    const fetchDashboardData = async () => {
      const token = localStorage.getItem('accessToken');
      if (!token) {
        setError('Session expirée. Veuillez vous reconnecter.');
        setLoading(false);
        return;
      }
      try {
        const response = await axios.get('/api/dashboard/stats', {
          headers: { Authorization: `Bearer ${token}` },
        });
        setStats(response.data);
      } catch {
        setError('Erreur de chargement. Vérifiez que vous êtes bien Admin.');
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-64 gap-3">
      <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '0ms' }} />
      <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '150ms' }} />
      <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '300ms' }} />
    </div>
  );

  if (error) return (
    <div className="flex items-center gap-3 p-4 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 rounded-2xl text-rose-600 dark:text-rose-400 text-sm font-medium">
      <AlertCircle className="w-4 h-4 shrink-0" />{error}
    </div>
  );

  if (!stats) return null;

  const kpis = [
    {
      label: 'Utilisateurs total',
      value: stats.totalUsers,
      icon: <Users />,
      accent: 'bg-gradient-to-br from-violet-500/5 to-transparent',
      accentBg: 'bg-violet-50 dark:bg-violet-500/10',
      accentText: 'text-violet-600 dark:text-violet-400',
    },
    {
      label: 'Demandes en attente',
      value: stats.pendingRequests,
      icon: <UserPlus />,
      accent: 'bg-gradient-to-br from-amber-500/5 to-transparent',
      accentBg: 'bg-amber-50 dark:bg-amber-500/10',
      accentText: 'text-amber-600 dark:text-amber-400',
    },
    {
      label: 'Comptes actifs',
      value: stats.activeAccounts,
      icon: <ShieldCheck />,
      accent: 'bg-gradient-to-br from-emerald-500/5 to-transparent',
      accentBg: 'bg-emerald-50 dark:bg-emerald-500/10',
      accentText: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'Demandes refusées',
      value: stats.refusedRequests,
      icon: <AlertCircle />,
      accent: 'bg-gradient-to-br from-rose-500/5 to-transparent',
      accentBg: 'bg-rose-50 dark:bg-rose-500/10',
      accentText: 'text-rose-600 dark:text-rose-400',
    },
  ];

  return (
    <div className="space-y-8">

      {/* ── HEADER ── */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex items-start justify-between gap-4"
      >
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/10 flex items-center justify-center">
              <Crown className="w-4 h-4 text-amber-500" />
            </div>
            <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              Administration <span className="text-primary">Système</span>
            </h1>
          </div>
          <p className="text-[13px] text-slate-400 dark:text-slate-500 font-medium ml-12">
            Gestion des accès et surveillance de la plateforme
          </p>
        </div>

        {/* Live indicator */}
        <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20 rounded-full">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">Live</span>
        </div>
      </motion.div>

      {/* ── KPI GRID ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, i) => (
          <StatCard key={i} {...kpi} delay={i * 0.08} />
        ))}
      </div>

      {/* ── BOTTOM ROW ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Répartition par rôle */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.35 }}
          className="bg-white dark:bg-[#111318] border border-slate-100 dark:border-white/[0.06] rounded-2xl overflow-hidden"
        >
          {/* Card header */}
          <div className="px-6 py-4 border-b border-slate-50 dark:border-white/[0.04] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-violet-50 dark:bg-violet-500/10 flex items-center justify-center">
                <Activity className="w-3.5 h-3.5 text-violet-500" />
              </div>
              <span className="text-[13px] font-bold text-slate-800 dark:text-white">Répartition par rôle</span>
            </div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              {stats.totalUsers} total
            </span>
          </div>

          <div className="p-6 space-y-5">
            {stats.roleDistribution.map((role, i) => (
              <RoleBar
                key={i}
                label={role.label}
                count={role.count}
                pct={role.pct}
                delay={0.4 + i * 0.08}
              />
            ))}
          </div>
        </motion.div>

        {/* Activité récente */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.42 }}
          className="bg-white dark:bg-[#111318] border border-slate-100 dark:border-white/[0.06] rounded-2xl overflow-hidden"
        >
          {/* Card header */}
          <div className="px-6 py-4 border-b border-slate-50 dark:border-white/[0.04] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-sky-50 dark:bg-sky-500/10 flex items-center justify-center">
                <TrendingUp className="w-3.5 h-3.5 text-sky-500" />
              </div>
              <span className="text-[13px] font-bold text-slate-800 dark:text-white">Activité récente</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">En direct</span>
            </div>
          </div>

          <div className="divide-y divide-slate-50 dark:divide-white/[0.03]">
            {stats.recentActivities.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-sm">Aucune activité récente</div>
            ) : (
              stats.recentActivities.map((activity, i) => (
                <ActivityItem
                  key={i}
                  index={i}
                  icon={activity.icon}
                  title={activity.title}
                  desc={activity.desc}
                  time={activity.time}
                />
              ))
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
};



