import React from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { cn } from '../../lib/utils';
import { ChevronRight, Activity, Plus } from 'lucide-react';

// Fix Leaflet marker icons
const DefaultIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

interface CartoMapProps {
  zones: any[];
  onZoneSelect: (zone: any) => void;
}

export const CartoMap: React.FC<CartoMapProps> = ({ zones, onZoneSelect }) => {
  // Mock coordinates for the factory zones
  const center: [number, number] = [36.8065, 10.1815]; // Tunis area

  // Helper to get color based on zone status (mocked for now)
  const getStatusColor = (idx: number) => {
    const statuses = ['bg-primary', 'bg-warning', 'bg-danger', 'bg-slate-400'];
    return statuses[idx % 4];
  };

  return (
    <div className="h-[600px] w-full rounded-[40px] overflow-hidden border border-slate-200 dark:border-white/5 shadow-2xl relative group">
      <MapContainer 
        {...({ center, zoom: 15, className: "h-full w-full grayscale contrast-125 dark:invert" } as any)}
      >
        <TileLayer
          {...({
            url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          } as any)}
        />
        {zones.map((zone, idx) => (
          <Marker 
            key={zone.id} 
            position={zone.coords}
            eventHandlers={{
              click: () => onZoneSelect(zone),
            }}
          >
            <Popup className="custom-popup">
              <div className="p-4 min-w-[200px] bg-white dark:bg-dark-surface rounded-2xl">
                <div className="flex items-center gap-2 mb-2">
                  <div className={cn("w-2 h-2 rounded-full animate-pulse", getStatusColor(idx))} />
                  <div className="font-display font-black text-slate-900 dark:text-white">{zone.name}</div>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    <span>Lignes Actives</span>
                    <span className="text-slate-900 dark:text-white">{zone.lines.length}</span>
                  </div>
                  <div className="w-full h-1 bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-primary" style={{ width: '80%' }} />
                  </div>
                  <button className="w-full py-2 bg-primary/10 text-primary rounded-lg text-[10px] font-bold hover:bg-primary hover:text-white transition-all">
                    Détails de l'unité
                  </button>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
      
      {/* Overlay for "Innovative" feel */}
      <div className="absolute top-6 right-6 z-[1000] space-y-4">
        <div className="bg-white/90 dark:bg-dark-surface/90 backdrop-blur-xl p-6 rounded-[32px] border border-slate-200 dark:border-white/5 shadow-2xl w-72">
          <div className="flex items-center justify-between mb-6">
            <h4 className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest font-mono">Status Monitor</h4>
            <div className="flex gap-1">
              <div className="w-1 h-1 rounded-full bg-primary" />
              <div className="w-1 h-1 rounded-full bg-primary opacity-50" />
              <div className="w-1 h-1 rounded-full bg-primary opacity-20" />
            </div>
          </div>
          
          <div className="space-y-4">
            {[
              { label: 'Conforme', color: 'bg-primary', count: 12 },
              { label: 'En cours', color: 'bg-warning', count: 4 },
              { label: 'Non-conforme', color: 'bg-danger', count: 2 },
              { label: 'Non audité', color: 'bg-slate-400', count: 8 },
            ].map((status, idx) => (
              <div key={idx} className="flex items-center justify-between group/item">
                <div className="flex items-center gap-3">
                  <div className={cn("w-2.5 h-2.5 rounded-full shadow-sm", status.color)} />
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{status.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono font-bold text-slate-400">{status.count}</span>
                  <ChevronRight className="w-3 h-3 text-slate-300 opacity-0 group-hover/item:opacity-100 transition-all" />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-6 border-t border-slate-100 dark:border-white/5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Risque Global</span>
              <span className="text-xs font-black text-emerald-500">FAIBLE</span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500" style={{ width: '24%' }} />
            </div>
          </div>
        </div>

        {/* Processing Chain Indicator */}
        <div className="bg-secondary/90 backdrop-blur-xl p-4 rounded-[24px] border border-white/5 shadow-2xl flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
            <Activity className="w-5 h-5 text-primary animate-pulse" />
          </div>
          <div>
            <div className="text-[8px] font-bold text-white/40 uppercase tracking-widest">Live Sync</div>
            <div className="text-xs font-bold text-white">Chain Analysis Active</div>
          </div>
        </div>
      </div>

      {/* Map Controls Overlay */}
      <div className="absolute bottom-6 left-6 z-[1000] flex flex-col gap-2">
        <button className="w-10 h-10 bg-white dark:bg-dark-surface rounded-xl shadow-lg flex items-center justify-center text-slate-600 dark:text-slate-400 hover:text-primary transition-all border border-slate-200 dark:border-white/5">
          <Plus className="w-5 h-5" />
        </button>
        <button className="w-10 h-10 bg-white dark:bg-dark-surface rounded-xl shadow-lg flex items-center justify-center text-slate-600 dark:text-slate-400 hover:text-primary transition-all border border-slate-200 dark:border-white/5">
          <div className="w-5 h-0.5 bg-current rounded-full" />
        </button>
      </div>
    </div>
  );
};


