import React from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell,
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
} from 'recharts';
import { 
  TrendingUp, 
  Download, 
  Filter, 
  Calendar, 
  Target, 
  ShieldCheck, 
  AlertCircle,
  ChevronRight
} from 'lucide-react';
import { cn } from '../../lib/utils';

const radarData = [
  { subject: 'Qualité', A: 120, B: 110, fullMark: 150 },
  { subject: 'Sécurité', A: 98, B: 130, fullMark: 150 },
  { subject: 'Environnement', A: 86, B: 130, fullMark: 150 },
  { subject: 'Technique', A: 99, B: 100, fullMark: 150 },
  { subject: 'Processus', A: 85, B: 90, fullMark: 150 },
  { subject: 'RH', A: 65, B: 85, fullMark: 150 },
];

const pieData = [
  { name: 'Budget Réalisé', value: 45000, color: '#00C853' },
  { name: 'Budget Restant', value: 15000, color: '#00E5FF' },
  { name: 'Dépassement', value: 5000, color: '#FF1744' },
];

const topNcData = [
  { name: 'Documentation manquante', value: 24 },
  { name: 'Équipement non calibré', value: 18 },
  { name: 'Formation expirée', value: 15 },
  { name: 'Procédure obsolète', value: 12 },
  { name: 'EPI non porté', value: 9 },
];

export const AnalyticsReporting: React.FC = () => {
  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Analytics & <span className="text-primary">Reporting</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium">Analysez vos performances et exportez vos rapports stratégiques.</p>
        </div>
        
        <div className="flex items-center gap-3">
          <button className="px-6 py-3 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-2xl text-xs font-bold text-slate-600 dark:text-slate-400 flex items-center gap-2 hover:bg-slate-50 transition-all">
            <Calendar className="w-4 h-4" />
            Derniers 12 mois
          </button>
          <button className="px-6 py-3 bg-primary text-white rounded-2xl font-bold text-sm shadow-xl shadow-primary/20 hover:bg-primary/90 transition-all flex items-center gap-2">
            <Download className="w-4 h-4" />
            Exporter PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Maturity Score Gauge */}
        <div className="lg:col-span-1 bg-white dark:bg-dark-surface rounded-[40px] border border-slate-200 dark:border-white/5 p-8 shadow-sm flex flex-col items-center justify-center text-center space-y-6">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Score de Maturité Global</h3>
          <div className="relative w-48 h-48 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90">
              <circle cx="96" cy="96" r="80" fill="transparent" stroke="currentColor" strokeWidth="12" className="text-slate-100 dark:text-white/5" />
              <circle cx="96" cy="96" r="80" fill="transparent" stroke="url(#gradient)" strokeWidth="12" strokeDasharray={502.4} strokeDashoffset={502.4 * (1 - 0.78)} strokeLinecap="round" className="transition-all duration-1000" />
              <defs>
                <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#00C853" />
                  <stop offset="100%" stopColor="#00E5FF" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-5xl font-display font-black text-slate-900 dark:text-white">78%</span>
              <span className="text-[10px] font-bold text-primary uppercase tracking-widest">Excellent</span>
            </div>
          </div>
          <div className="flex items-center gap-2 text-emerald-500 font-bold text-xs">
            <TrendingUp className="w-4 h-4" />
            +4.2% vs mois dernier
          </div>
        </div>

        {/* Radar Chart -NC Recurrence */}
        <div className="lg:col-span-2 bg-white dark:bg-dark-surface rounded-[40px] border border-slate-200 dark:border-white/5 p-8 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white">Iteration Cycle</h3>
              <p className="text-xs text-slate-400">Taux de récurrence des non-conformités</p>
            </div>
            <Target className="w-5 h-5 text-primary" />
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="80%" data={radarData}>
                <PolarGrid stroke="#f1f5f9" />
                <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 'bold' }} />
                <Radar name="NC 2024" dataKey="A" stroke="#00C853" fill="#00C853" fillOpacity={0.6} />
                <Radar name="NC 2025" dataKey="B" stroke="#00E5FF" fill="#00E5FF" fillOpacity={0.4} />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Budget Donut */}
        <div className="lg:col-span-1 bg-white dark:bg-dark-surface rounded-[40px] border border-slate-200 dark:border-white/5 p-8 shadow-sm">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-8">Expenditure Budget</h3>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-3 mt-6">
            {pieData.map((item, i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-[10px] font-bold text-slate-500 uppercase">{item.name}</span>
                </div>
                <span className="text-xs font-mono font-bold text-slate-900 dark:text-white">{item.value.toLocaleString()}€</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Top NCs Horizontal Bar */}
        <div className="bg-white dark:bg-dark-surface rounded-[40px] border border-slate-200 dark:border-white/5 p-8 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white">Top Non-Conformités</h3>
            <AlertCircle className="w-5 h-5 text-danger" />
          </div>
          <div className="h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart layout="vertical" data={topNcData} margin={{ left: 40 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 'bold' }} width={120} />
                <Tooltip cursor={{ fill: 'rgba(0,0,0,0.02)' }} />
                <Bar dataKey="value" fill="#FF1744" radius={[0, 10, 10, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Strategic Recommendations */}
        <div className="bg-secondary rounded-[40px] p-10 text-white shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-primary/10 rounded-full -mr-48 -mt-48 blur-[100px]" />
          <div className="relative z-10 space-y-8">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center">
                <ShieldCheck className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h3 className="text-xl font-display font-black">Recommandations IA</h3>
                <p className="text-xs text-white/50">Basé sur les tendances des 6 derniers mois</p>
              </div>
            </div>

            <div className="space-y-4">
              {[
                { title: 'Renforcer la formation documentation', desc: 'Le taux de NC sur la doc a augmenté de 15% en zone AVS.', priority: 'HAUTE' },
                { title: 'Calibration préventive L02', desc: 'Les équipements de la ligne 02 montrent des signes de dérive.', priority: 'MOYENNE' },
                { title: 'Optimisation planning auditeurs', desc: 'K. Mansouri est en surcharge de 20% sur Juin.', priority: 'FAIBLE' },
              ].map((rec, i) => (
                <div key={i} className="p-5 bg-white/5 rounded-3xl border border-white/10 hover:bg-white/10 transition-all cursor-pointer group">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-bold">{rec.title}</h4>
                    <span className={cn("text-[8px] font-black px-2 py-1 rounded-lg", 
                      rec.priority === 'HAUTE' ? 'bg-danger/20 text-danger' : 
                      rec.priority === 'MOYENNE' ? 'bg-warning/20 text-warning' : 'bg-primary/20 text-primary'
                    )}>{rec.priority}</span>
                  </div>
                  <p className="text-xs text-white/60 leading-relaxed">{rec.desc}</p>
                </div>
              ))}
            </div>

            <button className="w-full py-4 bg-primary text-white rounded-2xl font-bold text-sm hover:bg-primary/90 transition-all flex items-center justify-center gap-2">
              Générer Rapport Stratégique Complet
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

