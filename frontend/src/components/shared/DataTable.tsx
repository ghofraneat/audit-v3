import React, { useState, useMemo } from 'react';
import { Search, Filter, ChevronDown, ChevronUp, MoreVertical } from 'lucide-react';
import { cn } from '../../lib/utils';

interface Column<T> {
  header: string;
  accessor: keyof T | ((item: T) => React.ReactNode);
  className?: string;
}

interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  onRowClick?: (item: T) => void;
  searchPlaceholder?: string;
}

export function DataTable<T extends { id: string | number }>({ data, columns, onRowClick, searchPlaceholder = "Rechercher..." }: DataTableProps<T>) {
  const [search, setSearch] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);

  const filteredData = useMemo(() => {
    let result = [...data];
    if (search) {
      result = result.filter((item) => 
        Object.values(item).some((val) => 
          String(val).toLowerCase().includes(search.toLowerCase())
        )
      );
    }
    return result;
  }, [data, search]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
      <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
        <div className="relative w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder={searchPlaceholder}
            className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-500 transition-all"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <button className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-all">
            <Filter className="w-4 h-4" />
            Filtres
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-slate-50/80">
              {columns.map((col, idx) => (
                <th key={idx} className={cn("px-6 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono border-b border-slate-100", col.className)}>
                  {col.header}
                </th>
              ))}
              <th className="px-6 py-4 border-b border-slate-100" />
            </tr>
          </thead>
          <tbody>
            {filteredData.map((item, idx) => (
              <tr 
                key={item.id} 
                className={cn(
                  "group transition-all duration-200 border-b border-slate-50 last:border-0",
                  onRowClick ? "cursor-pointer hover:bg-blue-50/30" : "hover:bg-slate-50/50"
                )}
                onClick={() => onRowClick?.(item)}
              >
                {columns.map((col, colIdx) => (
                  <td key={colIdx} className={cn("px-6 py-4 text-sm text-slate-600", col.className)}>
                    {typeof col.accessor === 'function' ? col.accessor(item) : (item[col.accessor] as React.ReactNode)}
                  </td>
                ))}
                <td className="px-6 py-4 text-right">
                  <button className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 transition-all opacity-0 group-hover:opacity-100">
                    <MoreVertical className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      
      {filteredData.length === 0 && (
        <div className="p-12 text-center">
          <div className="text-slate-300 mb-2">Aucune donnée trouvée</div>
          <p className="text-xs text-slate-400">Essayez de modifier vos filtres ou votre recherche</p>
        </div>
      )}
    </div>
  );
}


