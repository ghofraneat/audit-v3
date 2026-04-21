import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ArrowLeft, Play, CheckCircle2, XCircle,
  MessageSquare, AlertTriangle, Loader2, ChevronDown, ChevronUp,
  Flag, Clock, User, Send, X, CheckSquare, BarChart2, Lock,
  Terminal, Upload, Trash2, Image as ImageIcon, Zap, RefreshCw,
  Wifi, WifiOff, Activity,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import api from '../../api';

// ── Types ─────────────────────────────────────────────────────
type Reponse = 'CONFORME' | 'NON_CONFORME' | 'NA' | null;

interface Critere {
  id: number; libelle: string; categorie: string;
  criticite: string; coefficient: number; instruction: string | null;
  resultatId: number | null; reponse: Reponse; commentaire: string;
  nbActions: number;
  modeVerification: 'MANUEL' | 'SSH' | 'AUTO' | 'IA';
  sshCommand:  string | null;
  sshExpected: string | null;
  sshOutput:   string | null;
  modeSaisie:  string | null;
  photoUrls:   string[];
}

interface SSHResult {
  success:     boolean;
  output:      string;
  exitCode:    number;
  elapsed:     number;
  autoReponse: 'CONFORME' | 'NON_CONFORME' | null;
  matched:     boolean | null;
  sshExpected: string | null;
  error:       string | null;
}

interface Action {
  id: number; description: string; type: string; statut: string;
  dateLimite: string | null; responsable: string; critereRef: string | null;
}

interface AuditData {
  planifId: number; typeAudit: string; zone: string; equipement: string; ligne: string;
  auditeur: string; auditeurId: number; checklistName: string;
  passingThreshold: number; auditId: number | null; auditStatut: string | null;
  score: number | null; checksOk: number; checksNok: number;
  observations: string; totalCriteres: number; answered: number; progress: number;
  sshCriteres: number; manuelCriteres: number;
  categories: Record<string, Critere[]>; actions: Action[];
}

