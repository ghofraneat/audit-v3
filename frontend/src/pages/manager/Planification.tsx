import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ChevronLeft, ChevronRight, Plus, Clock, User, MapPin,
  AlertCircle, Filter, Upload, X,
  Loader2, FileSpreadsheet, CheckCircle2, Calendar,
  Terminal, Wifi, WifiOff, ChevronDown, ChevronUp, Search,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import api from '../../api';

// ── Types ─────────────────────────────────────────────────────
interface Planif {
  id: number; date: number; dateStr: string;
  typeAudit: string; statut: string; checklistName: string;
  zone: string; equipement: string; auditeur: string;
  auditeurId: number; auditId: number | null;
  auditStatut: string | null; score: number | null; hasConflict: boolean;
}
interface Auditeur  { id: number; name: string; role: string; }
interface Zone      { id: number; name: string; code: string; equipements: { id: number; name: string; identifier: string }[] }
interface Checklist { id: number; name: string; type_audit: string; version: number; }
interface CalData   { planifications: Planif[]; auditeurs: Auditeur[]; assignables: Auditeur[]; zones: Zone[]; checklists: Checklist[]; year: number; month: number; }

// Critère importé depuis l'Excel (avant sauvegarde)
interface CritereImport {
  ordre:      number;
  libelle:    string;
  categorie:  string;
  coefficient: number;
  criticite:  string;
  // SSH config (ajouté par l'utilisateur dans l'UI)
  modeVerification: 'MANUEL' | 'SSH';
  sshCommand:  string;
  sshExpected: string;
}

