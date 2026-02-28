import React from 'react';
import { KpiCard } from '../../components/shared/KpiCard';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Cell } from 'recharts';
import { FileText, Download, Filter, Calendar, BarChart3, AlertTriangle } from 'lucide-react';
import { cn } from '../../lib/utils';

const conformityTypeData = [
  { name: 'Jan', tech: 72, sec: 60, int: 80 },
  { name: 'Fév', tech: 74, sec: 62, int: 83 },
  { name: 'Mar', tech: 76, sec: 58, int: 85 },
  { name: 'Avr', tech: 78, sec: 65, int: 88 },
  { name: 'Mai', tech: 81, sec: 70, int: 91 },
];

const ncZoneData = [
  { name: 'AVS CMS2', value: 12, color: '#3b82f6' },
  { name: 'BBS CMS2', value: 8, color: '#6366f1' },
  { name: 'Int. AVS', value: 7, color: '#ef4444' },
  { name: 'Int. BBS', value: 7, color: '#f59e0b' },
];

export const Rapports: React.FC = () => {
  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
            Rapports & <span className="text-blue-600">KPIs</span> ▣
          </h1>
          <p className="text-slate-500 font-medium">Analyse approfondie des performances d'audit.</p>
        </div>
        <div className="flex gap-2">
          <button className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold flex items-center gap-2 hover:bg-slate-50 transition-all">
            <Calendar className="w-4 h-4" />
            Mai 2025
          </button>
          <button className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all">
            <Download className="w-4 h-4" />
            Générer PDF Global
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KpiCard label="Taux conformité moy." value="78%" color="blue" />
        <KpiCard label="Audits réalisés" value={12} color="green" subValue="Ce mois-ci" />
        <KpiCard label="Non-conformités" value={34} color="red" />
        <KpiCard label="Actions ouvertes" value={18} color="yellow" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-[32px] border border-slate-200 p-8 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-8">Conformité par type d'audit</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={conformityTypeData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} domain={[50, 100]} />
                <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                <Line type="monotone" dataKey="tech" name="TECHNIQUE" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="sec" name="SECURITE" stroke="#ef4444" strokeWidth={3} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="int" name="INTERNE" stroke="#f59e0b" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-[32px] border border-slate-200 p-8 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-8">Non-conformités par zone</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ncZoneData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                  {ncZoneData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} fillOpacity={0.8} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-[32px] border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">Rapports PDF récents</h3>
          <button className="text-sm font-bold text-blue-600 hover:text-blue-700">Voir tout l'historique</button>
        </div>
        <div className="divide-y divide-slate-50">
          {[
            { title: 'Rapport Mensuel Mai 2025', date: '31/05/2025', size: '2.4 MB', type: 'GLOBAL' },
            { title: 'Audit TECHNIQUE L01 BBS', date: '23/05/2025', size: '1.1 MB', type: 'SPECIFIQUE' },
            { title: 'Audit INTERNE L09 AVS', date: '19/05/2025', size: '0.9 MB', type: 'SPECIFIQUE' },
          ].map((report, i) => (
            <div key={i} className="p-6 flex items-center justify-between hover:bg-slate-50 transition-all group">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 group-hover:bg-blue-50 group-hover:text-blue-600 transition-all">
                  <FileText className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">{report.title}</div>
                  <div className="text-xs text-slate-400 font-mono mt-0.5">{report.date} — {report.size}</div>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="px-3 py-1 bg-slate-100 text-slate-500 rounded-full text-[10px] font-bold uppercase tracking-widest">{report.type}</span>
                <button className="p-3 bg-white border border-slate-200 rounded-xl text-slate-400 hover:text-blue-600 hover:border-blue-200 transition-all shadow-sm">
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
