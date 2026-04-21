// src/pages/auditeur/GererActions.tsx
import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Flag, Loader2, CheckCircle2, Clock, MapPin,
  MessageSquare, Send, Upload, Image as ImageIcon,
  Trash2 as TrashIcon, Play, ChevronDown, ChevronUp,
  AlertCircle, LayoutGrid, List, X,
  Search, AlertTriangle, XCircle, Lock, CalendarClock,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import api, { authApi } from '../../api';

// ── Design tokens ──────────────────────────────────────────────
const cardLg = 'bg-white dark:bg-dark-surface border border-slate-100 dark:border-white/8 rounded-3xl shadow-sm';
const label  = 'text-[9px] font-black uppercase tracking-widest';

// ── Types ──────────────────────────────────────────────────────
interface Action {
  id:             number;
  description:    string;
  type:           string;
  statut:         string;
  dateLimite:     string | null;
  // ✅ date à laquelle l'action a été créée/affectée (format YYYY-MM-DD)
  createdAt?:     string;
  responsable:    string;
  responsableId:  number | null;
  commentaire:    string | null;
  photoUrls:      string[];
  isIgnored?:     boolean;
  overdue?:       boolean;
  zone?:          string;
  equipement?:    string;
  auditType?:     string;
  refusalReason?: string | null;
}

// ══════════════════════════════════════════════════════════════
// ✅ HELPERS — restrictions temporelles
// ══════════════════════════════════════════════════════════════

function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Une action est modifiable si :
 *  1. Elle n'est pas clôturée ou refusée
 *  2. La date d'affectation (createdAt) est ≤ aujourd'hui  →  on peut commencer à partir du jour d'affectation
 *  3. La deadline (dateLimite) est ≥ aujourd'hui           →  on ne peut pas dépasser la deadline
 */
function isActionEditable(action: Action): boolean {
  if (action.statut === 'CLOTUREE' || action.statut === 'REFUSEE') return false;

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const todayStr = getTodayStr();

  // Vérification date d'affectation : l'auditeur ne peut pas commencer avant le jour d'affectation
  if (action.createdAt) {
    const affectation = new Date(action.createdAt.slice(0, 10) + 'T00:00:00');
    if (affectation > today) return false; // pas encore le jour d'affectation
  }

  // Vérification deadline : ne peut pas travailler après la deadline
  if (action.dateLimite) {
    const deadline = new Date(action.dateLimite + 'T00:00:00');
    if (deadline < today) return false; // deadline dépassée
  }

  return true;
}

/**
 * Retourne la raison précise du blocage pour l'affichage dans le tooltip
 */
