import React, { useEffect, useState } from 'react';
import { DataTable } from '../../components/shared/DataTable';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { Check, X, Eye, Mail, Loader2 } from 'lucide-react';
import { registrationApi, RegistrationRequest } from '../../api';

export const AdminDemandes: React.FC = () => {
  const [demandes, setDemandes]   = useState<RegistrationRequest[]>([]);
  const [loading,  setLoading]    = useState(true);
  const [error,    setError]      = useState('');
  // Pour afficher le mot de passe temporaire après acceptation
  const [tempPassword, setTempPassword] = useState<{ name: string; password: string } | null>(null);

  // ── Charger les demandes depuis le backend ──
  const fetchDemandes = async () => {
    try {
      setLoading(true);
      // Charger PENDING + ACCEPTED + REFUSED
      const [pending, accepted, refused] = await Promise.all([
        registrationApi.getAll('PENDING'),
        registrationApi.getAll('ACCEPTED'),
        registrationApi.getAll('REFUSED'),
      ]);
      setDemandes([...pending, ...accepted, ...refused]);
    } catch (err) {
      setError('Impossible de charger les demandes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDemandes(); }, []);

  // ── Accepter une demande ──
  const handleAccept = async (id: number, name: string) => {
    if (!confirm(`Accepter la demande de ${name} ?`)) return;
    try {
      const result = await registrationApi.accept(id);
      setTempPassword({ name, password: result.temporaryPassword });
      await fetchDemandes(); // Rafraîchir la liste
    } catch (err: any) {
      alert(err.response?.data?.message || 'Erreur lors de l\'acceptation.');
    }
  };

  // ── Refuser une demande ──
  const handleRefuse = async (id: number, name: string) => {
    if (!confirm(`Refuser la demande de ${name} ?`)) return;
    try {
      await registrationApi.refuse(id);
      await fetchDemandes();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Erreur lors du refus.');
    }
  };

  // ── Compteurs ──
  const pending  = demandes.filter(d => d.status === 'PENDING').length;
  const accepted = demandes.filter(d => d.status === 'ACCEPTED').length;

  // ── Formater la date ──
  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });

  // ── Table data ──
  const tableData = demandes.map(d => ({
    id:      d.id,
    name:    `${d.first_name} ${d.last_name}`,
    email:   d.email,
    role:    d.requested_role,
    date:    formatDate(d.created_at),
    message: d.justification || '—',
    status:  d.status,
  }));

  return (
    <div className="space-y-8">

      {/* ── Mot de passe temporaire ── */}
      {tempPassword && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-emerald-800 mb-1">✅ Compte créé pour {tempPassword.name}</div>
            <div className="text-xs text-emerald-700">
              Mot de passe temporaire :
              <code className="ml-2 px-2 py-1 bg-white border border-emerald-200 rounded-lg font-mono font-bold text-emerald-800">
                {tempPassword.password}
              </code>
              <span className="ml-2 text-emerald-600">(à communiquer à l'utilisateur)</span>
            </div>
          </div>
          <button onClick={() => setTempPassword(null)} className="text-emerald-400 hover:text-emerald-600 text-lg font-bold">×</button>
        </div>
      )}

      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
            Demandes <span className="text-indigo-600">reçues</span> 📥
          </h1>
          <p className="text-slate-500 font-medium">Gérez les demandes de création de comptes.</p>
        </div>
        <div className="flex gap-2">
          <span className="px-4 py-2 bg-amber-50 text-amber-600 rounded-2xl text-xs font-bold border border-amber-100">
            {pending} en attente
          </span>
          <span className="px-4 py-2 bg-emerald-50 text-emerald-600 rounded-2xl text-xs font-bold border border-emerald-100">
            {accepted} acceptées
          </span>
        </div>
      </div>

      {/* ── États ── */}
      {loading && (
        <div className="flex items-center justify-center py-12 gap-3 text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm">Chargement des demandes...</span>
        </div>
      )}

      {error && (
        <div className="px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-600 text-sm">{error}</div>
      )}

      {!loading && !error && (
        <DataTable
          data={tableData}
          columns={[
            { header: 'Nom complet', accessor: 'name', className: 'font-bold text-slate-900' },
            { header: 'Email', accessor: (item) => <span className="font-mono text-xs">{item.email}</span> },
            { header: 'Rôle demandé', accessor: (item) => (
                <StatusBadge
                  status={item.role}
                  variant={item.role === 'MANAGER' ? 'info' : item.role === 'AUDITEUR' ? 'success' : 'orange'}
                />
              )
            },
            { header: 'Date', accessor: (item) => <span className="font-mono text-xs">{item.date}</span> },
            { header: 'Message', accessor: (item) => (
                <div className="max-w-xs truncate text-xs text-slate-500 italic">{item.message}</div>
              )
            },
            { header: 'Statut', accessor: (item) => (
                <StatusBadge
                  status={item.status === 'PENDING' ? 'En attente' : item.status === 'ACCEPTED' ? 'Accepté' : 'Refusé'}
                  variant={item.status === 'PENDING' ? 'warning' : item.status === 'ACCEPTED' ? 'success' : 'danger'}
                />
              )
            },
            {
              header: 'Actions',
              accessor: (item) => (
                <div className="flex gap-2">
                  {item.status === 'PENDING' ? (
                    <>
                      <button
                        onClick={() => handleAccept(item.id, item.name)}
                        className="p-2 bg-emerald-50 text-emerald-600 rounded-xl hover:bg-emerald-600 hover:text-white transition-all shadow-sm"
                        title="Accepter"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleRefuse(item.id, item.name)}
                        className="p-2 bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-600 hover:text-white transition-all shadow-sm"
                        title="Refuser"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <button className="p-2 bg-slate-50 text-slate-400 rounded-xl hover:bg-slate-100 transition-all shadow-sm">
                      <Mail className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    className="p-2 bg-indigo-50 text-indigo-600 rounded-xl hover:bg-indigo-600 hover:text-white transition-all shadow-sm"
                    title="Détails"
                  >
                    <Eye className="w-4 h-4" />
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