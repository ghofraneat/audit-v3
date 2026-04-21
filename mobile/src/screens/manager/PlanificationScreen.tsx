// src/screens/manager/PlanificationScreen.tsx
import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert, Modal, TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { TOKENS } from '../../theme/tokens';
import { useAppColors } from '../../theme/useAppColors';
import api from '../../api';

interface Planif {
  id: number; date: number; dateStr: string; typeAudit: string; statut: string;
  checklistName: string; zone: string; equipement: string; auditeur: string;
  auditeurId: number; auditId: number | null; auditStatut: string | null;
  score: number | null; hasConflict: boolean;
}
interface OverdueAudit {
  id: number; dateStr: string; typeAudit: string; checklistName: string;
  zone: string; auditeur: string; auditeurId: number; auditId: number | null;
  auditStatut: string | null; joursRetard: number;
}
interface Auditeur { id: number; name: string; role: string; }
interface Zone { id: number; name: string; }
interface Checklist { id: number; name: string; type_audit: string; version: number; }
interface CalData {
  planifications: Planif[]; auditeurs: Auditeur[]; assignables: Auditeur[];
  zones: Zone[]; checklists: Checklist[];
}

const MONTHS_FR = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
const DAYS_FR   = ['L','M','M','J','V','S','D'];
const TYPES_AUDIT = ['TECHNIQUE','SECURITE','INTERNE','EXTERNE','CERTIFICAT','SOCIAL'];
const TYPE_COLORS: Record<string, { bg: string; text: string }> = {
  TECHNIQUE: { bg:'rgba(59,130,246,0.15)', text:'#60a5fa' },
  SECURITE:  { bg:'rgba(244,63,94,0.15)',  text:'#fb7185' },
  INTERNE:   { bg:'rgba(245,158,11,0.15)', text:'#fbbf24' },
  EXTERNE:   { bg:'rgba(168,85,247,0.15)', text:'#c084fc' },
  CERTIFICAT:{ bg:'rgba(16,185,129,0.15)', text:'#34d399' },
  SOCIAL:    { bg:'rgba(236,72,153,0.15)', text:'#f472b6' },
};

function getDaysInMonth(y: number, m: number) { return new Date(y, m, 0).getDate(); }
function getStartDay(y: number, m: number) { const d = new Date(y, m-1, 1).getDay(); return d===0?6:d-1; }
function isPast(ds: string) { const t=new Date(); t.setHours(0,0,0,0); return new Date(ds+'T00:00:00')<t; }
function formatDate(ds: string) { const d=new Date(ds+'T00:00:00'); return `${d.getDate()} ${MONTHS_FR[d.getMonth()].slice(0,3)} ${d.getFullYear()}`; }

const TypeBadge: React.FC<{type:string}> = ({type}) => {
  const col = TYPE_COLORS[type]??{bg:'rgba(100,116,139,0.15)',text:'#94a3b8'};
  return <View style={{backgroundColor:col.bg,paddingHorizontal:6,paddingVertical:2,borderRadius:5}}><Text style={{fontSize:8,fontWeight:'900',color:col.text}}>{type}</Text></View>;
};

