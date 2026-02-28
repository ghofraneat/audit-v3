import React, { useState } from 'react';
import { CartoMap } from '../../components/manager/CartoMap';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { motion, AnimatePresence } from 'motion/react';
import { LayoutGrid, Layers, Cpu, Activity, ChevronRight, Info, Plus, Trash2, MapPin } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useCartoStore, Zone, Line, Equipment } from '../../store/cartoStore';

export const Cartographie: React.FC = () => {
  const { zones, addZone, deleteZone, addLine, deleteLine, addEquipment, deleteEquipment } = useCartoStore();
  const [selectedZone, setSelectedZone] = useState<Zone | null>(null);
  const [selectedLine, setSelectedLine] = useState<Line | null>(null);
  const [isAddingZone, setIsAddingZone] = useState(false);
  const [isAddingLine, setIsAddingLine] = useState(false);
  const [isAddingEq, setIsAddingEq] = useState(false);

  // Form states
  const [newZoneName, setNewZoneName] = useState('');
  const [newLineName, setNewLineName] = useState('');
  const [newEqName, setNewEqName] = useState('');

  const handleAddZone = () => {
    if (!newZoneName) return;
    const newZone: Zone = {
      id: Math.random().toString(36).substr(2, 9),
      name: newZoneName,
      coords: [36.8065 + (Math.random() - 0.5) * 0.01, 10.1815 + (Math.random() - 0.5) * 0.01],
      lines: []
    };
    addZone(newZone);
    setNewZoneName('');
    setIsAddingZone(false);
  };

  const handleAddLine = () => {
    if (!newLineName || !selectedZone) return;
    const newLine: Line = {
      id: Math.random().toString(36).substr(2, 9),
      name: newLineName,
      status: 'ACTIF',
      score: 100,
      equipments: []
    };
    addLine(selectedZone.id, newLine);
    setNewLineName('');
    setIsAddingLine(false);
    // Refresh selected zone
    const updatedZone = zones.find(z => z.id === selectedZone.id);
    if (updatedZone) setSelectedZone(updatedZone);
  };

  const handleAddEq = () => {
    if (!newEqName || !selectedZone || !selectedLine) return;
    const newEq: Equipment = {
      id: Math.random().toString(36).substr(2, 9),
      name: newEqName,
      status: 'OK'
    };
    addEquipment(selectedZone.id, selectedLine.id, newEq);
    setNewEqName('');
    setIsAddingEq(false);
    // Refresh selected line
    const updatedZone = zones.find(z => z.id === selectedZone.id);
    if (updatedZone) {
      setSelectedZone(updatedZone);
      const updatedLine = updatedZone.lines.find(l => l.id === selectedLine.id);
      if (updatedLine) setSelectedLine(updatedLine);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-display font-black tracking-tight text-slate-900 dark:text-white mb-2">
            Cartographie <span className="text-primary">Interactive</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium">Visualisez et gérez votre parc industriel en temps réel.</p>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={() => setIsAddingZone(true)}
            className="px-6 py-3 bg-primary text-white rounded-2xl text-sm font-bold flex items-center gap-2 shadow-xl shadow-primary/20 hover:bg-primary/90 transition-all"
          >
            <Plus className="w-4 h-4" />
            Ajouter Zone
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        <div className="xl:col-span-2">
          <CartoMap zones={zones} onZoneSelect={(z) => setSelectedZone(z as Zone)} />
        </div>

        <div className="space-y-6">
          <AnimatePresence mode="wait">
            {isAddingZone ? (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="bg-white dark:bg-dark-surface rounded-[32px] border border-slate-200 dark:border-white/5 p-8 space-y-6 shadow-sm"
              >
                <div className="space-y-2">
                  <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white">Nouvelle Zone</h3>
                  <p className="text-xs text-slate-400">Définissez un nouvel emplacement industriel.</p>
                </div>
                <input 
                  type="text" 
                  value={newZoneName}
                  onChange={(e) => setNewZoneName(e.target.value)}
                  placeholder="Nom de la zone (ex: CMS 02 AVS)"
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-2xl text-sm outline-none focus:border-primary transition-all dark:text-white"
                />
                <div className="flex gap-3">
                  <button onClick={handleAddZone} className="flex-1 py-3 bg-primary text-white rounded-xl text-xs font-bold shadow-lg shadow-primary/20">Ajouter</button>
                  <button onClick={() => setIsAddingZone(false)} className="flex-1 py-3 bg-slate-100 dark:bg-white/5 text-slate-500 rounded-xl text-xs font-bold">Annuler</button>
                </div>
              </motion.div>
            ) : !selectedZone ? (
              <motion.div 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="bg-white dark:bg-dark-surface rounded-[32px] border border-slate-200 dark:border-white/5 p-10 text-center space-y-6 shadow-sm"
              >
                <div className="w-20 h-20 bg-slate-50 dark:bg-white/5 rounded-3xl flex items-center justify-center mx-auto text-slate-300 dark:text-slate-600">
                  <Info className="w-10 h-10" />
                </div>
                <div className="space-y-3">
                  <h3 className="text-xl font-display font-bold text-slate-900 dark:text-white">Sélectionnez une zone</h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">Cliquez sur un marqueur sur la carte pour voir le détail des lignes et équipements.</p>
                </div>
              </motion.div>
            ) : (
              <motion.div 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="bg-white dark:bg-dark-surface rounded-[32px] border border-slate-200 dark:border-white/5 overflow-hidden shadow-sm flex flex-col h-full"
              >
                <div className="p-8 border-b border-slate-50 dark:border-white/5 bg-slate-50/50 dark:bg-white/2 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                      <LayoutGrid className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white">{selectedZone.name}</h3>
                      <p className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-widest">{selectedZone.lines.length} lignes actives</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => { if(confirm('Supprimer cette zone ?')) { deleteZone(selectedZone.id); setSelectedZone(null); }}} className="p-2.5 text-danger hover:bg-danger/10 rounded-xl transition-all"><Trash2 className="w-4 h-4" /></button>
                    <button onClick={() => {setSelectedZone(null); setSelectedLine(null);}} className="text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">Fermer</button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-8 space-y-6">
                  {isAddingLine ? (
                    <div className="p-6 rounded-[24px] border border-primary/20 bg-primary/5 space-y-4">
                      <input 
                        type="text" 
                        value={newLineName}
                        onChange={(e) => setNewLineName(e.target.value)}
                        placeholder="Nom de la ligne (ex: Ligne 7)"
                        className="w-full px-4 py-2 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-xl text-sm outline-none dark:text-white"
                      />
                      <div className="flex gap-2">
                        <button onClick={handleAddLine} className="flex-1 py-2 bg-primary text-white rounded-lg text-[10px] font-bold">Ajouter</button>
                        <button onClick={() => setIsAddingLine(false)} className="flex-1 py-2 bg-white dark:bg-white/10 text-slate-500 rounded-lg text-[10px] font-bold border border-slate-200 dark:border-white/5">Annuler</button>
                      </div>
                    </div>
                  ) : (
                    <button 
                      onClick={() => setIsAddingLine(true)}
                      className="w-full py-4 border-2 border-dashed border-slate-200 dark:border-white/5 rounded-[24px] text-slate-400 hover:text-primary hover:border-primary/20 transition-all flex items-center justify-center gap-2 text-xs font-bold"
                    >
                      <Plus className="w-4 h-4" />
                      Ajouter une Ligne
                    </button>
                  )}

                  {selectedZone.lines.map((line: Line) => (
                    <div 
                      key={line.id}
                      onClick={() => setSelectedLine(line)}
                      className={cn(
                        "p-6 rounded-[24px] border transition-all cursor-pointer group relative",
                        selectedLine?.id === line.id 
                          ? "border-primary bg-primary/5 shadow-xl shadow-primary/5" 
                          : "border-slate-100 dark:border-white/5 bg-slate-50 dark:bg-white/2 hover:border-primary/20"
                      )}
                    >
                      <button 
                        onClick={(e) => { e.stopPropagation(); if(confirm('Supprimer cette ligne ?')) { deleteLine(selectedZone.id, line.id); setSelectedLine(null); const updated = zones.find(z => z.id === selectedZone.id); if(updated) setSelectedZone(updated); }}}
                        className="absolute top-4 right-4 p-2 text-slate-300 hover:text-danger opacity-0 group-hover:opacity-100 transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-black text-primary font-mono">{line.id.substring(0, 3)}</span>
                          <span className="text-base font-display font-bold text-slate-900 dark:text-white">{line.name}</span>
                        </div>
                        <StatusBadge 
                          status={line.status} 
                          variant={line.status === 'ACTIF' ? 'success' : line.status === 'ALERTE' ? 'error' : 'warning'} 
                        />
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <div className="flex flex-wrap gap-1.5 max-w-[180px]">
                          {line.equipments.slice(0, 3).map((eq: Equipment, i: number) => (
                            <span key={i} className="px-2.5 py-1 bg-white dark:bg-white/10 border border-slate-200 dark:border-white/5 rounded-lg text-[9px] font-bold text-slate-500 uppercase">
                              {eq.name}
                            </span>
                          ))}
                          {line.equipments.length > 3 && <span className="text-[10px] font-bold text-slate-400">+{line.equipments.length - 3}</span>}
                        </div>
                        <div className="text-right">
                          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Score</div>
                          <div className={cn("text-lg font-display font-black font-mono", line.score > 80 ? "text-primary" : "text-warning")}>
                            {line.score}%
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {selectedLine && (
                  <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    className="p-8 bg-secondary text-white border-t border-white/5"
                  >
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                          <Cpu className="w-4 h-4 text-accent" />
                        </div>
                        <h4 className="text-sm font-display font-bold uppercase tracking-widest">Équipements ({selectedLine.equipments.length})</h4>
                      </div>
                      <button 
                        onClick={() => setIsAddingEq(true)}
                        className="p-2 bg-white/10 hover:bg-white/20 rounded-xl transition-all"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    {isAddingEq && (
                      <div className="mb-6 p-4 bg-white/5 rounded-[20px] border border-white/10 space-y-3">
                        <input 
                          type="text" 
                          value={newEqName}
                          onChange={(e) => setNewEqName(e.target.value)}
                          placeholder="Nom équipement"
                          className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm outline-none placeholder:text-white/40 text-white"
                        />
                        <div className="flex gap-2">
                          <button onClick={handleAddEq} className="flex-1 py-2 bg-primary text-white rounded-lg text-[10px] font-bold">Ajouter</button>
                          <button onClick={() => setIsAddingEq(false)} className="flex-1 py-2 bg-white/10 text-white rounded-lg text-[10px] font-bold">Annuler</button>
                        </div>
                      </div>
                    )}

                    <div className="space-y-3 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
                      {selectedLine.equipments.map((eq: Equipment, i: number) => (
                        <div key={i} className="flex items-center justify-between p-3 bg-white/5 rounded-[20px] border border-white/5 group">
                          <span className="text-xs font-semibold">{eq.name}</span>
                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2">
                              <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse shadow-[0_0_8px_rgba(0,200,83,0.5)]" />
                              <span className="text-[10px] font-bold font-mono text-primary">OK</span>
                            </div>
                            <button 
                              onClick={() => { if(confirm('Supprimer cet équipement ?')) { deleteEquipment(selectedZone.id, selectedLine.id, eq.id); const updatedZone = zones.find(z => z.id === selectedZone.id); if(updatedZone) { setSelectedZone(updatedZone); const updatedLine = updatedZone.lines.find(l => l.id === selectedLine.id); if(updatedLine) setSelectedLine(updatedLine); }}}}
                              className="p-1.5 text-white/20 hover:text-danger opacity-0 group-hover:opacity-100 transition-all"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
