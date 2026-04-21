import React, { useEffect, useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { Sun, Moon, Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../../lib/utils';

interface SidebarProps {
  items: {
    label:       string;
    icon:        React.ReactNode;
    path:        string;
    badge?:      string | number;
    badgeColor?: string;
  }[];
  activePath:  string;
  onItemClick: (path: string) => void;
  variant?:    'admin' | 'manager' | 'auditeur' | 'superviseur';
}

const roleGradient: Record<string, string> = {
  ADMIN:       'from-indigo-500 to-violet-600',
  MANAGER:     'from-blue-500 to-cyan-500',
  SUPERVISEUR: 'from-teal-500 to-emerald-500',
  AUDITEUR:    'from-amber-500 to-orange-500',
};

const settingsPath: Record<string, string> = {
  admin:       '/admin/settings',
  manager:     '/manager/performance',   // correspond au menuItem existant
  superviseur: '/superviseur/dashboard', // superviseur n'a pas de settings dédié
  auditeur:    '/auditeur/planning',
};

export const Sidebar: React.FC<SidebarProps> = ({
  items, activePath, onItemClick, variant = 'manager'
}) => {
  const { user } = useAuthStore();
  const { isDarkMode, toggleTheme } = useThemeStore();
  const navigate = useNavigate();

  // Sync photo avec Topbar via localStorage
  const [photo, setPhoto] = useState<string | null>(
    () => localStorage.getItem('userPhoto')
  );

  useEffect(() => {
    const sync = () => setPhoto(localStorage.getItem('userPhoto'));
    window.addEventListener('storage', sync);
    const id = setInterval(sync, 1500);
    return () => { window.removeEventListener('storage', sync); clearInterval(id); };
  }, []);

  const gradient = roleGradient[user?.role ?? ''] ?? 'from-primary to-accent';
  const initials = (user?.name ?? '')
    .trim().split(' ')
    .map(w => w[0] ?? '').join('')
    .slice(0, 2).toUpperCase() || 'U';

  // Navigation sécurisée — utilise onItemClick pour rester dans le même layout
  const goToSettings = (e: React.MouseEvent) => {
    e.stopPropagation();
    const path = settingsPath[variant ?? 'manager'];
    if (path) onItemClick(path);
  };

  return (
    <aside className="w-64 flex flex-col fixed inset-y-0 left-0 z-50 border-r transition-colors duration-300 bg-slate-900 text-white border-slate-800">

      {/* Logo */}
      <div className="p-6 border-b border-white/10">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xl text-white shadow-lg bg-gradient-to-br from-primary to-accent">
            A
          </div>
          <span className="font-display font-extrabold tracking-tight text-lg">
            AUDIT<span className="text-primary">PRO</span><span className="text-accent">360</span>
          </span>
        </div>

        {/* User card */}
        <div
          onClick={goToSettings}
          className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 transition-all group cursor-pointer"
          title="Paramètres du compte"
        >
          {/* Avatar */}
          <div className={cn(
            'w-11 h-11 rounded-full shrink-0 overflow-hidden ring-2 ring-white/10 group-hover:ring-primary/60 transition-all',
            'flex items-center justify-center text-white text-sm font-bold shadow-lg',
            `bg-gradient-to-br ${gradient}`
          )}>
            {photo
              ? <img src={photo} alt="avatar" className="w-full h-full object-cover" />
              : initials
            }
          </div>

          <div className="flex-1 overflow-hidden">
            <div className="text-sm font-bold text-white truncate group-hover:text-primary transition-colors">
              {user?.name ?? 'Utilisateur'}
            </div>
            <div className="text-[10px] text-slate-400 font-mono uppercase tracking-widest mt-0.5">
              {user?.role ?? '—'}
            </div>
          </div>

          <Settings className="w-3.5 h-3.5 text-slate-600 group-hover:text-primary group-hover:rotate-45 transition-all duration-300 shrink-0" />
        </div>
      </div>

      {/* Nav items */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        {items.map((item) => (
          <button
            key={item.path}
            onClick={() => onItemClick(item.path)}
            className={cn(
              'w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-all duration-200',
              activePath === item.path
                ? 'bg-primary text-white shadow-lg shadow-primary/20'
                : 'text-slate-400 hover:bg-white/5 hover:text-white'
            )}
          >
            <span className="text-lg opacity-80">{item.icon}</span>
            <span className="flex-1 text-left">{item.label}</span>
            {item.badge !== undefined && (
              <span className={cn(
                'px-2 py-0.5 rounded-full text-[10px] font-bold font-mono',
                item.badgeColor ?? 'bg-red-500 text-white'
              )}>
                {item.badge}
              </span>
            )}
          </button>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-white/10 space-y-3">
        <div className="flex items-center gap-2">

          {/* Theme toggle */}
          <button
            onClick={(e) => { e.stopPropagation(); toggleTheme(); }}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-slate-400 hover:text-white hover:bg-white/10 transition-all"
          >
            {isDarkMode
              ? <><Sun className="w-4 h-4 text-amber-400" /><span className="text-[10px] font-bold">Clair</span></>
              : <><Moon className="w-4 h-4 text-indigo-400" /><span className="text-[10px] font-bold">Sombre</span></>
            }
          </button>

          {/* Settings */}
          <button
            onClick={goToSettings}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-slate-400 hover:text-white hover:bg-white/10 transition-all"
          >
            <Settings className="w-4 h-4" />
            <span className="text-[10px] font-bold">Compte</span>
          </button>
        </div>

        {/* Status */}
        <div className="text-[10px] text-slate-500 font-mono space-y-0.5">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>Système connecté</span>
          </div>
          <div>v2.1.0 — AVS/BBS CMS2</div>
        </div>
      </div>
    </aside>
  );
};