function getBlockReason(action: Action): string {
  if (action.statut === 'CLOTUREE') return 'Cette action est clôturée.';
  if (action.statut === 'REFUSEE')  return 'Cette action a été refusée.';

  const today = new Date(); today.setHours(0, 0, 0, 0);

  // Pas encore le jour d'affectation
  if (action.createdAt) {
    const affectation = new Date(action.createdAt.slice(0, 10) + 'T00:00:00');
    if (affectation > today) {
      const diff = Math.ceil((affectation.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      return `Cette action vous sera accessible dans ${diff} jour${diff > 1 ? 's' : ''}, le ${affectation.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}.`;
    }
  }

  // Deadline dépassée
  if (action.dateLimite) {
    const deadline = new Date(action.dateLimite + 'T00:00:00');
    if (deadline < today) {
      const diff = Math.ceil((today.getTime() - deadline.getTime()) / (1000 * 60 * 60 * 24));
      return `La deadline était le ${deadline.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })} — dépassée depuis ${diff} jour${diff > 1 ? 's' : ''}. Contactez votre manager.`;
    }
  }

  return 'Action non modifiable.';
}

/** Jours restants avant deadline (négatif si dépassé, null si pas de deadline) */
function daysUntilDeadline(dateLimite: string | null): number | null {
  if (!dateLimite) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const deadline = new Date(dateLimite + 'T00:00:00');
  return Math.ceil((deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

/** Jours depuis l'affectation (0 = aujourd'hui, positif = dans le passé) */
function daysSinceAffectation(createdAt: string | undefined): number | null {
  if (!createdAt) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const affectation = new Date(createdAt.slice(0, 10) + 'T00:00:00');
  return Math.floor((today.getTime() - affectation.getTime()) / (1000 * 60 * 60 * 24));
}

// ══════════════════════════════════════════════════════════════
// ✅ TOOLTIP blocage
// ══════════════════════════════════════════════════════════════
const BlockedTooltip: React.FC<{ reason: string; children: React.ReactNode }> = ({ reason, children }) => {
  const [show, setShow] = useState(false);
  return (
    <div className="relative inline-flex" onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)}>
      {children}
      <AnimatePresence>
        {show && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.95 }}
            className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-64 p-3 bg-slate-900 dark:bg-slate-800 text-white text-[10px] rounded-xl shadow-xl border border-white/10 leading-relaxed pointer-events-none"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>{reason}</span>
            </div>
            <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-slate-900 dark:border-t-slate-800" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// MODAL REFUS
// ══════════════════════════════════════════════════════════════
const RefusalModal: React.FC<{
  action: Action;
  onClose: () => void;
  onConfirmed: () => void;
}> = ({ action, onClose, onConfirmed }) => {
  const [raison,     setRaison]     = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err,        setErr]        = useState('');

  const handleSubmit = async () => {
    if (!raison.trim()) { setErr('Veuillez indiquer une raison.'); return; }
    setSubmitting(true);
    try {
      await api.patch(`/actions/${action.id}/refuser`, { raison });
      onConfirmed();
      onClose();
    } catch (e: any) {
      setErr(e?.response?.data?.message || 'Erreur lors du refus.');
    } finally { setSubmitting(false); }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 12 }}
        animate={{ scale: 1,    opacity: 1, y: 0  }}
        exit={{    scale: 0.95, opacity: 0, y: 12 }}
        transition={{ type: 'spring', damping: 28, stiffness: 360 }}
        className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-100 dark:border-white/8 flex items-center justify-between bg-rose-50 dark:bg-rose-500/10">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-rose-500/20 border border-rose-500/30 flex items-center justify-center">
              <XCircle className="w-3.5 h-3.5 text-rose-500" />
            </div>
            <div>
              <p className={cn(label, 'text-rose-600 dark:text-rose-400 leading-none')}>Refuser l'action</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Le manager sera notifié immédiatement</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/8 transition-all">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="p-3 bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/8 rounded-xl">
            <p className={cn(label, 'text-slate-400 mb-1')}>Action concernée</p>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-snug line-clamp-2">{action.description}</p>
          </div>
          <div>
            <label className={cn(label, 'text-slate-500 block mb-1.5')}>
              Raison du refus <span className="text-rose-400">*</span>
            </label>
            <textarea
              value={raison} onChange={e => { setRaison(e.target.value); setErr(''); }} rows={3}
              placeholder="Ex: Je ne suis pas le bon responsable, manque d'accès, tâche déjà réalisée..."
              className="w-full px-3 py-2.5 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-xs outline-none focus:border-rose-400 dark:text-slate-200 resize-none transition-colors placeholder:text-slate-400"
            />
          </div>
          {err && (
            <p className="text-[11px] text-rose-500 flex items-center gap-1.5 bg-rose-50 dark:bg-rose-500/5 border border-rose-200 dark:border-rose-500/20 px-3 py-2 rounded-xl">
              <AlertTriangle className="w-3 h-3 shrink-0" />{err}
            </p>
          )}
          <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-xl">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
            <p className="text-[10px] text-amber-700 dark:text-amber-400 leading-relaxed">
              Le manager sera notifié et pourra réaffecter ou ignorer cette action.
            </p>
          </div>
          <div className="flex gap-2.5 pt-1">
            <button onClick={onClose}
              className="flex-1 py-2.5 border border-slate-200 dark:border-white/10 text-slate-500 rounded-xl text-xs font-bold hover:bg-slate-50 dark:hover:bg-white/5 transition-all">
              Annuler
            </button>
            <button onClick={handleSubmit} disabled={submitting || !raison.trim()}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-rose-500 text-white rounded-xl text-xs font-bold hover:bg-rose-600 transition-all disabled:opacity-50">
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
              Confirmer le refus
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// ✅ ACTION CARD — avec restriction temporelle complète
// ══════════════════════════════════════════════════════════════
const ActionCard: React.FC<{
  action: Action;
  onUpdated: () => void;
  onRefuse:  (action: Action) => void;
}> = ({ action: a, onUpdated, onRefuse }) => {
  const [expanded,    setExpanded]    = useState(a.statut !== 'CLOTUREE' && a.statut !== 'REFUSEE');
  const [commentaire, setCommentaire] = useState(a.commentaire || '');
  const [saving,      setSaving]      = useState(false);
  const [cloturing,   setCloturing]   = useState(false);
  const [uploading,   setUploading]   = useState(false);
  const [photoUrls,   setPhotoUrls]   = useState<string[]>(a.photoUrls || []);
  const [previewIdx,  setPreviewIdx]  = useState<number | null>(null);
  const [feedback,    setFeedback]    = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const BASE = (import.meta as any).env?.VITE_API_URL?.replace('/api', '') || 'http://localhost:4000';

  const isRefused = a.statut === 'REFUSEE';
  const isClosed  = a.statut === 'CLOTUREE';

  // ✅ Restriction temporelle : entre date d'affectation et deadline
  const canEdit     = isActionEditable(a);
  const blockReason = !canEdit && !isClosed && !isRefused ? getBlockReason(a) : '';

  // Indicateurs deadline
  const daysLeft       = daysUntilDeadline(a.dateLimite);
  const deadlinePassed = daysLeft !== null && daysLeft < 0;
  const deadlineUrgent = daysLeft !== null && daysLeft >= 0 && daysLeft <= 2;

  // Indicateur affectation future
  const daysSince      = daysSinceAffectation(a.createdAt);
  const notYetActive   = daysSince !== null && daysSince < 0;

  const saveComment = async () => {
    if (!commentaire.trim() || !canEdit) return;
    setSaving(true);
    try {
      await api.patch(`/actions/${a.id}/commentaire`, { commentaire });
      setFeedback('✅ Sauvegardé'); setTimeout(() => setFeedback(''), 2500);
    } catch { setFeedback('❌ Erreur'); }
    finally { setSaving(false); }
  };

  const handlePhotos = async (files: FileList | null) => {
    if (!files || files.length === 0 || !canEdit) return;
    setUploading(true);
    try {
      const fd = new FormData();
      Array.from(files).forEach(f => fd.append('photos', f));
      const { data } = await api.post(`/upload/action/${a.id}/photos`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      const newUrls = data.urls || [];
      setPhotoUrls(newUrls);
      await api.patch(`/actions/${a.id}/photos`, { urls: newUrls });
    } catch { alert('Erreur upload photo.'); }
    finally { setUploading(false); }
  };

  const handleDeletePhoto = async (url: string) => {
    if (!canEdit) return;
    const filename = url.split('/').pop();
    if (!filename) return;
    try {
      await api.delete(`/upload/photo/${filename}`);
      setPhotoUrls(prev => prev.filter(u => u !== url));
    } catch {}
  };

  const handleStartWork = async () => {
    if (!canEdit) return;
    try {
      await api.patch(`/actions/${a.id}/statut`, { statut: 'EN_COURS' });
      onUpdated();
    } catch { alert('Erreur. Contactez votre manager.'); }
  };

  const handleCloturer = async () => {
    if (!canEdit) return;
    if (!commentaire.trim()) { alert('Veuillez saisir un commentaire avant de clôturer.'); return; }
    if (!confirm('Confirmer la clôture de cette action ?')) return;
    setCloturing(true);
    try {
      await api.patch(`/actions/${a.id}/commentaire`, { commentaire });
      await api.patch(`/actions/${a.id}/statut`, { statut: 'CLOTUREE' });
      onUpdated();
    } catch { alert('Erreur lors de la clôture.'); }
    finally { setCloturing(false); }
  };

  // ── Couleurs ──
  const borderCls = isRefused
    ? 'border-rose-500/25 bg-rose-500/3'
    : isClosed
    ? 'border-emerald-500/20 bg-emerald-500/3'
    : deadlinePassed
    ? 'border-rose-500/40 bg-rose-500/5'          // deadline dépassée → rouge vif
    : notYetActive
    ? 'border-slate-200 dark:border-white/8 bg-slate-50/50 dark:bg-white/2 opacity-80'  // pas encore active → grisé
    : a.overdue
    ? 'border-rose-500/25 bg-rose-500/4'
    : a.statut === 'EN_COURS'
    ? 'border-amber-500/25 bg-amber-500/3'
    : 'border-slate-200 dark:border-white/8 bg-white dark:bg-white/3';

  const headerCls = isRefused
    ? 'bg-rose-500/8 border-rose-500/10'
    : isClosed
    ? 'bg-emerald-500/8 border-emerald-500/10'
    : deadlinePassed
    ? 'bg-rose-500/10 border-rose-500/15'
    : notYetActive
    ? 'bg-slate-100 dark:bg-white/3 border-slate-200 dark:border-white/5'
    : a.overdue
    ? 'bg-rose-500/8 border-rose-500/10'
    : a.statut === 'EN_COURS'
    ? 'bg-amber-500/8 border-amber-500/10'
    : 'bg-slate-50 dark:bg-white/3 border-slate-100 dark:border-white/5';

  const dotCls = isRefused ? 'bg-rose-500'
    : isClosed ? 'bg-emerald-400'
    : deadlinePassed ? 'bg-rose-400 animate-pulse'
    : notYetActive ? 'bg-slate-300 dark:bg-slate-600'
    : a.overdue ? 'bg-rose-400 animate-pulse'
    : a.statut === 'EN_COURS' ? 'bg-amber-400'
    : 'bg-sky-400';

  const statusText = isRefused ? '🚫 Refusée'
    : isClosed ? '✅ Clôturée'
    : deadlinePassed ? '🔒 Deadline dépassée'
    : notYetActive ? '⏳ Pas encore active'
    : a.overdue ? '⚠ En retard'
    : a.statut === 'EN_COURS' ? 'En cours'
    : 'Ouverte';

  const statusColor = isRefused ? 'text-rose-400'
    : isClosed ? 'text-emerald-400'
    : deadlinePassed ? 'text-rose-400'
    : notYetActive ? 'text-slate-400'
    : a.overdue ? 'text-rose-400'
    : a.statut === 'EN_COURS' ? 'text-amber-400'
    : 'text-sky-400';

  return (
    <div className={cn('rounded-2xl border overflow-hidden transition-all', borderCls)}>
      {/* Header */}
      <div className={cn('px-4 py-2.5 flex items-center gap-3 border-b', headerCls)}>
        <span className={cn('w-2 h-2 rounded-full shrink-0', dotCls)} />
        <span className={cn('text-[8px] font-black uppercase px-2 py-0.5 rounded-md border shrink-0',
          a.type === 'CORRECTIVE'
            ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
            : 'bg-violet-500/10 text-violet-400 border-violet-500/20')}>
          {a.type}
        </span>
        <span className={cn(label, statusColor, 'shrink-0')}>{statusText}</span>
        {a.zone && a.zone !== 'N/A' && (
          <span className="text-[8px] text-slate-400 italic flex items-center gap-1 truncate flex-1">
            <MapPin className="w-2.5 h-2.5 shrink-0" />{a.zone}
            {a.equipement && ` — ${a.equipement}`}
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {photoUrls.length > 0 && <span className="text-[8px] font-bold text-blue-400">📷 {photoUrls.length}</span>}
          {commentaire && <span className="text-[8px] font-bold text-primary">💬</span>}

          {/* ✅ Compteur deadline */}
          {!isClosed && !isRefused && daysLeft !== null && (
            <span className={cn(
              'text-[8px] font-black px-1.5 py-0.5 rounded-md',
              deadlinePassed ? 'bg-rose-500/15 text-rose-400'
                : deadlineUrgent ? 'bg-amber-500/15 text-amber-400 animate-pulse'
                  : 'bg-slate-100 dark:bg-white/5 text-slate-400'
            )}>
              {deadlinePassed
                ? `J+${Math.abs(daysLeft)}`
                : daysLeft === 0 ? "Aujourd'hui !"
                  : `J-${daysLeft}`}
            </span>
          )}

          {/* ✅ Compteur affectation future */}
          {notYetActive && daysSince !== null && (
            <span className="text-[8px] font-black px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-white/5 text-slate-400">
              dans {Math.abs(daysSince)}j
            </span>
          )}

          <button onClick={() => setExpanded(v => !v)}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-all">
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Corps */}
      <div className="px-4 py-3 flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <p className={cn('text-sm font-semibold leading-snug dark:text-slate-200',
            (isClosed || isRefused) && 'line-through text-slate-400')}>
            {a.description}
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-1.5">
            {/* Date d'affectation */}
            {a.createdAt && (
              <span className="flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full text-slate-400 bg-slate-100 dark:bg-white/5">
                <CalendarClock className="w-2.5 h-2.5" />
                Dès le {new Date(a.createdAt.slice(0, 10) + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
              </span>
            )}
            {/* Deadline */}
            {a.dateLimite && (
              <span className={cn(
                'flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full',
                deadlinePassed && !isClosed ? 'text-rose-300 bg-rose-500/15'
                  : deadlineUrgent && !isClosed ? 'text-amber-300 bg-amber-500/10'
                    : a.overdue && !isClosed ? 'text-rose-300 bg-rose-500/10'
                      : 'text-slate-400 bg-slate-100 dark:bg-white/5'
              )}>
                <Clock className="w-2.5 h-2.5" />
                Deadline : {a.dateLimite}
                {deadlinePassed && !isClosed && ' ⚠'}
              </span>
            )}
            {a.auditType && a.auditType !== 'N/A' && (
              <span className="text-[9px] text-slate-400 bg-slate-100 dark:bg-white/5 px-1.5 py-0.5 rounded-full">
                {a.auditType}
              </span>
            )}
          </div>
        </div>

        {/* Boutons action */}
        <div className="flex flex-col gap-1.5 shrink-0">
          {/* ✅ Bouton Commencer — bloqué si pas dans la période */}
          {a.statut === 'OUVERTE' && (
            canEdit ? (
              <button onClick={handleStartWork}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[8px] font-black uppercase hover:bg-amber-500/20 transition-all">
                <Play className="w-3 h-3" /> Commencer
              </button>
            ) : (
              <BlockedTooltip reason={blockReason}>
                <button disabled
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-300 dark:text-slate-600 text-[8px] font-black uppercase cursor-not-allowed">
                  <Lock className="w-3 h-3" /> Bloquée
                </button>
              </BlockedTooltip>
            )
          )}

          {/* ✅ Bouton Refuser — accessible uniquement dans la période valide (sinon inutile) */}
          {!isClosed && !isRefused && (
            canEdit ? (
              <button onClick={() => onRefuse(a)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-500/8 border border-rose-500/20 text-rose-400 text-[8px] font-black uppercase hover:bg-rose-500/15 transition-all">
                <XCircle className="w-3 h-3" /> Refuser
              </button>
            ) : (
              <BlockedTooltip reason={blockReason}>
                <button disabled
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-300 dark:text-slate-600 text-[8px] font-black uppercase cursor-not-allowed">
                  <Lock className="w-3 h-3" /> Refuser
                </button>
              </BlockedTooltip>
            )
          )}
        </div>
      </div>

      {/* ✅ Bannière blocage visible */}
      {!canEdit && !isClosed && !isRefused && (
        <div className={cn(
          'mx-4 mb-3 flex items-center gap-2 px-3 py-2 rounded-xl border',
          deadlinePassed
            ? 'bg-rose-500/8 border-rose-500/20'
            : 'bg-slate-50 dark:bg-white/3 border-slate-200 dark:border-white/10'
        )}>
          <Lock className={cn('w-3.5 h-3.5 shrink-0', deadlinePassed ? 'text-rose-400' : 'text-slate-400')} />
          <p className={cn('text-[10px] font-medium leading-snug', deadlinePassed ? 'text-rose-400' : 'text-slate-400')}>
            {blockReason}
          </p>
        </div>
      )}

      {/* Raison du refus */}
      {isRefused && a.refusalReason && (
        <div className="mx-4 mb-3 px-3 py-2 bg-rose-500/5 border border-rose-500/15 rounded-xl">
          <p className={cn(label, 'text-rose-400 mb-1')}>Raison du refus</p>
          <p className="text-[11px] text-rose-300 dark:text-rose-300 italic">{a.refusalReason}</p>
        </div>
      )}

      {/* Section expandée */}
      <AnimatePresence>
        {expanded && !isRefused && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-slate-100 dark:border-white/5"
          >
            <div className="px-4 py-4 space-y-4">
              {/* Commentaire */}
              <div>
                <div className={cn(label, 'text-slate-400 flex items-center gap-1.5 mb-2')}>
                  <MessageSquare className="w-3 h-3 text-primary" />Commentaire / Rapport de traitement
                </div>
                {canEdit ? (
                  <div className="flex gap-2">
                    <textarea
                      value={commentaire} onChange={e => setCommentaire(e.target.value)} rows={3}
                      placeholder="Décrivez les actions réalisées, observations, résultats..."
                      className="flex-1 px-3 py-2.5 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-xs outline-none focus:border-primary dark:text-slate-200 resize-none transition-colors"
                    />
                    <button onClick={saveComment} disabled={saving || !commentaire.trim()}
                      className="px-3 py-2 bg-primary/10 border border-primary/20 text-primary rounded-xl text-xs font-bold hover:bg-primary/20 transition-all disabled:opacity-40 flex flex-col items-center gap-1 shrink-0">
                      {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      <span className="text-[8px]">Sauv.</span>
                    </button>
                  </div>
                ) : (
                  commentaire
                    ? <div className="px-3 py-2.5 bg-slate-50 dark:bg-white/5 rounded-xl text-xs text-slate-500 italic border border-slate-100 dark:border-white/5">{commentaire}</div>
                    : <p className="text-[10px] text-slate-500 italic">Aucun commentaire.</p>
                )}
                {feedback && (
                  <p className={cn('text-[10px] font-bold mt-1', feedback.startsWith('✅') ? 'text-emerald-400' : 'text-rose-400')}>
                    {feedback}
                  </p>
                )}
              </div>

              {/* Photos */}
              <div>
                <div className={cn(label, 'text-slate-400 flex items-center gap-1.5 mb-2')}>
                  <ImageIcon className="w-3 h-3 text-blue-400" />Photos / Preuves ({photoUrls.length}/5)
                </div>
                <div className="flex flex-wrap gap-2">
                  {photoUrls.map((url, i) => (
                    <div key={i} className="relative group w-16 h-16 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10">
                      <img src={`${BASE}${url}`} alt="" className="w-full h-full object-cover cursor-pointer" onClick={() => setPreviewIdx(i)} />
                      {canEdit && (
                        <button onClick={() => handleDeletePhoto(url)}
                          className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center">
                          <TrashIcon className="w-4 h-4 text-white" />
                        </button>
                      )}
                    </div>
                  ))}
                  {canEdit && photoUrls.length < 5 && (
                    <button onClick={() => inputRef.current?.click()}
                      className="w-16 h-16 flex flex-col items-center justify-center gap-1 bg-slate-50 dark:bg-white/5 border-2 border-dashed border-slate-300 dark:border-white/15 rounded-xl text-slate-400 hover:border-blue-400 hover:text-blue-400 transition-all">
                      {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      <span className="text-[8px] font-bold">Photo</span>
                    </button>
                  )}
                  <input ref={inputRef} type="file" accept="image/*" multiple className="hidden"
                    onChange={e => handlePhotos(e.target.files)} />
                </div>
              </div>

              {/* Clôturer */}
              {canEdit && (
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-white/5">
                  <p className="text-[9px] text-slate-400 italic">
                    {!commentaire.trim() ? '⚠ Ajoutez un commentaire avant de clôturer' : '✓ Prêt à clôturer'}
                  </p>
                  <button onClick={handleCloturer} disabled={cloturing || !commentaire.trim()}
                    className="flex items-center gap-2 px-5 py-2.5 bg-emerald-500 text-white rounded-xl text-sm font-bold shadow-lg shadow-emerald-500/20 hover:bg-emerald-600 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
                    {cloturing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    Marquer clôturée
                  </button>
                </div>
              )}

              {isClosed && (
                <div className="flex items-center gap-2 py-2 text-emerald-400 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4" />Action traitée et clôturée
                  {photoUrls.length > 0 && ` — ${photoUrls.length} photo(s)`}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {previewIdx !== null && (
        <div className="fixed inset-0 z-[300] bg-black/85 flex items-center justify-center p-4" onClick={() => setPreviewIdx(null)}>
          <img src={`${BASE}${photoUrls[previewIdx]}`} alt="" className="max-w-full max-h-[85vh] rounded-2xl object-contain" />
        </div>
      )}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// KANBAN VIEW
// ══════════════════════════════════════════════════════════════
const KanbanView: React.FC<{
  actions: Action[];
  onUpdated: () => void;
  onRefuse: (a: Action) => void;
}> = ({ actions, onUpdated, onRefuse }) => {
  const cols = [
    { id: 'OUVERTE',  label: 'Ouvertes',  color: 'bg-sky-400',     border: 'border-sky-500/20',     bg: 'bg-sky-500/3'     },
    { id: 'EN_COURS', label: 'En cours',  color: 'bg-amber-400',   border: 'border-amber-500/20',   bg: 'bg-amber-500/3'   },
    { id: 'CLOTUREE', label: 'Clôturées', color: 'bg-emerald-500', border: 'border-emerald-500/20', bg: 'bg-emerald-500/3' },
    { id: 'REFUSEE',  label: 'Refusées',  color: 'bg-rose-500',    border: 'border-rose-500/20',    bg: 'bg-rose-500/3'    },
  ];
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 min-h-[400px]">
      {cols.map(col => {
        const colActions = actions.filter(a => a.statut === col.id);
        return (
          <div key={col.id} className="flex flex-col gap-3">
            <div className={cn('flex items-center justify-between px-4 py-2.5 rounded-2xl border', col.bg, col.border)}>
              <div className="flex items-center gap-2.5">
                <div className={cn('w-2 h-2 rounded-full', col.color)} />
                <span className={cn(label, 'text-slate-500 dark:text-slate-300')}>{col.label}</span>
              </div>
              <span className={cn(label, 'text-slate-400 font-mono')}>{colActions.length}</span>
            </div>
            <div className="flex-1 space-y-3">
              {colActions.map(a => (
                <motion.div key={a.id} layout>
                  <ActionCard action={a} onUpdated={onUpdated} onRefuse={onRefuse} />
                </motion.div>
              ))}
              {colActions.length === 0 && (
                <div className="flex items-center justify-center h-20 text-[10px] text-slate-300 dark:text-slate-600 italic rounded-2xl border-2 border-dashed border-slate-100 dark:border-white/5">
                  Aucune action
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// PAGE PRINCIPALE
// ══════════════════════════════════════════════════════════════
export const GererActions: React.FC = () => {
  const [view,          setView]         = useState<'list' | 'kanban'>('list');
  const [actions,       setActions]      = useState<Action[]>([]);
  const [loading,       setLoading]      = useState(true);
  const [error,         setError]        = useState('');
  const [currentUserId, setCurrentUserId]= useState<number | null>(null);
  const [search,        setSearch]       = useState('');
  const [filterStatut,  setFilterStatut] = useState<'all' | 'OUVERTE' | 'EN_COURS' | 'CLOTUREE' | 'REFUSEE'>('all');
  const [refusalTarget, setRefusalTarget]= useState<Action | null>(null);

  useEffect(() => {
    authApi.me().then(u => setCurrentUserId(u.id)).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const { data } = await api.get('/actions');
      const all: Action[] = data.actions || data || [];
      const mine = all.filter(a =>
        !a.isIgnored &&
        (currentUserId === null || a.responsableId === currentUserId)
      );
      setActions(mine);
    } catch { setError('Impossible de charger les actions.'); }
    finally { setLoading(false); }
  }, [currentUserId]);

  useEffect(() => {
    if (currentUserId !== null) load();
  }, [load, currentUserId]);

  const filtered = actions.filter(a => {
    const matchStatut = filterStatut === 'all' || a.statut === filterStatut;
    const matchSearch = !search ||
      a.description.toLowerCase().includes(search.toLowerCase()) ||
      (a.zone || '').toLowerCase().includes(search.toLowerCase());
    return matchStatut && matchSearch;
  });

  const counts = {
    all:      actions.length,
    OUVERTE:  actions.filter(a => a.statut === 'OUVERTE').length,
    EN_COURS: actions.filter(a => a.statut === 'EN_COURS').length,
    CLOTUREE: actions.filter(a => a.statut === 'CLOTUREE').length,
    REFUSEE:  actions.filter(a => a.statut === 'REFUSEE').length,
  };

  const overdueCount    = actions.filter(a => a.overdue && a.statut !== 'CLOTUREE').length;
  const deadlinePassedCount = actions.filter(a => !isActionEditable(a) && a.statut !== 'CLOTUREE' && a.statut !== 'REFUSEE' && daysUntilDeadline(a.dateLimite) !== null && (daysUntilDeadline(a.dateLimite) ?? 0) < 0).length;
  const notYetActiveCount   = actions.filter(a => { const d = daysSinceAffectation(a.createdAt); return d !== null && d < 0; }).length;

  const TABS = [
    { id: 'all'      as const, label: 'Toutes',       active: 'bg-primary text-white border-primary',         inactive: 'text-slate-400 border-slate-200 dark:border-white/10' },
    { id: 'OUVERTE'  as const, label: '🔵 Ouvertes',  active: 'bg-sky-500 text-white border-sky-500',          inactive: 'text-sky-400 border-sky-500/20'                       },
    { id: 'EN_COURS' as const, label: '🟡 En cours',  active: 'bg-amber-500 text-white border-amber-500',      inactive: 'text-amber-400 border-amber-500/20'                   },
    { id: 'CLOTUREE' as const, label: '✅ Clôturées', active: 'bg-emerald-500 text-white border-emerald-500',  inactive: 'text-emerald-400 border-emerald-500/20'               },
    { id: 'REFUSEE'  as const, label: '🚫 Refusées',  active: 'bg-rose-500 text-white border-rose-500',        inactive: 'text-rose-400 border-rose-500/20'                     },
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Gérer mes <span className="text-primary">Actions</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-3">
            <span>{actions.length} action{actions.length > 1 ? 's' : ''} affectée{actions.length > 1 ? 's' : ''}</span>
            {overdueCount > 0 && (
              <span className="inline-flex items-center gap-1 text-rose-400 font-bold text-xs">
                <AlertCircle className="w-3.5 h-3.5" />{overdueCount} en retard
              </span>
            )}
            {counts.REFUSEE > 0 && (
              <span className="inline-flex items-center gap-1 text-rose-400 font-bold text-xs">
                <XCircle className="w-3.5 h-3.5" />{counts.REFUSEE} refusée{counts.REFUSEE > 1 ? 's' : ''}
              </span>
            )}
          </p>
        </div>
        <div className="flex bg-white dark:bg-dark-surface p-1 rounded-2xl border border-slate-200 dark:border-white/8 gap-0.5">
          <button onClick={() => setView('list')}
            className={cn('flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all',
              view === 'list' ? 'bg-primary text-white' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300')}>
            <List className="w-3.5 h-3.5" />Liste
          </button>
          <button onClick={() => setView('kanban')}
            className={cn('flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all',
              view === 'kanban' ? 'bg-primary text-white' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300')}>
            <LayoutGrid className="w-3.5 h-3.5" />Kanban
          </button>
        </div>
      </div>

      {/* CONTENU */}
      <div className={cn(cardLg, 'p-6')}>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/15 flex items-center justify-center">
            <Flag className="w-5 h-5 text-amber-500" />
          </div>
          <div>
            <h2 className="text-base font-black text-slate-900 dark:text-white">Mes Actions</h2>
            <p className="text-xs text-slate-400">Actions affectées par le manager — vous pouvez les refuser si nécessaire</p>
          </div>
        </div>

        {/* ✅ Bannière règle temporelle */}
        <div className="flex items-start gap-3 p-3 bg-amber-500/5 border border-amber-500/15 rounded-xl mb-5">
          <CalendarClock className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
          <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Vous pouvez travailler sur une action <span className="font-bold text-amber-500">à partir du jour de son affectation</span> et jusqu'à sa deadline.
            Passée la deadline, l'action est <span className="font-bold text-rose-400">verrouillée</span> — contactez votre manager pour la reporter.
          </p>
        </div>

        {/* ✅ Alertes globales */}
        {deadlinePassedCount > 0 && (
          <div className="flex items-center gap-3 p-3 bg-rose-500/8 border border-rose-500/20 rounded-xl mb-3">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <p className="text-[10px] text-rose-400 font-bold">
              {deadlinePassedCount} action{deadlinePassedCount > 1 ? 's' : ''} dont la deadline est dépassée — verrouillée{deadlinePassedCount > 1 ? 's' : ''}. Contactez votre manager.
            </p>
          </div>
        )}
        {notYetActiveCount > 0 && (
          <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-white/3 border border-slate-200 dark:border-white/10 rounded-xl mb-3">
            <Clock className="w-4 h-4 text-slate-400 shrink-0" />
            <p className="text-[10px] text-slate-500 font-bold">
              {notYetActiveCount} action{notYetActiveCount > 1 ? 's' : ''} pas encore active{notYetActiveCount > 1 ? 's' : ''} — disponible{notYetActiveCount > 1 ? 's' : ''} à partir du jour d'affectation.
            </p>
          </div>
        )}

        {/* Recherche */}
        <div className="relative mb-5">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input type="text" placeholder="Rechercher une action, zone..."
            value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/8 rounded-2xl text-sm outline-none focus:border-primary transition-all dark:text-slate-200" />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 mb-6">
          {TABS.map(tab => (
            <button key={tab.id} onClick={() => setFilterStatut(tab.id)}
              className={cn('flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-all',
                filterStatut === tab.id ? tab.active : cn('bg-white dark:bg-white/5', tab.inactive))}>
              {tab.label}
              <span className={cn('text-[9px] font-mono px-1.5 py-0.5 rounded-full',
                filterStatut === tab.id ? 'bg-white/20' : 'bg-slate-100 dark:bg-white/10 text-slate-400')}>
                {counts[tab.id]}
              </span>
            </button>
          ))}
        </div>

        {error && (
          <div className="flex items-center gap-2 text-rose-400 text-sm py-4 px-3 bg-rose-500/5 rounded-xl border border-rose-500/10 mb-4">
            <AlertCircle className="w-4 h-4 shrink-0" />{error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20 gap-3 text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
            <span className="text-sm">Chargement...</span>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {view === 'list' ? (
              <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                {filtered.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-400">
                    <div className="w-12 h-12 bg-slate-100 dark:bg-white/5 rounded-2xl flex items-center justify-center">
                      <Flag className="w-6 h-6 opacity-30" />
                    </div>
                    <p className="text-sm font-medium">Aucune action trouvée.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filtered.map(a => (
                      <motion.div key={a.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
                        <ActionCard action={a} onUpdated={load} onRefuse={setRefusalTarget} />
                      </motion.div>
                    ))}
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div key="kanban" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <KanbanView
                  actions={actions.filter(a => !search || a.description.toLowerCase().includes(search.toLowerCase()))}
                  onUpdated={load}
                  onRefuse={setRefusalTarget}
                />
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>

      {/* MODAL REFUS */}
      <AnimatePresence>
        {refusalTarget && (
          <RefusalModal
            key={refusalTarget.id}
            action={refusalTarget}
            onClose={() => setRefusalTarget(null)}
            onConfirmed={load}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

