// src/pages/admin/AdminDashboard.tsx

import React, { useEffect, useState } from 'react';
import { KpiCard } from '../../components/shared/KpiCard';
import { Users, UserPlus, ShieldCheck, AlertCircle } from 'lucide-react';
import axios from 'axios'; 
import { cn } from '../../lib/utils';

// Définition du type de données basé sur votre réponse API réelle
interface DashboardStats {
  totalUsers: number;
  pendingRequests: number;
  activeAccounts: number;
  refusedRequests: number;
  roleDistribution: Array<{ label: string; count: number; color: string; pct: number }>;
  recentActivities: Array<{ icon: string; title: string; desc: string; time: string }>;
}

export const AdminDashboard: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDashboardData = async () => {
      // ✅ SOLUTION 403 : Utiliser 'accessToken' pour récupérer le token
      const token = localStorage.getItem('accessToken');
      
      if (!token) {
        console.error("Aucun token trouvé dans le localStorage");
        setError("Session expirée. Veuillez vous reconnecter.");
        setLoading(false);
        return;
      }

      try {
        // ✅ APPEL API : Requête vers votre backend
        const response = await axios.get('http://localhost:4000/api/dashboard/stats', {
          headers: { 
            // ✅ SOLUTION 403 : Envoyer le token dans les headers
            Authorization: `Bearer ${token}` 
          }
        });
        
        // Mettre à jour l'état avec les VRAIES données
        setStats(response.data);
        setLoading(false);
      } catch (error) {
        console.error('Erreur lors de la récupération des données:', error);
        setError("Erreur de chargement. Vérifiez que vous êtes bien Admin.");
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) return <div className="p-10">Chargement...</div>;
  if (error) return <div className="p-10 text-red-500">{error}</div>;
  if (!stats) return <div className="p-10">Aucune donnée disponible.</div>;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
          Administration <span className="text-indigo-600">Système</span> 👑
        </h1>
        <p className="text-slate-500 font-medium">Gestion des accès et surveillance de la plateforme.</p>
      </div>

      {/* Utilisation des données réelles dans les cartes KPI */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KpiCard label="Utilisateurs total" value={stats.totalUsers} color="purple" icon={<Users />} />
        <KpiCard label="Demandes en attente" value={stats.pendingRequests} color="yellow" icon={<UserPlus />} />
        <KpiCard label="Comptes actifs" value={stats.activeAccounts} color="green" icon={<ShieldCheck />} />
        <KpiCard label="Demandes refusées" value={stats.refusedRequests} color="red" icon={<AlertCircle />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Répartition par rôle (Données réelles) */}
        <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-6">Répartition par rôle</h3>
          <div className="space-y-6">
            {stats.roleDistribution.map((role, i) => (
              <div key={i} className="space-y-2">
                <div className="flex justify-between text-sm font-bold">
                  <span className="text-slate-700">{role.label}</span>
                  <span className="text-slate-400 font-mono">{role.count}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className={cn("h-full rounded-full transition-all duration-1000", role.color)} style={{ width: `${role.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Activité récente (Données réelles) */}
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900">Activité récente</h3>
          </div>
          <div className="divide-y divide-slate-50">
            {stats.recentActivities.map((activity, i) => (
              <div key={i} className="p-4 flex gap-4 hover:bg-slate-50 transition-colors">
                <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center text-lg shrink-0">{activity.icon}</div>
                <div>
                  <div className="text-sm font-bold text-slate-900">{activity.title}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{activity.desc}</div>
                  <div className="text-[10px] text-slate-400 font-mono mt-1 uppercase tracking-wider">{activity.time}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};