// ── Helpers ───────────────────────────────────────────────────
const MONTHS_FR = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
const DAYS_FR   = ['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];
const TYPE_COLORS: Record<string, string> = {
  TECHNIQUE:  'bg-blue-500/15 text-blue-400 border-blue-500/20',
  SECURITE:   'bg-rose-500/15 text-rose-400 border-rose-500/20',
  INTERNE:    'bg-amber-500/15 text-amber-400 border-amber-500/20',
  EXTERNE:    'bg-purple-500/15 text-purple-400 border-purple-500/20',
  CERTIFICAT: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20',
  SOCIAL:     'bg-pink-500/15 text-pink-400 border-pink-500/20',
};
function getDaysInMonth(y: number, m: number) { return new Date(y, m, 0).getDate(); }
function getStartDay(y: number, m: number) {
  const d = new Date(y, m - 1, 1).getDay();
  return d === 0 ? 6 : d - 1;
}

// ══════════════════════════════════════════════════════════════
//  ÉTAPE 2 — Configuration SSH des critères importés
// ══════════════════════════════════════════════════════════════
const SSHConfigStep: React.FC<{
  criteres:   CritereImport[];
  onChange:   (updated: CritereImport[]) => void;
  onBack:     () => void;
  onConfirm:  () => void;
  saving:     boolean;
}> = ({ criteres, onChange, onBack, onConfirm, saving }) => {
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const [search,      setSearch]      = useState('');
  const [filterMode,  setFilterMode]  = useState<'all' | 'ssh' | 'manuel'>('all');

  const sshCount    = criteres.filter(c => c.modeVerification === 'SSH').length;
  const manuelCount = criteres.filter(c => c.modeVerification === 'MANUEL').length;

  const toggle = (idx: number, field: 'modeVerification', val: any) => {
    const updated = criteres.map((c, i) => i === idx ? { ...c, [field]: val } : c);
    onChange(updated);
  };
  const setField = (idx: number, field: 'sshCommand' | 'sshExpected', val: string) => {
    const updated = criteres.map((c, i) => i === idx ? { ...c, [field]: val } : c);
    onChange(updated);
  };

  // Grouper par catégorie
  const categories: Record<string, { critere: CritereImport; idx: number }[]> = {};
  criteres.forEach((c, idx) => {
    if (!categories[c.categorie]) categories[c.categorie] = [];
    categories[c.categorie].push({ critere: c, idx });
  });

  // Filtrer
  const filtered = Object.entries(categories).reduce((acc, [cat, items]) => {
    const f = items.filter(({ critere }) => {
      const matchSearch = !search || critere.libelle.toLowerCase().includes(search.toLowerCase());
      const matchMode   = filterMode === 'all'
        || (filterMode === 'ssh'    && critere.modeVerification === 'SSH')
        || (filterMode === 'manuel' && critere.modeVerification === 'MANUEL');
      return matchSearch && matchMode;
    });
    if (f.length > 0) acc[cat] = f;
    return acc;
  }, {} as typeof categories);

  return (
    <div className="flex flex-col h-full">
      {/* Header étape */}
      <div className="px-8 py-5 border-b border-slate-100 dark:border-white/5 bg-violet-500/5">
        <div className="flex items-center gap-3 mb-1">
          <span className="w-6 h-6 bg-violet-500 text-white rounded-full flex items-center justify-center text-[10px] font-black">2</span>
          <h4 className="text-sm font-black text-slate-800 dark:text-white">Configuration SSH / Manuel</h4>
        </div>
        <p className="text-[10px] text-slate-400 ml-9">
          Sélectionnez les critères qui seront vérifiés automatiquement par SSH, et saisissez la commande à exécuter.
        </p>
      </div>

      {/* Stats rapides */}
      <div className="px-8 py-3 border-b border-slate-100 dark:border-white/5 flex items-center gap-6">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-violet-500" />
          <span className="text-[10px] font-bold text-slate-500">{sshCount} SSH</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-slate-400" />
          <span className="text-[10px] font-bold text-slate-500">{manuelCount} Manuel</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold text-slate-400">{criteres.length} critères total</span>
        </div>
      </div>

      {/* Filtres */}
      <div className="px-8 py-3 border-b border-slate-100 dark:border-white/5 flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Filtrer les critères..."
            className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5 rounded-lg text-xs outline-none focus:border-primary dark:text-slate-200" />
        </div>
        <div className="flex bg-slate-50 dark:bg-white/5 p-0.5 rounded-lg border border-slate-100 dark:border-white/5">
          {(['all','manuel','ssh'] as const).map(m => (
            <button key={m} onClick={() => setFilterMode(m)}
              className={cn('px-3 py-1 rounded-md text-[10px] font-bold transition-all',
                filterMode === m ? 'bg-white dark:bg-slate-800 text-primary shadow-sm' : 'text-slate-400')}>
              {m === 'all' ? 'Tous' : m === 'ssh' ? '⚡ SSH' : '🙋 Manuel'}
            </button>
          ))}
        </div>
      </div>

      {/* Liste critères */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3 max-h-[40vh]">
        {Object.entries(filtered).map(([cat, items]) => (
          <div key={cat} className="rounded-2xl border border-slate-100 dark:border-white/5 overflow-hidden">
            {/* Header catégorie */}
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-white/3 flex items-center justify-between">
              <span className="text-[10px] font-black text-slate-600 dark:text-slate-300 uppercase tracking-widest">{cat}</span>
              <div className="flex items-center gap-2">
                {items.filter(i => i.critere.modeVerification === 'SSH').length > 0 && (
                  <span className="px-1.5 py-0.5 bg-violet-500/10 text-violet-400 border border-violet-500/20 rounded text-[8px] font-black">
                    {items.filter(i => i.critere.modeVerification === 'SSH').length} SSH
                  </span>
                )}
                {/* Tout SSH / tout Manuel pour la catégorie */}
                <button
                  onClick={() => {
                    const allSSH = items.every(i => i.critere.modeVerification === 'SSH');
                    const updated = criteres.map((c, idx) => {
                      const found = items.find(i => i.idx === idx);
                      if (found) return { ...c, modeVerification: allSSH ? 'MANUEL' : 'SSH' } as CritereImport;
                      return c;
                    });
                    onChange(updated);
                  }}
                  className="text-[9px] font-bold text-slate-400 hover:text-primary transition-all px-2 py-0.5 rounded hover:bg-primary/10">
                  Tout basculer
                </button>
              </div>
            </div>

            {/* Critères */}
            <div className="divide-y divide-slate-50 dark:divide-white/5">
              {items.map(({ critere, idx }) => (
                <div key={idx} className={cn('transition-all', critere.modeVerification === 'SSH' && 'bg-violet-500/3')}>
                  <div className="px-4 py-3 flex items-center gap-3">
                    {/* Toggle SSH/Manuel */}
                    <button
                      onClick={() => {
                        toggle(idx, 'modeVerification', critere.modeVerification === 'SSH' ? 'MANUEL' : 'SSH');
                        if (critere.modeVerification === 'MANUEL') setExpandedIdx(idx);
                        else setExpandedIdx(null);
                      }}
                      className={cn(
                        'relative w-10 h-5 rounded-full transition-all shrink-0',
                        critere.modeVerification === 'SSH' ? 'bg-violet-500' : 'bg-slate-200 dark:bg-white/10'
                      )}
                      title={critere.modeVerification === 'SSH' ? 'Passer en Manuel' : 'Passer en SSH'}
                    >
                      <span className={cn(
                        'absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all',
                        critere.modeVerification === 'SSH' ? 'left-5' : 'left-0.5'
                      )} />
                    </button>

                    {/* Badge mode */}
                    <span className={cn(
                      'px-1.5 py-0.5 rounded text-[8px] font-black shrink-0',
                      critere.modeVerification === 'SSH'
                        ? 'bg-violet-500/10 text-violet-400'
                        : 'bg-slate-100 dark:bg-white/5 text-slate-400'
                    )}>
                      {critere.modeVerification === 'SSH' ? '⚡ SSH' : '🙋 Manuel'}
                    </span>

                    {/* Libellé */}
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300 flex-1 line-clamp-1">
                      {critere.libelle}
                    </span>

                    {/* Expand SSH config */}
                    {critere.modeVerification === 'SSH' && (
                      <button
                        onClick={() => setExpandedIdx(expandedIdx === idx ? null : idx)}
                        className="p-1 text-violet-400 hover:bg-violet-500/10 rounded-lg transition-all shrink-0"
                        title="Configurer commande SSH"
                      >
                        {expandedIdx === idx
                          ? <ChevronUp className="w-3.5 h-3.5" />
                          : <ChevronDown className="w-3.5 h-3.5" />
                        }
                      </button>
                    )}

                    {/* Indicator commande SSH saisie */}
                    {critere.modeVerification === 'SSH' && critere.sshCommand && (
                      <Terminal className="w-3 h-3 text-violet-400 shrink-0" title="Commande configurée" />
                    )}
                  </div>

                  {/* Formulaire SSH expandable */}
                  <AnimatePresence>
                    {expandedIdx === idx && critere.modeVerification === 'SSH' && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="px-4 pb-3 ml-13 space-y-2 bg-violet-500/5 border-t border-violet-500/10">
                          <div className="pt-3">
                            <label className="text-[9px] font-bold text-violet-400 uppercase tracking-widest flex items-center gap-1.5 mb-1">
                              <Terminal className="w-3 h-3" />Commande SSH
                            </label>
                            <input
                              value={critere.sshCommand}
                              onChange={e => setField(idx, 'sshCommand', e.target.value)}
                              placeholder="Ex: systemctl status nginx | grep Active"
                              className="w-full px-3 py-2 bg-slate-900 text-emerald-400 font-mono border border-violet-500/20 rounded-lg text-[11px] outline-none focus:border-violet-400 placeholder:text-slate-600"
                            />
                          </div>
                          <div>
                            <label className="text-[9px] font-bold text-violet-400 uppercase tracking-widest flex items-center gap-1.5 mb-1">
                              <CheckCircle2 className="w-3 h-3" />Résultat attendu (optionnel)
                            </label>
                            <input
                              value={critere.sshExpected}
                              onChange={e => setField(idx, 'sshExpected', e.target.value)}
                              placeholder="Ex: active (running)"
                              className="w-full px-3 py-2 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg text-xs outline-none focus:border-violet-400 dark:text-slate-200"
                            />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          </div>
        ))}

        {Object.keys(filtered).length === 0 && (
          <div className="text-center py-8 text-slate-400 text-sm">Aucun critère correspondant.</div>
        )}
      </div>

      {/* Footer */}
      <div className="px-8 py-4 border-t border-slate-100 dark:border-white/5 flex items-center justify-between bg-slate-50/50 dark:bg-white/2">
        <button onClick={onBack}
          className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-slate-500 hover:text-slate-700 transition-all">
          <ChevronLeft className="w-4 h-4" />Retour
        </button>
        <div className="flex items-center gap-3">
          <span className="text-[10px] text-slate-400">
            {sshCount > 0 ? `${sshCount} critère(s) SSH configuré(s)` : 'Aucun critère SSH (tout sera Manuel)'}
          </span>
          <button onClick={onConfirm} disabled={saving}
            className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all disabled:opacity-60">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Planifier la mission
          </button>
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  MODAL NOUVELLE MISSION (multi-step)
// ══════════════════════════════════════════════════════════════
const ModalMission: React.FC<{
  auditeurs:  Auditeur[];
  zones:      Zone[];
  checklists: Checklist[];
  defaultDate?: string;
  onClose:    () => void;
  onCreated:  () => void;
}> = ({ auditeurs, zones, checklists, defaultDate, onClose, onCreated }) => {

  const [step, setStep] = useState<1 | 2>(1);

  const [form, setForm] = useState({
    auditeur_id:       '',
    type_audit:        'TECHNIQUE',
    date_planifiee:    defaultDate || '',
    equipement_id:     '',
    checklist_id:      '',
    checklist_name:    '',
    passing_threshold: '70',
  });
  const [selectedZone,  setSelectedZone]  = useState('');
  const [excelFile,     setExcelFile]     = useState<File | null>(null);
  const [excelPreview,  setExcelPreview]  = useState<string[]>([]);
  const [checklistMode, setChecklistMode] = useState<'existante' | 'excel'>('existante');
  const [saving,        setSaving]        = useState(false);
  const [loadingPreview,setLoadingPreview]= useState(false);
  const [error,         setError]         = useState('');

  // Critères parsés depuis Excel avec config SSH
  const [criteres, setCriteres] = useState<CritereImport[]>([]);

  const zoneEquips = zones.find(z => z.id === parseInt(selectedZone))?.equipements || [];

  // Upload Excel → preview immédiate côté serveur
  const handleExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExcelFile(file);
    setExcelPreview([`📄 ${file.name}`, `${(file.size / 1024).toFixed(1)} Ko`]);
    // Preview critères
    setLoadingPreview(true);
    try {
      const fd = new FormData();
      fd.append('checklist_file', file);
      const { data } = await api.post('/planification/preview', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      // Prend le premier sheet non-PDCA
      const sheet = data.sheets?.[0];
      if (sheet?.criteres) {
        setCriteres(sheet.criteres.map((c: any) => ({
          ...c,
          modeVerification: 'MANUEL' as const,
          sshCommand:  '',
          sshExpected: '',
        })));
      }
    } catch { /* silencieux, on permettra quand même de continuer */ }
    finally { setLoadingPreview(false); }
  };

  // Étape 1 → 2
  const handleNext = () => {
    if (!form.auditeur_id || !form.date_planifiee) {
      setError('Auditeur et date sont obligatoires.'); return;
    }
    if (checklistMode === 'excel' && !excelFile) {
      setError('Uploadez un fichier Excel.'); return;
    }
    if (checklistMode === 'existante' && !form.checklist_id) {
      setError('Sélectionnez une checklist.'); return;
    }
    setError('');
    // Si Excel → passer à l'étape 2 pour config SSH
    if (checklistMode === 'excel' && criteres.length > 0) {
      setStep(2);
    } else {
      handleSubmit();
    }
  };

  // Soumission finale
  const handleSubmit = async (critesList?: CritereImport[]) => {
    setSaving(true);
    setError('');
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => { if (v) fd.append(k, v); });
      if (excelFile && checklistMode === 'excel') {
        fd.append('checklist_file', excelFile);
        // Envoyer la config SSH comme JSON
        const sshConfig = (critesList || criteres).map(c => ({
          ordre:            c.ordre,
          modeVerification: c.modeVerification,
          sshCommand:       c.sshCommand || null,
          sshExpected:      c.sshExpected || null,
        }));
        fd.append('ssh_config', JSON.stringify(sshConfig));
      }
      if (checklistMode === 'existante') fd.delete('checklist_name');

      const { data } = await api.post('/planification', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      onCreated();
      onClose();
    } catch (e: any) {
      setError(e.response?.data?.message || 'Erreur lors de la création.');
      setStep(1);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-[32px] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="px-8 py-6 border-b border-slate-100 dark:border-white/5 flex items-center justify-between bg-gradient-to-r from-primary/5 to-accent/5 shrink-0">
          <div>
            <h3 className="text-lg font-display font-black text-slate-900 dark:text-white">Nouvelle Mission</h3>
            <div className="flex items-center gap-2 mt-1">
              {/* Indicateur étapes */}
              <div className="flex items-center gap-1.5">
                <span className={cn('w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black',
                  step >= 1 ? 'bg-primary text-white' : 'bg-slate-200 text-slate-400')}>1</span>
                <div className={cn('h-0.5 w-8 rounded-full transition-all', step >= 2 ? 'bg-primary' : 'bg-slate-200 dark:bg-white/10')} />
                <span className={cn('w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black transition-all',
                  step >= 2 ? 'bg-violet-500 text-white' : 'bg-slate-200 dark:bg-white/10 text-slate-400')}>2</span>
              </div>
              <span className="text-[10px] text-slate-400">
                {step === 1 ? 'Informations de la mission' : 'Configuration SSH / Manuel'}
              </span>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-all">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Étape 1 */}
        {step === 1 && (
          <>
            <div className="p-8 space-y-5 max-h-[70vh] overflow-y-auto">
              {/* Auditeur + Date */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Auditeur / Manager *</label>
                  <select value={form.auditeur_id} onChange={e => setForm(p => ({ ...p, auditeur_id: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200">
                    <option value="">Sélectionner...</option>
                    {auditeurs.map(a => (
                      <option key={a.id} value={a.id}>
                        {a.name} {a.role === 'MANAGER' ? '👔' : '🔍'}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Date planifiée *</label>
                  <input type="date" value={form.date_planifiee} onChange={e => setForm(p => ({ ...p, date_planifiee: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200" />
                </div>
              </div>

              {/* Type + Zone */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Type d'audit</label>
                  <select value={form.type_audit} onChange={e => setForm(p => ({ ...p, type_audit: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200">
                    {['TECHNIQUE','SECURITE','INTERNE','EXTERNE','CERTIFICAT','SOCIAL'].map(t =>
                      <option key={t} value={t}>{t}</option>
                    )}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Zone</label>
                  <select value={selectedZone} onChange={e => { setSelectedZone(e.target.value); setForm(p => ({ ...p, equipement_id: '' })); }}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200">
                    <option value="">Toutes les zones</option>
                    {zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
                  </select>
                </div>
              </div>

              {/* Équipement */}
              {selectedZone && zoneEquips.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Équipement</label>
                  <select value={form.equipement_id} onChange={e => setForm(p => ({ ...p, equipement_id: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200">
                    <option value="">Sélectionner un équipement</option>
                    {zoneEquips.map(e => <option key={e.id} value={e.id}>{e.name} — {e.identifier}</option>)}
                  </select>
                </div>
              )}

              {/* Checklist */}
              <div className="border-t border-slate-100 dark:border-white/5 pt-5">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4">Checklist d'audit</div>
                <div className="flex bg-slate-50 dark:bg-white/5 p-1 rounded-2xl border border-slate-100 dark:border-white/5 mb-4">
                  <button onClick={() => setChecklistMode('existante')}
                    className={cn('flex-1 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all',
                      checklistMode === 'existante' ? 'bg-white dark:bg-slate-800 text-primary shadow-sm' : 'text-slate-400')}>
                    Checklist existante
                  </button>
                  <button onClick={() => setChecklistMode('excel')}
                    className={cn('flex-1 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-1',
                      checklistMode === 'excel' ? 'bg-white dark:bg-slate-800 text-primary shadow-sm' : 'text-slate-400')}>
                    <FileSpreadsheet className="w-3 h-3" />Importer Excel
                  </button>
                </div>

                {checklistMode === 'existante' && (
                  <select value={form.checklist_id} onChange={e => setForm(p => ({ ...p, checklist_id: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200">
                    <option value="">Sélectionner une checklist...</option>
                    {checklists.map(c => <option key={c.id} value={c.id}>{c.name} (v{c.version}) — {c.type_audit}</option>)}
                  </select>
                )}

                {checklistMode === 'excel' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nom de la checklist</label>
                        <input type="text" value={form.checklist_name} onChange={e => setForm(p => ({ ...p, checklist_name: e.target.value }))}
                          placeholder="Ex: Checklist Technique L01"
                          className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200" />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Seuil de réussite (%)</label>
                        <input type="number" min="0" max="100" value={form.passing_threshold} onChange={e => setForm(p => ({ ...p, passing_threshold: e.target.value }))}
                          className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200" />
                      </div>
                    </div>

                    <label className={cn('flex flex-col items-center justify-center gap-3 p-6 rounded-2xl border-2 border-dashed cursor-pointer transition-all',
                      excelFile ? 'border-emerald-400/50 bg-emerald-500/5' : 'border-slate-200 dark:border-white/10 hover:border-primary/50 hover:bg-primary/5')}>
                      {loadingPreview ? (
                        <div className="flex items-center gap-2 text-primary">
                          <Loader2 className="w-5 h-5 animate-spin" />
                          <span className="text-sm font-bold">Lecture du fichier...</span>
                        </div>
                      ) : excelFile ? (
                        <>
                          <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                          <div className="text-center">
                            <div className="text-sm font-bold text-emerald-400">{excelPreview[0]}</div>
                            <div className="text-[10px] text-slate-400 mt-0.5">{excelPreview[1]}</div>
                            {criteres.length > 0 && (
                              <div className="mt-1.5 flex items-center justify-center gap-2">
                                <span className="px-2 py-0.5 bg-primary/10 text-primary text-[10px] font-black rounded-full">
                                  {criteres.length} critères détectés
                                </span>
                                <span className="px-2 py-0.5 bg-violet-500/10 text-violet-400 text-[10px] font-black rounded-full flex items-center gap-1">
                                  <Terminal className="w-2.5 h-2.5" />Configurer SSH à l'étape 2
                                </span>
                              </div>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400">Cliquer pour changer</span>
                        </>
                      ) : (
                        <>
                          <div className="w-12 h-12 bg-slate-100 dark:bg-white/5 rounded-2xl flex items-center justify-center">
                            <Upload className="w-5 h-5 text-slate-400" />
                          </div>
                          <div className="text-center">
                            <div className="text-sm font-bold text-slate-600 dark:text-slate-300">Glisser ou cliquer pour uploader</div>
                            <div className="text-[10px] text-slate-400 mt-1">.xlsx, .xls — Max 10 Mo</div>
                          </div>
                        </>
                      )}
                      <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleExcel} />
                    </label>

                    <div className="p-3 bg-blue-500/5 border border-blue-500/20 rounded-xl">
                      <p className="text-[10px] text-blue-400 font-medium">
                        📋 Format attendu : <strong>Col A</strong> = N° · <strong>Col B</strong> = Catégorie · <strong>Col C</strong> = Libellé critère
                      </p>
                    </div>

                    {criteres.length > 0 && (
                      <div className="p-3 bg-violet-500/5 border border-violet-500/20 rounded-xl flex items-center gap-3">
                        <Terminal className="w-4 h-4 text-violet-400 shrink-0" />
                        <p className="text-[10px] text-violet-400 font-medium">
                          À l'étape suivante, vous pourrez marquer les critères SSH et saisir les commandes à exécuter automatiquement.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {error && (
                <div className="flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0" />{error}
                </div>
              )}
            </div>

            <div className="px-8 py-5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between shrink-0">
              <button onClick={onClose} className="px-5 py-2.5 text-sm font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-all">
                Annuler
              </button>
              <button onClick={handleNext} disabled={saving || loadingPreview}
                className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all disabled:opacity-60">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" />
                  : (checklistMode === 'excel' && criteres.length > 0)
                  ? <><span>Suivant</span><ChevronRight className="w-4 h-4" /></>
                  : <><Plus className="w-4 h-4" /><span>Planifier la mission</span></>
                }
              </button>
            </div>
          </>
        )}

        {/* Étape 2 — SSH Config */}
        {step === 2 && (
          <SSHConfigStep
            criteres={criteres}
            onChange={setCriteres}
            onBack={() => setStep(1)}
            onConfirm={() => handleSubmit(criteres)}
            saving={saving}
          />
        )}
      </motion.div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  PAGE PRINCIPALE
// ══════════════════════════════════════════════════════════════
export const Planification: React.FC = () => {
  const now = new Date();
  const [year,        setYear]        = useState(now.getFullYear());
  const [month,       setMonth]       = useState(now.getMonth() + 1);
  const [calData,     setCalData]     = useState<CalData | null>(null);
  const [loading,     setLoading]     = useState(true);
  const [selectedDay, setSelectedDay] = useState<number | null>(now.getDate());
  const [showModal,   setShowModal]   = useState(false);
  const [modalDate,   setModalDate]   = useState('');

  const fetchCal = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<CalData>('/planification', { params: { year, month } });
      setCalData(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [year, month]);

  useEffect(() => { fetchCal(); }, [fetchCal]);

  const prevMonth = () => { if (month === 1) { setYear(y=>y-1); setMonth(12); } else setMonth(m=>m-1); setSelectedDay(null); };
  const nextMonth = () => { if (month === 12) { setYear(y=>y+1); setMonth(1); } else setMonth(m=>m+1); setSelectedDay(null); };

  const planifs    = calData?.planifications || [];
  const assignables= calData?.assignables    || calData?.auditeurs || [];
  const zones      = calData?.zones          || [];
  const checklists = calData?.checklists     || [];

  const daysInMonth = getDaysInMonth(year, month);
  const startDay    = getStartDay(year, month);
  const selectedPlanifs = planifs.filter(p => p.date === selectedDay);

  const openModal = (date?: number) => {
    if (date) setModalDate(`${year}-${String(month).padStart(2,'0')}-${String(date).padStart(2,'0')}`);
    setShowModal(true);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Planification <span className="text-primary">Missions</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium">Gérez l'agenda de vos auditeurs et évitez les conflits.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => openModal()}
            className="px-6 py-3 bg-primary text-white rounded-2xl font-bold text-sm shadow-xl shadow-primary/20 hover:bg-primary/90 transition-all flex items-center gap-2">
            <Plus className="w-4 h-4" />Nouvelle Mission
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        {/* Calendrier */}
        <div className="xl:col-span-2 bg-white dark:bg-dark-surface rounded-[40px] border border-slate-200 dark:border-white/5 p-8 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
              <h2 className="text-2xl font-display font-black text-slate-900 dark:text-white">{MONTHS_FR[month - 1]} {year}</h2>
              <div className="flex gap-1">
                <button onClick={prevMonth} className="p-2 hover:bg-slate-50 dark:hover:bg-white/5 rounded-xl transition-all"><ChevronLeft className="w-5 h-5 text-slate-400" /></button>
                <button onClick={nextMonth} className="p-2 hover:bg-slate-50 dark:hover:bg-white/5 rounded-xl transition-all"><ChevronRight className="w-5 h-5 text-slate-400" /></button>
              </div>
            </div>
            {loading && <Loader2 className="w-4 h-4 animate-spin text-primary" />}
          </div>

          <div className="grid grid-cols-7 gap-px bg-slate-100 dark:bg-white/5 rounded-3xl overflow-hidden border border-slate-100 dark:border-white/5">
            {DAYS_FR.map(d => (
              <div key={d} className="bg-slate-50 dark:bg-white/2 py-4 text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{d}</span>
              </div>
            ))}
            {Array.from({ length: startDay }).map((_, i) => (
              <div key={`e-${i}`} className="bg-white dark:bg-dark-surface h-28 p-3 opacity-30" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day         = i + 1;
              const dayPlanifs  = planifs.filter(p => p.date === day);
              const isSelected  = selectedDay === day;
              const isToday     = day === now.getDate() && month === now.getMonth()+1 && year === now.getFullYear();
              const hasConflict = dayPlanifs.some(p => p.hasConflict);
              return (
                <div key={day}
                  onClick={() => setSelectedDay(day)}
                  onDoubleClick={() => openModal(day)}
                  className={cn('bg-white dark:bg-dark-surface h-28 p-3 border-t border-l border-slate-50 dark:border-white/5 transition-all cursor-pointer group relative',
                    isSelected && 'ring-2 ring-inset ring-primary z-10',
                    hasConflict && 'bg-rose-50/30 dark:bg-rose-500/5')}>
                  <span className={cn('text-xs font-bold flex items-center justify-center w-6 h-6 rounded-full transition-all',
                    isToday && 'bg-primary text-white',
                    isSelected && !isToday && 'text-primary',
                    !isSelected && !isToday && 'text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white')}>
                    {day}
                  </span>
                  <div className="mt-1 space-y-0.5">
                    {dayPlanifs.slice(0, 2).map(p => (
                      <div key={p.id} className={cn('px-1.5 py-0.5 rounded text-[7px] font-bold truncate border',
                        p.hasConflict ? 'bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20'
                        : p.auditStatut === 'CLOTURE' ? 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20'
                        : 'bg-primary/10 text-primary border-primary/20')}>
                        {p.checklistName}
                      </div>
                    ))}
                    {dayPlanifs.length > 2 && <div className="text-[7px] text-slate-400 font-bold pl-1">+{dayPlanifs.length - 2} autres</div>}
                  </div>
                  {hasConflict && <div className="absolute top-2 right-2"><AlertCircle className="w-3 h-3 text-rose-500 animate-bounce" /></div>}
                </div>
              );
            })}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-dark-surface rounded-[32px] border border-slate-200 dark:border-white/5 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">Détails du jour</h3>
              <div className="text-xs font-bold text-primary">
                {selectedDay && `${selectedDay} ${MONTHS_FR[month-1].slice(0,3)} ${year}`}
              </div>
            </div>
            {selectedPlanifs.length > 0 ? (
              <div className="space-y-4">
                {selectedPlanifs.map(p => (
                  <div key={p.id} className="p-4 bg-slate-50 dark:bg-white/3 rounded-2xl border border-slate-100 dark:border-white/5">
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <div className={cn('w-2 h-2 rounded-full', p.hasConflict ? 'bg-rose-500' : 'bg-primary')} />
                        <span className="text-sm font-bold text-slate-900 dark:text-white truncate">{p.checklistName}</span>
                        <span className={cn('ml-auto px-2 py-0.5 rounded text-[8px] font-black uppercase border shrink-0', TYPE_COLORS[p.typeAudit] || '')}>
                          {p.typeAudit}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-500"><MapPin className="w-3 h-3 shrink-0" />{p.zone}</div>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-500"><User className="w-3 h-3 shrink-0" />{p.auditeur}</div>
                        {p.score !== null && (
                          <div className="flex items-center gap-1.5 text-[10px] col-span-2">
                            <span className={cn('font-black', p.score >= 70 ? 'text-emerald-400' : 'text-rose-400')}>Score : {p.score}%</span>
                          </div>
                        )}
                      </div>
                      {p.hasConflict && (
                        <div className="p-2.5 bg-rose-50 dark:bg-rose-500/10 rounded-xl border border-rose-100 dark:border-rose-500/20 flex items-start gap-2">
                          <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                          <p className="text-[9px] font-bold text-rose-500 leading-tight">Conflit : Auditeur déjà assigné ce jour.</p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-10 text-center space-y-3">
                <div className="w-14 h-14 bg-slate-50 dark:bg-white/5 rounded-2xl flex items-center justify-center mx-auto">
                  <Calendar className="w-7 h-7 text-slate-300 dark:text-slate-600" />
                </div>
                <p className="text-xs text-slate-400 font-medium">Aucune mission ce jour.</p>
                <button onClick={() => openModal(selectedDay ?? undefined)} className="text-xs font-bold text-primary hover:underline">
                  Planifier maintenant →
                </button>
              </div>
            )}
          </div>

          {/* Assignables */}
          <div className="bg-slate-900 dark:bg-white/5 rounded-[32px] p-6 text-white shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-48 h-48 bg-primary/10 rounded-full -mr-24 -mt-24 blur-3xl" />
            <div className="relative space-y-5">
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-white/50">Auditeurs & Managers</h4>
              <div className="space-y-3">
                {assignables.length === 0 ? (
                  <p className="text-xs text-white/30">Aucun utilisateur</p>
                ) : assignables.map(a => {
                  const nbMissions = planifs.filter(p => p.auditeurId === a.id).length;
                  return (
                    <div key={a.id} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className={cn('w-2 h-2 rounded-full', nbMissions > 0 ? 'bg-amber-400' : 'bg-emerald-400')} />
                        <span className="text-xs font-bold">{a.name}</span>
                        {nbMissions > 0 && <span className="text-[9px] bg-white/10 px-1.5 py-0.5 rounded-full font-mono">{nbMissions}</span>}
                      </div>
                      <span className="text-[9px] font-mono text-white/30">{a.role === 'MANAGER' ? '👔' : '🔍'} {a.role}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showModal && (
          <ModalMission
            auditeurs={assignables}
            zones={zones}
            checklists={checklists}
            defaultDate={modalDate}
            onClose={() => setShowModal(false)}
            onCreated={() => { fetchCal(); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
};