import React, { useEffect, useState, useCallback } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, ReferenceLine,
} from 'recharts';
import { motion } from 'motion/react';
import { TrendingUp, TrendingDown, Minus, RefreshCw } from 'lucide-react';
import { cn } from '../../lib/utils';
import api from '../../api';

// ── Types ─────────────────────────────────────────────────────
interface HistoryPoint {
  time: string;
  cpu?:  number;
  ram?:  number;
  disk?: number;
}

// ── Tooltip personnalisé ──────────────────────────────────────
const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-900 border border-white/10 rounded-xl p-3 shadow-2xl">
      <p className="text-[10px] font-bold text-slate-400 mb-2">{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-2 text-xs">
          <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-slate-300 font-medium capitalize">{p.dataKey.toUpperCase()}</span>
          <span className="font-black ml-auto" style={{ color: p.color }}>{p.value}%</span>
        </div>
      ))}
    </div>
  );
};

// ── Trend indicator ───────────────────────────────────────────
function Trend({ data, key: k }: { data: HistoryPoint[]; key: string }) {
  const vals   = data.filter(d => d[k as keyof HistoryPoint] !== undefined).map(d => d[k as keyof HistoryPoint] as number);
  if (vals.length < 2) return <Minus className="w-3 h-3 text-slate-400" />;
  const diff   = vals[vals.length - 1] - vals[0];
  const color  = diff > 10 ? 'text-rose-400' : diff < -10 ? 'text-emerald-400' : 'text-slate-400';
  const Icon   = diff > 10 ? TrendingUp : diff < -10 ? TrendingDown : Minus;
  return (
    <span className={cn('flex items-center gap-0.5 text-[10px] font-bold', color)}>
      <Icon className="w-3 h-3" />
      {Math.abs(diff) > 0 ? `${diff > 0 ? '+' : ''}${diff}%` : '—'}
    </span>
  );
}

// ══════════════════════════════════════════════════════════════
//  COMPOSANT PRINCIPAL
// ══════════════════════════════════════════════════════════════
export const PolitiqueChart: React.FC = () => {
  const [data,    setData]    = useState<HistoryPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data: res } = await api.get('/politiques/history');
      setData(res.history || []);
    } catch (e: any) {
      setError('Impossible de charger l\'historique');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Dernières valeurs
  const last = data[data.length - 1] || {};

  const metrics = [
    { key: 'cpu',  label: 'CPU',   color: '#ef4444', threshold: 85, unit: '%' },
    { key: 'ram',  label: 'RAM',   color: '#f97316', threshold: 80, unit: '%' },
    { key: 'disk', label: 'Disque',color: '#8b5cf6', threshold: 90, unit: '%' },
  ];

  if (loading) return (
    <div className="bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-2xl p-6 animate-pulse">
      <div className="h-4 w-40 bg-slate-100 dark:bg-white/8 rounded mb-4" />
      <div className="h-48 bg-slate-100 dark:bg-white/8 rounded-xl" />
    </div>
  );

  if (error) return (
    <div className="bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-2xl p-6 text-center">
      <p className="text-sm text-rose-400">{error}</p>
      <button onClick={load} className="mt-2 text-xs text-primary font-bold hover:underline">Réessayer</button>
    </div>
  );

  if (data.length === 0) return (
    <div className="bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-2xl p-6 text-center">
      <p className="text-sm text-slate-400">Aucune donnée historique disponible.</p>
      <p className="text-xs text-slate-500 mt-1">Lancez les politiques pour générer des données.</p>
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-2xl p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white">
            Historique des ressources
          </h3>
          <p className="text-[10px] text-slate-400 mt-0.5">
            Dernières 24 heures — {data.length} point{data.length > 1 ? 's' : ''}
          </p>
        </div>
        <button onClick={load} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 text-slate-400 transition-all">
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* KPI pills */}
      <div className="flex gap-3 flex-wrap">
        {metrics.map(m => {
          const val    = last[m.key as keyof HistoryPoint] as number | undefined;
          const isHigh = val !== undefined && val > m.threshold;
          return (
            <div key={m.key} className={cn(
              'flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs',
              isHigh
                ? 'bg-rose-500/8 border-rose-500/20'
                : 'bg-slate-50 dark:bg-white/3 border-slate-100 dark:border-white/8'
            )}>
              <span className="w-2 h-2 rounded-full" style={{ background: m.color }} />
              <span className="font-bold text-slate-600 dark:text-slate-300">{m.label}</span>
              <span className={cn('font-black font-mono', isHigh ? 'text-rose-500' : 'text-slate-900 dark:text-white')}>
                {val !== undefined ? `${val}%` : '—'}
              </span>
              {val !== undefined && <Trend data={data} key={m.key} />}
              {isHigh && <span className="text-[8px] font-black text-rose-500 uppercase">Seuil dépassé</span>}
            </div>
          );
        })}
      </div>

      {/* Graphique */}
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
          <XAxis
            dataKey="time"
            tick={{ fontSize: 9, fill: '#64748b' }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 9, fill: '#64748b' }}
            tickLine={false}
            axisLine={false}
            tickFormatter={v => `${v}%`}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend
            wrapperStyle={{ fontSize: '10px', paddingTop: '8px' }}
            formatter={(v: string) => v.toUpperCase()}
          />

          {/* Lignes de seuil */}
          <ReferenceLine y={85} stroke="#ef4444" strokeDasharray="4 4" strokeOpacity={0.4}
            label={{ value: 'CPU max', fontSize: 8, fill: '#ef4444', position: 'right' }} />
          <ReferenceLine y={80} stroke="#f97316" strokeDasharray="4 4" strokeOpacity={0.4}
            label={{ value: 'RAM max', fontSize: 8, fill: '#f97316', position: 'right' }} />
          <ReferenceLine y={90} stroke="#8b5cf6" strokeDasharray="4 4" strokeOpacity={0.4}
            label={{ value: 'Disk max', fontSize: 8, fill: '#8b5cf6', position: 'right' }} />

          <Line
            type="monotone" dataKey="cpu" stroke="#ef4444" strokeWidth={2}
            dot={{ r: 3, fill: '#ef4444' }} activeDot={{ r: 5 }}
            connectNulls name="cpu"
          />
          <Line
            type="monotone" dataKey="ram" stroke="#f97316" strokeWidth={2}
            dot={{ r: 3, fill: '#f97316' }} activeDot={{ r: 5 }}
            connectNulls name="ram"
          />
          <Line
            type="monotone" dataKey="disk" stroke="#8b5cf6" strokeWidth={2}
            dot={{ r: 3, fill: '#8b5cf6' }} activeDot={{ r: 5 }}
            connectNulls name="disk"
          />
        </LineChart>
      </ResponsiveContainer>
    </motion.div>
  );
};