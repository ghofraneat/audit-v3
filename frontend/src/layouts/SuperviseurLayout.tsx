import React from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Sidebar } from '../components/shared/Sidebar';
import { Topbar } from '../components/shared/Topbar';
import { LayoutGrid, BarChart3, CheckSquare, ShieldAlert } from 'lucide-react';
import { ChatbotWidget } from '../components/shared/ChatbotWidget';

export const SuperviseurLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const menuItems = [
    { label: 'Vue d\'ensemble', icon: <LayoutGrid />, path: '/superviseur/dashboard' },
    { label: 'Rapports & KPIs', icon: <BarChart3 />, path: '/superviseur/rapports' },
    { label: 'Plan d\'Actions', icon: <CheckSquare />, path: '/superviseur/actions' },
  ];

  const currentTitle = menuItems.find(item => item.path === location.pathname)?.label || 'Supervision';

  return (
    <div className="min-h-screen bg-slate-900 flex">
      <Sidebar 
        items={menuItems} 
        activePath={location.pathname} 
        onItemClick={(path) => navigate(path)} 
        variant="superviseur"
      />
      
      <div className="flex-1 ml-64 flex flex-col min-h-screen">
        <div className="bg-rose-600/10 border-b border-rose-500/20 px-8 py-2 flex items-center justify-center gap-2 text-rose-400 text-[10px] font-bold uppercase tracking-widest">
          <ShieldAlert className="w-3 h-3" />
          Mode Lecture Seule — Aucune modification possible
        </div>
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

