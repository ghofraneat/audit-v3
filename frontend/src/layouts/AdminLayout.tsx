import React from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Sidebar } from '../components/shared/Sidebar';
import { Topbar } from '../components/shared/Topbar';
import { LayoutGrid, Inbox, Users, Settings, LogOut } from 'lucide-react';
import { ChatbotWidget } from '../components/shared/ChatbotWidget';


export const AdminLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const menuItems = [
    { label: 'Vue d\'ensemble', icon: <LayoutGrid />, path: '/admin/dashboard' },
    { label: 'Demandes reçues', icon: <Inbox />, path: '/admin/demandes', badge: 3 },
    { label: 'Utilisateurs', icon: <Users />, path: '/admin/users' },
    { label: 'Paramètres', icon: <Settings />, path: '/admin/settings' },
  ];

  const currentTitle = menuItems.find(item => item.path === location.pathname)?.label || 'Administration';

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar 
        items={menuItems} 
        activePath={location.pathname} 
        onItemClick={(path) => navigate(path)} 
        variant="admin"
      />
      
      <div className="flex-1 ml-64 flex flex-col min-h-screen">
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
