import React from 'react';
import { KpiCard } from '../../components/shared/KpiCard';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';
import { BarChart3, TrendingUp, AlertTriangle, CheckCircle2, Download, FileText } from 'lucide-react';
import { cn } from '../../lib/utils';

const scoreData = [
  { name: 'Jan', score: 65 },
  { name: 'Fév', score: 70 },
  { name: 'Mar', score: 72 },
  { name: 'Avr', score: 74 },
  { name: 'Mai', score: 78 },
];

const ncData = [
  { name: 'TECHNIQUE', value: 8, color: '#3b82f6' },
  { name: 'SECURITE', value: 9, color: '#ef4444' },
  { name: 'INTERNE', value: 3, color: '#f59e0b' },
  { name: 'CERTIF.', value: 3, color: '#10b981' },
];

export const RapportsAuditeur: React.FC = () => {
  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
            Rapports & <span className="text-blue-600">KPIs</span> 📊
          </h1>
          <p className="text-slate-500 font-medium">Vos performances personnelles et statistiques d'audit.</p>
        </div>
        <button className="px-6 py-3 bg-blue-600 text-white rounded-2xl font-bold text-sm shadow-xl shadow-blue-200 hover:bg-blue-700 transition-all flex items-center gap-2">
          <Download className="w-4 h-4" />
          Télécharger Bilan Trimestriel
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KpiCard label="Audits réalisés" value={8} color="blue" subValue="Ce trimestre" icon={<FileText />} />
        <KpiCard label="Score moyen" value="76%" color="green" trend={4} subValue="vs trim. préc." icon={<TrendingUp />} />
        <KpiCard label="Non-conformités" value={23} color="red" subValue="Dont 4 critiques" icon={<AlertTriangle />} />
        <KpiCard label="Actions créées" value={9} color="yellow" subValue="4 clôturées" icon={<CheckCircle2 />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-[32px] border border-slate-200 p-8 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-8">Évolution score moyen</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={scoreData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} domain={[50, 100]} />
                <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                <Line type="monotone" dataKey="score" name="Score (%)" stroke="#3b82f6" strokeWidth={4} dot={{ r: 6, fill: '#3b82f6', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 8 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-[32px] border border-slate-200 p-8 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-8">Non-conformités par type</h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ncData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                  {ncData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} fillOpacity={0.8} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
