import React, { useEffect, useState } from 'react';
import { Sun, Cloud, CloudRain, Wind, Bell, User } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

export const Topbar: React.FC<{ title: string; actions?: React.ReactNode }> = ({ title, actions }) => {
  const { user } = useAuthStore();
  const [time, setTime] = useState(new Date());
  const [weather] = useState({ temp: 24, icon: <Sun className="w-4 h-4 text-amber-500" />, label: 'Ensoleillé' });

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const getWelcomeMessage = () => {
    const hour = time.getHours();
    if (hour < 12) return 'Bonjour';
    if (hour < 18) return 'Bon après-midi';
    return 'Bonsoir';
  };

  return (
    <header className="h-20 bg-white/80 dark:bg-dark-surface/80 backdrop-blur-md border-b border-slate-100 dark:border-white/5 px-8 flex items-center justify-between sticky top-0 z-40">
      <div>
        <h2 className="text-xl font-display font-black tracking-tight text-slate-900 dark:text-white">{title}</h2>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          {getWelcomeMessage()}, <span className="text-primary">{user?.name || 'Utilisateur'}</span> ◎ {time.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>

      <div className="flex items-center gap-6">
        <div className="flex items-center gap-3 px-4 py-2 bg-slate-50 dark:bg-white/5 rounded-2xl border border-slate-100 dark:border-white/5">
          {weather.icon}
          <div className="flex flex-col">
            <span className="text-xs font-black text-slate-700 dark:text-slate-200 leading-none">{weather.temp}°C</span>
            <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">{weather.label}</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {actions}
          <button className="p-2.5 bg-slate-50 dark:bg-white/5 text-slate-400 rounded-xl hover:text-primary hover:bg-primary/10 transition-all relative">
            <Bell className="w-5 h-5" />
            <span className="absolute top-2 right-2 w-2 h-2 bg-danger rounded-full border-2 border-white dark:border-dark-surface" />
          </button>
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white shadow-lg shadow-primary/20">
            <User className="w-5 h-5" />
          </div>
        </div>
      </div>
    </header>
  );
};
