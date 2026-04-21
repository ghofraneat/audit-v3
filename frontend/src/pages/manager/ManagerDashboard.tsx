import React from 'react';
import { KpiCard } from '../../components/shared/KpiCard';
import { DataTable } from '../../components/shared/DataTable';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { AlertTriangle, Bell, Sparkles, CheckCircle2, Calendar as CalendarIcon, Users, UserCheck, BarChart3, Activity, Clock } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../../lib/utils';

const conformityData = [
  { name: 'Déc', avs: 64, bbs: 70 },
  { name: 'Jan', avs: 68, bbs: 72 },
  { name: 'Fév', avs: 71, bbs: 74 },
  { name: 'Mar', avs: 73, bbs: 77 },
  { name: 'Avr', avs: 76, bbs: 75 },
  { name: 'Mai', avs: 79, bbs: 78 },
];

const typeData = [
  { name: 'TECHNIQUE', value: 5, color: '#00d4ff' },
  { name: 'SECURITE', value: 3, color: '#ef4444' },
  { name: 'SOCIAL', value: 2, color: '#7c3aed' },
  { name: 'INTERNE', value: 4, color: '#f59e0b' },
  { name: 'EXTERNE', value: 1, color: '#ff6b35' },
  { name: 'CERTIF.', value: 2, color: '#10b981' },
];

export const ManagerDashboard: React.FC = () => {
  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
            Bonjour, <span className="text-blue-600">Manager</span> 👋
          </h1>
          <p className="text-slate-500 font-medium">
            Voici l'état actuel de vos audits pour le <span className="text-slate-900 font-bold">25 Mai 2025</span>.
          </p>
        </div>
        <div className="flex gap-3">
          <div className="px-4 py-2 bg-white border border-slate-200 rounded-2xl shadow-sm flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
              <Users className="w-4 h-4" />
            </div>
            <div className="text-xs">
              <div className="text-slate-400 font-bold uppercase tracking-widest text-[8px]">Auditeurs actifs</div>
              <div className="font-bold">14 en ligne</div>
            </div>
          </div>
          <div className="px-4 py-2 bg-white border border-slate-200 rounded-2xl shadow-sm flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600">
              <UserCheck className="w-4 h-4" />
            </div>
            <div className="text-xs">
              <div className="text-slate-400 font-bold uppercase tracking-widest text-[8px]">Superviseurs</div>
              <div className="font-bold">2 connectés</div>
            </div>
          </div>
        </div>
      </div>

      {/* Notifications / Reminders */}
      <motion.div 
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-100 rounded-2xl p-4 flex items-center gap-4 shadow-sm"
      >
        <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center text-amber-600 shrink-0">
          <Bell className="w-5 h-5 animate-bounce" />
        </div>
        <div className="flex-1">
          <h4 className="text-sm font-bold text-amber-900">Rappel d'Audit</h4>
          <p className="text-xs text-amber-700">L'audit <span className="font-bold">TECHNIQUE L07</span> est prévu dans 7 jours. Pensez à vérifier la disponibilité des équipements.</p>
        </div>
        <button className="text-xs font-bold text-amber-600 hover:text-amber-700 underline">Voir le planning</button>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KpiCard label="Audits en cours" value={3} trend={12} color="yellow" icon={<AlertTriangle />} subValue="vs semaine dernière" />
        <KpiCard label="Terminés ce mois" value={12} trend={25} color="green" icon={<CheckCircle2 />} subValue="vs mois précédent" />
        <KpiCard label="Actions ouvertes" value={18} trend={-8} color="red" icon={<AlertTriangle />} subValue="dont 4 en retard" />
        <KpiCard label="Conformité Moy." value="78%" trend={2.3} color="blue" icon={<BarChart3 />} subValue="vs mois précédent" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-lg font-bold text-slate-900">Évolution taux de conformité</h3>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-blue-500" />
                  <span className="text-xs font-bold text-slate-500">AVS</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-indigo-500" />
                  <span className="text-xs font-bold text-slate-500">BBS</span>
                </div>
              </div>
            </div>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={conformityData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} domain={[50, 100]} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  />
                  <Line type="monotone" dataKey="avs" stroke="#3b82f6" strokeWidth={4} dot={{ r: 4, fill: '#3b82f6', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 6 }} />
                  <Line type="monotone" dataKey="bbs" stroke="#6366f1" strokeWidth={4} dot={{ r: 4, fill: '#6366f1', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Derniers audits réalisés</h3>
              <button className="text-sm font-bold text-blue-600 hover:text-blue-700">Voir tout →</button>
            </div>
            <DataTable
              data={[
                { id: 1, type: 'TECHNIQUE', zone: 'BBS CMS2', line: 'L01', auditor: 'K. Mansouri', date: '23/05/2025', status: 'Terminé', score: '84%' },
                { id: 2, type: 'SECURITE', zone: 'AVS CMS2', line: 'L08', auditor: 'R. Ben Ali', date: '21/05/2025', status: 'En cours', score: '61%' },
                { id: 3, type: 'INTERNE', zone: 'AVS CMS2', line: 'L09', auditor: 'S. Trabelsi', date: '19/05/2025', status: 'Terminé', score: '91%' },
              ]}
              columns={[
                { header: 'Type', accessor: (item) => <StatusBadge status={item.type} variant={item.type === 'TECHNIQUE' ? 'info' : item.type === 'SECURITE' ? 'error' : 'warning'} /> },
                { header: 'Zone / Ligne', accessor: (item) => <div className="font-bold">{item.zone} <span className="text-slate-400 font-mono text-xs ml-1">{item.line}</span></div> },
                { header: 'Auditeur', accessor: 'auditor' },
                { header: 'Date', accessor: 'date' },
                { header: 'Statut', accessor: (item) => <StatusBadge status={item.status} variant={item.status === 'Terminé' ? 'success' : 'warning'} /> },
                { header: 'Score', accessor: (item) => <span className={cn("font-bold font-mono", parseInt(item.score) > 80 ? "text-emerald-600" : "text-amber-600")}>{item.score}</span> },
              ]}
            />
          </div>
        </div>

        <div className="space-y-8">
          <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-8">Répartition par type</h3>
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={typeData} innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                    {typeData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 gap-4 mt-8">
              {typeData.map((item, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{item.name}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-slate-900">Alertes IA</h3>
              <span className="px-2 py-1 bg-red-50 text-red-600 rounded-lg text-[10px] font-bold font-mono">5 NOUVELLES</span>
            </div>
            <div className="space-y-4">
              {[
                { icon: '⚠️', title: 'Non-conformité critique', desc: 'Banc RX/TX L2 : Testeur ICT hors service', time: 'Il y a 2h', color: 'border-rose-500' },
                { icon: '🔔', title: 'Audit Ligne 08 bloqué', desc: 'Aucune progression depuis 3h', time: 'Il y a 3h', color: 'border-amber-500' },
                { icon: '✦', title: 'Recommandation', desc: 'Maintenance préventive Banc SENSI recommandée', time: 'Il y a 6h', color: 'border-indigo-500' },
              ].map((alert, i) => (
                <div key={i} className={cn("p-4 rounded-2xl bg-slate-50 border-l-4", alert.color)}>
                  <div className="flex gap-3">
                    <span className="text-lg">{alert.icon}</span>
                    <div>
                      <div className="text-sm font-bold text-slate-900">{alert.title}</div>
                      <div className="text-xs text-slate-500 mt-1">{alert.desc}</div>
                      <div className="text-[10px] text-slate-400 font-mono mt-2">{alert.time}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};


