import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  FileText, Download, RefreshCw, ChevronRight, CheckCircle2,
  XCircle, AlertTriangle, Clock, Users, BarChart2, Target,
  TrendingUp, Edit2, Check, X, Loader2, Flag, Eye, Plus,
  Sparkles, ArrowLeft, PenLine, BookOpen, Printer, Building2,
  MapPin, User, Calendar, ClipboardList, Wrench, Info,
  ChevronDown, ChevronUp, ExternalLink, Paperclip, AlertCircle,
  CheckSquare, Hash, Shield, Send,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AreaChart, Area, BarChart, Bar, RadarChart, Radar,
  PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import { cn } from '../../lib/utils';
import api from '../../api';

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────
interface AuditCloture {
  id: number; type_audit: string; score: number; statut: string;
  date_cloture: string | null; date_planifiee: string;
  auditeur_name: string; zone_name: string; equipement_name: string;
  nb_nc: number; nb_actions: number; rapport_id: number | null;
}
interface RapportListItem {
  id: number; audit_id: number; titre: string; statut_rapport: string;
  taux_conformite: number; nb_non_conformites: number;
  nb_actions_ouvertes: number; nb_actions_cloturees: number;
  generated_at: string; updated_at: string;
  type_audit: string; score: number; audit_statut: string;
  auditeur_name: string; zone_name: string; equipement_name: string;
  date_planifiee: string;
}
interface NonConformite {
  id: number; reference: string; description: string; categorie: string;
  commentaire: string | null; photos_urls: string[] | null;
  resultat_statut: string; valeur_mesuree: string | null;
  gravite: 'MAJEUR' | 'MINEUR' | 'OBSERVATION';
}
interface Observation {
  id: number; reference: string; description: string;
  categorie: string; commentaire: string | null; resultat_statut: string;
}
interface ActionRapport {
  id: number; description: string; type: string; statut: string;
  responsable_name: string | null; date_limite: string | null;
  commentaire: string | null; is_ignored: boolean;
  created_at: string; date_cloture: string | null;
}
interface CategorieRow {
  categorie: string; total: number; conformes: number; non_conformes: number;
}
interface RapportDetail {
  rapport: any;
  nonConformites: NonConformite[];
  observations: Observation[];
  actions: ActionRapport[];
  byCategorie: CategorieRow[];
  ncByGravite: { gravite: string; count: string }[];
}
interface Stats {
  kpis: {
    conformite: number; auditsRealises: number; auditEnCours: number;
    auditsTermines: number; nonConformites: number;
    actionsOuvertes: number; actionsCloturees: number;
  };
  conformityByType: any[];
  ncZoneData: { name: string; value: number; color: string }[];
  topNC: { name: string; v: number }[];
  ncEvolution: { name: string; nc: number; conf: number }[];
  performanceAuditeurs: { name: string; count: number; score: number; actions: number }[];
}

// ─────────────────────────────────────────────────────────────
// CONSTANTS & HELPERS
// ─────────────────────────────────────────────────────────────
const N = {
  green: '#22c55e', cyan: '#06b6d4', amber: '#f59e0b',
  rose: '#f43f5e', violet: '#a78bfa', blue: '#3b82f6', teal: '#2dd4bf', slate: '#475569',
};
const scoreColor  = (s: number) => s >= 80 ? N.green : s >= 60 ? N.amber : N.rose;
const scoreLabel  = (s: number) => s >= 80 ? 'Excellent' : s >= 60 ? 'Acceptable' : 'Critique';
const gravColor   = (g: string) => g === 'MAJEUR' ? N.rose : g === 'MINEUR' ? N.amber : N.blue;
const fmtDate     = (d: string | null) =>
  d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

function buildMockStats(): Stats {
  return {
    kpis: { conformite:0, auditsRealises:0, auditEnCours:0, auditsTermines:0, nonConformites:0, actionsOuvertes:0, actionsCloturees:0 },
    conformityByType: [], ncZoneData: [], topNC: [], ncEvolution: [], performanceAuditeurs: [],
  };
}

