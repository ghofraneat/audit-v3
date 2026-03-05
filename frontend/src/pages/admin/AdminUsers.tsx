import React, { useEffect, useState } from 'react';
import { DataTable } from '../../components/shared/DataTable';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { Edit2, Trash2, Key, PauseCircle, PlayCircle, Loader2, X, Info } from 'lucide-react';
import { usersApi, User } from '../../api';
import axios from 'axios';

export const AdminUsers: React.FC = () => {
  const [users,   setUsers]   = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [tempPassword,        setTempPassword]        = useState<{ name: string; password: string } | null>(null);
  const [createdUserPassword, setCreatedUserPassword] = useState<string | null>(null);
  const [isModalOpen,         setIsModalOpen]         = useState(false);
  const [newUser,             setNewUser]             = useState({ name: '', email: '', role: 'AUDITEUR' });

  // ✅ États modales
  const [editUser,   setEditUser]   = useState<User | null>(null);
  const [editForm,   setEditForm]   = useState({ name: '', role: '' });
  const [detailUser, setDetailUser] = useState<User | null>(null);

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

  const handleResetPassword = async (user: User) => {
    if (!confirm(`Réinitialiser le mot de passe de ${user.name} ?`)) return;
    try {
      const result = await usersApi.resetPassword(user.id);
      setTempPassword({ name: user.name, password: result.temporaryPassword });
    } catch {
      alert('Erreur lors de la réinitialisation.');
    }
  };

  const handleDelete = async (user: User) => {
    if (!confirm(`Supprimer définitivement le compte de ${user.name} ?`)) return;
    const token = localStorage.getItem('accessToken');
    try {
      await axios.delete(`http://localhost:4000/api/users/${user.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      await fetchUsers();
    } catch (error: any) {
      alert(error.response?.data?.message || 'Erreur lors de la suppression.');
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem('accessToken');
    try {
      const response = await axios.post('http://localhost:4000/api/users/add', newUser, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setCreatedUserPassword(response.data.temporaryPassword);
      setIsModalOpen(false);
      setNewUser({ name: '', email: '', role: 'AUDITEUR' });
      fetchUsers();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Erreur lors de l\'ajout.');
    }
  };

  // ✅ Ouvrir modale modifier
  const openEditModal = (user: User) => {
    setEditUser(user);
    setEditForm({ name: user.name, role: user.role });
  };

  // ✅ Sauvegarder modifications
  const handleSaveEdit = async () => {
    if (!editUser) return;
    try {
      await usersApi.update(editUser.id, { name: editForm.name, role: editForm.role as any });
      await fetchUsers();
      setEditUser(null);
    } catch {
      alert('Erreur lors de la modification.');
    }
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return 'Jamais';
    return new Date(dateStr).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  const tableData = users.map(u => ({
    ...u,
    status:  u.is_active ? 'Actif' : 'Inactif',
    created: formatDate(u.created_at),
    last:    u.last_login ? formatDate(u.last_login) : 'Jamais',
  }));

  return (
    <div className="space-y-8">

      {/* Mot de passe reset */}
      {tempPassword && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-amber-800 mb-1">🔑 Mot de passe réinitialisé pour {tempPassword.name}</div>
            <div className="text-xs text-amber-700">
              Mot de passe temporaire :
              <code className="ml-2 px-2 py-1 bg-white border border-amber-200 rounded-lg font-mono font-bold text-amber-800">{tempPassword.password}</code>
            </div>
          </div>
          <button onClick={() => setTempPassword(null)} className="text-amber-400 text-lg font-bold">×</button>
        </div>
      )}

      {/* Nouveau user créé */}
      {createdUserPassword && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start justify-between">
          <p className="text-sm text-emerald-800">
            Utilisateur créé et email envoyé !<br />
            <strong>Mot de passe :</strong> <span className="font-mono bg-white px-2 py-1 rounded">{createdUserPassword}</span>
          </p>
          <button onClick={() => setCreatedUserPassword(null)} className="text-emerald-400 text-lg font-bold">×</button>
        </div>
      )}

      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
            Utilisateurs <span className="text-indigo-600">enregistrés</span> 👥
          </h1>
          <p className="text-slate-500 font-medium">Gestion de tous les comptes.</p>
        </div>
        <button onClick={() => setIsModalOpen(true)}
          className="px-6 py-3 bg-indigo-600 text-white rounded-2xl font-bold text-sm shadow-xl shadow-indigo-200 hover:bg-indigo-700 transition-all">
          + Ajouter utilisateur
        </button>
      </div>

      {/* Modal ajouter */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <form onSubmit={handleAddUser} className="bg-white p-8 rounded-3xl w-full max-w-md shadow-2xl space-y-4">
            <h2 className="text-2xl font-bold text-slate-900">Ajouter un utilisateur</h2>
            <input type="text" placeholder="Nom complet" required className="w-full p-3 border rounded-xl"
              value={newUser.name} onChange={e => setNewUser({...newUser, name: e.target.value})} />
            <input type="email" placeholder="Email" required className="w-full p-3 border rounded-xl"
              value={newUser.email} onChange={e => setNewUser({...newUser, email: e.target.value})} />
            <select className="w-full p-3 border rounded-xl"
              value={newUser.role} onChange={e => setNewUser({...newUser, role: e.target.value})}>
              <option value="AUDITEUR">Auditeur</option>
              <option value="MANAGER">Manager</option>
              <option value="SUPERVISEUR">Superviseur</option>
              <option value="ADMIN">Admin</option>
            </select>
            <div className="flex justify-end gap-3 pt-4">
              <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-slate-600">Annuler</button>
              <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-xl">Créer et envoyer</button>
            </div>
          </form>
        </div>
      )}

      {/* ✅ Modal modifier */}
      {editUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white p-8 rounded-3xl w-full max-w-md shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-slate-900">Modifier l'utilisateur</h2>
              <button onClick={() => setEditUser(null)} className="p-2 hover:bg-slate-100 rounded-xl">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Nom complet</label>
                <input type="text" className="w-full p-3 border rounded-xl mt-1"
                  value={editForm.name} onChange={e => setEditForm({...editForm, name: e.target.value})} />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Rôle</label>
                <select className="w-full p-3 border rounded-xl mt-1"
                  value={editForm.role} onChange={e => setEditForm({...editForm, role: e.target.value})}>
                  <option value="AUDITEUR">Auditeur</option>
                  <option value="MANAGER">Manager</option>
                  <option value="SUPERVISEUR">Superviseur</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl text-xs text-slate-500">
                Email : <span className="font-mono text-slate-700">{editUser.email}</span>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button onClick={() => setEditUser(null)} className="px-4 py-2 text-slate-600">Annuler</button>
              <button onClick={handleSaveEdit} className="px-6 py-2 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all">
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ✅ Modal détails */}
      {detailUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 bg-gradient-to-br from-indigo-50 to-purple-50 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg">
                  {detailUser.name.charAt(0)}
                </div>
                <div>
                  <h2 className="font-bold text-slate-900">{detailUser.name}</h2>
                  <p className="text-xs text-slate-500">{detailUser.email}</p>
                </div>
              </div>
              <button onClick={() => setDetailUser(null)} className="p-2 hover:bg-white rounded-xl">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="p-6 space-y-1">
              {[
                { label: 'Rôle',             value: detailUser.role },
                { label: 'Statut',           value: detailUser.is_active ? 'Actif' : 'Inactif' },
                { label: 'Créé le',          value: formatDate(detailUser.created_at) },
                { label: 'Dernière connexion', value: detailUser.last_login ? formatDate(detailUser.last_login) : 'Jamais' },
                { label: 'Changer MDP requis', value: detailUser.must_change_password ? 'Oui' : 'Non' },
              ].map(row => (
                <div key={row.label} className="flex justify-between py-3 border-b border-slate-50 last:border-0">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{row.label}</span>
                  <span className="text-sm font-bold text-slate-700">{row.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center py-12 gap-3 text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm">Chargement des utilisateurs...</span>
        </div>
      )}
      {error && <div className="px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-600 text-sm">{error}</div>}

      {!loading && !error && (
        <DataTable
          data={tableData}
          columns={[
            { header: 'Utilisateur', accessor: (item) => (
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-600 text-xs">
                  {item.name.split(' ').map((n: string) => n[0]).join('')}
                </div>
                <div className="font-bold text-slate-900">{item.name}</div>
              </div>
            )},
            { header: 'Email', accessor: (item) => <span className="font-mono text-xs text-slate-500">{item.email}</span> },
            { header: 'Rôle', accessor: (item) => <StatusBadge status={item.role} variant={item.role === 'ADMIN' ? 'purple' : item.role === 'MANAGER' ? 'info' : 'success'} /> },
            { header: 'Statut', accessor: (item) => <StatusBadge status={item.status} variant={item.is_active ? 'success' : 'default'} /> },
            { header: 'Création', accessor: (item) => <span className="font-mono text-xs">{item.created}</span> },
            { header: 'Dernière connexion', accessor: (item) => <span className="font-mono text-xs">{item.last}</span> },
            { header: 'Actions', accessor: (item) => (
              <div className="flex gap-2">
                {/* ✅ Modifier */}
                <button onClick={() => openEditModal(item)}
                  className="p-2 hover:bg-indigo-50 rounded-xl text-slate-400 hover:text-indigo-600 transition-all" title="Modifier">
                  <Edit2 className="w-4 h-4" />
                </button>
                {/* Réinitialiser MDP */}
                <button onClick={() => handleResetPassword(item)}
                  className="p-2 hover:bg-amber-50 rounded-xl text-slate-400 hover:text-amber-600 transition-all" title="Réinitialiser MDP">
                  <Key className="w-4 h-4" />
                </button>
                {/* Activer/Désactiver */}
                {item.is_active ? (
                  <button onClick={() => handleToggleActive(item)}
                    className="p-2 hover:bg-amber-50 rounded-xl text-slate-400 hover:text-amber-600 transition-all" title="Désactiver">
                    <PauseCircle className="w-4 h-4" />
                  </button>
                ) : (
                  <button onClick={() => handleToggleActive(item)}
                    className="p-2 hover:bg-emerald-50 rounded-xl text-slate-400 hover:text-emerald-600 transition-all" title="Activer">
                    <PlayCircle className="w-4 h-4" />
                  </button>
                )}
                {/* ✅ Détails */}
                <button onClick={() => setDetailUser(item)}
                  className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-600 transition-all" title="Détails">
                  <Info className="w-4 h-4" />
                </button>
                {/* Supprimer */}
                <button onClick={() => handleDelete(item)}
                  className="p-2 hover:bg-rose-50 rounded-xl text-slate-400 hover:text-rose-600 transition-all" title="Supprimer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )},
          ]}
        />
      )}
    </div>
  );
};