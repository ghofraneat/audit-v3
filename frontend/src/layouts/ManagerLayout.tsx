import React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '../components/shared/Sidebar';
import { Topbar } from '../components/shared/Topbar';
import {
  LayoutDashboard, ClipboardList, Zap, Map, Calendar,
  BarChart3, Users, Settings, Sparkles, Activity, Shield,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChatbotWidget } from '../components/shared/ChatbotWidget';

export const ManagerLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const isRapports = location.pathname === '/manager/rapports';

  const menuItems = [
    { label: 'Dashboard',          icon: <LayoutDashboard />, path: '/manager/dashboard'    },
    { label: 'Missions',           icon: <ClipboardList />,   path: '/manager/missions', badge: 12 },
    { label: 'Planification',      icon: <Calendar />,        path: '/manager/planification' },
    { label: 'Mon Tracker',        icon: <Zap />,             path: '/manager/tracker'       },
    { label: 'Cartographie',       icon: <Map />,             path: '/manager/cartographie'  },
    { label: 'Rapports',           icon: <BarChart3 />,       path: '/manager/rapports'      },
    { label: 'Équipes',            icon: <Users />,           path: '/manager/commentaires'  },
    { label: 'Recommandations IA', icon: <Sparkles />,        path: '/manager/propositions'  },
    { label: 'Performance IA',     icon: <Activity />,        path: '/manager/performance'   },
    { label: 'Politiques',         icon: <Shield />,          path: '/manager/politiques'    },
    { label: 'Paramètres', icon: <Settings />, path: '/manager/settings' },
  ];

  const currentTitle = menuItems.find(item => item.path === location.pathname)?.label || 'Dashboard';

  return (
    <div className={`min-h-screen flex transition-colors duration-300 ${isRapports ? 'bg-[#0f172a]' : 'bg-slate-50 dark:bg-dark-bg'}`}>
      <Sidebar
        items={menuItems}
        activePath={location.pathname}
        onItemClick={(path) => navigate(path)}
        variant="manager"
      />

      <div className="flex-1 ml-64 flex flex-col min-h-screen relative">
        {/* Background Effect */}
        <div className="absolute inset-0 pointer-events-none opacity-[0.03] dark:opacity-[0.05] z-0 overflow-hidden">
          <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-primary rounded-full blur-[120px] -mr-96 -mt-96" />
          <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-accent rounded-full blur-[100px] -ml-64 -mb-64" />
        </div>

        <Topbar title={currentTitle} />

        <main className={`flex-1 p-8 relative z-10 ${isRapports ? 'bg-[#0f172a]' : ''}`}>
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>

      <ChatbotWidget />
    </div>
  );
};