// ── Modal Nouvelle Mission ─────────────────────────────────────
const ModalNouvelleMission: React.FC<{
  auditeurs:Auditeur[]; zones:Zone[]; checklists:Checklist[];
  defaultDate?:string; onClose:()=>void; onCreated:()=>void;
}> = ({auditeurs,zones,checklists,defaultDate,onClose,onCreated}) => {
  const [auditeurId,    setAuditeurId]    = useState('');
  const [typeAudit,     setTypeAudit]     = useState('TECHNIQUE');
  const [datePlanifiee, setDatePlanifiee] = useState(defaultDate??'');
  const [zoneId,        setZoneId]        = useState('');
  const [checklistId,   setChecklistId]   = useState('');
  const [checklistMode, setChecklistMode] = useState<'existante'|'manuelle'>('existante');
  const [nomChecklist,  setNomChecklist]  = useState('');
  const [saving,        setSaving]        = useState(false);
  const [error,         setError]         = useState('');

  const handleSubmit = async () => {
    setError('');
    if (!auditeurId)    { setError('Sélectionnez un auditeur.'); return; }
    if (!datePlanifiee) { setError('Sélectionnez une date.'); return; }
    if (isPast(datePlanifiee)) { setError('La date est déjà passée.'); return; }
    if (checklistMode==='existante' && !checklistId) { setError('Sélectionnez une checklist.'); return; }
    if (checklistMode==='manuelle' && !nomChecklist.trim()) { setError('Donnez un nom à la checklist.'); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('auditeur_id', auditeurId);
      fd.append('type_audit', typeAudit);
      fd.append('date_planifiee', datePlanifiee);
      fd.append('passing_threshold', '70');
      if (zoneId) fd.append('zone_id', zoneId);
      if (checklistMode==='existante') {
        fd.append('checklist_id', checklistId);
      } else {
        fd.append('checklist_name', nomChecklist.trim());
        fd.append('criteres_manuels', JSON.stringify([
          {ordre:1,libelle:'Vérification générale',categorie:'Général',coefficient:1,criticite:'MOYENNE'}
        ]));
      }
      await api.post('/planification', fd, {headers:{'Content-Type':'multipart/form-data'}});
      onCreated(); onClose();
    } catch (e:any) { setError(e.response?.data?.message||'Erreur lors de la création.'); }
    finally { setSaving(false); }
  };

  const Chip: React.FC<{label:string;selected:boolean;onPress:()=>void}> = ({label,selected,onPress}) => (
    <TouchableOpacity onPress={onPress} style={{paddingHorizontal:12,paddingVertical:8,borderRadius:10,marginRight:8,marginBottom:8,
      backgroundColor:selected?TOKENS.COLORS.PRIMARY+'20':'rgba(255,255,255,0.04)',
      borderWidth:1,borderColor:selected?TOKENS.COLORS.PRIMARY:'rgba(255,255,255,0.08)'}}>
      <Text style={{fontSize:12,fontWeight:'600',color:selected?TOKENS.COLORS.PRIMARY:'#94a3b8'}}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <View style={{flex:1,backgroundColor:'rgba(0,0,0,0.75)',justifyContent:'flex-end'}}>
        <View style={{backgroundColor:'#0e1420',borderTopLeftRadius:28,borderTopRightRadius:28,maxHeight:'92%'}}>
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:20,borderBottomWidth:1,borderBottomColor:'rgba(255,255,255,0.06)'}}>
            <View>
              <Text style={{fontSize:18,fontWeight:'800',color:'#f1f5f9'}}>Nouvelle Mission</Text>
              <Text style={{fontSize:11,color:'#6b7280',marginTop:2}}>Planifier un audit</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{padding:8,backgroundColor:'rgba(255,255,255,0.06)',borderRadius:10}}>
              <Ionicons name="close" size={18} color="#6b7280" />
            </TouchableOpacity>
          </View>

          <ScrollView style={{padding:20}} showsVerticalScrollIndicator={false}>
            <Text style={s.label}>Auditeur / Manager *</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom:16}}>
              <View style={{flexDirection:'row',flexWrap:'wrap'}}>
                {auditeurs.map(a => <Chip key={a.id} label={`${a.role==='MANAGER'?'👔':'🔍'} ${a.name}`}
                  selected={auditeurId===String(a.id)} onPress={()=>setAuditeurId(String(a.id))} />)}
              </View>
            </ScrollView>

            <Text style={s.label}>Date planifiée *</Text>
            <TextInput value={datePlanifiee} onChangeText={setDatePlanifiee}
              placeholder="YYYY-MM-DD (ex: 2026-04-25)" placeholderTextColor="#3d5068" style={s.input} />
            {datePlanifiee && isPast(datePlanifiee) && (
              <Text style={{fontSize:10,color:'#f87171',marginTop:-10,marginBottom:12}}>⚠ Date déjà passée.</Text>
            )}

            <Text style={s.label}>Type d'audit</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom:16}}>
              <View style={{flexDirection:'row'}}>
                {TYPES_AUDIT.map(t => <Chip key={t} label={t} selected={typeAudit===t} onPress={()=>setTypeAudit(t)} />)}
              </View>
            </ScrollView>

            {zones.length > 0 && (
              <>
                <Text style={s.label}>Zone (optionnel)</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom:16}}>
                  <View style={{flexDirection:'row'}}>
                    <Chip label="Toutes" selected={zoneId===''} onPress={()=>setZoneId('')} />
                    {zones.map(z => <Chip key={z.id} label={z.name} selected={zoneId===String(z.id)} onPress={()=>setZoneId(String(z.id))} />)}
                  </View>
                </ScrollView>
              </>
            )}

            <Text style={s.label}>Checklist d'audit</Text>
            <View style={{flexDirection:'row',backgroundColor:'rgba(255,255,255,0.04)',borderRadius:14,padding:4,marginBottom:14}}>
              {(['existante','manuelle'] as const).map(mode => (
                <TouchableOpacity key={mode} onPress={()=>setChecklistMode(mode)}
                  style={{flex:1,paddingVertical:10,borderRadius:11,alignItems:'center',
                    backgroundColor:checklistMode===mode?'#1e293b':'transparent'}}>
                  <Text style={{fontSize:12,fontWeight:'700',color:checklistMode===mode?TOKENS.COLORS.PRIMARY:'#6b7280'}}>
                    {mode==='existante'?'Existante':'+ Manuelle'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {checklistMode==='existante' ? (
              <>
                {checklists.length===0 ? (
                  <Text style={{fontSize:12,color:'#6b7280',marginBottom:16}}>Aucune checklist disponible.</Text>
                ) : checklists.map(cl => (
                  <TouchableOpacity key={cl.id} onPress={()=>setChecklistId(String(cl.id))}
                    style={{flexDirection:'row',alignItems:'center',padding:12,borderRadius:12,marginBottom:6,
                      backgroundColor:checklistId===String(cl.id)?TOKENS.COLORS.PRIMARY+'15':'rgba(255,255,255,0.04)',
                      borderWidth:1,borderColor:checklistId===String(cl.id)?TOKENS.COLORS.PRIMARY:'rgba(255,255,255,0.07)'}}>
                    <View style={{flex:1}}>
                      <Text style={{fontSize:13,fontWeight:'600',color:'#e2e8f0'}}>{cl.name}</Text>
                      <Text style={{fontSize:10,color:'#6b7280',marginTop:2}}>v{cl.version} · {cl.type_audit}</Text>
                    </View>
                    {checklistId===String(cl.id) && <Ionicons name="checkmark-circle" size={18} color={TOKENS.COLORS.PRIMARY} />}
                  </TouchableOpacity>
                ))}
              </>
            ) : (
              <>
                <Text style={s.label}>Nom de la checklist *</Text>
                <TextInput value={nomChecklist} onChangeText={setNomChecklist}
                  placeholder="Ex: Checklist Technique L01" placeholderTextColor="#3d5068" style={s.input} />
              </>
            )}

            {error ? (
              <View style={{flexDirection:'row',alignItems:'center',gap:8,padding:12,
                backgroundColor:'rgba(248,113,113,0.08)',borderRadius:12,marginBottom:12,
                borderWidth:1,borderColor:'rgba(248,113,113,0.2)'}}>
                <Ionicons name="alert-circle" size={14} color="#f87171" />
                <Text style={{fontSize:12,color:'#f87171',flex:1}}>{error}</Text>
              </View>
            ):null}
            <View style={{height:20}} />
          </ScrollView>

          <View style={{flexDirection:'row',gap:10,padding:20,borderTopWidth:1,borderTopColor:'rgba(255,255,255,0.06)'}}>
            <TouchableOpacity onPress={onClose}
              style={{flex:1,padding:14,borderRadius:14,borderWidth:1,borderColor:'rgba(255,255,255,0.1)',alignItems:'center'}}>
              <Text style={{fontSize:14,fontWeight:'600',color:'#6b7280'}}>Annuler</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSubmit} disabled={saving}
              style={{flex:2,padding:14,borderRadius:14,backgroundColor:TOKENS.COLORS.PRIMARY,
                alignItems:'center',justifyContent:'center',opacity:saving?0.7:1}}>
              {saving ? <ActivityIndicator color="#fff" size="small" /> :
                <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
                  <Ionicons name="add" size={18} color="#fff" />
                  <Text style={{fontSize:14,fontWeight:'700',color:'#fff'}}>Planifier</Text>
                </View>}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// ── Modal Gérer Overdue ────────────────────────────────────────
const ModalGererOverdue: React.FC<{
  audit:OverdueAudit; auditeurs:Auditeur[]; onClose:()=>void; onDone:()=>void;
}> = ({audit,auditeurs,onClose,onDone}) => {
  const [action,setAction]         = useState<'reassign'|'reschedule'|'delete'|null>(null);
  const [auditeurId,setAuditeurId] = useState('');
  const [newDate,setNewDate]       = useState('');
  const [saving,setSaving]         = useState(false);
  const [confirm,setConfirm]       = useState(false);

  const handleSubmit = async () => {
    if (!action) return;
    setSaving(true);
    try {
      if (action==='delete') {
        if (!confirm) { Alert.alert('Confirmation requise'); setSaving(false); return; }
        await api.delete(`/planification/${audit.id}`);
      } else if (action==='reassign') {
        if (!auditeurId) { Alert.alert('Sélectionnez un auditeur'); setSaving(false); return; }
        await api.patch(`/planification/${audit.id}/reassign`, {auditeur_id:parseInt(auditeurId),...(newDate&&{new_date:newDate})});
      } else if (action==='reschedule') {
        if (!newDate) { Alert.alert('Sélectionnez une date'); setSaving(false); return; }
        await api.patch(`/planification/${audit.id}/reschedule`, {new_date:newDate});
      }
      onDone(); onClose();
    } catch (e:any) { Alert.alert('Erreur', e.response?.data?.message||'Erreur'); }
    finally { setSaving(false); }
  };

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <View style={{flex:1,backgroundColor:'rgba(0,0,0,0.7)',justifyContent:'flex-end'}}>
        <View style={{backgroundColor:'#0e1420',borderTopLeftRadius:28,borderTopRightRadius:28,padding:24,maxHeight:'80%'}}>
          <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-start',marginBottom:20}}>
            <View style={{flex:1}}>
              <View style={{flexDirection:'row',alignItems:'center',gap:8,marginBottom:4}}>
                <Ionicons name="warning" size={16} color="#f87171" />
                <Text style={{fontSize:14,fontWeight:'800',color:'#f1f5f9'}}>Audit en retard — {audit.joursRetard}j</Text>
              </View>
              <Text style={{fontSize:11,color:'#6b7280'}}>{formatDate(audit.dateStr)} · {audit.checklistName}</Text>
              <View style={{flexDirection:'row',gap:10,marginTop:6}}>
                <Text style={{fontSize:10,color:'#6b7280'}}>👤 {audit.auditeur}</Text>
                <TypeBadge type={audit.typeAudit} />
              </View>
            </View>
            <TouchableOpacity onPress={onClose}><Ionicons name="close" size={20} color="#6b7280" /></TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            {([
              {id:'reassign'  as const,icon:'person-outline'  ,label:'Réaffecter',sub:"Changer l'auditeur"  ,color:'#38bdf8'},
              {id:'reschedule'as const,icon:'calendar-outline',label:'Reporter'   ,sub:'Changer la date'     ,color:'#f59e0b'},
              {id:'delete'    as const,icon:'trash-outline'   ,label:'Supprimer'  ,sub:'Annuler définitivement',color:'#f87171'},
            ]).map(btn => (
              <TouchableOpacity key={btn.id} onPress={()=>setAction(btn.id)}
                style={{flexDirection:'row',alignItems:'center',gap:12,padding:14,borderRadius:16,borderWidth:2,marginBottom:8,
                  borderColor:action===btn.id?btn.color:'rgba(255,255,255,0.08)',
                  backgroundColor:action===btn.id?btn.color+'15':'rgba(255,255,255,0.03)'}}>
                <View style={{width:36,height:36,borderRadius:10,backgroundColor:btn.color+'20',alignItems:'center',justifyContent:'center'}}>
                  <Ionicons name={btn.icon as any} size={18} color={btn.color} />
                </View>
                <View style={{flex:1}}>
                  <Text style={{fontSize:13,fontWeight:'700',color:'#f1f5f9'}}>{btn.label}</Text>
                  <Text style={{fontSize:10,color:'#6b7280'}}>{btn.sub}</Text>
                </View>
              </TouchableOpacity>
            ))}
            {action==='reassign' && (
              <View style={{marginTop:8,padding:14,backgroundColor:'rgba(56,189,248,0.06)',borderRadius:14}}>
                <Text style={s.label}>Nouvel auditeur</Text>
                {auditeurs.filter(a=>a.id!==audit.auditeurId).map(a => (
                  <TouchableOpacity key={a.id} onPress={()=>setAuditeurId(String(a.id))}
                    style={{flexDirection:'row',alignItems:'center',gap:10,padding:10,borderRadius:10,marginBottom:4,
                      backgroundColor:auditeurId===String(a.id)?'rgba(56,189,248,0.15)':'rgba(255,255,255,0.04)',
                      borderWidth:1,borderColor:auditeurId===String(a.id)?'rgba(56,189,248,0.4)':'rgba(255,255,255,0.06)'}}>
                    <Text style={{fontSize:13,color:'#e2e8f0'}}>{a.name}</Text>
                    {auditeurId===String(a.id) && <Ionicons name="checkmark-circle" size={16} color="#38bdf8" style={{marginLeft:'auto'}} />}
                  </TouchableOpacity>
                ))}
                <Text style={[s.label,{marginTop:10}]}>Nouvelle date (optionnel)</Text>
                <TextInput value={newDate} onChangeText={setNewDate} placeholder="YYYY-MM-DD" placeholderTextColor="#3d5068" style={s.input} />
              </View>
            )}
            {action==='reschedule' && (
              <View style={{marginTop:8,padding:14,backgroundColor:'rgba(245,158,11,0.06)',borderRadius:14}}>
                <Text style={s.label}>Nouvelle date *</Text>
                <TextInput value={newDate} onChangeText={setNewDate} placeholder="YYYY-MM-DD" placeholderTextColor="#3d5068" style={s.input} />
              </View>
            )}
            {action==='delete' && (
              <TouchableOpacity onPress={()=>setConfirm(v=>!v)}
                style={{flexDirection:'row',alignItems:'center',gap:10,marginTop:8,padding:14,
                  backgroundColor:'rgba(248,113,113,0.06)',borderRadius:14,borderWidth:1,borderColor:'rgba(248,113,113,0.2)'}}>
                <View style={{width:18,height:18,borderRadius:4,borderWidth:2,
                  borderColor:confirm?'#f87171':'rgba(255,255,255,0.2)',backgroundColor:confirm?'#f87171':'transparent',
                  alignItems:'center',justifyContent:'center'}}>
                  {confirm && <Ionicons name="checkmark" size={11} color="#fff" />}
                </View>
                <Text style={{fontSize:12,fontWeight:'700',color:'#f87171',flex:1}}>Je confirme la suppression</Text>
              </TouchableOpacity>
            )}
            <View style={{height:20}} />
          </ScrollView>
          <View style={{flexDirection:'row',gap:10,paddingTop:16,borderTopWidth:1,borderTopColor:'rgba(255,255,255,0.06)'}}>
            <TouchableOpacity onPress={onClose} style={{flex:1,padding:13,borderRadius:12,borderWidth:1,borderColor:'rgba(255,255,255,0.1)',alignItems:'center'}}>
              <Text style={{fontSize:14,fontWeight:'600',color:'#6b7280'}}>Annuler</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSubmit} disabled={saving||!action}
              style={{flex:2,padding:13,borderRadius:12,alignItems:'center',justifyContent:'center',
                backgroundColor:action==='delete'?'#f87171':TOKENS.COLORS.PRIMARY,opacity:!action?0.5:1}}>
              {saving?<ActivityIndicator color="#fff" size="small"/>:
                <Text style={{fontSize:14,fontWeight:'700',color:'#fff'}}>
                  {action==='delete'?'Supprimer':action==='reassign'?'Réaffecter':action==='reschedule'?'Reporter':'Valider'}
                </Text>}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// ══════════════════════════════════════════════════════════════
export default function PlanificationScreen() {
  const c   = useAppColors();
  const now = useMemo(()=>new Date(),[]);
  const [year,setYear]           = useState(now.getFullYear());
  const [month,setMonth]         = useState(now.getMonth()+1);
  const [calData,setCalData]     = useState<CalData|null>(null);
  const [overdue,setOverdue]     = useState<OverdueAudit[]>([]);
  const [loading,setLoading]     = useState(true);
  const [selDay,setSelDay]       = useState<number|null>(now.getDate());
  const [selAudit,setSelAudit]   = useState<OverdueAudit|null>(null);
  const [showOver,setShowOver]   = useState(false);
  const [showCreate,setShowCreate] = useState(false);
  const [createDate,setCreateDate] = useState('');

  const fetchData = useCallback(async()=>{
    setLoading(true);
    try {
      const [calRes,overdueRes] = await Promise.all([
        api.get('/planification',{params:{year,month}}),
        api.get('/planification/overdue').catch(()=>({data:{overdueAudits:[]}})),
      ]);
      setCalData(calRes.data);
      setOverdue(overdueRes.data?.overdueAudits??[]);
    } catch(e){console.error(e);}
    finally{setLoading(false);}
  },[year,month]);

  useEffect(()=>{fetchData();},[fetchData]);

  const prevMonth = ()=>{ if(month===1){setYear(y=>y-1);setMonth(12);}else setMonth(m=>m-1); setSelDay(null); };
  const nextMonth = ()=>{ if(month===12){setYear(y=>y+1);setMonth(1);}else setMonth(m=>m+1); setSelDay(null); };

  const planifs     = calData?.planifications??[];
  const assignables = calData?.assignables??calData?.auditeurs??[];
  const zones       = calData?.zones??[];
  const checklists  = calData?.checklists??[];
  const daysInMonth = getDaysInMonth(year,month);
  const startDay    = getStartDay(year,month);
  const selPlanifs  = planifs.filter(p=>p.date===selDay);
  const dayStr      = (d:number)=>`${year}-${String(month).padStart(2,'0')}-${String(d).padStart(2,'0')}`;

  const workload = useMemo(()=>assignables.map(a=>({...a,count:planifs.filter(p=>p.auditeurId===a.id).length})),[assignables,planifs]);

  const openCreate = (day?:number)=>{
    if(day){const ds=dayStr(day);if(isPast(ds))return;setCreateDate(ds);}
    else setCreateDate('');
    setShowCreate(true);
  };

  return (
    <MainBackground>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{flex:1}}>
            <Text style={[styles.h1,{color:c.text}]}>Planification <Text style={{color:TOKENS.COLORS.PRIMARY}}>Missions</Text></Text>
            <Text style={[styles.sub,{color:c.textMuted}]}>Gérez l'agenda de vos auditeurs.</Text>
          </View>
          <TouchableOpacity onPress={()=>openCreate()} style={styles.newBtn}>
            <Ionicons name="add" size={16} color="#fff" />
            <Text style={styles.newBtnTxt}>Nouvelle</Text>
          </TouchableOpacity>
        </View>

        {/* Calendrier */}
        <GlassCard style={styles.calCard}>
          <View style={styles.calHeader}>
            <TouchableOpacity onPress={prevMonth} style={styles.navBtn}><Ionicons name="chevron-back" size={18} color={c.text} /></TouchableOpacity>
            <Text style={[styles.monthTitle,{color:c.text}]}>{MONTHS_FR[month-1]} {year}</Text>
            <TouchableOpacity onPress={nextMonth} style={styles.navBtn}><Ionicons name="chevron-forward" size={18} color={c.text} /></TouchableOpacity>
          </View>
          <View style={styles.daysRow}>{DAYS_FR.map((d,i)=><Text key={i} style={styles.dayName}>{d}</Text>)}</View>
          <View style={styles.grid}>
            {Array.from({length:startDay}).map((_,i)=><View key={`e-${i}`} style={styles.cell}/>)}
            {Array.from({length:daysInMonth}).map((_,i)=>{
              const day=i+1;
              const dp=planifs.filter(p=>p.date===day);
              const isSel=selDay===day;
              const isToday=day===now.getDate()&&month===now.getMonth()+1&&year===now.getFullYear();
              const hasConflict=dp.some(p=>p.hasConflict);
              const isPastDay=isPast(dayStr(day));
              return (
                <TouchableOpacity key={day} onPress={()=>setSelDay(day)} onLongPress={()=>openCreate(day)}
                  style={[styles.cell,isSel&&styles.cellSel,hasConflict&&styles.cellConflict]}>
                  <View style={[styles.dayNum,isToday&&styles.dayToday,isSel&&!isToday&&styles.daySelNum]}>
                    <Text style={[styles.dayTxt,isToday&&{color:'#fff'},isSel&&!isToday&&{color:TOKENS.COLORS.PRIMARY},isPastDay&&!isSel&&!isToday&&{color:'#3d5068'}]}>{day}</Text>
                  </View>
                  {dp.length>0&&<View style={[styles.dot,{backgroundColor:hasConflict?'#f87171':TOKENS.COLORS.PRIMARY}]}/>}
                  {dp.length>1&&<Text style={styles.dotCount}>+{dp.length}</Text>}
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={{fontSize:10,color:'#3d5068',textAlign:'center',marginTop:10}}>💡 Appui long sur un jour pour créer</Text>
        </GlassCard>

        {/* Détails du jour */}
        {selDay && (
          <View style={styles.section}>
            <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:10}}>
              <Text style={[styles.sectionTitle,{color:c.text}]}>{selDay} {MONTHS_FR[month-1].slice(0,3)}</Text>
              {!isPast(dayStr(selDay)) && (
                <TouchableOpacity onPress={()=>openCreate(selDay)}
                  style={{flexDirection:'row',alignItems:'center',gap:4,paddingHorizontal:10,paddingVertical:6,backgroundColor:TOKENS.COLORS.PRIMARY+'20',borderRadius:10}}>
                  <Ionicons name="add" size={12} color={TOKENS.COLORS.PRIMARY}/>
                  <Text style={{fontSize:11,fontWeight:'700',color:TOKENS.COLORS.PRIMARY}}>Planifier</Text>
                </TouchableOpacity>
              )}
            </View>
            {selPlanifs.length===0 ? (
              <GlassCard style={styles.emptyCard}>
                <Ionicons name="calendar-outline" size={28} color="#3d5068"/>
                <Text style={{color:'#3d5068',fontSize:13,marginTop:8}}>Aucune mission ce jour.</Text>
              </GlassCard>
            ) : selPlanifs.map(p=>(
              <GlassCard key={p.id} style={styles.planifCard}>
                <View style={styles.planifRow}>
                  <View style={[styles.planifDot,{backgroundColor:p.hasConflict?'#f87171':TOKENS.COLORS.PRIMARY}]}/>
                  <Text style={[styles.planifName,{color:c.text}]} numberOfLines={1}>{p.checklistName}</Text>
                  <TypeBadge type={p.typeAudit}/>
                </View>
                <View style={styles.planifMeta}>
                  <Text style={styles.planifMetaTxt}>📍 {p.zone||'—'}</Text>
                  <Text style={styles.planifMetaTxt}>👤 {p.auditeur}</Text>
                  {p.score!==null&&<Text style={[styles.planifMetaTxt,{color:p.score>=70?'#4ade80':'#f87171',fontWeight:'700'}]}>Score: {p.score}%</Text>}
                </View>
                {p.hasConflict&&<View style={styles.conflictBadge}><Ionicons name="alert-circle" size={12} color="#f87171"/><Text style={styles.conflictTxt}>Conflit détecté.</Text></View>}
              </GlassCard>
            ))}
          </View>
        )}

        {/* Charge de travail */}
        {workload.length>0&&(
          <View style={[styles.workloadCard,{backgroundColor:'#0f172a'}]}>
            <Text style={styles.workloadTitle}>Charge de travail</Text>
            <Text style={styles.workloadSub}>AUDITS PLANIFIÉS CE MOIS</Text>
            {workload.map(a=>(
              <View key={a.id} style={styles.workloadRow}>
                <View style={styles.workloadDot}/>
                <Text style={styles.workloadName}>{a.name}</Text>
                <View style={{marginLeft:'auto',flexDirection:'row',alignItems:'center',gap:6}}>
                  {a.count>0&&<View style={styles.countBadge}><Text style={styles.countBadgeTxt}>{a.count}</Text></View>}
                  <Text style={styles.roleIcon}>{a.role==='MANAGER'?'👔':'🔍'}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Audits en retard */}
        {overdue.length>0&&(
          <View style={styles.section}>
            <TouchableOpacity onPress={()=>setShowOver(v=>!v)} style={styles.overdueHeader}>
              <View style={styles.overdueLeft}>
                <View style={styles.overdueIconWrap}><Ionicons name="warning" size={16} color="#f87171"/></View>
                <View style={{flex:1}}>
                  <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
                    <Text style={styles.overdueTitle}>Audits en retard</Text>
                    <View style={styles.overdueBadge}><Text style={styles.overdueBadgeTxt}>{overdue.length}</Text></View>
                  </View>
                  <Text style={styles.overdueSub}>Missions non accomplies</Text>
                </View>
              </View>
              <Ionicons name={showOver?'chevron-up':'chevron-down'} size={16} color="#6b7280"/>
            </TouchableOpacity>
            {showOver&&overdue.map(audit=>(
              <GlassCard key={audit.id} style={[styles.overdueCard,{borderColor:'rgba(248,113,113,0.2)'}]}>
                <View style={{flexDirection:'row',alignItems:'flex-start',gap:12}}>
                  <View style={{flex:1}}>
                    <View style={{flexDirection:'row',alignItems:'center',gap:8,marginBottom:6}}>
                      <View style={[styles.retardBadge,{backgroundColor:audit.joursRetard>=14?'rgba(248,113,113,0.2)':audit.joursRetard>=7?'rgba(249,115,22,0.2)':'rgba(245,158,11,0.2)'}]}>
                        <Text style={[styles.retardTxt,{color:audit.joursRetard>=14?'#f87171':audit.joursRetard>=7?'#fb923c':'#f59e0b'}]}>{audit.joursRetard}j de retard</Text>
                      </View>
                      <TypeBadge type={audit.typeAudit}/>
                    </View>
                    <Text style={{fontSize:13,fontWeight:'700',color:'#e2e8f0',marginBottom:3}} numberOfLines={1}>{audit.checklistName}</Text>
                    <Text style={{fontSize:11,color:'#6b7280',marginBottom:4}}>{formatDate(audit.dateStr)}</Text>
                    <View style={{flexDirection:'row',gap:12}}>
                      <Text style={{fontSize:10,color:'#6b7280'}}>👤 {audit.auditeur}</Text>
                      {audit.zone&&<Text style={{fontSize:10,color:'#6b7280'}}>📍 {audit.zone}</Text>}
                    </View>
                  </View>
                  <TouchableOpacity onPress={()=>setSelAudit(audit)} style={styles.gererBtn}>
                    <Ionicons name="refresh" size={13} color={TOKENS.COLORS.PRIMARY}/>
                    <Text style={styles.gererTxt}>Gérer</Text>
                  </TouchableOpacity>
                </View>
              </GlassCard>
            ))}
          </View>
        )}

        {loading&&<View style={{alignItems:'center',padding:20}}><ActivityIndicator color={TOKENS.COLORS.PRIMARY}/></View>}
        <View style={{height:80}}/>
      </ScrollView>

      {showCreate&&<ModalNouvelleMission auditeurs={assignables} zones={zones} checklists={checklists}
        defaultDate={createDate} onClose={()=>setShowCreate(false)} onCreated={fetchData}/>}
      {selAudit&&<ModalGererOverdue audit={selAudit} auditeurs={assignables}
        onClose={()=>setSelAudit(null)} onDone={fetchData}/>}
    </MainBackground>
  );
}

const s = StyleSheet.create({
  label:{fontSize:10,fontWeight:'700',color:'#6b7280',textTransform:'uppercase',letterSpacing:0.8,marginBottom:8},
  input:{backgroundColor:'rgba(255,255,255,0.05)',borderWidth:1,borderColor:'rgba(255,255,255,0.08)',borderRadius:12,padding:12,fontSize:13,color:'#e2e8f0',marginBottom:16},
});

const styles = StyleSheet.create({
  scroll:{padding:20,paddingBottom:40},
  header:{flexDirection:'row',alignItems:'flex-start',justifyContent:'space-between',marginBottom:20,paddingTop:8},
  h1:{fontSize:20,fontWeight:'800',letterSpacing:-0.4,marginBottom:3},
  sub:{fontSize:12},
  newBtn:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:14,paddingVertical:10,backgroundColor:TOKENS.COLORS.PRIMARY,borderRadius:14,elevation:4},
  newBtnTxt:{fontSize:12,fontWeight:'700',color:'#fff'},
  calCard:{padding:16,marginBottom:20},
  calHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:14},
  navBtn:{padding:6},
  monthTitle:{fontSize:16,fontWeight:'800'},
  daysRow:{flexDirection:'row',marginBottom:8},
  dayName:{flex:1,textAlign:'center',fontSize:10,fontWeight:'700',color:'#4b5775'},
  grid:{flexDirection:'row',flexWrap:'wrap'},
  cell:{width:'14.28%',aspectRatio:1,alignItems:'center',justifyContent:'center',padding:2},
  cellSel:{backgroundColor:'rgba(0,200,83,0.08)',borderRadius:10},
  cellConflict:{backgroundColor:'rgba(248,113,113,0.05)',borderRadius:10},
  dayNum:{width:26,height:26,borderRadius:13,alignItems:'center',justifyContent:'center'},
  dayToday:{backgroundColor:TOKENS.COLORS.PRIMARY},
  daySelNum:{borderWidth:1.5,borderColor:TOKENS.COLORS.PRIMARY},
  dayTxt:{fontSize:12,fontWeight:'600',color:'#9ca3af'},
  dot:{width:4,height:4,borderRadius:2,marginTop:2},
  dotCount:{fontSize:7,color:'#6b7280',fontWeight:'700'},
  section:{marginBottom:20},
  sectionTitle:{fontSize:14,fontWeight:'800'},
  emptyCard:{alignItems:'center',padding:24},
  planifCard:{marginBottom:8,padding:14},
  planifRow:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:8},
  planifDot:{width:7,height:7,borderRadius:4},
  planifName:{flex:1,fontSize:13,fontWeight:'700'},
  planifMeta:{flexDirection:'row',gap:12,flexWrap:'wrap'},
  planifMetaTxt:{fontSize:11,color:'#6b7280'},
  conflictBadge:{flexDirection:'row',alignItems:'center',gap:6,marginTop:8,padding:8,backgroundColor:'rgba(248,113,113,0.08)',borderRadius:8},
  conflictTxt:{fontSize:10,color:'#f87171',fontWeight:'600'},
  workloadCard:{borderRadius:20,padding:18,marginBottom:20},
  workloadTitle:{fontSize:12,fontWeight:'700',color:'rgba(255,255,255,0.5)',textTransform:'uppercase',letterSpacing:0.8,marginBottom:6},
  workloadSub:{fontSize:9,fontWeight:'700',color:'rgba(255,255,255,0.3)',textTransform:'uppercase',letterSpacing:0.8,marginBottom:12},
  workloadRow:{flexDirection:'row',alignItems:'center',marginBottom:10},
  workloadDot:{width:6,height:6,borderRadius:3,backgroundColor:TOKENS.COLORS.PRIMARY,marginRight:8},
  workloadName:{fontSize:13,fontWeight:'600',color:'#e2e8f0'},
  countBadge:{backgroundColor:'rgba(0,200,83,0.2)',paddingHorizontal:6,paddingVertical:2,borderRadius:8},
  countBadgeTxt:{fontSize:10,color:TOKENS.COLORS.PRIMARY,fontWeight:'800'},
  roleIcon:{fontSize:12},
  overdueHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:14,backgroundColor:'rgba(248,113,113,0.05)',borderRadius:16,borderWidth:1,borderColor:'rgba(248,113,113,0.15)',marginBottom:10},
  overdueLeft:{flexDirection:'row',alignItems:'flex-start',gap:12,flex:1},
  overdueIconWrap:{width:32,height:32,borderRadius:10,backgroundColor:'rgba(248,113,113,0.1)',alignItems:'center',justifyContent:'center'},
  overdueTitle:{fontSize:14,fontWeight:'800',color:'#f1f5f9'},
  overdueSub:{fontSize:10,color:'#6b7280',marginTop:2},
  overdueBadge:{backgroundColor:'#f87171',borderRadius:10,paddingHorizontal:6,paddingVertical:2},
  overdueBadgeTxt:{fontSize:9,color:'#fff',fontWeight:'800'},
  overdueCard:{marginBottom:8,padding:14,borderWidth:1},
  retardBadge:{paddingHorizontal:8,paddingVertical:3,borderRadius:8},
  retardTxt:{fontSize:10,fontWeight:'800'},
  gererBtn:{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:12,paddingVertical:8,backgroundColor:TOKENS.COLORS.PRIMARY+'08',borderRadius:10,borderWidth:1,borderColor:TOKENS.COLORS.PRIMARY+'20'},
  gererTxt:{fontSize:11,fontWeight:'700',color:TOKENS.COLORS.PRIMARY},
});