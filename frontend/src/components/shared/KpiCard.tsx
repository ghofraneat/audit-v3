import React from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '../../lib/utils';

interface KpiCardProps {
  label: string;
  value: string | number;
  subValue?: string;
  trend?: number;
  color?: string;
  icon?: React.ReactNode;
}

export const KpiCard: React.FC<KpiCardProps> = ({ label, value, subValue, trend, color = 'blue', icon }) => {
  const colors = {
    blue: 'text-blue-600 bg-blue-50 border-blue-100',
    green: 'text-emerald-600 bg-emerald-50 border-emerald-100',
    red: 'text-rose-600 bg-rose-50 border-rose-100',
    yellow: 'text-amber-600 bg-amber-50 border-amber-100',
    purple: 'text-indigo-600 bg-indigo-50 border-indigo-100',
  };

  const accentColors = {
    blue: 'bg-blue-600',
    green: 'bg-emerald-600',
    red: 'bg-rose-600',
    yellow: 'bg-amber-600',
    purple: 'bg-indigo-600',
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 relative overflow-hidden group hover:border-blue-400 transition-all duration-300 shadow-sm hover:shadow-md">
      <div className={cn("absolute top-0 left-0 right-0 h-1", accentColors[color as keyof typeof accentColors])} />
      
      <div className="flex justify-between items-start mb-4">
        <div className="space-y-1">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono">{label}</p>
          <h3 className={cn("text-3xl font-syne font-extrabold", colors[color as keyof typeof colors].split(' ')[0])}>
            {value}
          </h3>
        </div>
        {icon && (
          <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-lg", colors[color as keyof typeof colors])}>
            {icon}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between mt-2">
        <div className="text-[11px] text-slate-500 font-medium">
          {subValue}
        </div>
        {trend !== undefined && (
          <div className={cn(
            "flex items-center gap-1 text-[10px] font-bold font-mono px-2 py-0.5 rounded-full",
            trend >= 0 ? "text-emerald-600 bg-emerald-50" : "text-rose-600 bg-rose-50"
          )}>
            {trend >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {Math.abs(trend)}%
          </div>
        )}
      </div>
    </div>
  );
};


