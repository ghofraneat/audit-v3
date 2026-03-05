import React, { useEffect, useState } from 'react';
import { DataTable } from '../../components/shared/DataTable';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { Check, X, Eye, Mail, Loader2, X as Close } from 'lucide-react';
import { registrationApi, RegistrationRequest } from '../../api';

export const AdminDemandes: React.FC = () => {
  const [demandes,     setDemandes]     = useState<RegistrationRequest[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState('');
  const [tempPassword, setTempPassword] = useState<{ name: string; password: string } | null>(null);
  const [detailItem,   setDetailItem]   = useState<any | null>(null);
  const [resending,    setResending]    = useState<number | null>(null);

  const fetchDemandes = async () => {
    try {
      setLoading(true);
      const [pending, accepted, refused] = await Promise.all([
        registrationApi.getAll('PENDING'),
        registrationApi.getAll('ACCEPTED'),
        registrationApi.getAll('REFUSED'),
      ]);
      setDemandes([...pending, ...accepted, ...refused]);
    } catch {
      setError('Impossible de charger les demandes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDemandes(); }, []);

  const handleAccept = async (id: number, name: string) => {
    if (!confirm(`Accepter la demande de ${name} ?`)) return;
    try {
      const result = await registrationApi.accept(id);
      setTempPassword({ name, password: result.temporaryPassword });
      await fetchDemandes();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Erreur lors de l\'acceptation.');
    }
  };

  const handleRefuse = async (id: number, name: string) => {
    if (!confirm(`Refuser la demande de ${name} ?`)) return;
    try {
      await registrationApi.refuse(id);
      await fetchDemandes();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Erreur lors du refus.');
    }
  };

  // ✅ Renvoyer l'email
  const handleResendEmail = async (item: any) => {
    if (!confirm(`Renvoyer l'email à ${item.email} ?`)) return;
    setResending(item.id);
    try {
      if (item.status === 'ACCEPTED') {
        await registrationApi.resendWelcome(item.id);
      } else {
        await registrationApi.resendRefusal(item.id);
      }
      alert(`📧 Email renvoyé à ${item.email}`);
    } catch {
      alert('Erreur lors de l\'envoi de l\'email.');
    } finally {
      setResending(null);
    }
  };

  const pending  = demandes.filter(d => d.status === 'PENDING').length;
  const accepted = demandes.filter(d => d.status === 'ACCEPTED').length;

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });

  const tableData = demandes.map(d => ({
    id:      d.id,
    name:    `${d.first_name} ${d.last_name}`,
    email:   d.email,
    role:    d.requested_role,
    date:    formatDate(d.created_at),
    message: d.justification || '—',
    status:  d.status,
    raw:     d,
  }));

  return (
    <div className="space-y-8">

      {/* Mot de passe temporaire */}
      {tempPassword && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-emerald-800 mb-1">✅ Compte créé pour {tempPassword.name}</div>
            <div className="text-xs text-emerald-700">
              Mot de passe temporaire :
              <code className="ml-2 px-2 py-1 bg-white border border-emerald-200 rounded-lg font-mono font-bold text-emerald-800">
                {tempPassword.password}
              </code>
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
          <span className="px-4 py-2 bg-amber-50 text-amber-600 rounded-2xl text-xs font-bold border border-amber-100">{pending} en attente</span>
          <span className="px-4 py-2 bg-emerald-50 text-emerald-600 rounded-2xl text-xs font-bold border border-emerald-100">{accepted} acceptées</span>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-12 gap-3 text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm">Chargement des demandes...</span>
        </div>
      )}
      {error && <div className="px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-600 text-sm">{error}</div>}

      {!loading && !error && (
        <DataTable
          data={tableData}
          columns={[
            { header: 'Nom complet', accessor: 'name', className: 'font-bold text-slate-900' },
            { header: 'Email', accessor: (item) => <span className="font-mono text-xs">{item.email}</span> },
            { header: 'Rôle demandé', accessor: (item) => (
              <StatusBadge status={item.role} variant={item.role === 'MANAGER' ? 'info' : item.role === 'AUDITEUR' ? 'success' : 'orange'} />
            )},
            { header: 'Date', accessor: (item) => <span className="font-mono text-xs">{item.date}</span> },
            { header: 'Message', accessor: (item) => (
              <div className="max-w-xs truncate text-xs text-slate-500 italic">{item.message}</div>
            )},
            { header: 'Statut', accessor: (item) => (
              <StatusBadge
                status={item.status === 'PENDING' ? 'En attente' : item.status === 'ACCEPTED' ? 'Accepté' : 'Refusé'}
                variant={item.status === 'PENDING' ? 'warning' : item.status === 'ACCEPTED' ? 'success' : 'danger'}
              />
            )},
            {
              header: 'Actions',
              accessor: (item) => (
                <div className="flex gap-2">
                  {item.status === 'PENDING' ? (
                    <>
                      <button onClick={() => handleAccept(item.id, item.name)}
                        className="p-2 bg-emerald-50 text-emerald-600 rounded-xl hover:bg-emerald-600 hover:text-white transition-all"
                        title="Accepter">
                        <Check className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleRefuse(item.id, item.name)}
                        className="p-2 bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-600 hover:text-white transition-all"
                        title="Refuser">
                        <X className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    // ✅ Renvoyer email
                    <button
                      onClick={() => handleResendEmail(item)}
                      disabled={resending === item.id}
                      className="p-2 bg-slate-50 text-slate-500 rounded-xl hover:bg-indigo-50 hover:text-indigo-600 transition-all disabled:opacity-50"
                      title="Renvoyer l'email"
                    >
                      {resending === item.id
                        ? <Loader2 className="w-4 h-4 animate-spin" />
                        : <Mail className="w-4 h-4" />
                      }
                    </button>
                  )}
                  {/* ✅ Voir détails */}
                  <button
                    onClick={() => setDetailItem(item)}
                    className="p-2 bg-indigo-50 text-indigo-600 rounded-xl hover:bg-indigo-600 hover:text-white transition-all"
                    title="Voir détails"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                </div>
              )
            },
          ]}
        />
      )}

      {/* ✅ Modale détails */}
      {detailItem && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 bg-gradient-to-br from-indigo-50 to-purple-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">{detailItem.name}</h2>
                <p className="text-xs text-slate-500 mt-0.5">{detailItem.email}</p>
              </div>
              <button onClick={() => setDetailItem(null)} className="p-2 hover:bg-white rounded-xl transition-all">
                <Close className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {[
                { label: 'Rôle demandé',  value: detailItem.role },
                { label: 'Date de demande', value: detailItem.date },
                { label: 'Statut',        value: detailItem.status === 'PENDING' ? 'En attente' : detailItem.status === 'ACCEPTED' ? 'Accepté' : 'Refusé' },
                { label: 'Justification', value: detailItem.message },
              ].map(row => (
                <div key={row.label} className="flex justify-between items-start gap-4 py-3 border-b border-slate-50 last:border-0">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{row.label}</span>
                  <span className="text-sm font-bold text-slate-700 text-right">{row.value}</span>
                </div>
              ))}
            </div>
            {detailItem.status === 'PENDING' && (
              <div className="px-6 pb-6 flex gap-3">
                <button
                  onClick={() => { handleAccept(detailItem.id, detailItem.name); setDetailItem(null); }}
                  className="flex-1 py-3 bg-emerald-600 text-white rounded-2xl font-bold text-sm hover:bg-emerald-700 transition-all"
                >
                  ✅ Accepter
                </button>
                <button
                  onClick={() => { handleRefuse(detailItem.id, detailItem.name); setDetailItem(null); }}
                  className="flex-1 py-3 bg-rose-600 text-white rounded-2xl font-bold text-sm hover:bg-rose-700 transition-all"
                >
                  ❌ Refuser
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};