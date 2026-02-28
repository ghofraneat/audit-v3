import React, { useEffect, useState } from 'react';
import { DataTable } from '../../components/shared/DataTable';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { Edit2, Trash2, Key, PauseCircle, PlayCircle, Loader2 } from 'lucide-react';
import { usersApi, User } from '../../api';

export const AdminUsers: React.FC = () => {
  const [users,   setUsers]   = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [tempPassword, setTempPassword] = useState<{ name: string; password: string } | null>(null);

  // ── Charger les utilisateurs ──
  const fetchUsers = async () => {
    try {
      setLoading(true);
      const data = await usersApi.getAll();
      setUsers(data);
    } catch {
      setError('Impossible de charger les utilisateurs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  // ── Activer / Désactiver ──
  const handleToggleActive = async (user: User) => {
    const action = user.is_active ? 'Désactiver' : 'Activer';
    if (!confirm(`${action} le compte de ${user.name} ?`)) return;
    try {
      await usersApi.update(user.id, { is_active: !user.is_active });
      await fetchUsers();
    } catch {
      alert('Erreur lors de la mise à jour.');
    }
  };

  // ── Réinitialiser mot de passe ──
  const handleResetPassword = async (user: User) => {
    if (!confirm(`Réinitialiser le mot de passe de ${user.name} ?`)) return;
    try {
      const result = await usersApi.resetPassword(user.id);
      setTempPassword({ name: user.name, password: result.temporaryPassword });
    } catch {
      alert('Erreur lors de la réinitialisation.');
    }
  };

  // ── Supprimer ──
  const handleDelete = async (user: User) => {
    if (!confirm(`Supprimer définitivement le compte de ${user.name} ?`)) return;
    try {
      await usersApi.delete(user.id);
      await fetchUsers();
    } catch {
      alert('Erreur lors de la suppression.');
    }
  };

  // ── Formater date ──
  const formatDate = (dateStr?: string) => {
    if (!dateStr) return 'Jamais';
    return new Date(dateStr).toLocaleDateString('fr-FR', {
      day: '2-digit', month: '2-digit', year: 'numeric'
    });
  };

  const tableData = users.map(u => ({
    ...u,
    status:  u.is_active ? 'Actif' : 'Inactif',
    created: formatDate(u.created_at),
    last:    u.last_login ? formatDate(u.last_login) : 'Jamais',
  }));

  return (
    <div className="space-y-8">

      {/* ── Mot de passe temporaire ── */}
      {tempPassword && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-amber-800 mb-1">🔑 Mot de passe réinitialisé pour {tempPassword.name}</div>
            <div className="text-xs text-amber-700">
              Nouveau mot de passe temporaire :
              <code className="ml-2 px-2 py-1 bg-white border border-amber-200 rounded-lg font-mono font-bold text-amber-800">
                {tempPassword.password}
              </code>
              <span className="ml-2 text-amber-600">(à communiquer à l'utilisateur)</span>
            </div>
          </div>
          <button onClick={() => setTempPassword(null)} className="text-amber-400 hover:text-amber-600 text-lg font-bold">×</button>
        </div>
      )}

      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
            Utilisateurs <span className="text-indigo-600">enregistrés</span> 👥
          </h1>
          <p className="text-slate-500 font-medium">Gestion de tous les comptes actifs et inactifs.</p>
        </div>
        <button className="px-6 py-3 bg-indigo-600 text-white rounded-2xl font-bold text-sm shadow-xl shadow-indigo-200 hover:bg-indigo-700 transition-all">
          + Ajouter utilisateur
        </button>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-12 gap-3 text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm">Chargement des utilisateurs...</span>
        </div>
      )}

      {error && (
        <div className="px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-600 text-sm">{error}</div>
      )}

      {!loading && !error && (
        <DataTable
          data={tableData}
          columns={[
            {
              header: 'Utilisateur',
              accessor: (item) => (
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-600 text-xs shadow-inner">
                    {item.name.split(' ').map((n: string) => n[0]).join('')}
                  </div>
                  <div className="font-bold text-slate-900">{item.name}</div>
                </div>
              )
            },
            { header: 'Email',   accessor: (item) => <span className="font-mono text-xs text-slate-500">{item.email}</span> },
            { header: 'Rôle',    accessor: (item) => <StatusBadge status={item.role} variant={item.role === 'ADMIN' ? 'purple' : item.role === 'MANAGER' ? 'info' : 'success'} /> },
            { header: 'Statut',  accessor: (item) => <StatusBadge status={item.status} variant={item.is_active ? 'success' : 'default'} /> },
            { header: 'Création',          accessor: (item) => <span className="font-mono text-xs">{item.created}</span> },
            { header: 'Dernière connexion', accessor: (item) => <span className="font-mono text-xs">{item.last}</span> },
            {
              header: 'Actions',
              accessor: (item) => (
                <div className="flex gap-2">
                  <button
                    className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-indigo-600 transition-all"
                    title="Modifier"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleResetPassword(item)}
                    className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-amber-600 transition-all"
                    title="Réinitialiser MDP"
                  >
                    <Key className="w-4 h-4" />
                  </button>
                  {item.is_active ? (
                    <button
                      onClick={() => handleToggleActive(item)}
                      className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-amber-600 transition-all"
                      title="Désactiver"
                    >
                      <PauseCircle className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      onClick={() => handleToggleActive(item)}
                      className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-emerald-600 transition-all"
                      title="Activer"
                    >
                      <PlayCircle className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(item)}
                    className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-rose-600 transition-all"
                    title="Supprimer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )
            },
          ]}
        />
      )}
    </div>
  );
};