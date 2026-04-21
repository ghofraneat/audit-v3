import React from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Sidebar } from '../components/shared/Sidebar';
import { Topbar } from '../components/shared/Topbar';
import { Calendar, ClipboardList, CheckSquare, History, BarChart3, MessageSquare } from 'lucide-react';
import { ChatbotWidget } from '../components/shared/ChatbotWidget';


export const AuditeurLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const menuItems = [
    { label: 'Mon Planning',  icon: <Calendar />,     path: '/auditeur/planning'   },
    { label: 'Mes Audits',    icon: <ClipboardList />, path: '/auditeur/audits',    badge: 4, badgeColor: 'bg-blue-500' },
    { label: 'Gérer Actions', icon: <CheckSquare />,   path: '/auditeur/actions',   badge: 2 },
    { label: 'Historique',    icon: <History />,       path: '/auditeur/historique' },
    { label: 'Rapports & KPIs', icon: <BarChart3 />,   path: '/auditeur/rapports'  },
    { label: 'Commentaires',  icon: <MessageSquare />, path: '/auditeur/commentaires' },
  ];

  const currentTitle = menuItems.find(item => item.path === location.pathname)?.label || 'Espace Auditeur';

  return (
    // ✅ Ajout de dark:bg-dark-bg pour le fond principal
    <div className="min-h-screen bg-slate-50 dark:bg-dark-bg flex transition-colors duration-300">
      <Sidebar
        items={menuItems}
        activePath={location.pathname}
        onItemClick={(path) => navigate(path)}
        variant="auditeur"
      />

      {/* ✅ Ajout de dark:bg-dark-bg sur la zone de contenu */}
      <div className="flex-1 ml-64 flex flex-col min-h-screen bg-slate-50 dark:bg-dark-bg transition-colors duration-300">
        <Topbar title={currentTitle} />
        <main className="flex-1 p-8">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>

      <ChatbotWidget />
    </div>
  );
};

