import React from 'react';
import { DataTable } from '../../components/shared/DataTable';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { Play, Edit2, Eye, Trash2, MapPin, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const MesAudits: React.FC = () => {
  const navigate = useNavigate();
  const data = [
    { id: 'AUD-2025-047', type: 'TECHNIQUE', zone: 'BBS CMS2', line: 'L01', equipment: 'Test fonctionnel', date: '2025-06-02', status: 'Planifié', checklist: 'ICT/TF/WC/WRY' },
    { id: 'AUD-2025-042', type: 'INTERNE', zone: 'AVS CMS2', line: 'L09', equipment: 'Banc wifi conduit', date: '2025-05-19', status: 'Terminé', checklist: 'ICT/BAV/WC', score: '91%' },
    { id: 'AUD-2025-049', type: 'SECURITE', zone: 'BBS CMS2', line: 'L02', equipment: 'Banc SENSI', date: '2025-06-10', status: 'Planifié', checklist: 'ICT/TF/WC/RY' },
    { id: 'AUD-2025-051', type: 'CERTIF.', zone: 'AVS CMS2', line: 'L07', equipment: 'Banc Audio_Vidéo', date: '2025-06-15', status: 'Planifié', checklist: 'ICT/BAV/BP3' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
            Mes <span className="text-blue-600">Audits</span> 📋
          </h1>
          <p className="text-slate-500 font-medium">Audits qui vous ont été affectés par le Manager.</p>
        </div>
        <div className="flex gap-2">
          <span className="px-4 py-2 bg-blue-50 text-blue-600 rounded-2xl text-xs font-bold border border-blue-100">4 audits assignés</span>
        </div>
      </div>

      <DataTable
        data={data}
        columns={[
          { header: 'Type', accessor: (item) => <StatusBadge status={item.type} variant={item.type === 'TECHNIQUE' ? 'info' : item.type === 'SECURITE' ? 'error' : 'warning'} /> },
          { header: 'Zone / Ligne', accessor: (item) => <div className="flex items-center gap-2 font-bold text-slate-700"><MapPin className="w-3 h-3 text-slate-400" />{item.zone} <span className="text-slate-400 font-mono text-[10px]">{item.line}</span></div> },
          { header: 'Équipement', accessor: 'equipment' },
          { header: 'Date', accessor: (item) => <div className="flex items-center gap-2 font-mono text-xs"><Clock className="w-3 h-3 text-slate-400" />{item.date}</div> },
          { header: 'Statut', accessor: (item) => <StatusBadge status={item.status} variant={item.status === 'Terminé' ? 'success' : 'info'} /> },
          { header: 'Checklist', accessor: (item) => <span className="text-[10px] font-bold text-slate-400 font-mono">{item.checklist}</span> },
          { 
            header: 'Actions', 
            accessor: (item) => (
              <div className="flex gap-2">
                {item.status === 'Planifié' && (
                  <button 
                    onClick={() => navigate(`/auditeur/audit/${item.id}/checklist`)}
                    className="p-2 bg-emerald-50 text-emerald-600 rounded-xl hover:bg-emerald-600 hover:text-white transition-all shadow-sm" 
                    title="Démarrer"
                  >
                    <Play className="w-4 h-4" />
                  </button>
                )}
                <button className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-blue-600 transition-all" title="Modifier">
                  <Edit2 className="w-4 h-4" />
                </button>
                <button className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-blue-600 transition-all" title="Détails">
                  <Eye className="w-4 h-4" />
                </button>
                <button className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-rose-600 transition-all" title="Supprimer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )
          },
        ]}
      />
    </div>
  );
};