// ══════════════════════════════════════════════════════════════
//  SSH CONSOLE — mini terminal par critère
// ══════════════════════════════════════════════════════════════
const SSHConsole: React.FC<{
  critere:  Critere;
  auditId:  number;
  readonly: boolean;
  onResult: (res: SSHResult) => void;
}> = ({ critere, auditId, readonly, onResult }) => {
  const [running,  setRunning]  = useState(false);
  const [result,   setResult]   = useState<SSHResult | null>(
    critere.sshOutput ? {
      success:     critere.modeSaisie === 'SSH',
      output:      critere.sshOutput,
      exitCode:    0,
      elapsed:     0,
      autoReponse: critere.reponse === 'CONFORME' ? 'CONFORME' : critere.reponse === 'NON_CONFORME' ? 'NON_CONFORME' : null,
      matched:     critere.reponse === 'CONFORME' ? true : critere.reponse === 'NON_CONFORME' ? false : null,
      sshExpected: critere.sshExpected,
      error:       null,
    } : null
  );
  const [showCmd,  setShowCmd]  = useState(false);
  const outputRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight;
  }, [result]);

  const handleRun = async () => {
    if (running || readonly) return;
    setRunning(true);
    setResult(null);
    try {
      const { data } = await api.post<SSHResult>(
        `/planification/audit/${auditId}/critere/${critere.id}/ssh-run`, {}
      );
      setResult(data);
      onResult(data);
    } catch (e: any) {
      const errResult: SSHResult = {
        success: false, output: e.response?.data?.message || 'Connexion SSH impossible',
        exitCode: -1, elapsed: 0, autoReponse: null, matched: null,
        sshExpected: critere.sshExpected, error: e.response?.data?.message || e.message,
      };
      setResult(errResult);
      onResult(errResult);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="mt-2 rounded-xl overflow-hidden border border-violet-500/20 bg-slate-950">
      {/* Barre top console */}
      <div className="flex items-center justify-between px-3 py-2 bg-slate-900 border-b border-violet-500/15">
        <div className="flex items-center gap-2">
          <div className="flex gap-1">
            <div className="w-2.5 h-2.5 rounded-full bg-rose-500/70" />
            <div className="w-2.5 h-2.5 rounded-full bg-amber-500/70" />
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/70" />
          </div>
          <button onClick={() => setShowCmd(v => !v)}
            className="text-[9px] font-mono text-slate-500 hover:text-violet-400 transition-all flex items-center gap-1">
            <Terminal className="w-2.5 h-2.5" />
            {showCmd ? 'masquer cmd' : 'voir cmd'}
          </button>
        </div>
        <div className="flex items-center gap-2">
          {result && (
            <span className={cn('text-[9px] font-mono flex items-center gap-1',
              result.success ? 'text-emerald-400' : 'text-rose-400')}>
              {result.success ? <Wifi className="w-2.5 h-2.5" /> : <WifiOff className="w-2.5 h-2.5" />}
              {result.success ? `exit ${result.exitCode}` : 'ERREUR'}
              {result.elapsed > 0 && ` · ${result.elapsed}ms`}
            </span>
          )}
          {!readonly && (
            <button onClick={handleRun} disabled={running}
              className={cn('flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all',
                running
                  ? 'bg-violet-500/20 text-violet-400 cursor-wait'
                  : 'bg-violet-500 hover:bg-violet-600 text-white'
              )}>
              {running
                ? <><Activity className="w-3 h-3 animate-pulse" />Exécution...</>
                : result
                ? <><RefreshCw className="w-3 h-3" />Ré-exécuter</>
                : <><Zap className="w-3 h-3" />Exécuter SSH</>
              }
            </button>
          )}
        </div>
      </div>

      {/* Commande */}
      <AnimatePresence>
        {showCmd && critere.sshCommand && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }}
            className="overflow-hidden border-b border-violet-500/10">
            <div className="px-3 py-2 font-mono text-[10px]">
              <span className="text-violet-400">$ </span>
              <span className="text-slate-300">{critere.sshCommand}</span>
            </div>
            {critere.sshExpected && (
              <div className="px-3 pb-2 font-mono text-[9px] text-slate-500">
                attendu: <span className="text-amber-400">{critere.sshExpected}</span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Output */}
      <div ref={outputRef} className="px-3 py-2.5 min-h-[48px] max-h-36 overflow-y-auto">
        {running && (
          <div className="flex items-center gap-2 text-violet-400 font-mono text-[10px]">
            <span className="animate-pulse">▋</span>
            <span className="animate-pulse">Connexion SSH en cours...</span>
          </div>
        )}

        {!running && !result && (
          <p className="text-[10px] text-slate-600 font-mono">
            {readonly ? '— aucune exécution —' : 'Cliquez Exécuter SSH pour lancer la vérification automatique'}
          </p>
        )}

        {result && (
          <div className="space-y-1">
            {/* Résultat auto-détection */}
            {result.autoReponse && (
              <div className={cn('flex items-center gap-2 mb-2 px-2 py-1 rounded-lg text-[10px] font-bold',
                result.autoReponse === 'CONFORME'
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                  : 'bg-rose-500/15 text-rose-400 border border-rose-500/20'
              )}>
                {result.autoReponse === 'CONFORME'
                  ? <CheckCircle2 className="w-3 h-3 shrink-0" />
                  : <XCircle className="w-3 h-3 shrink-0" />
                }
                {result.autoReponse === 'CONFORME' ? '✓ CONFORME' : '✗ NON CONFORME'} — détection automatique
                {result.sshExpected && <span className="ml-1 font-normal opacity-70">(attendu: {result.sshExpected})</span>}
              </div>
            )}
            {/* Output brut */}
            <div className="font-mono text-[10px] leading-relaxed whitespace-pre-wrap break-all"
              style={{ color: result.success ? '#86efac' : '#fca5a5' }}>
              {result.output || <span className="text-slate-600">(sortie vide)</span>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  PHOTO UPLOAD
// ══════════════════════════════════════════════════════════════
const PhotoUpload: React.FC<{
  auditId: number; critereId: number;
  existingUrls: string[]; readonly: boolean;
  onUploaded: (urls: string[]) => void;
}> = ({ auditId, critereId, existingUrls, readonly, onUploaded }) => {
  const [uploading,  setUploading]  = useState(false);
  const [localUrls,  setLocalUrls]  = useState<string[]>(existingUrls || []);
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const fd = new FormData();
      Array.from(files).forEach(f => fd.append('photos', f));
      const { data } = await api.post(`/upload/audit/${auditId}/critere/${critereId}/photos`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setLocalUrls(data.urls || localUrls);
      onUploaded(data.urls || localUrls);
    } catch { alert('Erreur upload.'); }
    finally { setUploading(false); }
  };

  const handleDelete = async (url: string) => {
    const filename = url.split('/').pop();
    if (!filename) return;
    try {
      await api.delete(`/upload/photo/${filename}`);
      const newUrls = localUrls.filter(u => u !== url);
      setLocalUrls(newUrls);
      onUploaded(newUrls);
    } catch { alert('Erreur suppression.'); }
  };

  const BASE = (import.meta as any).env?.VITE_API_URL?.replace('/api','') || 'http://localhost:4000';

  return (
    <div className="mt-2">
      {localUrls.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2">
          {localUrls.map((url, i) => (
            <div key={i} className="relative group w-14 h-14 rounded-lg overflow-hidden border border-slate-200 dark:border-white/10">
              <img src={`${BASE}${url}`} alt="" className="w-full h-full object-cover cursor-pointer"
                onClick={() => setPreviewIdx(i)} />
              {!readonly && (
                <button onClick={() => handleDelete(url)}
                  className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center">
                  <Trash2 className="w-4 h-4 text-white" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {!readonly && localUrls.length < 5 && (
        <button onClick={() => inputRef.current?.click()}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 dark:bg-white/5 border border-dashed border-slate-300 dark:border-white/10 rounded-lg text-[10px] font-bold text-slate-400 hover:border-primary hover:text-primary transition-all">
          {uploading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
          {uploading ? 'Upload...' : 'Photo'}
        </button>
      )}
      <input ref={inputRef} type="file" accept="image/*" multiple className="hidden"
        onChange={e => handleFiles(e.target.files)} />
      {previewIdx !== null && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewIdx(null)}>
          <img src={`${BASE}${localUrls[previewIdx]}`} alt="" className="max-w-full max-h-[85vh] rounded-2xl object-contain" />
        </div>
      )}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  CRITERE ROW
// ══════════════════════════════════════════════════════════════
const CritereRow: React.FC<{
  critere:  Critere;
  auditId:  number;
  auditeurs: { id: number; name: string }[];
  onUpdate:  (id: number, reponse: Reponse, commentaire: string, photoUrls?: string[]) => void;
  onActionAdded: () => void;
  readonly:  boolean;
}> = ({ critere, auditId, auditeurs, onUpdate, onActionAdded, readonly }) => {
  const [saving,        setSaving]       = useState(false);
  const [showComment,   setShowComment]  = useState(!!critere.commentaire);
  const [showAction,    setShowAction]   = useState(false);
  const [showPhotos,    setShowPhotos]   = useState(false);
  const [showSSH,       setShowSSH]      = useState(false);
  const [commentaire,   setCommentaire]  = useState(critere.commentaire || '');
  const [localReponse,  setLocalReponse] = useState<Reponse>(critere.reponse);
  const [photoUrls,     setPhotoUrls]    = useState<string[]>(critere.photoUrls || []);
  const [actionForm,    setActionForm]   = useState({ description: '', responsable_id: '', date_limite: '', type: 'CORRECTIVE' });
  const [savingAction,  setSavingAction] = useState(false);
  const [actionFeedback,setActionFeedback] = useState('');

  const isSSH = critere.modeVerification === 'SSH';

  const handleReponse = async (r: Reponse) => {
    if (readonly || saving) return;
    const newR = localReponse === r ? null : r;
    setLocalReponse(newR);
    setSaving(true);
    try {
      await api.patch(`/planification/audit/${auditId}/critere/${critere.id}`, {
        reponse: newR || 'NA', commentaire,
      });
      onUpdate(critere.id, newR, commentaire);
      if (newR === 'NON_CONFORME') setShowComment(true);
    } catch { setLocalReponse(critere.reponse); }
    finally { setSaving(false); }
  };

  const handleSaveComment = async () => {
    if (!localReponse) return;
    setSaving(true);
    try {
      await api.patch(`/planification/audit/${auditId}/critere/${critere.id}`, { reponse: localReponse, commentaire });
      onUpdate(critere.id, localReponse, commentaire);
    } finally { setSaving(false); }
  };

  const handleSSHResult = (res: SSHResult) => {
    if (res.autoReponse) {
      setLocalReponse(res.autoReponse as Reponse);
      onUpdate(critere.id, res.autoReponse as Reponse, '[SSH Auto]');
    }
  };

  const handleAddAction = async () => {
    if (!actionForm.description.trim()) return;
    setSavingAction(true);
    try {
      await api.post(`/planification/audit/${auditId}/action`, { ...actionForm, critere_ref: critere.libelle.slice(0, 80) });
      setActionFeedback('✅ Action créée');
      setActionForm({ description: '', responsable_id: '', date_limite: '', type: 'CORRECTIVE' });
      setShowAction(false);
      onActionAdded();
      setTimeout(() => setActionFeedback(''), 3000);
    } catch { setActionFeedback('❌ Erreur'); }
    finally { setSavingAction(false); }
  };

  const rowBg = isSSH && localReponse === null
    ? 'border-l-2 border-violet-500/30 bg-violet-500/3'
    : localReponse === 'CONFORME'
    ? 'bg-emerald-500/5 border-l-2 border-emerald-500/30'
    : localReponse === 'NON_CONFORME'
    ? 'bg-rose-500/5 border-l-2 border-rose-500/30'
    : localReponse === 'NA'
    ? 'bg-slate-500/5 border-l-2 border-slate-400/20'
    : 'border-l-2 border-transparent';

  return (
    <div className={cn('transition-all rounded-xl mb-2 overflow-hidden', rowBg)}>
      <div className="px-4 py-3.5 flex items-start gap-3">
        {/* Coeff + SSH badge */}
        <div className="flex flex-col items-center gap-1 shrink-0 w-10 pt-0.5">
          <span className="text-[9px] font-mono font-bold text-slate-400">×{critere.coefficient}</span>
          {isSSH && (
            <span className="px-1 py-0.5 bg-violet-500/15 text-violet-400 rounded text-[7px] font-black">SSH</span>
          )}
        </div>

        {/* Libellé + contrôles */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200 leading-relaxed">
            {critere.libelle}
          </p>
          {critere.instruction && (
            <p className="text-[10px] text-slate-400 italic mt-0.5">{critere.instruction}</p>
          )}

          {/* SSH Console intégrée */}
          {isSSH && (showSSH || critere.sshOutput) && (
            <SSHConsole
              critere={critere} auditId={auditId}
              readonly={readonly} onResult={handleSSHResult}
            />
          )}

          {/* Bouton ouvrir SSH console */}
          {isSSH && !showSSH && !critere.sshOutput && (
            <button onClick={() => setShowSSH(true)}
              className="mt-1.5 flex items-center gap-1.5 text-[10px] text-violet-400 hover:text-violet-300 font-bold transition-all">
              <Terminal className="w-3 h-3" />Ouvrir console SSH
            </button>
          )}
          {isSSH && showSSH && critere.sshOutput && (
            <button onClick={() => setShowSSH(false)}
              className="mt-1 text-[9px] text-slate-500 hover:text-slate-400 transition-all">
              masquer console
            </button>
          )}

          {/* Commentaire */}
          {showComment && !readonly && (
            <div className="mt-2 flex gap-2">
              <input value={commentaire} onChange={e => setCommentaire(e.target.value)} onBlur={handleSaveComment}
                placeholder="Commentaire..."
                className="flex-1 px-3 py-1.5 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg text-xs outline-none focus:border-primary dark:text-slate-200" />
              {saving && <Loader2 className="w-4 h-4 animate-spin text-primary self-center shrink-0" />}
            </div>
          )}
          {critere.commentaire && readonly && (
            <div className="mt-1.5 px-3 py-1 bg-slate-50 dark:bg-white/5 rounded-lg text-[10px] text-slate-500 italic">
              💬 {critere.commentaire}
            </div>
          )}

          {/* Photos */}
          {showPhotos && (
            <PhotoUpload
              auditId={auditId} critereId={critere.id}
              existingUrls={photoUrls} readonly={readonly}
              onUploaded={urls => { setPhotoUrls(urls); onUpdate(critere.id, localReponse, commentaire, urls); }}
            />
          )}

          {actionFeedback && (
            <span className={cn('text-[10px] font-bold mt-1 block', actionFeedback.startsWith('✅') ? 'text-emerald-400' : 'text-rose-400')}>
              {actionFeedback}
            </span>
          )}
        </div>

        {/* Boutons réponse */}
        {!readonly && (
          <div className="flex items-center gap-1 shrink-0">
            {/* Si SSH: bouton console en premier */}
            {isSSH && (
              <button onClick={() => setShowSSH(v => !v)}
                className={cn('w-9 h-9 rounded-xl flex items-center justify-center transition-all border',
                  showSSH
                    ? 'bg-violet-500 border-violet-500 text-white'
                    : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-violet-400 hover:border-violet-400'
                )} title="Console SSH">
                <Terminal className="w-4 h-4" />
              </button>
            )}

            {/* Conforme */}
            <button onClick={() => handleReponse('CONFORME')} disabled={saving}
              className={cn('w-9 h-9 rounded-xl flex items-center justify-center transition-all border',
                localReponse === 'CONFORME'
                  ? 'bg-emerald-500 border-emerald-500 text-white shadow-md shadow-emerald-500/20'
                  : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-400 hover:border-emerald-400 hover:text-emerald-400'
              )} title="Conforme">
              <CheckCircle2 className="w-4 h-4" />
            </button>

            {/* Non conforme */}
            <button onClick={() => handleReponse('NON_CONFORME')} disabled={saving}
              className={cn('w-9 h-9 rounded-xl flex items-center justify-center transition-all border',
                localReponse === 'NON_CONFORME'
                  ? 'bg-rose-500 border-rose-500 text-white shadow-md shadow-rose-500/20'
                  : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-400 hover:border-rose-400 hover:text-rose-400'
              )} title="Non conforme">
              <XCircle className="w-4 h-4" />
            </button>

            {/* N/A */}
            <button onClick={() => handleReponse('NA')} disabled={saving}
              className={cn('w-9 h-9 rounded-xl flex items-center justify-center transition-all border text-[9px] font-black',
                localReponse === 'NA'
                  ? 'bg-slate-500 border-slate-500 text-white'
                  : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-400 hover:border-slate-400'
              )} title="N/A">
              N/A
            </button>

            {/* Commentaire */}
            <button onClick={() => setShowComment(v => !v)}
              className={cn('w-9 h-9 rounded-xl flex items-center justify-center transition-all border',
                showComment
                  ? 'bg-primary/10 border-primary/30 text-primary'
                  : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-400 hover:border-primary/50 hover:text-primary'
              )} title="Commentaire">
              <MessageSquare className="w-4 h-4" />
            </button>

            {/* Photo */}
            <button onClick={() => setShowPhotos(v => !v)}
              className={cn('w-9 h-9 rounded-xl flex items-center justify-center transition-all border relative',
                photoUrls.length > 0
                  ? 'bg-blue-500/10 border-blue-500/30 text-blue-400'
                  : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-400 hover:border-blue-400 hover:text-blue-400'
              )} title="Photos">
              <ImageIcon className="w-4 h-4" />
              {photoUrls.length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-blue-500 text-white text-[8px] font-black rounded-full flex items-center justify-center">
                  {photoUrls.length}
                </span>
              )}
            </button>

            {/* Action */}
            <button onClick={() => setShowAction(v => !v)}
              className={cn('w-9 h-9 rounded-xl flex items-center justify-center transition-all border relative',
                critere.nbActions > 0
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                  : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-400 hover:border-amber-400 hover:text-amber-400'
              )} title="Action">
              <Flag className="w-4 h-4" />
              {critere.nbActions > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-amber-500 text-white text-[8px] font-black rounded-full flex items-center justify-center">
                  {critere.nbActions}
                </span>
              )}
            </button>
          </div>
        )}

        {/* Readonly badge */}
        {readonly && localReponse && (
          <span className={cn('px-2 py-1 rounded-lg text-[9px] font-black uppercase border shrink-0',
            localReponse === 'CONFORME'   ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
            : localReponse === 'NON_CONFORME' ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
            : 'bg-slate-500/10 text-slate-400 border-slate-500/20')}>
            {localReponse === 'CONFORME' ? '✓ OK' : localReponse === 'NON_CONFORME' ? '✗ NOK' : 'N/A'}
          </span>
        )}
      </div>

      {/* Formulaire action */}
      {showAction && !readonly && (
        <div className="mx-4 mb-3 p-4 bg-amber-500/5 border border-amber-500/20 rounded-xl space-y-3">
          <div className="text-[10px] font-bold text-amber-400 uppercase tracking-widest flex items-center gap-2">
            <Flag className="w-3 h-3" />Action corrective / préventive
          </div>
          <textarea value={actionForm.description} onChange={e => setActionForm(p => ({ ...p, description: e.target.value }))}
            rows={2} placeholder="Description..."
            className="w-full px-3 py-2 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-xs outline-none focus:border-amber-400 dark:text-slate-200 resize-none" />
          <div className="grid grid-cols-3 gap-3">
            <select value={actionForm.type} onChange={e => setActionForm(p => ({ ...p, type: e.target.value }))}
              className="px-3 py-2 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-xs outline-none focus:border-amber-400 dark:text-slate-200">
              <option value="CORRECTIVE">Corrective</option>
              <option value="PREVENTIVE">Préventive</option>
            </select>
            <select value={actionForm.responsable_id} onChange={e => setActionForm(p => ({ ...p, responsable_id: e.target.value }))}
              className="px-3 py-2 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-xs outline-none focus:border-amber-400 dark:text-slate-200">
              <option value="">Responsable...</option>
              {auditeurs.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <input type="date" value={actionForm.date_limite} onChange={e => setActionForm(p => ({ ...p, date_limite: e.target.value }))}
              className="px-3 py-2 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-xs outline-none focus:border-amber-400 dark:text-slate-200" />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowAction(false)} className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-600">Annuler</button>
            <button onClick={handleAddAction} disabled={savingAction}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-amber-500 text-white rounded-xl text-xs font-bold hover:bg-amber-600 transition-all disabled:opacity-60">
              {savingAction ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
              Créer
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
//  COMPOSANT PRINCIPAL
// ══════════════════════════════════════════════════════════════
export const AuditExecution: React.FC<{
  planifId: number;
  onBack:   () => void;
}> = ({ planifId, onBack }) => {
  const [data,        setData]        = useState<AuditData | null>(null);
  const [loading,     setLoading]     = useState(true);
  const [launching,   setLaunching]   = useState(false);
  const [cloturer,    setCloturer]    = useState(false);
  const [runningAll,  setRunningAll]  = useState(false);
  const [obsText,     setObsText]     = useState('');
  const [showCloture, setShowCloture] = useState(false);
  const [error,       setError]       = useState('');
  const [openCats,    setOpenCats]    = useState<Record<string, boolean>>({});
  const [activeTab,   setActiveTab]   = useState<'all' | 'manuel' | 'ssh'>('all');
  const [sshRunResult, setSSHRunResult] = useState<{ total: number; ok: number; nok: number; errors: number } | null>(null);
  const [auditeurs,   setAuditeurs]   = useState<{ id: number; name: string }[]>([]);

  const load = useCallback(async () => {
    try {
      const { data: res } = await api.get<AuditData>(`/planification/${planifId}/execution`);
      setData(res);
      setObsText(res.observations || '');
      const cats: Record<string, boolean> = {};
      Object.keys(res.categories).forEach(c => { cats[c] = true; });
      setOpenCats(cats);
    } catch { setError('Impossible de charger l\'audit.'); }
    finally { setLoading(false); }
  }, [planifId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    api.get('/users/dropdown?role=AUDITEUR,MANAGER').then(r => {
      const list: any[] = r.data?.users ?? [];
      setAuditeurs(list.map((u: any) => ({ id: u.id, name: u.name })));
    }).catch(() => {});
  }, []);

  const handleLancer = async () => {
    setLaunching(true);
    try {
      await api.post(`/planification/${planifId}/lancer`);
      await load();
    } catch (e: any) { setError(e.response?.data?.message || 'Erreur.'); }
    finally { setLaunching(false); }
  };

  const handleCloturer = async () => {
    setCloturer(true);
    try {
      const { data: res } = await api.post(`/planification/audit/${data!.auditId}/cloturer`, { observations: obsText });
      alert(`✅ Audit clôturé — Score: ${res.score}%`);
      await load();
      setShowCloture(false);
    } catch (e: any) { setError(e.response?.data?.message || 'Erreur.'); }
    finally { setCloturer(false); }
  };

  // Exécuter tous les critères SSH d'un coup
  const handleRunAllSSH = async () => {
    if (!data?.auditId) return;
    setRunningAll(true);
    setSSHRunResult(null);
    try {
      const { data: res } = await api.post(`/planification/audit/${data.auditId}/ssh-run-all`);
      setSSHRunResult({ total: res.total, ok: res.ok, nok: res.nok, errors: res.errors });
      await load(); // Recharger pour voir les résultats
    } catch (e: any) {
      setError(e.response?.data?.message || 'Erreur exécution SSH.');
    } finally { setRunningAll(false); }
  };

  const handleUpdate = (critereId: number, reponse: Reponse, commentaire: string, photoUrls?: string[]) => {
    setData(prev => {
      if (!prev) return prev;
      const cats = { ...prev.categories };
      for (const cat in cats) {
        cats[cat] = cats[cat].map(c =>
          c.id === critereId
            ? { ...c, reponse, commentaire, ...(photoUrls ? { photoUrls } : {}) }
            : c
        );
      }
      const all      = Object.values(cats).flat();
      const answered = all.filter(c => c.reponse !== null).length;
      const progress = prev.totalCriteres > 0 ? Math.round((answered / prev.totalCriteres) * 100) : 0;
      return { ...prev, categories: cats, answered, progress };
    });
  };

  if (loading) return (
    <div className="flex items-center justify-center py-24 gap-3 text-slate-400">
      <Loader2 className="w-6 h-6 animate-spin text-primary" />
    </div>
  );
  if (error || !data) return (
    <div className="flex items-center gap-2 text-rose-400 text-sm p-4">
      <AlertTriangle className="w-4 h-4" />{error || 'Erreur inconnue'}
    </div>
  );

  const isClosed   = data.auditStatut === 'CLOTURE';
  const isActive   = data.auditStatut === 'EN_COURS';
  const notStarted = !data.auditId;
  const scoreColor = (data.score || 0) >= data.passingThreshold ? 'text-emerald-400' : 'text-rose-400';

  const sshCount    = Object.values(data.categories).flat().filter(c => c.modeVerification === 'SSH').length;
  const sshAnswered = Object.values(data.categories).flat().filter(c => c.modeVerification === 'SSH' && c.reponse !== null).length;

  // Filtrer critères par onglet
  const filteredCats: Record<string, Critere[]> = {};
  Object.entries(data.categories).forEach(([cat, criteres]) => {
    const filtered = criteres.filter(c => {
      if (activeTab === 'ssh')    return c.modeVerification === 'SSH';
      if (activeTab === 'manuel') return c.modeVerification !== 'SSH';
      return true;
    });
    if (filtered.length > 0) filteredCats[cat] = filtered;
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start gap-4">
        <button onClick={onBack} className="p-2.5 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-slate-400 hover:text-primary hover:border-primary transition-all shrink-0 mt-1">
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex-1">
          <h2 className="text-2xl font-display font-black text-slate-900 dark:text-white">{data.checklistName}</h2>
          <div className="flex flex-wrap items-center gap-3 mt-1">
            <span className="text-xs text-slate-400">{data.zone} · {data.equipement}</span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-400">Auditeur: <span className="font-bold text-slate-300">{data.auditeur}</span></span>
            <span className="px-2 py-0.5 bg-primary/10 text-primary rounded-full text-xs font-bold uppercase">{data.typeAudit}</span>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {notStarted && (
            <button onClick={handleLancer} disabled={launching}
              className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl text-sm font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all disabled:opacity-60">
              {launching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              Lancer l'audit
            </button>
          )}
          {isActive && sshCount > 0 && (
            <button onClick={handleRunAllSSH} disabled={runningAll}
              className="flex items-center gap-2 px-4 py-2.5 bg-violet-500 text-white rounded-xl text-sm font-bold shadow-lg shadow-violet-500/20 hover:bg-violet-600 transition-all disabled:opacity-60">
              {runningAll
                ? <><Activity className="w-4 h-4 animate-pulse" />SSH en cours...</>
                : <><Zap className="w-4 h-4" />Tout SSH ({sshCount})</>
              }
            </button>
          )}
          {isActive && (
            <button onClick={() => setShowCloture(true)}
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-500 text-white rounded-xl text-sm font-bold shadow-lg shadow-emerald-500/20 hover:bg-emerald-600 transition-all">
              <Lock className="w-4 h-4" />Clôturer
            </button>
          )}
          {isClosed && (
            <span className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-xl text-sm font-bold">
              <CheckSquare className="w-4 h-4" />Clôturé — <span className={scoreColor}>{data.score}%</span>
            </span>
          )}
        </div>
      </div>

      {/* Résultat "Tout SSH" */}
      <AnimatePresence>
        {sshRunResult && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="flex items-center gap-4 p-4 bg-violet-500/10 border border-violet-500/20 rounded-2xl">
            <Zap className="w-5 h-5 text-violet-400 shrink-0" />
            <div className="flex-1 text-sm font-bold text-violet-300">
              Exécution SSH terminée — {sshRunResult.total} critères
            </div>
            <div className="flex items-center gap-3 text-xs font-bold">
              <span className="text-emerald-400">✓ {sshRunResult.ok} conformes</span>
              <span className="text-rose-400">✗ {sshRunResult.nok} non conformes</span>
              {sshRunResult.errors > 0 && <span className="text-amber-400">⚠ {sshRunResult.errors} erreurs</span>}
            </div>
            <button onClick={() => setSSHRunResult(null)} className="text-slate-500 hover:text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'Critères',    value: data.totalCriteres,                   color: 'text-slate-300' },
          { label: 'Répondus',    value: `${data.answered}/${data.totalCriteres}`, color: 'text-primary' },
          { label: '✓ Conformes', value: data.checksOk,                         color: 'text-emerald-400' },
          { label: '✗ Non conf.', value: data.checksNok,                        color: 'text-rose-400' },
          { label: '⚡ SSH',       value: `${sshAnswered}/${sshCount}`,           color: 'text-violet-400' },
        ].map((k, i) => (
          <div key={i} className="bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/5 rounded-2xl p-4 text-center">
            <div className={cn('text-xl font-black font-display', k.color)}>{k.value}</div>
            <div className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">{k.label}</div>
          </div>
        ))}
      </div>

      {/* Progression */}
      <div className="bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/5 rounded-2xl p-4">
        <div className="flex justify-between text-xs font-bold mb-2">
          <span className="text-slate-400">Progression</span>
          <span className={data.progress === 100 ? 'text-emerald-400' : 'text-primary'}>{data.progress}%</span>
        </div>
        <div className="h-2 bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden">
          <div className={cn('h-full rounded-full transition-all duration-500', data.progress === 100 ? 'bg-emerald-500' : 'bg-primary')}
            style={{ width: `${data.progress}%` }} />
        </div>
      </div>

      {/* Score */}
      {data.score !== null && (
        <div className="bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/5 rounded-2xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BarChart2 className="w-5 h-5 text-primary" />
            <span className="text-sm font-bold text-slate-700 dark:text-slate-300">Score temps réel</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-1.5 w-32 bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden">
              <div className={cn('h-full rounded-full', data.score >= data.passingThreshold ? 'bg-emerald-400' : 'bg-rose-400')}
                style={{ width: `${data.score}%` }} />
            </div>
            <span className={cn('text-lg font-black font-display', scoreColor)}>{data.score}%</span>
          </div>
        </div>
      )}

      {/* Actions */}
      {data.actions.length > 0 && (
        <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-4">
          <div className="text-[10px] font-bold text-amber-400 uppercase tracking-widest mb-3 flex items-center gap-2">
            <Flag className="w-3 h-3" />{data.actions.length} action(s) créée(s)
          </div>
          <div className="space-y-2">
            {data.actions.map(a => (
              <div key={a.id} className="flex items-start gap-3 text-xs">
                <span className={cn('px-2 py-0.5 rounded text-[8px] font-black uppercase shrink-0',
                  a.type === 'CORRECTIVE' ? 'bg-rose-500/10 text-rose-400' : 'bg-emerald-500/10 text-emerald-400')}>
                  {a.type}
                </span>
                <span className="text-slate-600 dark:text-slate-400 flex-1">{a.description}</span>
                {a.responsable && <span className="text-slate-400 shrink-0 flex items-center gap-1"><User className="w-3 h-3" />{a.responsable}</span>}
                {a.dateLimite && <span className="text-slate-400 shrink-0 flex items-center gap-1"><Clock className="w-3 h-3" />{a.dateLimite}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Onglets */}
      {sshCount > 0 && (
        <div className="flex bg-white dark:bg-dark-surface p-1 rounded-2xl border border-slate-100 dark:border-white/5 w-fit gap-1">
          {[
            { id: 'all',    label: 'Tous',             count: data.totalCriteres },
            { id: 'manuel', label: '🙋 Manuel',         count: data.manuelCriteres },
            { id: 'ssh',    label: '⚡ SSH / Auto',     count: sshCount },
          ].map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id as any)}
              className={cn('flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all',
                activeTab === tab.id ? 'bg-primary text-white' : 'text-slate-400 hover:text-slate-600')}>
              {tab.label}
              <span className={cn('text-[9px] font-mono px-1.5 py-0.5 rounded-full',
                activeTab === tab.id ? 'bg-white/20' : 'bg-slate-100 dark:bg-white/10')}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Catégories + Critères */}
      {Object.entries(filteredCats).map(([categorie, criteres]) => {
        const catOk  = criteres.filter(c => c.reponse === 'CONFORME').length;
        const catNok = criteres.filter(c => c.reponse === 'NON_CONFORME').length;
        const catSSH = criteres.filter(c => c.modeVerification === 'SSH').length;
        const isOpen = openCats[categorie] !== false;

        return (
          <div key={categorie} className="bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/5 rounded-3xl overflow-hidden">
            <button
              onClick={() => setOpenCats(p => ({ ...p, [categorie]: !isOpen }))}
              className="w-full px-6 py-4 flex items-center justify-between bg-slate-50 dark:bg-white/3 hover:bg-slate-100 dark:hover:bg-white/5 transition-all">
              <div className="flex items-center gap-3">
                <span className="text-xs font-black text-slate-700 dark:text-slate-200 uppercase tracking-widest">{categorie}</span>
                <span className="text-[10px] font-mono text-slate-400">{criteres.length} critères</span>
                {catSSH > 0 && (
                  <span className="px-1.5 py-0.5 bg-violet-500/10 text-violet-400 border border-violet-500/20 rounded text-[8px] font-black">
                    ⚡ {catSSH} SSH
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                {catOk > 0  && <span className="text-[10px] font-bold text-emerald-400">✓ {catOk}</span>}
                {catNok > 0 && <span className="text-[10px] font-bold text-rose-400">✗ {catNok}</span>}
                {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
              </div>
            </button>

            {isOpen && (
              <div className="px-3 py-3">
                {criteres.map(c => (
                  <CritereRow
                    key={c.id} critere={c} auditId={data.auditId!}
                    auditeurs={auditeurs} onUpdate={handleUpdate}
                    onActionAdded={load} readonly={!isActive || isClosed}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}

      {/* Modal clôture */}
      {showCloture && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl p-8 space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-display font-black text-slate-900 dark:text-white">Clôturer l'audit</h3>
              <button onClick={() => setShowCloture(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-white/5 rounded-2xl space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Répondus</span>
                <span className="font-bold text-slate-700 dark:text-slate-300">{data.answered}/{data.totalCriteres}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Score actuel</span>
                <span className={cn('font-black', scoreColor)}>{data.score || 0}%</span>
              </div>
              {sshCount > 0 && (
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">⚡ SSH traités</span>
                  <span className="font-bold text-violet-400">{sshAnswered}/{sshCount}</span>
                </div>
              )}
              {data.answered < data.totalCriteres && (
                <div className="flex items-center gap-2 p-2 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                  <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                  <span className="text-[10px] text-amber-400 font-medium">
                    {data.totalCriteres - data.answered} critère(s) non répondu(s)
                  </span>
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Observations finales</label>
              <textarea rows={3} value={obsText} onChange={e => setObsText(e.target.value)}
                placeholder="Remarques générales..."
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm outline-none focus:border-primary dark:text-slate-200 resize-none" />
            </div>
            <div className="flex gap-3">
              <button onClick={() => setShowCloture(false)}
                className="flex-1 py-3 border border-slate-200 dark:border-white/10 text-slate-500 rounded-xl text-sm font-bold hover:bg-slate-50 transition-all">
                Annuler
              </button>
              <button onClick={handleCloturer} disabled={cloturer}
                className="flex-1 flex items-center justify-center gap-2 py-3 bg-emerald-500 text-white rounded-xl text-sm font-bold hover:bg-emerald-600 transition-all disabled:opacity-60">
                {cloturer ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                Confirmer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