// ─────────────────────────────────────────────────────────────
// PDF EXPORT HELPER
// ─────────────────────────────────────────────────────────────
function exportToPDF(rapport: any) {
  // 1. Try backend endpoint first
  const rapportId = rapport?.id;
  if (rapportId) {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token') || '';
    const apiBase = (import.meta as any).env?.VITE_API_URL || 'http://localhost:4000/api';
    // Try /rapports/:id/pdf
    const pdfUrl = `${apiBase}/rapports/${rapportId}/pdf`;
    const link = document.createElement('a');
    link.href = pdfUrl;
    if (token) link.href = `${pdfUrl}?token=${token}`;
    link.target = '_blank';
    link.download = `rapport-audit-${rapportId}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }
  // 2. Fallback: browser print with print-specific CSS injected
  printRapport(rapport);
}

function printRapport(rapport: any) {
  // Inject print styles then trigger print dialog
  const styleId = 'auditpro-print-style';
  if (!document.getElementById(styleId)) {
    const style = document.createElement('style');
    style.id = styleId;
    style.innerHTML = `
      @media print {
        body > *:not(#auditpro-print-root) { display: none !important; }
        #auditpro-print-root { display: block !important; position: fixed; inset: 0; background: white; color: black; font-family: Arial, sans-serif; padding: 32px; z-index: 99999; }
        .no-print { display: none !important; }
        @page { margin: 20mm; size: A4; }
      }
    `;
    document.head.appendChild(style);
  }

  // Build a minimal print div from rapport data
  const existing = document.getElementById('auditpro-print-root');
  if (existing) existing.remove();

  const printDiv = document.createElement('div');
  printDiv.id = 'auditpro-print-root';
  printDiv.style.display = 'none';
  printDiv.innerHTML = `
    <div style="font-family:Arial,sans-serif;color:#111;padding:20px;">
      <div style="border-bottom:3px solid #22c55e;padding-bottom:16px;margin-bottom:24px;">
        <h1 style="margin:0;font-size:22px;color:#111;">${rapport?.titre || 'Rapport d\'audit'}</h1>
        <div style="margin-top:8px;font-size:12px;color:#555;">
          <span>👤 ${rapport?.auditeur_name || '—'}</span> &nbsp;·&nbsp;
          <span>📍 ${rapport?.zone_name || '—'}</span> &nbsp;·&nbsp;
          <span>📅 ${fmtDate(rapport?.date_planifiee)}</span> &nbsp;·&nbsp;
          <span>Statut: ${rapport?.statut_rapport || 'BROUILLON'}</span>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:24px;">
        <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:12px;text-align:center;">
          <div style="font-size:28px;font-weight:900;color:#16a34a;">${rapport?.taux_conformite || 0}%</div>
          <div style="font-size:10px;color:#555;text-transform:uppercase;">Conformité</div>
        </div>
        <div style="background:#fff7ed;border:1px solid #fdba74;border-radius:8px;padding:12px;text-align:center;">
          <div style="font-size:28px;font-weight:900;color:#ea580c;">${rapport?.nb_non_conformites || 0}</div>
          <div style="font-size:10px;color:#555;text-transform:uppercase;">Non-conformités</div>
        </div>
        <div style="background:#fefce8;border:1px solid #fde047;border-radius:8px;padding:12px;text-align:center;">
          <div style="font-size:28px;font-weight:900;color:#ca8a04;">${rapport?.nb_actions_ouvertes || 0}</div>
          <div style="font-size:10px;color:#555;text-transform:uppercase;">Actions ouvertes</div>
        </div>
        <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:12px;text-align:center;">
          <div style="font-size:28px;font-weight:900;color:#16a34a;">${rapport?.nb_actions_cloturees || 0}</div>
          <div style="font-size:10px;color:#555;text-transform:uppercase;">Actions clôturées</div>
        </div>
      </div>
      ${rapport?.synthese ? `
        <div style="margin-bottom:20px;">
          <h2 style="font-size:14px;color:#111;border-bottom:1px solid #eee;padding-bottom:6px;">Synthèse générale</h2>
          <p style="font-size:12px;color:#333;line-height:1.7;">${rapport.synthese}</p>
        </div>
      ` : ''}
      ${rapport?.points_forts ? `
        <div style="margin-bottom:20px;">
          <h2 style="font-size:14px;color:#16a34a;border-bottom:1px solid #eee;padding-bottom:6px;">✅ Points forts</h2>
          <p style="font-size:12px;color:#333;line-height:1.7;">${rapport.points_forts}</p>
        </div>
      ` : ''}
      ${rapport?.points_amelioration ? `
        <div style="margin-bottom:20px;">
          <h2 style="font-size:14px;color:#d97706;border-bottom:1px solid #eee;padding-bottom:6px;">⚠️ Points d'amélioration</h2>
          <p style="font-size:12px;color:#333;line-height:1.7;">${rapport.points_amelioration}</p>
        </div>
      ` : ''}
      ${rapport?.recommendations_ia ? `
        <div style="margin-bottom:20px;">
          <h2 style="font-size:14px;color:#7c3aed;border-bottom:1px solid #eee;padding-bottom:6px;">🤖 Recommandations</h2>
          <p style="font-size:12px;color:#333;line-height:1.7;">${rapport.recommendations_ia}</p>
        </div>
      ` : ''}
      ${rapport?.conclusion ? `
        <div style="margin-bottom:20px;">
          <h2 style="font-size:14px;color:#111;border-bottom:1px solid #eee;padding-bottom:6px;">🏁 Conclusion</h2>
          <p style="font-size:12px;color:#333;line-height:1.7;">${rapport.conclusion}</p>
        </div>
      ` : ''}
      <div style="margin-top:40px;padding-top:16px;border-top:1px solid #eee;font-size:10px;color:#999;text-align:center;">
        AuditPro360 · Rapport généré le ${new Date().toLocaleDateString('fr-FR', { dateStyle: 'full' })} · ID #${rapport?.id || '—'}
      </div>
    </div>
  `;
  document.body.appendChild(printDiv);
  window.print();
  setTimeout(() => printDiv.remove(), 1000);
}

// ─────────────────────────────────────────────────────────────
// SMALL COMPONENTS
// ─────────────────────────────────────────────────────────────
const DarkTip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background:'rgba(2,6,23,.97)', border:'1px solid rgba(255,255,255,.08)', borderRadius:12, padding:'10px 14px' }}>
      {label && <p style={{ color:'#64748b', fontSize:10, fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:6 }}>{label}</p>}
      {payload.map((p: any, i: number) => (
        <div key={i} style={{ display:'flex', alignItems:'center', gap:8, marginBottom:2 }}>
          <span style={{ width:6, height:6, borderRadius:'50%', background:p.color||p.fill, display:'inline-block' }} />
          <span style={{ color:'#94a3b8', fontSize:10 }}>{p.name}:</span>
          <span style={{ color:'#fff', fontSize:11, fontWeight:700, fontFamily:'monospace' }}>{p.value}</span>
        </div>
      ))}
    </div>
  );
};

const Circ = ({ v, size=80, sw=6, color }: { v:number; size?:number; sw?:number; color:string }) => {
  const r = (size-sw)/2, c = 2*Math.PI*r;
  return (
    <svg width={size} height={size} style={{ transform:'rotate(-90deg)' }}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,.05)" strokeWidth={sw} />
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={sw}
        strokeDasharray={c} strokeDashoffset={c*(1-v/100)} strokeLinecap="round"
        style={{ transition:'stroke-dashoffset 1s ease', filter:`drop-shadow(0 0 6px ${color}88)` }} />
    </svg>
  );
};

const GravBadge = ({ g, onClick, editable }: { g: string; onClick?: () => void; editable?: boolean }) => {
  const c = gravColor(g);
  return (
    <span onClick={onClick}
      style={{ fontSize:8, padding:'3px 8px', background:`${c}20`, color:c, border:`1px solid ${c}30`, borderRadius:6, fontWeight:800, textTransform:'uppercase', letterSpacing:1, flexShrink:0, cursor: editable ? 'pointer' : 'default' }}>
      {g}{editable ? ' ✎' : ''}
    </span>
  );
};

const GravPicker = ({ current, onPick }: { current: string; onPick: (g: string) => void }) => (
  <div style={{ display:'flex', gap:4 }}>
    {['MAJEUR','MINEUR','OBSERVATION'].map(g => (
      <button key={g} onClick={() => onPick(g)}
        style={{ fontSize:8, padding:'3px 10px', borderRadius:6, fontWeight:800, textTransform:'uppercase', letterSpacing:1, cursor:'pointer', border:`1px solid ${gravColor(g)}40`, background: current===g ? `${gravColor(g)}30` : 'transparent', color: gravColor(g) }}>
        {g}
      </button>
    ))}
  </div>
);

// ═══════════════════════════════════════════════════════════
// RAPPORT DETAIL
// ═══════════════════════════════════════════════════════════
const RapportDetailView: React.FC<{ auditId: number; onBack: () => void }> = ({ auditId, onBack }) => {
  const navigate   = useNavigate();
  const [detail,   setDetail]     = useState<RapportDetail | null>(null);
  const [loading,  setLoading]    = useState(true);
  const [editMode, setEditMode]   = useState(false);
  const [saving,   setSaving]     = useState(false);
  const [genning,  setGenning]    = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [editData, setEditData]   = useState<any>({});
  const [section,  setSection]    = useState<'infos'|'synthese'|'constats'|'actions'|'analyse'|'annexes'>('infos');
  const [expandNC, setExpandNC]   = useState<number|null>(null);
  const [editGrav, setEditGrav]   = useState<number|null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const ar = await api.get('/rapports/audits-clotures');
      const audit = (ar.data.audits || []).find((a: AuditCloture) => a.id === auditId);
      let rapportId = audit?.rapport_id;
      if (!rapportId) {
        const gr = await api.post(`/rapports/generate/${auditId}`);
        rapportId = gr.data.rapportId;
      }
      if (rapportId) {
        const r = await api.get(`/rapports/${rapportId}`);
        setDetail(r.data);
        setEditData(r.data.rapport);
      }
    } catch (e) { console.error(e); }
    setLoading(false);
  }, [auditId]);

  useEffect(() => { load(); }, [load]);

  const handleGenerate = async () => {
    setGenning(true);
    try { await api.post(`/rapports/generate/${auditId}`); await load(); } catch {}
    setGenning(false);
  };

  const handleSave = async () => {
    if (!detail) return;
    setSaving(true);
    try {
      await api.put(`/rapports/${detail.rapport.id}`, editData);
      setDetail(prev => prev ? { ...prev, rapport: { ...prev.rapport, ...editData } } : prev);
      setEditMode(false);
    } catch {}
    setSaving(false);
  };

  const handleGravite = async (ncId: number, rapportId: number, gravite: string) => {
    try {
      await api.put(`/rapports/${rapportId}/nc/${ncId}/gravite`, { gravite });
      setDetail(prev => prev ? {
        ...prev,
        nonConformites: prev.nonConformites.map(nc =>
          nc.id === ncId ? { ...nc, gravite: gravite as any } : nc
        ),
      } : prev);
    } catch {}
    setEditGrav(null);
  };

  // ── PDF HANDLER ──
  const handlePDF = async () => {
    if (!detail) return;
    setPdfLoading(true);
    try {
      // Try API endpoint first
      const rapportId = detail.rapport.id;
      const apiBase = (import.meta as any).env?.VITE_API_URL || 'http://localhost:4000/api';
      const pdfEndpoint = `${apiBase}/rapports/${rapportId}/pdf`;

      const response = await fetch(pdfEndpoint, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token') || sessionStorage.getItem('token') || ''}`,
        },
      });

      if (response.ok && response.headers.get('content-type')?.includes('pdf')) {
        // Backend PDF returned — download it
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `rapport-audit-${rapportId}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } else {
        // Fallback: browser print dialog with formatted content
        printRapport(detail.rapport);
      }
    } catch {
      // Always fallback to print
      printRapport(detail?.rapport);
    } finally {
      setPdfLoading(false);
    }
  };

  if (loading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', minHeight:320 }}>
      <Loader2 style={{ width:36, height:36, animation:'spin 1s linear infinite', color:N.green }} />
    </div>
  );
  if (!detail) return (
    <div style={{ textAlign:'center', padding:64, color:'#475569' }}>
      <AlertTriangle style={{ width:48, height:48, margin:'0 auto 12px', color:N.rose }} />
      <p style={{ fontWeight:700 }}>Rapport introuvable.</p>
    </div>
  );

  const { rapport, nonConformites, observations, actions, byCategorie, ncByGravite } = detail;
  const col       = scoreColor(rapport.taux_conformite || 0);
  const total     = (rapport.nb_actions_cloturees||0) + (rapport.nb_actions_ouvertes||0);
  const tauxAct   = total>0 ? Math.round(((rapport.nb_actions_cloturees||0)/total)*100) : 0;
  const nbMajeurs = ncByGravite?.find(r=>r.gravite==='MAJEUR') ? parseInt((ncByGravite.find(r=>r.gravite==='MAJEUR')!.count as any)) : 0;
  const nbMineurs = ncByGravite?.find(r=>r.gravite==='MINEUR') ? parseInt((ncByGravite.find(r=>r.gravite==='MINEUR')!.count as any)) : 0;

  const TABS = [
    { id:'infos',    label:'1. Informations',         icon:<Info className="w-3.5 h-3.5" /> },
    { id:'synthese', label:'2. Résumé exécutif',       icon:<BookOpen className="w-3.5 h-3.5" /> },
    { id:'constats', label:`3. Constats (${nonConformites.length + observations.length})`, icon:<ClipboardList className="w-3.5 h-3.5" /> },
    { id:'actions',  label:`4. Plan d'actions (${actions.length})`, icon:<Wrench className="w-3.5 h-3.5" /> },
    { id:'analyse',  label:'5. Analyse',               icon:<BarChart2 className="w-3.5 h-3.5" /> },
    { id:'annexes',  label:'6. Annexes',               icon:<Paperclip className="w-3.5 h-3.5" /> },
  ];

  const editField = (key: string, rows=3, color=N.cyan) => editMode ? (
    <textarea value={editData[key]||''} onChange={e=>setEditData((p:any)=>({...p,[key]:e.target.value}))} rows={rows}
      style={{ width:'100%', background:'rgba(255,255,255,.04)', border:`1px solid ${color}30`, borderRadius:10, padding:'10px 14px', color:'#e2e8f0', fontSize:13, outline:'none', resize:'vertical', fontFamily:'inherit', lineHeight:1.6 }} />
  ) : (
    <p style={{ fontSize:13, color:'#cbd5e1', lineHeight:1.8 }}>
      {rapport[key] || <span style={{ color:'#334155', fontStyle:'italic' }}>Non renseigné — modifier pour rédiger</span>}
    </p>
  );

  return (
    <div className="space-y-5">
      {/* ── Header ── */}
      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:16, flexWrap:'wrap' }}>
        <div>
          <button onClick={onBack} style={{ display:'flex', alignItems:'center', gap:8, marginBottom:12, fontSize:12, color:'#64748b', fontWeight:600, background:'none', border:'none', cursor:'pointer' }}>
            <ArrowLeft className="w-4 h-4" /> Retour aux rapports
          </button>
          <h2 style={{ fontSize:18, fontWeight:900, color:'#f1f5f9', lineHeight:1.3, maxWidth:640 }}>{rapport.titre}</h2>
          <div style={{ display:'flex', alignItems:'center', gap:12, marginTop:6, flexWrap:'wrap' }}>
            <span style={{ fontSize:10, color:'#64748b' }}>👤 {rapport.auditeur_name}</span>
            <span style={{ fontSize:10, color:'#64748b' }}>📅 {fmtDate(rapport.date_planifiee)}</span>
            <span style={{ fontSize:10, color:'#64748b' }}>📍 {rapport.zone_name}</span>
            <span style={{ fontSize:10, padding:'3px 10px', borderRadius:8, background:`${col}18`, color:col, fontWeight:700, border:`1px solid ${col}30` }}>
              {scoreLabel(rapport.taux_conformite||0)} · {rapport.taux_conformite||0}%
            </span>
            <span style={{ fontSize:9, padding:'2px 8px', background:'rgba(255,255,255,.05)', color:'#64748b', borderRadius:6, fontWeight:700, border:'1px solid rgba(255,255,255,.08)' }}>
              {rapport.statut_rapport || 'BROUILLON'}
            </span>
          </div>
        </div>
        <div style={{ display:'flex', gap:10, flexWrap:'wrap', alignItems:'center' }}>
          <button onClick={handleGenerate} disabled={genning}
            style={{ display:'flex', alignItems:'center', gap:8, padding:'9px 16px', borderRadius:12, background:`${N.violet}18`, border:`1px solid ${N.violet}30`, color:N.violet, fontSize:12, fontWeight:700, cursor:'pointer' }}>
            {genning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Régénérer
          </button>
          {editMode ? (
            <>
              <button onClick={()=>setEditMode(false)} style={{ padding:'9px 14px', borderRadius:12, border:'1px solid rgba(255,255,255,.1)', color:'#64748b', fontSize:12, fontWeight:700, cursor:'pointer', background:'none' }}>Annuler</button>
              <button onClick={handleSave} disabled={saving}
                style={{ display:'flex', alignItems:'center', gap:8, padding:'9px 18px', borderRadius:12, background:N.green, color:'#000', fontSize:12, fontWeight:900, cursor:'pointer', border:'none' }}>
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Sauvegarder
              </button>
            </>
          ) : (
            <button onClick={()=>setEditMode(true)}
              style={{ display:'flex', alignItems:'center', gap:8, padding:'9px 16px', borderRadius:12, background:`${N.amber}18`, border:`1px solid ${N.amber}30`, color:N.amber, fontSize:12, fontWeight:700, cursor:'pointer' }}>
              <PenLine className="w-4 h-4" /> Modifier
            </button>
          )}
          {/* ── BOUTON PDF FONCTIONNEL ── */}
          <button
            onClick={handlePDF}
            disabled={pdfLoading}
            style={{ display:'flex', alignItems:'center', gap:7, padding:'9px 16px', borderRadius:12, background: pdfLoading ? 'rgba(255,255,255,.03)' : `${N.cyan}15`, border:`1px solid ${pdfLoading ? 'rgba(255,255,255,.08)' : N.cyan+'30'}`, color: pdfLoading ? '#64748b' : N.cyan, fontSize:12, fontWeight:700, cursor: pdfLoading ? 'not-allowed' : 'pointer', transition:'all .2s', opacity: pdfLoading ? 0.7 : 1 }}>
            {pdfLoading
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : <Printer className="w-4 h-4" />}
            {pdfLoading ? 'Génération...' : 'PDF'}
          </button>
        </div>
      </div>

      {/* ── KPI strip ── */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label:'Conformité',       v:`${rapport.taux_conformite||0}%`, color:col,   circ:rapport.taux_conformite||0, icon:<Target className="w-4 h-4" /> },
          { label:'Critères évalués', v:rapport.total_checks||0,           color:N.cyan, circ:null, icon:<Hash className="w-4 h-4" /> },
          { label:'Non-conformités',  v:nonConformites.length,             color:nonConformites.length>0?N.rose:N.green, circ:null, icon:<XCircle className="w-4 h-4" /> },
          { label:'Actions',          v:`${rapport.nb_actions_cloturees||0}/${total}`, color:tauxAct>=80?N.green:N.amber, circ:tauxAct, icon:<Flag className="w-4 h-4" /> },
          { label:'Observations',     v:observations.length,               color:N.amber, circ:null, icon:<AlertCircle className="w-4 h-4" /> },
        ].map((k,i) => (
          <div key={i} style={{ background:`${k.color}08`, border:`1px solid ${k.color}22`, borderRadius:16, padding:'14px 16px' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:8 }}>
              <div style={{ color:k.color }}>{k.icon}</div>
              {k.circ!==null && (
                <div style={{ position:'relative' }}>
                  <Circ v={k.circ} size={34} sw={3} color={k.color} />
                  <span style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', fontSize:7, fontWeight:900, color:k.color, fontFamily:'monospace' }}>{k.circ}%</span>
                </div>
              )}
            </div>
            <div style={{ fontSize:22, fontWeight:900, color:k.color, fontFamily:'monospace', lineHeight:1 }}>{k.v}</div>
            <div style={{ fontSize:8, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginTop:3 }}>{k.label}</div>
          </div>
        ))}
      </div>

      {/* ── Tabs ── */}
      <div style={{ display:'flex', gap:2, borderBottom:'1px solid rgba(255,255,255,.06)', overflowX:'auto' }}>
        {TABS.map(s => (
          <button key={s.id} onClick={()=>setSection(s.id as any)}
            style={{ display:'flex', alignItems:'center', gap:6, padding:'9px 14px', fontSize:11, fontWeight:700, whiteSpace:'nowrap',
              borderBottom:`2px solid ${section===s.id?N.cyan:'transparent'}`,
              color:section===s.id?N.cyan:'#475569', background:'transparent', marginBottom:-1, transition:'all .2s', cursor:'pointer' }}>
            {s.icon}{s.label}
          </button>
        ))}
      </div>

      {/* ════════════════════════════════════
          1. INFORMATIONS GÉNÉRALES
          ════════════════════════════════════ */}
      {section==='infos' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div style={{ background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.07)', borderRadius:20, padding:24 }}>
              <div style={{ fontSize:10, color:N.cyan, fontWeight:800, textTransform:'uppercase', letterSpacing:1.5, marginBottom:16 }}>📋 Informations générales</div>
              {[
                { label:'Titre du rapport',   v:rapport.titre||'—',              icon:<FileText className="w-3.5 h-3.5" /> },
                { label:'Auditeur',           v:rapport.auditeur_name||'—',      icon:<User className="w-3.5 h-3.5" /> },
                { label:'Équipement / Site',  v:rapport.equipement_name||'—',    icon:<Building2 className="w-3.5 h-3.5" /> },
                { label:'Zone',               v:rapport.zone_name||'—',          icon:<MapPin className="w-3.5 h-3.5" /> },
                { label:"Date de l'audit",    v:fmtDate(rapport.date_planifiee), icon:<Calendar className="w-3.5 h-3.5" /> },
                { label:'Date de clôture',    v:fmtDate(rapport.date_cloture),   icon:<CheckSquare className="w-3.5 h-3.5" /> },
              ].map((f,i) => (
                <div key={i} style={{ display:'flex', gap:12, paddingBottom:10, borderBottom:'1px solid rgba(255,255,255,.04)', marginBottom:10 }}>
                  <div style={{ color:'#475569', marginTop:2, flexShrink:0 }}>{f.icon}</div>
                  <div>
                    <div style={{ fontSize:9, color:'#334155', fontWeight:700, textTransform:'uppercase', letterSpacing:1 }}>{f.label}</div>
                    <div style={{ fontSize:13, color:'#e2e8f0', fontWeight:600, marginTop:2 }}>{f.v}</div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
              <div style={{ background:`${N.blue}08`, border:`1px solid ${N.blue}20`, borderRadius:16, padding:18 }}>
                <div style={{ fontSize:10, color:N.blue, fontWeight:800, textTransform:'uppercase', letterSpacing:1.5, marginBottom:10 }}>🔍 Type d'audit</div>
                <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                  {['INTERNE','EXTERNE','CERTIFICATION','SECURITE','TECHNIQUE','HSE'].map(t => (
                    <span key={t} style={{ padding:'6px 14px', borderRadius:10, fontSize:11, fontWeight:700,
                      background: rapport.type_audit===t ? `${N.blue}25` : 'rgba(255,255,255,.03)',
                      color: rapport.type_audit===t ? N.blue : '#334155',
                      border: rapport.type_audit===t ? `1px solid ${N.blue}40` : '1px solid rgba(255,255,255,.06)' }}>
                      {t}
                    </span>
                  ))}
                </div>
              </div>
              <div style={{ background:`${N.violet}06`, border:`1px solid ${N.violet}18`, borderRadius:16, padding:18, flex:1 }}>
                <div style={{ fontSize:10, color:N.violet, fontWeight:800, textTransform:'uppercase', letterSpacing:1.5, marginBottom:10 }}>🎯 Objectif</div>
                {editField('objectif', 3, N.violet)}
              </div>
              <div style={{ background:`${N.teal}06`, border:`1px solid ${N.teal}18`, borderRadius:16, padding:18, flex:1 }}>
                <div style={{ fontSize:10, color:N.teal, fontWeight:800, textTransform:'uppercase', letterSpacing:1.5, marginBottom:10 }}>📐 Périmètre (Scope)</div>
                {editField('scope', 3, N.teal)}
              </div>
            </div>
          </div>

          <div style={{ background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.06)', borderRadius:18, padding:22 }}>
            <div style={{ fontSize:10, color:N.amber, fontWeight:800, textTransform:'uppercase', letterSpacing:1.5, marginBottom:14 }}>⚙️ Méthodologie utilisée</div>
            {editMode ? (
              editField('methodologie', 3, N.amber)
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { m:'Checklist digitale', icon:'📱', used:true },
                  { m:'Vérification SSH',   icon:'💻', used:(rapport.total_checks||0)>0 },
                  { m:'Observation terrain',icon:'👁️', used:true },
                  { m:'Analyse documents',  icon:'📄', used:true },
                  { m:'Photos preuves',     icon:'📸', used:nonConformites.some(nc=>nc.photos_urls?.length) },
                  { m:'Mesures terrain',    icon:'📏', used:nonConformites.some(nc=>nc.valeur_mesuree) },
                  { m:'Entretiens',         icon:'🎤', used:false },
                  { m:'QR scan',            icon:'📷', used:false },
                ].map((m,i) => (
                  <div key={i} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 14px', borderRadius:12,
                    background: m.used ? `${N.green}08` : 'rgba(255,255,255,.02)',
                    border: m.used ? `1px solid ${N.green}25` : '1px solid rgba(255,255,255,.05)' }}>
                    <span style={{ fontSize:16 }}>{m.icon}</span>
                    <span style={{ fontSize:11, fontWeight:m.used?700:500, color:m.used?'#e2e8f0':'#334155' }}>{m.m}</span>
                    {m.used && <CheckCircle2 style={{ width:12, height:12, color:N.green, marginLeft:'auto', flexShrink:0 }} />}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ════════════════════════════════════
          2. RÉSUMÉ EXÉCUTIF
          ════════════════════════════════════ */}
      {section==='synthese' && (
        <div className="space-y-4">
          <div style={{ background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.07)', borderRadius:18, padding:22 }}>
            <div style={{ fontSize:10, color:N.cyan, fontWeight:800, textTransform:'uppercase', letterSpacing:1.5, marginBottom:16 }}>📊 Résumé exécutif</div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
              {[
                { type:'Critères évalués', count:rapport.total_checks||0,          color:N.blue,   icon:<Hash className="w-4 h-4" /> },
                { type:'Conformités',      count:rapport.checks_ok||0,             color:N.green,  icon:<CheckCircle2 className="w-4 h-4" /> },
                { type:'Non-conform.',     count:nonConformites.length,            color:N.rose,   icon:<XCircle className="w-4 h-4" /> },
                { type:'Observations',     count:observations.length,              color:N.amber,  icon:<AlertCircle className="w-4 h-4" /> },
                { type:'Actions créées',   count:actions.length,                   color:N.violet, icon:<Wrench className="w-4 h-4" /> },
              ].map((row,i) => (
                <div key={i} style={{ background:`${row.color}09`, border:`1px solid ${row.color}22`, borderRadius:14, padding:'14px 16px', textAlign:'center' }}>
                  <div style={{ color:row.color, display:'flex', justifyContent:'center', marginBottom:6 }}>{row.icon}</div>
                  <div style={{ fontSize:28, fontWeight:900, color:row.color, fontFamily:'monospace', lineHeight:1 }}>{row.count}</div>
                  <div style={{ fontSize:9, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginTop:4 }}>{row.type}</div>
                </div>
              ))}
            </div>
            {nonConformites.length > 0 && (
              <div style={{ display:'flex', alignItems:'center', gap:16, padding:'14px 18px', background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.05)', borderRadius:12, flexWrap:'wrap' }}>
                <div style={{ position:'relative', flexShrink:0 }}>
                  <Circ v={rapport.taux_conformite||0} size={72} sw={7} color={col} />
                  <div style={{ position:'absolute', inset:0, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center' }}>
                    <span style={{ fontSize:18, fontWeight:900, fontFamily:'monospace', color:col }}>{rapport.taux_conformite||0}%</span>
                    <span style={{ fontSize:7, color:'#475569', fontWeight:700, textTransform:'uppercase' }}>SCORE</span>
                  </div>
                </div>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:15, fontWeight:900, color:col, marginBottom:4 }}>{scoreLabel(rapport.taux_conformite||0)}</div>
                  <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
                    {nbMajeurs>0 && <span style={{ fontSize:11, padding:'3px 10px', background:`${N.rose}18`, color:N.rose, borderRadius:8, fontWeight:700 }}>⚠ {nbMajeurs} NC majeures</span>}
                    {nbMineurs>0 && <span style={{ fontSize:11, padding:'3px 10px', background:`${N.amber}18`, color:N.amber, borderRadius:8, fontWeight:700 }}>▲ {nbMineurs} NC mineures</span>}
                    <span style={{ fontSize:11, padding:'3px 10px', background:`${N.amber}18`, color:N.amber, borderRadius:8, fontWeight:700 }}>🚩 {actions.length} actions</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {[
            { key:'synthese',            label:'📋 Synthèse générale',       color:N.cyan },
            { key:'points_forts',        label:"✅ Points forts",             color:N.green },
            { key:'points_amelioration', label:"⚠️ Points d'amélioration",   color:N.amber },
            { key:'recommendations_ia',  label:'🤖 Recommandations',         color:N.violet },
          ].map(f => (
            <div key={f.key} style={{ background:`${f.color}08`, border:`1px solid ${f.color}20`, borderRadius:18, padding:22 }}>
              <div style={{ fontSize:10, color:f.color, fontWeight:800, textTransform:'uppercase', letterSpacing:1, marginBottom:12 }}>{f.label}</div>
              {editField(f.key, 4, f.color)}
            </div>
          ))}
        </div>
      )}

      {/* ════════════════════════════════════
          3. CONSTATS
          ════════════════════════════════════ */}
      {section==='constats' && (
        <div className="space-y-4">
          <div style={{ background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.06)', borderRadius:18, padding:20 }}>
            <div style={{ fontSize:10, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:14 }}>Tableau récapitulatif des constats</div>
            <div style={{ overflowX:'auto' }}>
              <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12 }}>
                <thead>
                  <tr style={{ borderBottom:'1px solid rgba(255,255,255,.08)' }}>
                    {['ID','Type','Description','Catégorie','Gravité'].map(h => (
                      <th key={h} style={{ padding:'8px 12px', textAlign:'left', fontSize:9, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {nonConformites.map((nc,i) => (
                    <tr key={nc.id} style={{ borderBottom:'1px solid rgba(255,255,255,.04)', cursor:'pointer' }}
                      onClick={()=>setExpandNC(expandNC===nc.id?null:nc.id)}>
                      <td style={{ padding:'10px 12px' }}><span style={{ fontSize:10, fontFamily:'monospace', color:N.rose, fontWeight:700 }}>{nc.reference}</span></td>
                      <td style={{ padding:'10px 12px' }}><span style={{ fontSize:10, color:N.rose, display:'flex', alignItems:'center', gap:5 }}><XCircle className="w-3 h-3" />Non-conformité</span></td>
                      <td style={{ padding:'10px 12px', maxWidth:260 }}><span style={{ fontSize:12, color:'#e2e8f0', fontWeight:600 }}>{nc.description}</span></td>
                      <td style={{ padding:'10px 12px' }}><span style={{ fontSize:10, padding:'2px 8px', background:`${N.violet}15`, color:N.violet, borderRadius:6, fontWeight:700 }}>{nc.categorie}</span></td>
                      <td style={{ padding:'10px 12px' }}>
                        {editGrav===nc.id
                          ? <GravPicker current={nc.gravite} onPick={g=>handleGravite(nc.id, rapport.id, g)} />
                          : <GravBadge g={nc.gravite} editable onClick={()=>setEditGrav(nc.id)} />
                        }
                      </td>
                    </tr>
                  ))}
                  {observations.map((obs) => (
                    <tr key={`obs-${obs.id}`} style={{ borderBottom:'1px solid rgba(255,255,255,.04)' }}>
                      <td style={{ padding:'10px 12px' }}><span style={{ fontSize:10, fontFamily:'monospace', color:N.amber, fontWeight:700 }}>{obs.reference}</span></td>
                      <td style={{ padding:'10px 12px' }}><span style={{ fontSize:10, color:N.amber, display:'flex', alignItems:'center', gap:5 }}><AlertCircle className="w-3 h-3" />Observation</span></td>
                      <td style={{ padding:'10px 12px', maxWidth:260 }}><span style={{ fontSize:12, color:'#e2e8f0', fontWeight:600 }}>{obs.description}</span></td>
                      <td style={{ padding:'10px 12px' }}><span style={{ fontSize:10, padding:'2px 8px', background:`${N.violet}15`, color:N.violet, borderRadius:6, fontWeight:700 }}>{obs.categorie}</span></td>
                      <td style={{ padding:'10px 12px' }}><GravBadge g="OBSERVATION" /></td>
                    </tr>
                  ))}
                  {nonConformites.length===0 && observations.length===0 && (
                    <tr><td colSpan={5} style={{ padding:'40px', textAlign:'center', color:N.green }}>
                      <CheckCircle2 style={{ width:32, height:32, margin:'0 auto 8px' }} />
                      <p style={{ fontWeight:700 }}>Aucune non-conformité — Audit 100% conforme !</p>
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {nonConformites.map((nc,i) => (
            <motion.div key={nc.id} initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} transition={{ delay:i*.04 }}
              style={{ background:`${gravColor(nc.gravite)}08`, border:`1px solid ${gravColor(nc.gravite)}25`, borderRadius:16, overflow:'hidden' }}>
              <div style={{ padding:'12px 18px', display:'flex', alignItems:'center', gap:12, cursor:'pointer' }}
                onClick={()=>setExpandNC(expandNC===nc.id?null:nc.id)}>
                <div style={{ width:32, height:32, borderRadius:10, background:`${gravColor(nc.gravite)}20`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                  <XCircle style={{ width:14, height:14, color:gravColor(nc.gravite) }} />
                </div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' }}>
                    <span style={{ fontSize:10, fontFamily:'monospace', color:N.rose, fontWeight:700 }}>{nc.reference}</span>
                    <span style={{ fontSize:10, padding:'2px 8px', background:`${N.violet}15`, color:N.violet, borderRadius:6, fontWeight:700 }}>{nc.categorie}</span>
                    {editGrav===nc.id
                      ? <GravPicker current={nc.gravite} onPick={g=>handleGravite(nc.id, rapport.id, g)} />
                      : <GravBadge g={nc.gravite} editable onClick={()=>setEditGrav(nc.id)} />
                    }
                  </div>
                  <p style={{ fontSize:13, color:'#e2e8f0', fontWeight:600, marginTop:3 }}>{nc.description}</p>
                </div>
                {expandNC===nc.id ? <ChevronUp style={{ width:16, height:16, color:'#475569', flexShrink:0 }} /> : <ChevronDown style={{ width:16, height:16, color:'#475569', flexShrink:0 }} />}
              </div>
              <AnimatePresence>
                {expandNC===nc.id && (
                  <motion.div initial={{ height:0, opacity:0 }} animate={{ height:'auto', opacity:1 }} exit={{ height:0, opacity:0 }} style={{ overflow:'hidden' }}>
                    <div style={{ padding:'0 18px 18px', borderTop:'1px solid rgba(255,255,255,.05)' }}>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                        <div>
                          <div style={{ fontSize:9, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:6 }}>Constat détaillé</div>
                          {nc.commentaire
                            ? <p style={{ fontSize:12, color:'#94a3b8', lineHeight:1.7, padding:'10px 14px', background:'rgba(255,255,255,.02)', borderRadius:10, borderLeft:`3px solid ${gravColor(nc.gravite)}` }}>{nc.commentaire}</p>
                            : <p style={{ fontSize:12, color:'#334155', fontStyle:'italic' }}>Aucun commentaire.</p>
                          }
                          {nc.valeur_mesuree && (
                            <div style={{ marginTop:8, fontSize:11, color:N.amber, padding:'6px 12px', background:`${N.amber}10`, borderRadius:8 }}>📏 Valeur mesurée : {nc.valeur_mesuree}</div>
                          )}
                        </div>
                        <div>
                          <div style={{ fontSize:9, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:6 }}>Causes potentielles</div>
                          {['Manque de formation','Procédure non claire','Problème organisationnel','Ressources insuffisantes'].map((c,ci)=>(
                            <div key={ci} style={{ display:'flex', alignItems:'center', gap:8, fontSize:11, color:ci===0?'#94a3b8':'#334155', marginBottom:4 }}>
                              <div style={{ width:6, height:6, borderRadius:'50%', background:ci===0?N.amber:'rgba(255,255,255,.1)', flexShrink:0 }} />{c}
                            </div>
                          ))}
                        </div>
                      </div>
                      {(() => {
                        const linked = actions.find(a=>!a.is_ignored);
                        return linked ? (
                          <div style={{ marginTop:12, padding:'10px 14px', background:`${N.green}08`, border:`1px solid ${N.green}20`, borderRadius:10, display:'flex', alignItems:'center', gap:10 }}>
                            <CheckCircle2 style={{ width:14, height:14, color:N.green, flexShrink:0 }} />
                            <span style={{ fontSize:10, color:N.green, fontWeight:700 }}>Action corrective : </span>
                            <span style={{ fontSize:11, color:'#94a3b8', flex:1 }}>{linked.description}</span>
                            <span style={{ fontSize:9, padding:'2px 8px', background:`${N.green}15`, color:N.green, borderRadius:6, fontWeight:700 }}>{linked.statut}</span>
                          </div>
                        ) : null;
                      })()}
                      {nc.photos_urls && nc.photos_urls.length>0 && (
                        <div style={{ marginTop:12 }}>
                          <div style={{ fontSize:9, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:8 }}>📸 Preuves</div>
                          <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                            {nc.photos_urls.map((url,pi)=>(
                              <img key={pi} src={url} alt={`Photo ${pi+1}`} style={{ width:80, height:60, objectFit:'cover', borderRadius:8, border:'1px solid rgba(255,255,255,.1)' }} />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}

          {nonConformites.length>0 && (
            <div style={{ background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.06)', borderRadius:18, padding:20 }}>
              <div style={{ fontSize:10, color:N.violet, fontWeight:800, textTransform:'uppercase', letterSpacing:1, marginBottom:14 }}>💡 Recommandations par constat</div>
              <div style={{ overflowX:'auto' }}>
                <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12 }}>
                  <thead><tr style={{ borderBottom:'1px solid rgba(255,255,255,.08)' }}>
                    {['Non-conformité','Recommandation'].map(h=>(
                      <th key={h} style={{ padding:'8px 12px', textAlign:'left', fontSize:9, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1 }}>{h}</th>
                    ))}
                  </tr></thead>
                  <tbody>
                    {nonConformites.map((nc)=>{
                      const act = actions.find(a=>!a.is_ignored && a.type==='CORRECTIVE');
                      return (
                        <tr key={nc.id} style={{ borderBottom:'1px solid rgba(255,255,255,.04)' }}>
                          <td style={{ padding:'10px 12px', maxWidth:200 }}>
                            <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                              <span style={{ fontSize:10, fontFamily:'monospace', color:N.rose }}>{nc.reference}</span>
                              <span style={{ fontSize:11, color:'#e2e8f0' }}>{nc.description.slice(0,45)}{nc.description.length>45?'...':''}</span>
                            </div>
                          </td>
                          <td style={{ padding:'10px 12px' }}>
                            <span style={{ fontSize:11, color:'#94a3b8' }}>{act?act.description:'Former les employés et mettre en place une procédure de validation.'}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════
          4. PLAN D'ACTIONS
          ════════════════════════════════════ */}
      {section==='actions' && (
        <div className="space-y-4">
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
            <div>
              <div style={{ fontSize:13, color:'#94a3b8', fontWeight:700 }}>{actions.length} action(s) planifiée(s)</div>
              <div style={{ fontSize:11, color:'#475569', marginTop:2 }}>Les actions correctives permettent d'éliminer les non-conformités et de clôturer les constats.</div>
            </div>
            <button onClick={()=>navigate('/manager/tracker')}
              style={{ display:'flex', alignItems:'center', gap:8, padding:'10px 20px', borderRadius:14, background:N.amber, color:'#000', fontSize:12, fontWeight:900, border:'none', cursor:'pointer', boxShadow:`0 4px 16px ${N.amber}40` }}>
              <Plus className="w-4 h-4" /> Ajouter une action <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>

          <div style={{ background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.06)', borderRadius:16, padding:'16px 20px' }}>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:10 }}>
              <span style={{ fontSize:12, fontWeight:700, color:'#94a3b8' }}>Progression du plan d'actions</span>
              <span style={{ fontSize:18, fontWeight:900, fontFamily:'monospace', color:tauxAct>=80?N.green:N.amber }}>{tauxAct}%</span>
            </div>
            <div style={{ height:8, background:'rgba(255,255,255,.05)', borderRadius:4, overflow:'hidden' }}>
              <motion.div initial={{ width:0 }} animate={{ width:`${tauxAct}%`}} transition={{ duration:1.2 }}
                style={{ height:'100%', background:tauxAct>=80?N.green:N.amber, borderRadius:4, boxShadow:`0 0 10px ${tauxAct>=80?N.green:N.amber}` }} />
            </div>
            <div style={{ display:'flex', justifyContent:'space-between', marginTop:6, fontSize:10, color:'#475569' }}>
              <span style={{ color:N.green }}>✅ {rapport.nb_actions_cloturees||0} clôturées</span>
              <span style={{ color:N.amber }}>⏳ {rapport.nb_actions_ouvertes||0} ouvertes</span>
            </div>
          </div>

          <div style={{ background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.06)', borderRadius:18, overflow:'hidden' }}>
            <div style={{ overflowX:'auto' }}>
              <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12 }}>
                <thead>
                  <tr style={{ background:'rgba(255,255,255,.03)', borderBottom:'1px solid rgba(255,255,255,.07)' }}>
                    {["Action à réaliser","Type","Responsable 👤","Date limite 📅","Statut"].map(h=>(
                      <th key={h} style={{ padding:'12px 16px', textAlign:'left', fontSize:9, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {actions.length>0 ? actions.map((a,i)=>{
                    const sc = a.statut==='CLOTUREE'?N.green:a.statut==='EN_COURS'?N.amber:N.blue;
                    return (
                      <tr key={a.id} style={{ borderBottom:'1px solid rgba(255,255,255,.04)', background:i%2===0?'transparent':'rgba(255,255,255,.01)' }}>
                        <td style={{ padding:'12px 16px', maxWidth:280 }}>
                          <div style={{ fontSize:12, color:'#e2e8f0', fontWeight:600 }}>{a.description}</div>
                          {a.commentaire && <div style={{ fontSize:10, color:'#475569', marginTop:3, fontStyle:'italic' }}>💬 {a.commentaire}</div>}
                        </td>
                        <td style={{ padding:'12px 16px' }}>
                          <span style={{ fontSize:10, padding:'3px 8px', background:a.type==='CORRECTIVE'?`${N.rose}18`:`${N.blue}18`, color:a.type==='CORRECTIVE'?N.rose:N.blue, borderRadius:6, fontWeight:700 }}>
                            {a.type==='CORRECTIVE'?'Corrective':'Préventive'}
                          </span>
                        </td>
                        <td style={{ padding:'12px 16px' }}>
                          <span style={{ fontSize:12, color:a.responsable_name?'#e2e8f0':'#334155' }}>
                            {a.responsable_name?`👤 ${a.responsable_name}`:'— Non assigné'}
                          </span>
                        </td>
                        <td style={{ padding:'12px 16px' }}><span style={{ fontSize:11, color:'#64748b' }}>{fmtDate(a.date_limite)}</span></td>
                        <td style={{ padding:'12px 16px' }}>
                          <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                            <span style={{ width:6, height:6, borderRadius:'50%', background:sc, flexShrink:0 }} />
                            <span style={{ fontSize:10, color:sc, fontWeight:700 }}>{a.statut}</span>
                            {a.statut==='CLOTUREE' && <CheckCircle2 style={{ width:12, height:12, color:N.green }} />}
                          </div>
                        </td>
                      </tr>
                    );
                  }) : (
                    <tr><td colSpan={5} style={{ padding:'40px', textAlign:'center', color:'#334155' }}>
                      <Flag style={{ width:32, height:32, margin:'0 auto 8px', color:'#334155' }} />
                      <p>Aucune action planifiée</p>
                      <button onClick={()=>navigate('/manager/tracker')}
                        style={{ marginTop:12, padding:'8px 20px', borderRadius:10, background:N.amber, color:'#000', fontSize:12, fontWeight:800, border:'none', cursor:'pointer' }}>
                        Aller au Tracker
                      </button>
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {actions.some(a=>a.statut==='CLOTUREE') && (
            <div style={{ background:`${N.green}08`, border:`1px solid ${N.green}22`, borderRadius:16, padding:20 }}>
              <div style={{ fontSize:10, color:N.green, fontWeight:800, textTransform:'uppercase', letterSpacing:1, marginBottom:14 }}>✅ Non-conformités éliminées par actions correctives</div>
              {actions.filter(a=>a.statut==='CLOTUREE').map((a)=>(
                <div key={a.id} style={{ display:'flex', alignItems:'center', gap:12, padding:'10px 14px', background:'rgba(255,255,255,.02)', borderRadius:10, marginBottom:6 }}>
                  <CheckCircle2 style={{ width:16, height:16, color:N.green, flexShrink:0 }} />
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:12, color:'#e2e8f0', fontWeight:600 }}>{a.description}</div>
                    <div style={{ fontSize:10, color:'#475569', marginTop:2 }}>Clôturée le {fmtDate(a.date_cloture)} · {a.responsable_name||'N/A'}{a.commentaire?` · ${a.commentaire}`:''}</div>
                  </div>
                  <span style={{ fontSize:9, padding:'3px 10px', background:`${N.green}20`, color:N.green, borderRadius:8, fontWeight:800, border:`1px solid ${N.green}30`, flexShrink:0 }}>NC ÉLIMINÉE</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════
          5. ANALYSE
          ════════════════════════════════════ */}
      {section==='analyse' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div style={{ background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.05)', borderRadius:18, padding:20 }}>
              <div style={{ fontSize:11, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:16 }}>Conformité par catégorie</div>
              {byCategorie.length>0 ? (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={byCategorie.map(c=>({ name:c.categorie, conf:Math.round((c.conformes/Math.max(c.total,1))*100), nc:Math.round((c.non_conformes/Math.max(c.total,1))*100) }))} margin={{ left:-20, right:0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.04)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize:10, fill:'#475569' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0,100]} tick={{ fontSize:9, fill:'#334155' }} axisLine={false} tickLine={false} />
                    <Tooltip content={<DarkTip />} />
                    <Bar dataKey="conf" name="Conforme %" fill={N.green} radius={[4,4,0,0]} />
                    <Bar dataKey="nc"   name="NC %"       fill={N.rose}  radius={[4,4,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <div style={{ height:200, display:'flex', alignItems:'center', justifyContent:'center', color:'#334155' }}>Pas de données catégorie</div>}
            </div>
            <div style={{ background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.05)', borderRadius:18, padding:20 }}>
              <div style={{ fontSize:11, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:16 }}>Radar qualité</div>
              {byCategorie.length>0 ? (
                <ResponsiveContainer width="100%" height={200}>
                  <RadarChart data={byCategorie.map(c=>({ s:c.categorie, v:Math.round((c.conformes/Math.max(c.total,1))*100) }))}>
                    <PolarGrid stroke="rgba(255,255,255,.06)" />
                    <PolarAngleAxis dataKey="s" tick={{ fontSize:9, fill:'#475569' }} />
                    <PolarRadiusAxis domain={[0,100]} tick={false} axisLine={false} />
                    <Radar dataKey="v" name="Conformité" stroke={col} fill={col} fillOpacity={0.15} strokeWidth={2} />
                    <Tooltip content={<DarkTip />} />
                  </RadarChart>
                </ResponsiveContainer>
              ) : <div style={{ height:200, display:'flex', alignItems:'center', justifyContent:'center', color:'#334155' }}>Pas de données radar</div>}
            </div>
          </div>

          {nonConformites.length>0 && (
            <div style={{ background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.05)', borderRadius:18, padding:20 }}>
              <div style={{ fontSize:11, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:16 }}>Répartition NC par gravité</div>
              <div className="grid grid-cols-3 gap-4">
                {(['MAJEUR','MINEUR','OBSERVATION'] as const).map(g=>{
                  const count = nonConformites.filter(nc=>nc.gravite===g).length;
                  const pct = nonConformites.length>0 ? Math.round((count/nonConformites.length)*100) : 0;
                  return (
                    <div key={g} style={{ background:`${gravColor(g)}08`, border:`1px solid ${gravColor(g)}22`, borderRadius:14, padding:'14px 16px', textAlign:'center' }}>
                      <div style={{ fontSize:24, fontWeight:900, color:gravColor(g), fontFamily:'monospace' }}>{count}</div>
                      <div style={{ fontSize:9, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginTop:4 }}>{g}</div>
                      <div style={{ marginTop:8, height:4, background:'rgba(255,255,255,.05)', borderRadius:2, overflow:'hidden' }}>
                        <div style={{ height:'100%', width:`${pct}%`, background:gravColor(g) }} />
                      </div>
                      <div style={{ fontSize:9, color:gravColor(g), fontWeight:700, marginTop:4 }}>{pct}%</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div style={{ background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.05)', borderRadius:18, padding:20 }}>
            <div style={{ fontSize:11, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:14 }}>Timeline plan d'actions</div>
            {actions.length>0 ? actions.map((a,i)=>{
              const sc = a.statut==='CLOTUREE'?N.green:a.statut==='EN_COURS'?N.amber:N.blue;
              const pct = a.statut==='CLOTUREE'?100:a.statut==='EN_COURS'?55:10;
              return (
                <div key={a.id} style={{ display:'flex', alignItems:'center', gap:10, marginBottom:6 }}>
                  <span style={{ fontSize:9, color:'#475569', width:20, textAlign:'right', flexShrink:0, fontFamily:'monospace' }}>#{i+1}</span>
                  <div style={{ flex:1, height:22, background:'rgba(255,255,255,.03)', borderRadius:6, overflow:'hidden', position:'relative' }}>
                    <motion.div initial={{ width:0 }} animate={{ width:`${pct}%` }} transition={{ duration:.8, delay:i*.08 }}
                      style={{ height:'100%', background:sc, opacity:.65, borderRadius:6 }} />
                    <span style={{ position:'absolute', left:8, top:'50%', transform:'translateY(-50%)', fontSize:9, color:'#e2e8f0', fontWeight:600, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', maxWidth:'85%' }}>{a.description}</span>
                  </div>
                  <span style={{ fontSize:9, color:sc, fontWeight:700, width:72, flexShrink:0 }}>{a.statut}</span>
                </div>
              );
            }) : <p style={{ fontSize:12, color:'#334155', fontStyle:'italic', textAlign:'center' }}>Aucune action à afficher</p>}
          </div>

          <div style={{ background:`${col}08`, border:`1px solid ${col}22`, borderRadius:18, padding:24 }}>
            <div style={{ fontSize:10, color:col, fontWeight:800, textTransform:'uppercase', letterSpacing:1, marginBottom:12 }}>🏁 Conclusion de l'audit</div>
            {editField('conclusion', 4, col)}
          </div>
        </div>
      )}

      {/* ════════════════════════════════════
          6. ANNEXES
          ════════════════════════════════════ */}
      {section==='annexes' && (
        <div className="space-y-4">
          <div style={{ background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.06)', borderRadius:18, padding:24 }}>
            <div style={{ fontSize:10, color:N.cyan, fontWeight:800, textTransform:'uppercase', letterSpacing:1, marginBottom:16 }}>📎 Documents et preuves collectées</div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label:'Photos terrain',    count:nonConformites.filter(nc=>nc.photos_urls?.length).reduce((s,nc)=>s+(nc.photos_urls?.length||0),0), icon:'📸', color:N.violet },
                { label:'Checklist',         count:rapport.total_checks||0,  icon:'✅', color:N.green },
                { label:'Résultats SSH',     count:nonConformites.filter(nc=>nc.valeur_mesuree).length, icon:'💻', color:N.blue },
                { label:'Observations',      count:observations.length,       icon:'👁️', color:N.amber },
              ].map((a,i)=>(
                <div key={i} style={{ display:'flex', alignItems:'center', gap:14, padding:'14px 18px', background:`${a.color}08`, border:`1px solid ${a.color}20`, borderRadius:14 }}>
                  <span style={{ fontSize:24 }}>{a.icon}</span>
                  <div>
                    <div style={{ fontSize:12, fontWeight:700, color:'#e2e8f0' }}>{a.label}</div>
                    <div style={{ fontSize:22, fontWeight:900, color:a.color, fontFamily:'monospace' }}>{a.count}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {nonConformites.some(nc=>nc.photos_urls?.length) && (
            <div style={{ background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.06)', borderRadius:18, padding:24 }}>
              <div style={{ fontSize:10, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:14 }}>📸 Galerie preuves</div>
              <div style={{ display:'flex', flexWrap:'wrap', gap:10 }}>
                {nonConformites.flatMap(nc=>(nc.photos_urls||[]).map((url,pi)=>(
                  <div key={`${nc.id}-${pi}`} style={{ position:'relative' }}>
                    <img src={url} alt="Preuve" style={{ width:120, height:90, objectFit:'cover', borderRadius:12, border:'1px solid rgba(255,255,255,.1)' }} />
                    <span style={{ position:'absolute', bottom:4, left:4, fontSize:8, padding:'2px 6px', background:'rgba(0,0,0,.7)', color:'#94a3b8', borderRadius:4 }}>{nc.reference}</span>
                  </div>
                )))}
              </div>
            </div>
          )}

          <div style={{ background:'rgba(255,255,255,.01)', border:'1px solid rgba(255,255,255,.05)', borderRadius:16, padding:16 }}>
            <div style={{ fontSize:9, color:'#334155', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:8 }}>Métadonnées</div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label:'Généré le',     v:fmtDate(rapport.generated_at) },
                { label:'Mis à jour le', v:fmtDate(rapport.updated_at) },
                { label:'Statut',        v:rapport.statut_rapport||'BROUILLON' },
                { label:'ID rapport',    v:`#${rapport.id}` },
              ].map((m,i)=>(
                <div key={i}>
                  <div style={{ fontSize:8, color:'#334155', fontWeight:700, textTransform:'uppercase', letterSpacing:1 }}>{m.label}</div>
                  <div style={{ fontSize:11, color:'#64748b', fontFamily:'monospace', marginTop:2 }}>{m.v}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ═══════════════════════════════════════════════════════════
// MAIN COMPONENT — Rapports
// ═══════════════════════════════════════════════════════════
export const Rapports: React.FC = () => {
  const navigate        = useNavigate();
  const [stats,         setStats]         = useState<Stats|null>(null);
  const [audits,        setAudits]        = useState<AuditCloture[]>([]);
  const [rapports,      setRapports]      = useState<RapportListItem[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [activeTab,     setActiveTab]     = useState<'analytics'|'rapports'|'audits'>('analytics');
  const [selectedAudit, setSelectedAudit] = useState<number|null>(null);
  const [generating,    setGenerating]    = useState<number|null>(null);
  const [refreshing,    setRefreshing]    = useState(false);

  const load = useCallback(async () => {
    try {
      const [sRes,aRes,rRes] = await Promise.allSettled([
        api.get('/rapports/stats'),
        api.get('/rapports/audits-clotures'),
        api.get('/rapports/list'),
      ]);
      setStats(sRes.status==='fulfilled' ? sRes.value.data : buildMockStats());
      setAudits(aRes.status==='fulfilled' ? (aRes.value.data.audits||[]) : []);
      setRapports(rRes.status==='fulfilled' ? (rRes.value.data.rapports||[]) : []);
    } catch { setStats(buildMockStats()); }
    setLoading(false);
  }, []);

  useEffect(()=>{ load(); },[load]);

  const handleRefresh = async ()=>{ setRefreshing(true); await load(); setTimeout(()=>setRefreshing(false),600); };

  const handleGenerate = async (auditId: number)=>{
    setGenerating(auditId);
    try { await api.post(`/rapports/generate/${auditId}`); await load(); setSelectedAudit(auditId); }
    catch {}
    setGenerating(null);
  };

  if (loading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', minHeight:400 }}>
      <Loader2 style={{ width:36, height:36, animation:'spin 1s linear infinite', color:N.green }} />
    </div>
  );

  if (selectedAudit!==null) return (
    <div style={{ background:'rgba(15,23,42,.5)', borderRadius:28, padding:28, border:'1px solid rgba(255,255,255,.06)' }}>
      <RapportDetailView auditId={selectedAudit} onBack={()=>setSelectedAudit(null)} />
    </div>
  );

  const s = stats!;
  const actionsTaux = Math.round((s.kpis.actionsCloturees/Math.max(s.kpis.actionsCloturees+s.kpis.actionsOuvertes,1))*100);

  return (
    <div className="space-y-6 pb-12">

      {/* ── HEADER ── */}
      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:6 }}>
            <div style={{ width:8, height:8, borderRadius:'50%', background:N.green, boxShadow:`0 0 8px ${N.green}` }} />
            <span style={{ fontSize:10, color:N.green, fontWeight:700, textTransform:'uppercase', letterSpacing:2, fontFamily:'monospace' }}>ANALYTICS & REPORTING</span>
          </div>
          <h1 className="text-4xl font-display font-black tracking-tight text-slate-900 dark:text-white">
            Rapports <span className="text-primary">Stratégiques</span>
          </h1>
          <p style={{ fontSize:13, color:'#64748b', marginTop:4 }}>Rapports finaux complets · Plans d'actions · Analyse décisionnelle</p>
        </div>
        <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
          <button onClick={handleRefresh}
            style={{ padding:'9px 12px', borderRadius:12, background:'rgba(255,255,255,.03)', border:'1px solid rgba(255,255,255,.08)', color:'#64748b', cursor:'pointer' }}>
            <RefreshCw className={cn('w-4 h-4', refreshing&&'animate-spin')} />
          </button>
          <button onClick={()=>navigate('/manager/tracker')}
            style={{ display:'flex', alignItems:'center', gap:8, padding:'9px 16px', borderRadius:12, background:`${N.amber}18`, border:`1px solid ${N.amber}30`, color:N.amber, fontSize:12, fontWeight:700, cursor:'pointer' }}>
            <Flag className="w-4 h-4" /> Planifier une action
          </button>
          <button style={{ display:'flex', alignItems:'center', gap:8, padding:'9px 18px', borderRadius:12, background:N.green, color:'#000', fontSize:12, fontWeight:900, cursor:'pointer', border:'none', boxShadow:`0 4px 16px ${N.green}40` }}>
            <Download className="w-4 h-4" /> Exporter PDF
          </button>
        </div>
      </div>

      {/* ── KPIs ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label:'SCORE MATURITÉ',  v:`${s.kpis.conformite}%`,  color:scoreColor(s.kpis.conformite), circ:s.kpis.conformite, icon:<Target className="w-4 h-4" /> },
          { label:'AUDITS RÉALISÉS', v:s.kpis.auditsRealises,    color:N.cyan,   circ:null, icon:<CheckCircle2 className="w-4 h-4" /> },
          { label:'NON-CONFORM.',    v:s.kpis.nonConformites,    color:s.kpis.nonConformites>20?N.rose:N.amber, circ:null, icon:<AlertTriangle className="w-4 h-4" /> },
          { label:'ACTIONS TRAITÉES',v:`${s.kpis.actionsCloturees}/${s.kpis.actionsOuvertes+s.kpis.actionsCloturees}`, color:N.violet, circ:actionsTaux, icon:<Flag className="w-4 h-4" /> },
        ].map((k,i)=>(
          <motion.div key={i} initial={{ opacity:0, y:14 }} animate={{ opacity:1, y:0 }} transition={{ delay:i*.07 }}
            style={{ background:`${k.color}08`, border:`1px solid ${k.color}22`, borderRadius:20, padding:'18px 20px', position:'relative', overflow:'hidden' }}>
            <div style={{ display:'flex', justifyContent:'space-between', marginBottom:10 }}>
              <div style={{ color:k.color }}>{k.icon}</div>
              {k.circ!==null && (
                <div style={{ position:'relative' }}>
                  <Circ v={k.circ} size={42} sw={4} color={k.color} />
                  <span style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', fontSize:8, fontWeight:900, color:k.color, fontFamily:'monospace' }}>{k.circ}%</span>
                </div>
              )}
            </div>
            <div style={{ fontSize:28, fontWeight:900, color:k.color, fontFamily:'monospace', lineHeight:1 }}>{k.v}</div>
            <div style={{ fontSize:9, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1.5, marginTop:4 }}>{k.label}</div>
          </motion.div>
        ))}
      </div>

      {/* ── TABS ── */}
      <div style={{ background:'rgba(15,23,42,.6)', border:'1px solid rgba(255,255,255,.06)', borderRadius:28, overflow:'hidden', backdropFilter:'blur(12px)' }}>
        <div style={{ display:'flex', borderBottom:'1px solid rgba(255,255,255,.05)', padding:'0 20px', paddingTop:12, gap:4, overflowX:'auto' }}>
          {[
            { id:'analytics', label:'Analytics',             icon:<BarChart2 className="w-4 h-4" />, accent:N.cyan },
            { id:'rapports',  label:`Rapports (${rapports.length})`, icon:<FileText className="w-4 h-4" />, accent:N.green },
            { id:'audits',    label:`Audits (${audits.length})`,     icon:<Eye className="w-4 h-4" />, accent:N.amber },
          ].map(tab=>(
            <button key={tab.id} onClick={()=>setActiveTab(tab.id as any)}
              style={{ display:'flex', alignItems:'center', gap:7, padding:'10px 18px', fontSize:12, fontWeight:700, whiteSpace:'nowrap',
                borderBottom:`2px solid ${activeTab===tab.id?tab.accent:'transparent'}`,
                color:activeTab===tab.id?tab.accent:'#475569', background:'transparent', marginBottom:-1, transition:'all .2s', cursor:'pointer' }}>
              {tab.icon}{tab.label}
            </button>
          ))}
        </div>

        <div style={{ padding:24 }}>

          {/* ══ ANALYTICS ══ */}
          {activeTab==='analytics' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div style={{ gridColumn:'span 2', background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.05)', borderRadius:20, padding:20 }}>
                  <div style={{ fontSize:11, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:4 }}>Évolution conformité — 6 mois</div>
                  <div style={{ fontSize:13, color:'#e2e8f0', fontWeight:800, marginBottom:16 }}>Technique · Sécurité · Interne · Certification</div>
                  {s.conformityByType.length>0 ? (
                    <ResponsiveContainer width="100%" height={200}>
                      <AreaChart data={s.conformityByType} margin={{ left:-20, right:0, top:5, bottom:0 }}>
                        <defs>
                          {[{id:'g1',c:'#2dd4bf'},{id:'g2',c:N.rose},{id:'g3',c:N.blue},{id:'g4',c:N.amber}].map(g=>(
                            <linearGradient key={g.id} id={g.id} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor={g.c} stopOpacity={0.2} />
                              <stop offset="95%" stopColor={g.c} stopOpacity={0} />
                            </linearGradient>
                          ))}
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.04)" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize:10, fill:'#475569' }} axisLine={false} tickLine={false} />
                        <YAxis domain={[0,100]} tick={{ fontSize:9, fill:'#334155' }} axisLine={false} tickLine={false} />
                        <Tooltip content={<DarkTip />} />
                        {[{k:'tech',n:'Technique',c:'#2dd4bf',g:'g1'},{k:'sec',n:'Sécurité',c:N.rose,g:'g2'},{k:'int',n:'Interne',c:N.blue,g:'g3'},{k:'cert',n:'Certif.',c:N.amber,g:'g4'}].map(l=>(
                          <Area key={l.k} type="monotone" dataKey={l.k} name={l.n} stroke={l.c} strokeWidth={2} fill={`url(#${l.g})`}
                            dot={{ fill:l.c, r:3, strokeWidth:0 }} activeDot={{ r:5, fill:l.c, strokeWidth:0 }} />
                        ))}
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div style={{ height:200, display:'flex', alignItems:'center', justifyContent:'center', color:'#334155', flexDirection:'column', gap:8 }}>
                      <BarChart2 style={{ width:32, height:32, opacity:.3 }} />
                      <p style={{ fontSize:12 }}>Données disponibles après plusieurs audits</p>
                    </div>
                  )}
                </div>

                <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
                  <div style={{ background:`${scoreColor(s.kpis.conformite)}08`, border:`1px solid ${scoreColor(s.kpis.conformite)}20`, borderRadius:20, padding:20, flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center' }}>
                    <div style={{ fontSize:10, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:12, textAlign:'center' }}>Score de Maturité</div>
                    <div style={{ position:'relative' }}>
                      <Circ v={s.kpis.conformite} size={100} sw={8} color={scoreColor(s.kpis.conformite)} />
                      <div style={{ position:'absolute', inset:0, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center' }}>
                        <span style={{ fontSize:24, fontWeight:900, fontFamily:'monospace', color:scoreColor(s.kpis.conformite) }}>{s.kpis.conformite}%</span>
                        <span style={{ fontSize:8, color:'#475569', fontWeight:700, textTransform:'uppercase' }}>{scoreLabel(s.kpis.conformite)}</span>
                      </div>
                    </div>
                  </div>
                  <div style={{ background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.05)', borderRadius:16, padding:14 }}>
                    <div style={{ fontSize:9, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:8 }}>NC par Zone</div>
                    {s.ncZoneData.length>0 ? s.ncZoneData.slice(0,4).map((z,i)=>{
                      const max = Math.max(...s.ncZoneData.map(d=>d.value),1);
                      return (
                        <div key={i} style={{ marginBottom:8 }}>
                          <div style={{ display:'flex', justifyContent:'space-between', marginBottom:3 }}>
                            <span style={{ fontSize:9, color:'#64748b' }}>{z.name}</span>
                            <span style={{ fontSize:10, fontWeight:900, color:z.color, fontFamily:'monospace' }}>{z.value}</span>
                          </div>
                          <div style={{ height:4, background:'rgba(255,255,255,.04)', borderRadius:2, overflow:'hidden' }}>
                            <div style={{ height:'100%', width:`${(z.value/max)*100}%`, background:z.color, borderRadius:2 }} />
                          </div>
                        </div>
                      );
                    }) : <p style={{ fontSize:11, color:'#334155', fontStyle:'italic' }}>Aucune donnée</p>}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
                <div style={{ gridColumn:'span 3', background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.05)', borderRadius:20, padding:20 }}>
                  <div style={{ fontSize:11, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:16 }}>Top Non-Conformités récurrentes</div>
                  {s.topNC.length>0 ? (
                    <ResponsiveContainer width="100%" height={200}>
                      <BarChart layout="vertical" margin={{ left:10, right:10, top:0, bottom:0 }} data={s.topNC}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.04)" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize:9, fill:'#475569' }} axisLine={false} tickLine={false} />
                        <YAxis type="category" dataKey="name" tick={{ fontSize:9, fill:'#64748b' }} axisLine={false} tickLine={false} width={140} />
                        <Tooltip content={<DarkTip />} />
                        <Bar dataKey="v" name="Occurrences" radius={[0,6,6,0]} fill={N.rose} style={{ filter:`drop-shadow(0 0 6px ${N.rose}66)` }} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div style={{ height:200, display:'flex', alignItems:'center', justifyContent:'center', color:'#334155', flexDirection:'column', gap:8 }}>
                      <CheckCircle2 style={{ width:32, height:32, color:N.green, opacity:.5 }} />
                      <p style={{ fontSize:12 }}>Aucune NC récurrente</p>
                    </div>
                  )}
                </div>

                <div style={{ gridColumn:'span 2', background:`linear-gradient(135deg, rgba(6,182,212,.06), rgba(34,197,94,.04))`, border:'1px solid rgba(6,182,212,.2)', borderRadius:20, padding:20, display:'flex', flexDirection:'column', gap:12 }}>
                  <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                    <div style={{ width:36, height:36, borderRadius:12, background:`${N.cyan}20`, display:'flex', alignItems:'center', justifyContent:'center' }}>
                      <Sparkles style={{ width:18, height:18, color:N.cyan }} />
                    </div>
                    <div>
                      <div style={{ fontSize:14, fontWeight:900, color:'#f1f5f9' }}>Recommandations IA</div>
                      <div style={{ fontSize:10, color:'#475569' }}>Basées sur les données réelles</div>
                    </div>
                  </div>
                  {s.kpis.nonConformites>0 ? [
                    { titre:'Réduire les NC récurrentes', priorite:s.kpis.nonConformites>10?'HAUTE':'MOYENNE', desc:`${s.kpis.nonConformites} NC actives. Planifier des actions correctives prioritaires.`, color:s.kpis.nonConformites>10?N.rose:N.amber },
                    { titre:'Clôturer les actions', priorite:'MOYENNE', desc:`${s.kpis.actionsOuvertes} actions encore ouvertes. Affecter responsables et dates.`, color:N.amber },
                    { titre:'Maintenir la conformité', priorite:'FAIBLE', desc:`Score ${s.kpis.conformite}%. Documenter les bonnes pratiques.`, color:N.green },
                  ].map((r,i)=>(
                    <div key={i} style={{ background:'rgba(255,255,255,.03)', border:`1px solid ${r.color}20`, borderRadius:12, padding:'10px 14px' }}>
                      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:4 }}>
                        <span style={{ fontSize:12, fontWeight:700, color:'#e2e8f0' }}>{r.titre}</span>
                        <span style={{ fontSize:8, padding:'2px 8px', background:`${r.color}20`, color:r.color, borderRadius:6, fontWeight:800 }}>{r.priorite}</span>
                      </div>
                      <p style={{ fontSize:10, color:'#64748b', lineHeight:1.5 }}>{r.desc}</p>
                    </div>
                  )) : (
                    <div style={{ padding:'20px', textAlign:'center', color:N.green }}>
                      <CheckCircle2 style={{ width:32, height:32, margin:'0 auto 8px' }} />
                      <p style={{ fontWeight:700, fontSize:13 }}>Excellent niveau !</p>
                    </div>
                  )}
                </div>
              </div>

              {s.performanceAuditeurs.length>0 && (
                <div style={{ background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.05)', borderRadius:20, padding:20 }}>
                  <div style={{ fontSize:11, color:'#475569', fontWeight:700, textTransform:'uppercase', letterSpacing:1, marginBottom:16 }}>Performance équipe auditeurs</div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {s.performanceAuditeurs.map((a,i)=>{
                      const c2 = scoreColor(a.score);
                      return (
                        <div key={i} style={{ background:`${c2}08`, border:`1px solid ${c2}22`, borderRadius:16, padding:16, textAlign:'center' }}>
                          <div style={{ width:40, height:40, borderRadius:14, background:`${c2}20`, color:c2, fontWeight:900, fontSize:13, display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 8px' }}>{a.name.slice(0,2).toUpperCase()}</div>
                          <div style={{ fontSize:11, color:'#94a3b8', fontWeight:700, marginBottom:4 }}>{a.name}</div>
                          <div style={{ fontSize:24, fontWeight:900, color:c2, fontFamily:'monospace' }}>{a.score}%</div>
                          <div style={{ display:'flex', justifyContent:'center', gap:10, marginTop:4 }}>
                            <span style={{ fontSize:9, color:'#64748b' }}>{a.count} audits</span>
                            <span style={{ fontSize:9, color:N.amber }}>{a.actions} actions</span>
                          </div>
                          <div style={{ marginTop:8, height:3, background:'rgba(255,255,255,.05)', borderRadius:2, overflow:'hidden' }}>
                            <div style={{ height:'100%', width:`${a.score}%`, background:c2 }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ══ RAPPORTS ══ */}
          {activeTab==='rapports' && (
            <div className="space-y-3">
              {rapports.length>0 ? rapports.map((r,i)=>{
                const c2 = scoreColor(r.taux_conformite);
                return (
                  <motion.div key={r.id} initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} transition={{ delay:i*.04 }}
                    style={{ background:`${c2}06`, border:`1px solid ${c2}20`, borderRadius:18, overflow:'hidden', cursor:'pointer' }}
                    onClick={()=>setSelectedAudit(r.audit_id)}>
                    <div style={{ padding:'14px 20px', display:'flex', alignItems:'center', gap:16 }}>
                      <div style={{ position:'relative', flexShrink:0 }}>
                        <Circ v={r.taux_conformite} size={52} sw={4} color={c2} />
                        <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center' }}>
                          <span style={{ fontSize:11, fontWeight:900, fontFamily:'monospace', color:c2 }}>{r.taux_conformite}%</span>
                        </div>
                      </div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontSize:13, fontWeight:800, color:'#f1f5f9', marginBottom:4, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{r.titre}</div>
                        <div style={{ display:'flex', flexWrap:'wrap', gap:10 }}>
                          <span style={{ fontSize:10, color:'#64748b' }}>👤 {r.auditeur_name}</span>
                          <span style={{ fontSize:10, color:'#64748b' }}>📍 {r.zone_name}</span>
                          <span style={{ fontSize:10, color:'#64748b' }}>📅 {fmtDate(r.date_planifiee)}</span>
                          <span style={{ fontSize:9, padding:'2px 8px', background:`${N.cyan}15`, color:N.cyan, borderRadius:6, fontWeight:700 }}>{r.type_audit}</span>
                        </div>
                      </div>
                      <div style={{ display:'flex', flexDirection:'column', alignItems:'flex-end', gap:6, flexShrink:0 }}>
                        <div style={{ display:'flex', gap:10 }}>
                          <span style={{ fontSize:11, color:N.rose, fontWeight:700, fontFamily:'monospace' }}>{r.nb_non_conformites} NC</span>
                          <span style={{ fontSize:11, color:N.amber, fontWeight:700, fontFamily:'monospace' }}>{r.nb_actions_ouvertes} actions</span>
                        </div>
                        <span style={{ fontSize:9, padding:'3px 10px', background:`${c2}15`, color:c2, borderRadius:8, fontWeight:700, border:`1px solid ${c2}25` }}>{r.statut_rapport}</span>
                      </div>
                      <ChevronRight style={{ width:18, height:18, color:'#334155', flexShrink:0 }} />
                    </div>
                  </motion.div>
                );
              }) : (
                <div style={{ textAlign:'center', padding:64, color:'#475569' }}>
                  <FileText style={{ width:48, height:48, margin:'0 auto 12px', color:'#334155' }} />
                  <p style={{ fontWeight:700, fontSize:14 }}>Aucun rapport généré</p>
                  <p style={{ fontSize:12, marginTop:4 }}>Allez dans l'onglet "Audits" pour générer des rapports</p>
                </div>
              )}
            </div>
          )}

          {/* ══ AUDITS ══ */}
          {activeTab==='audits' && (
            <div className="space-y-3">
              {audits.length>0 ? audits.map((a,i)=>{
                const c2 = scoreColor(a.score);
                const hasR = !!a.rapport_id;
                return (
                  <motion.div key={a.id} initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} transition={{ delay:i*.04 }}
                    style={{ background:'rgba(255,255,255,.02)', border:`1px solid ${hasR?c2+'22':'rgba(255,255,255,.06)'}`, borderRadius:18, overflow:'hidden' }}>
                    <div style={{ padding:'7px 18px', background:a.statut==='CLOTURE'?`${N.green}0a`:`${N.amber}0a`, borderBottom:`1px solid ${a.statut==='CLOTURE'?N.green:N.amber}15`, display:'flex', alignItems:'center', gap:8 }}>
                      <span style={{ width:6, height:6, borderRadius:'50%', background:a.statut==='CLOTURE'?N.green:N.amber, display:'inline-block' }} />
                      <span style={{ fontSize:9, fontWeight:800, color:a.statut==='CLOTURE'?N.green:N.amber, textTransform:'uppercase', letterSpacing:1.5 }}>
                        {a.statut==='CLOTURE'?'Clôturé':a.statut==='ECHOUE'?'Échoué':'En cours'}
                      </span>
                      <span style={{ fontSize:9, color:'#334155', marginLeft:'auto' }}>{fmtDate(a.date_planifiee)}</span>
                      {a.date_cloture && <span style={{ fontSize:9, color:'#334155' }}>→ {fmtDate(a.date_cloture)}</span>}
                    </div>
                    <div style={{ padding:'14px 18px', display:'flex', alignItems:'center', gap:16 }}>
                      <div style={{ width:44, height:44, borderRadius:14, background:`${c2}18`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                        <span style={{ fontSize:15, fontWeight:900, fontFamily:'monospace', color:c2 }}>{a.score}%</span>
                      </div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontSize:13, fontWeight:800, color:'#f1f5f9', marginBottom:4 }}>{a.equipement_name||a.zone_name}</div>
                        <div style={{ display:'flex', flexWrap:'wrap', gap:10 }}>
                          <span style={{ fontSize:9, padding:'2px 8px', background:`${N.blue}15`, color:N.blue, borderRadius:6, fontWeight:700 }}>{a.type_audit}</span>
                          <span style={{ fontSize:10, color:'#64748b' }}>👤 {a.auditeur_name}</span>
                          <span style={{ fontSize:10, color:'#64748b' }}>📍 {a.zone_name}</span>
                          {a.nb_nc>0 && <span style={{ fontSize:10, color:N.rose, fontWeight:700 }}>⚠ {a.nb_nc} NC</span>}
                          {a.nb_actions>0 && <span style={{ fontSize:10, color:N.amber }}>🚩 {a.nb_actions} actions</span>}
                        </div>
                      </div>
                      <div style={{ flexShrink:0 }}>
                        {hasR ? (
                          <button onClick={()=>setSelectedAudit(a.id)}
                            style={{ display:'flex', alignItems:'center', gap:7, padding:'8px 14px', borderRadius:11, background:`${N.green}18`, border:`1px solid ${N.green}30`, color:N.green, fontSize:11, fontWeight:700, cursor:'pointer' }}>
                            <Eye className="w-3.5 h-3.5" /> Rapport complet
                          </button>
                        ) : (
                          <button onClick={()=>handleGenerate(a.id)} disabled={generating===a.id}
                            style={{ display:'flex', alignItems:'center', gap:7, padding:'8px 14px', borderRadius:11, background:`${N.violet}18`, border:`1px solid ${N.violet}30`, color:N.violet, fontSize:11, fontWeight:700, cursor:'pointer' }}>
                            {generating===a.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                            {generating===a.id?'Génération...':'Générer rapport'}
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              }) : (
                <div style={{ textAlign:'center', padding:64, color:'#475569' }}>
                  <ClipboardList style={{ width:48, height:48, margin:'0 auto 12px', color:'#334155' }} />
                  <p style={{ fontWeight:700, fontSize:14 }}>Aucun audit</p>
                  <p style={{ fontSize:12, marginTop:4 }}>Les audits apparaissent ici une fois démarrés</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
