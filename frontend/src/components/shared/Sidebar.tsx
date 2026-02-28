import React from 'react';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { UserRole } from '../../types';
import { Sun, Moon, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface SidebarProps {
  items: {
    label: string;
    icon: React.ReactNode;
    path: string;
    badge?: string | number;
    badgeColor?: string;
  }[];
  activePath: string;
  onItemClick: (path: string) => void;
  variant?: 'admin' | 'manager' | 'auditeur' | 'superviseur';
}

export const Sidebar: React.FC<SidebarProps> = ({ items, activePath, onItemClick, variant = 'manager' }) => {
  const { user, logout } = useAuthStore();
  const { isDarkMode, toggleTheme } = useThemeStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/auth/login');
  };

  return (
    <aside className={cn(
      "w-64 flex flex-col fixed inset-y-0 left-0 z-50 border-r transition-colors duration-300",
      "bg-slate-900 text-white border-slate-800"
    )}>
      <div className="p-6 border-b border-white/10">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xl text-white shadow-lg bg-gradient-to-br from-primary to-accent">
            A
          </div>
          <span className="font-display font-extrabold tracking-tight text-lg">
            AUDIT<span className="text-primary">PRO</span><span className="text-accent">360</span>
          </span>
        </div>

        <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold">
            {user?.name?.charAt(0) || 'U'}
          </div>
          <div className="overflow-hidden">
            <div className="text-sm font-bold truncate">{user?.name || 'Utilisateur'}</div>
            <div className="text-[10px] text-slate-400 font-mono uppercase tracking-wider">{user?.role || 'ROLE'}</div>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        {items.map((item) => (
          <button
            key={item.path}
            onClick={() => onItemClick(item.path)}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-all duration-200 border-l-4 border-transparent",
              activePath === item.path 
                ? "bg-primary text-white shadow-lg shadow-primary/20"
                : "text-slate-400 hover:bg-white/5 hover:text-white"
            )}
          >
            <span className="text-lg opacity-80">{item.icon}</span>
            <span className="flex-1 text-left">{item.label}</span>
            {item.badge && (
              <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-bold font-mono", item.badgeColor || "bg-red-500 text-white")}>
                {item.badge}
              </span>
            )}
          </button>
        ))}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-4">
        <div className="flex items-center justify-between">
          <button 
            onClick={toggleTheme}
            className="p-2 rounded-xl bg-white/5 border border-white/10 text-slate-400 hover:text-white hover:bg-white/10 transition-all"
            title={isDarkMode ? "Passer au mode clair" : "Passer au mode sombre"}
          >
            {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          
          <button 
            onClick={handleLogout}
            className="p-2 rounded-xl bg-white/5 border border-white/10 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-all"
            title="Se déconnecter"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>

        <div className="text-[10px] text-slate-500 font-mono">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
            <span>Système connecté</span>
          </div>
          <div>v2.1.0 — AVS/BBS CMS2</div>
        </div>
      </div>
    </aside>
  );
};

import { cn } from '../../lib/utils';
