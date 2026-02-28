import React, { useState } from 'react';
import { Calendar as CalendarIcon, ClipboardList, CheckCircle2, History, AlertTriangle } from 'lucide-react';
import { KpiCard } from '../../components/shared/KpiCard';
import { DataTable } from '../../components/shared/DataTable';
import { StatusBadge } from '../../components/shared/StatusBadge';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';

export const AuditeurPlanning: React.FC = () => {
  const [events] = useState([
    { title: 'Audit L01 BBS', start: '2025-06-02', backgroundColor: '#2563eb', borderColor: '#2563eb' },
    { title: 'Audit L02 BBS', start: '2025-06-10', backgroundColor: '#dc2626', borderColor: '#dc2626' },
    { title: 'Audit L10 AVS', start: '2025-06-15', backgroundColor: '#059669', borderColor: '#059669' },
    { title: 'Audit L09 AVS', start: '2025-05-19', backgroundColor: '#d97706', borderColor: '#d97706' },
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-syne font-extrabold tracking-tight text-slate-900 mb-2">
          Mon <span className="text-blue-600">Planning</span> 📅
        </h1>
        <p className="text-slate-500 font-medium">Consultez vos audits assignés et gérez votre emploi du temps.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <div className="bg-white rounded-[32px] border border-slate-200 p-8 shadow-sm">
            <FullCalendar
              plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
              initialView="dayGridMonth"
              headerToolbar={{
                left: 'prev,next today',
                center: 'title',
                right: 'dayGridMonth,timeGridWeek'
              }}
              events={events}
              height="auto"
              locale="fr"
              eventClassNames="rounded-lg border-none px-2 py-1 text-[10px] font-bold"
            />
          </div>
        </div>

        <div className="space-y-8">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-6">Prochains Audits</h3>
            <div className="space-y-4">
              {[
                { type: 'TECHNIQUE', zone: 'L01 BBS', date: '02 Juin', color: 'bg-blue-500' },
                { type: 'SECURITE', zone: 'L02 BBS', date: '10 Juin', color: 'bg-rose-500' },
                { type: 'CERTIF.', zone: 'L10 AVS', date: '15 Juin', color: 'bg-emerald-500' },
              ].map((audit, i) => (
                <div key={i} className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100 hover:border-blue-200 transition-all cursor-pointer group">
                  <div className={cn("w-12 h-12 rounded-xl flex flex-col items-center justify-center text-white shrink-0", audit.color)}>
                    <span className="text-[10px] font-bold uppercase opacity-80">{audit.date.split(' ')[1]}</span>
                    <span className="text-sm font-black">{audit.date.split(' ')[0]}</span>
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">{audit.type}</div>
                    <div className="text-xs text-slate-500 font-medium">{audit.zone} — CMS2</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-3xl p-8 text-white shadow-xl shadow-blue-200 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-2xl" />
            <div className="relative z-10">
              <h4 className="text-lg font-bold mb-2">Besoin d'aide ?</h4>
              <p className="text-xs text-blue-100 mb-6 leading-relaxed">Consultez les guides d'audit ou contactez votre manager pour toute question technique.</p>
              <button className="px-6 py-3 bg-white text-blue-600 rounded-xl font-bold text-xs hover:bg-blue-50 transition-all">
                Voir la documentation
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

import { cn } from '../../lib/utils';
