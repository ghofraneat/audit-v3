// src/screens/manager/MissionsScreen.tsx
import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList,
  TextInput, Modal, ScrollView, ActivityIndicator, Alert,
  RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppColors } from '../../theme/useAppColors';
import { TOKENS } from '../../theme/tokens';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import api from '../../api';

// ── Types ──────────────────────────────────────────────────────
interface SshInfo { ip: string; user?: string; password?: string; }
interface Mission {
  id: number; missionId: string; title: string;
  typeAudit: string; date: string; zone: string;
  equipement: string; ligne?: string;
  auditeur: string; auditeurId?: number; manager: string; managerId?: number;
  notes?: string; auditId?: number | null;
  statut: string; score: number | null; passingThreshold: number;
  sshHost?: string; sshUser?: string; equipementId?: number;
  nbCriteres?: number; checklistId?: number;
}

interface Action {
  id: number; description: string; type: string; statut: string;
  dateLimite: string | null; responsable: string; responsableId: number | null;
  critereRef: string | null; commentaire: string | null;
  overdue?: boolean; auditZone?: string; isIgnored?: boolean;
}

interface FilterOptions { zones: string[]; types: string[]; statuts?: string[]; }

// ── Helpers ────────────────────────────────────────────────────
function normalizeStatut(s: string): string {
  if (!s) return 'Planifié';
  const map: Record<string, string> = {
    EN_COURS: 'En cours', PLANIFIE: 'Planifié', PLANIFIÉ: 'Planifié',
    TERMINE: 'Terminé', TERMINÉ: 'Terminé', ALERTE: 'Alerte',
    ANNULE: 'Annulé', ANNULÉ: 'Annulé',
    'En cours': 'En cours', 'Planifié': 'Planifié', 'Terminé': 'Terminé',
    'Alerte': 'Alerte', 'Annulé': 'Annulé',
  };
  return map[s] || s;
}

function isAuditToday(dateStr: string): boolean {
  if (!dateStr) return false;
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return dateStr.slice(0, 10) === todayStr;
}

function daysUntil(dateStr: string): number {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const d = new Date(dateStr + 'T00:00:00');
  return Math.ceil((d.getTime() - today.getTime()) / 86400000);
}

const TYPE_COLORS: Record<string, { bg: string; text: string }> = {
  TECHNIQUE:  { bg: '#3b82f620', text: '#60a5fa' },
  SECURITE:   { bg: '#f43f5e20', text: '#fb7185' },
  INTERNE:    { bg: '#f59e0b20', text: '#fbbf24' },
  EXTERNE:    { bg: '#a855f720', text: '#c084fc' },
  CERTIFICAT: { bg: '#10b98120', text: '#34d399' },
};

const STATUT_CFG: Record<string, { dot: string; bg: string; text: string }> = {
  'Terminé':  { dot: '#10b981', bg: '#10b98118', text: '#10b981' },
  'En cours': { dot: TOKENS.COLORS.PRIMARY, bg: TOKENS.COLORS.PRIMARY + '18', text: TOKENS.COLORS.PRIMARY },
  'Planifié': { dot: '#f59e0b', bg: '#f59e0b18', text: '#f59e0b' },
  'Alerte':   { dot: '#f43f5e', bg: '#f43f5e18', text: '#f43f5e' },
  'Annulé':   { dot: '#64748b', bg: '#64748b18', text: '#64748b' },
};

// ══ ACTION CARD ════════════════════════════════════════════════
const ActionCard: React.FC<{ action: Action; onUpdated: () => void }> = ({ action: a, onUpdated }) => {
  const [expanded, setExpanded] = useState(a.statut !== 'CLOTUREE');
  const [commentaire, setCommentaire] = useState(a.commentaire || '');
  const [saving, setSaving] = useState(false);
  const [cloturing, setCloturing] = useState(false);

  const isClosed = (a.statut ?? '') === 'CLOTUREE';
  const isOverdue = !!a.overdue;
  const borderColor = isClosed ? '#10b981' : isOverdue ? '#f43f5e' : (a.statut ?? '') === 'EN_COURS' ? '#f59e0b' : '#38bdf8';
  const statusLabel = isClosed ? '✅ Clôturée' : isOverdue ? '⚠ En retard' : (a.statut ?? '') === 'EN_COURS' ? 'En cours' : 'Ouverte';
  const statusColor = isClosed ? '#10b981' : isOverdue ? '#f43f5e' : (a.statut ?? '') === 'EN_COURS' ? '#f59e0b' : '#38bdf8';

  const daysLeft = a.dateLimite ? daysUntil(a.dateLimite) : null;
  const deadlinePassed = daysLeft !== null && daysLeft < 0;
  const deadlineUrgent = daysLeft !== null && daysLeft >= 0 && daysLeft <= 2;

  const saveComment = async () => {
    if (!commentaire.trim()) return;
    setSaving(true);
    try { await api.patch(`/actions/${a.id}/commentaire`, { commentaire }); }
    finally { setSaving(false); }
  };

  const handleStart = async () => {
    try { await api.patch(`/actions/${a.id}/statut`, { statut: 'EN_COURS' }); onUpdated(); }
    catch { Alert.alert('Erreur', 'Impossible de démarrer'); }
  };

  const handleCloturer = async () => {
    if (!commentaire.trim()) { Alert.alert('Attention', 'Ajoutez un commentaire avant de clôturer.'); return; }
    Alert.alert('Confirmer la clôture ?', '', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Clôturer', style: 'destructive', onPress: async () => {
        setCloturing(true);
        try {
          await api.patch(`/actions/${a.id}/commentaire`, { commentaire });
          await api.patch(`/actions/${a.id}/statut`, { statut: 'CLOTUREE' });
          onUpdated();
        } catch { Alert.alert('Erreur', 'Impossible de clôturer'); }
        finally { setCloturing(false); }
      }},
    ]);
  };

  return (
    <View style={[acS.container, { borderColor }]}>
      <TouchableOpacity onPress={() => setExpanded(v => !v)}
        style={[acS.header, { backgroundColor: borderColor + '12', borderBottomColor: borderColor + '30' }]}>
        <View style={[acS.dot, { backgroundColor: borderColor }]} />
        <View style={[acS.typeBadge, { backgroundColor: a.type === 'CORRECTIVE' ? '#f43f5e18' : '#a855f718' }]}>
          <Text style={{ color: a.type === 'CORRECTIVE' ? '#f43f5e' : '#a855f7', fontSize: 7, fontWeight: '900' }}>{a.type}</Text>
        </View>
        <Text style={[acS.statusTxt, { color: statusColor }]}>{statusLabel}</Text>
        {a.auditZone && <Text style={acS.zone} numberOfLines={1}>📍 {a.auditZone}</Text>}
        <View style={{ marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {daysLeft !== null && !isClosed && (
            <View style={{ paddingHorizontal: 5, paddingVertical: 2, borderRadius: 6,
              backgroundColor: deadlinePassed ? '#f43f5e18' : deadlineUrgent ? '#f59e0b18' : '#ffffff10' }}>
              <Text style={{ fontSize: 8, fontWeight: '900',
                color: deadlinePassed ? '#f43f5e' : deadlineUrgent ? '#f59e0b' : '#64748b' }}>
                {deadlinePassed ? `J+${Math.abs(daysLeft)}` : daysLeft === 0 ? "Auj." : `J-${daysLeft}`}
              </Text>
            </View>
          )}
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={13} color="#64748b" />
        </View>
      </TouchableOpacity>

      <View style={acS.body}>
        <Text style={[acS.desc, isClosed && { textDecorationLine: 'line-through', opacity: 0.5 }]}>{a.description}</Text>
        <View style={acS.meta}>
          {a.dateLimite && (
            <Text style={[acS.metaTxt, deadlinePassed && !isClosed && { color: '#f43f5e' }]}>
              ⏰ {a.dateLimite}
            </Text>
          )}
          {a.responsable && <Text style={acS.metaTxt}>👤 {a.responsable}</Text>}
        </View>
        {!isClosed && (a.statut ?? '') === 'OUVERTE' && !deadlinePassed && (
          <TouchableOpacity onPress={handleStart} style={acS.startBtn}>
            <Ionicons name="play" size={10} color="#f59e0b" />
            <Text style={acS.startBtnTxt}>Commencer</Text>
          </TouchableOpacity>
        )}
        {deadlinePassed && !isClosed && (
          <View style={acS.blockedBanner}>
            <Ionicons name="lock-closed" size={12} color="#f43f5e" />
            <Text style={acS.blockedTxt}>Deadline dépassée — lecture seule</Text>
          </View>
        )}
      </View>

      {expanded && !isClosed && !deadlinePassed && (
        <View style={acS.expanded}>
          <Text style={acS.sectionLbl}>💬 Commentaire</Text>
          <TextInput
            value={commentaire} onChangeText={setCommentaire} onBlur={saveComment}
            placeholder="Décrivez les actions réalisées..."
            placeholderTextColor="#64748b" multiline numberOfLines={3} style={acS.input}
          />
          <View style={acS.clotureRow}>
            <Text style={acS.hint}>{!commentaire.trim() ? '⚠ Ajoutez un commentaire' : '✓ Prêt à clôturer'}</Text>
            <TouchableOpacity onPress={handleCloturer} disabled={cloturing || !commentaire.trim()}
              style={[acS.clotureBtn, (!commentaire.trim() || cloturing) && { opacity: 0.4 }]}>
              {cloturing
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text style={acS.clotureTxt}>✓ Clôturer</Text>}
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

const acS = StyleSheet.create({
  container: { borderWidth: 1, borderRadius: 14, overflow: 'hidden', marginBottom: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  typeBadge: { paddingHorizontal: 5, paddingVertical: 2, borderRadius: 5 },
  statusTxt: { fontSize: 8, fontWeight: '900', textTransform: 'uppercase' },
  zone: { fontSize: 8, color: '#94a3b8', flex: 1 },
  body: { padding: 12 },
  desc: { fontSize: 13, fontWeight: '600', color: '#e2e8f0', lineHeight: 18, marginBottom: 6 },
  meta: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  metaTxt: { fontSize: 9, color: '#94a3b8' },
  startBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: '#f59e0b18', borderWidth: 1, borderColor: '#f59e0b40', borderRadius: 8, alignSelf: 'flex-start' },
  startBtnTxt: { fontSize: 9, fontWeight: '900', color: '#f59e0b', textTransform: 'uppercase' },
  blockedBanner: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#f43f5e12', borderWidth: 1, borderColor: '#f43f5e30', borderRadius: 8 },
  blockedTxt: { fontSize: 10, color: '#f43f5e', fontWeight: '600' },
  expanded: { paddingHorizontal: 12, paddingBottom: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)' },
  sectionLbl: { fontSize: 9, fontWeight: '900', color: '#64748b', textTransform: 'uppercase', marginTop: 10, marginBottom: 6 },
  input: { backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', color: '#fff', fontSize: 12, padding: 10, textAlignVertical: 'top', marginBottom: 10 },
  clotureRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hint: { fontSize: 9, color: '#94a3b8', fontStyle: 'italic', flex: 1 },
  clotureBtn: { backgroundColor: '#10b981', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10 },
  clotureTxt: { color: '#fff', fontWeight: '900', fontSize: 12 },
});

// ══ MES ACTIONS TAB ════════════════════════════════════════════
const MesActionsTab: React.FC = () => {
  const [actions, setActions] = useState<Action[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'OUVERTE' | 'EN_COURS' | 'CLOTUREE'>('all');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/actions', { params: { my: true } });
      setActions((data.actions || data || []).filter((a: Action) => !a.isIgnored));
    } catch { setActions([]); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const counts = {
    all: actions.length,
    OUVERTE: actions.filter(a => (a.statut ?? '') === 'OUVERTE').length,
    EN_COURS: actions.filter(a => (a.statut ?? '') === 'EN_COURS').length,
    CLOTUREE: actions.filter(a => (a.statut ?? '') === 'CLOTUREE').length,
  };
  const filtered = filter === 'all' ? actions : actions.filter(a => a.statut === filter);
  const overdueCount = actions.filter(a => a.statut !== 'CLOTUREE' && a.overdue).length;

  const TABS = [
    { id: 'all' as const, label: 'Toutes', color: TOKENS.COLORS.PRIMARY },
    { id: 'OUVERTE' as const, label: '🔵 Ouvertes', color: '#38bdf8' },
    { id: 'EN_COURS' as const, label: '🟡 En cours', color: '#f59e0b' },
    { id: 'CLOTUREE' as const, label: '✅ Clôturées', color: '#10b981' },
  ];

  if (loading) return <View style={{ paddingVertical: 40, alignItems: 'center' }}><ActivityIndicator size="large" color={TOKENS.COLORS.PRIMARY} /></View>;

  return (
    <View>
      {/* Info banner */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 12, backgroundColor: '#f59e0b0a', borderWidth: 1, borderColor: '#f59e0b20', borderRadius: 12, marginBottom: 14 }}>
        <Ionicons name="time-outline" size={14} color="#f59e0b" style={{ marginTop: 1 }} />
        <Text style={{ fontSize: 11, color: '#94a3b8', flex: 1, lineHeight: 16 }}>
          Travaillez sur vos actions <Text style={{ color: '#f59e0b', fontWeight: '700' }}>dès leur affectation</Text> et jusqu'à la deadline.
        </Text>
      </View>

      {/* Overdue banner */}
      {overdueCount > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, backgroundColor: '#f43f5e0a', borderWidth: 1, borderColor: '#f43f5e25', borderRadius: 12, marginBottom: 14 }}>
          <Ionicons name="alert-circle" size={14} color="#f43f5e" />
          <Text style={{ fontSize: 11, color: '#f43f5e', fontWeight: '700' }}>
            {overdueCount} action{overdueCount > 1 ? 's' : ''} en retard
          </Text>
        </View>
      )}

      {/* Filter tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
        <View style={{ flexDirection: 'row', gap: 8, paddingRight: 16 }}>
          {TABS.map(tab => (
            <TouchableOpacity key={tab.id} onPress={() => setFilter(tab.id)}
              style={[maS.filterBtn, filter === tab.id && { backgroundColor: tab.color, borderColor: tab.color }]}>
              <Text style={[maS.filterBtnTxt, { color: filter === tab.id ? '#fff' : '#94a3b8' }]}>{tab.label}</Text>
              <View style={[maS.filterCount, filter === tab.id && { backgroundColor: 'rgba(255,255,255,0.25)' }]}>
                <Text style={{ fontSize: 8, color: filter === tab.id ? '#fff' : '#94a3b8', fontWeight: '900' }}>{counts[tab.id]}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {filtered.length === 0 ? (
        <GlassCard style={{ padding: 28, alignItems: 'center' }}>
          <Text style={{ fontSize: 28, marginBottom: 8 }}>🚩</Text>
          <Text style={{ color: '#64748b', fontSize: 13, fontStyle: 'italic', textAlign: 'center' }}>
            {actions.length === 0 ? 'Aucune action ne vous est affectée.' : 'Aucune action dans cette catégorie.'}
          </Text>
        </GlassCard>
      ) : (
        filtered.map(a => <ActionCard key={a.id} action={a} onUpdated={load} />)
      )}
    </View>
  );
};

const maS = StyleSheet.create({
  filterBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'rgba(255,255,255,0.04)' },
  filterBtnTxt: { fontSize: 11, fontWeight: '900' },
  filterCount: { backgroundColor: 'rgba(255,255,255,0.08)', paddingHorizontal: 5, paddingVertical: 2, borderRadius: 5 },
});

// ══ KANBAN VIEW ════════════════════════════════════════════════
const KanbanView: React.FC<{ missions: Mission[]; onPress: (m: Mission) => void }> = ({ missions, onPress }) => {
  const COLS = [
    { id: 'Planifié', label: 'Planifié', color: '#f59e0b' },
    { id: 'En cours', label: 'En cours', color: TOKENS.COLORS.PRIMARY },
    { id: 'Alerte',   label: 'Alerte',   color: '#f43f5e' },
    { id: 'Terminé',  label: 'Clôturé',  color: '#10b981' },
  ];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={{ flexDirection: 'row', gap: 12, paddingRight: 16 }}>
        {COLS.map(col => {
          const colMissions = missions.filter(m => normalizeStatut(m.statut ?? '') === col.id);
          return (
            <View key={col.id} style={kbS.col}>
              <View style={kbS.colHeader}>
                <View style={[kbS.colDot, { backgroundColor: col.color }]} />
                <Text style={[kbS.colLabel, { color: col.color }]}>{col.label.toUpperCase()}</Text>
                <Text style={kbS.colCount}>{colMissions.length}</Text>
              </View>
              <View style={[kbS.colBody, { borderColor: col.color + '25' }]}>
                {colMissions.length === 0
                  ? <Text style={kbS.emptyTxt}>Aucune mission</Text>
                  : colMissions.map(m => {
                    const tc = TYPE_COLORS[m.typeAudit] || { bg: '#64748b18', text: '#94a3b8' };
                    const isToday = isAuditToday(m.date);
                    const canLaunch = isToday || normalizeStatut(m.statut ?? '') === 'En cours';
                    return (
                      <TouchableOpacity key={m.id} onPress={() => canLaunch ? onPress(m) : undefined}
                        style={[kbS.card, isToday && normalizeStatut(m.statut ?? '') === 'Planifié' && { borderColor: '#10b98140' }]}
                        activeOpacity={canLaunch ? 0.75 : 1}>
                        <View style={kbS.cardTop}>
                          <View style={[kbS.typeBadge, { backgroundColor: tc.bg }]}>
                            <Text style={[kbS.typeBadgeTxt, { color: tc.text }]}>{m.typeAudit}</Text>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            {isToday && normalizeStatut(m.statut ?? '') === 'Planifié' && (
                              <View style={{ paddingHorizontal: 5, paddingVertical: 2, backgroundColor: '#10b98115', borderRadius: 4, borderWidth: 1, borderColor: '#10b98130' }}>
                                <Text style={{ fontSize: 7, color: '#10b981', fontWeight: '900' }}>Auj.</Text>
                              </View>
                            )}
                            {m.score !== null && (
                              <Text style={{ fontSize: 11, fontWeight: '900', color: m.score >= m.passingThreshold ? '#10b981' : '#f43f5e' }}>{m.score}%</Text>
                            )}
                          </View>
                        </View>
                        <Text style={kbS.cardTitle} numberOfLines={2}>{m.title || m.zone}</Text>
                        <Text style={kbS.cardMeta}>📍 {m.zone}</Text>
                        <View style={kbS.cardFooter}>
                          <View style={kbS.auditeurDot}>
                            <Text style={kbS.auditeurInitial}>{((m.auditeur ?? '?') + '').charAt(0).toUpperCase()}</Text>
                          </View>
                          <Text style={kbS.auditeurName} numberOfLines={1}>{m.auditeur || 'Inconnu'}</Text>
                          {!canLaunch && <Ionicons name="lock-closed" size={10} color="#64748b" />}
                          {canLaunch && <Ionicons name="play-circle" size={14} color={TOKENS.COLORS.PRIMARY} />}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
};

const kbS = StyleSheet.create({
  col: { width: 210 },
  colHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  colDot: { width: 7, height: 7, borderRadius: 4 },
  colLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 1, flex: 1 },
  colCount: { fontSize: 10, color: '#64748b', fontWeight: '900' },
  colBody: { backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: 16, borderWidth: 1, padding: 8, gap: 8, minHeight: 120 },
  emptyTxt: { color: '#475569', fontSize: 10, fontStyle: 'italic', textAlign: 'center', paddingVertical: 16 },
  card: { backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', marginBottom: 8 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  typeBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  typeBadgeTxt: { fontSize: 7, fontWeight: '900', textTransform: 'uppercase' },
  cardTitle: { fontSize: 12, fontWeight: '700', color: '#e2e8f0', lineHeight: 16, marginBottom: 6 },
  cardMeta: { fontSize: 9, color: '#94a3b8', marginBottom: 8 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  auditeurDot: { width: 20, height: 20, borderRadius: 6, backgroundColor: TOKENS.COLORS.PRIMARY + '25', alignItems: 'center', justifyContent: 'center' },
  auditeurInitial: { fontSize: 9, fontWeight: '900', color: TOKENS.COLORS.PRIMARY },
  auditeurName: { fontSize: 9, color: '#94a3b8', flex: 1 },
});

// ══ MISSION CARD (liste) ═══════════════════════════════════════
const MissionCard: React.FC<{ item: Mission; onPress: () => void; onDelete: () => void; canLaunch: boolean }> = ({ item: m, onPress, onDelete, canLaunch }) => {
  const tc = TYPE_COLORS[m.typeAudit] || { bg: '#64748b18', text: '#94a3b8' };
  const sc = STATUT_CFG[normalizeStatut(m.statut ?? '')] || STATUT_CFG['Planifié'];
  const isToday = isAuditToday(m.date);
  const isPlanifie = normalizeStatut(m.statut ?? '') === 'Planifié';

  return (
    <TouchableOpacity onPress={canLaunch ? onPress : undefined} activeOpacity={canLaunch ? 0.8 : 1}>
      <GlassCard style={[mcS.card, !canLaunch && { opacity: 0.75 }, isToday && isPlanifie && { borderColor: '#10b98135' }]}>
        {/* Top row */}
        <View style={mcS.topRow}>
          <View style={[mcS.typeBadge, { backgroundColor: tc.bg }]}>
            <Text style={[mcS.typeBadgeTxt, { color: tc.text }]}>{m.typeAudit}</Text>
          </View>
          <Text style={mcS.missionId}>#{m.missionId}</Text>
          {isToday && isPlanifie && (
            <View style={{ paddingHorizontal: 6, paddingVertical: 2, backgroundColor: '#10b98115', borderRadius: 6, borderWidth: 1, borderColor: '#10b98130' }}>
              <Text style={{ fontSize: 8, color: '#10b981', fontWeight: '900' }}>Aujourd'hui</Text>
            </View>
          )}
          <TouchableOpacity onPress={onDelete} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} style={{ marginLeft: 'auto' }}>
            <Ionicons name="trash-outline" size={14} color="#f43f5e60" />
          </TouchableOpacity>
        </View>

        {/* Title */}
        <Text style={mcS.title} numberOfLines={2}>{m.title || m.zone}</Text>

        {/* Zone & équipement */}
        <View style={mcS.metaRow}>
          <Ionicons name="location-outline" size={11} color={TOKENS.COLORS.PRIMARY} />
          <Text style={mcS.metaTxt}>{m.zone}</Text>
          {m.equipement && <><Text style={mcS.metaSep}>·</Text><Text style={mcS.metaTxt} numberOfLines={1}>{m.equipement}</Text></>}
        </View>

        {/* Auditeur & date */}
        <View style={mcS.metaRow}>
          <View style={mcS.auditeurDot}>
            <Text style={mcS.auditeurInitial}>{((m.auditeur ?? '?') + '').charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={mcS.metaTxt}>{m.auditeur || 'Inconnu'}</Text>
          <Text style={mcS.metaSep}>·</Text>
          <Text style={mcS.metaTxt}>{m.date}</Text>
        </View>

        {/* Footer */}
        <View style={mcS.footer}>
          <View style={[mcS.statutBadge, { backgroundColor: sc.bg }]}>
            <View style={[mcS.dot, { backgroundColor: sc.dot }]} />
            <Text style={[mcS.statutTxt, { color: sc.text }]}>{normalizeStatut(normalizeStatut(m.statut ?? '')).toUpperCase()}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {m.score !== null && (
              <Text style={[mcS.score, { color: m.score >= m.passingThreshold ? '#10b981' : '#f43f5e' }]}>{m.score}%</Text>
            )}
            {canLaunch
              ? <Ionicons name="play-circle" size={20} color={TOKENS.COLORS.PRIMARY} />
              : <Ionicons name="lock-closed-outline" size={14} color="#475569" />}
          </View>
        </View>
      </GlassCard>
    </TouchableOpacity>
  );
};

const mcS = StyleSheet.create({
  card: { padding: 14, marginBottom: 12 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  typeBadge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  typeBadgeTxt: { fontSize: 8, fontWeight: '900', textTransform: 'uppercase' },
  missionId: { fontSize: 9, color: '#64748b', fontWeight: '700' },
  title: { fontSize: 15, fontWeight: '700', color: '#e2e8f0', lineHeight: 20, marginBottom: 10 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 6 },
  metaTxt: { fontSize: 11, color: '#94a3b8', flexShrink: 1 },
  metaSep: { fontSize: 11, color: '#475569' },
  auditeurDot: { width: 18, height: 18, borderRadius: 5, backgroundColor: TOKENS.COLORS.PRIMARY + '20', alignItems: 'center', justifyContent: 'center' },
  auditeurInitial: { fontSize: 8, fontWeight: '900', color: TOKENS.COLORS.PRIMARY },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)', paddingTop: 10, marginTop: 4 },
  statutBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  statutTxt: { fontSize: 8, fontWeight: '900', letterSpacing: 0.5 },
  score: { fontSize: 15, fontWeight: '900' },
});

// ══ FILTER MODAL ════════════════════════════════════════════════
const FilterModal: React.FC<{
  visible: boolean;
  filters: { statut: string; zone: string; typeAudit: string };
  zones: string[]; types: string[];
  onChange: (k: string, v: string) => void;
  onClose: () => void; onReset: () => void;
}> = ({ visible, filters, zones, types, onChange, onClose, onReset }) => {
  const c = useAppColors();
  const STATUTS = ['Planifié', 'En cours', 'Terminé', 'Alerte', 'Annulé'];
  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={fmS.overlay}>
        <GlassCard style={fmS.card}>
          <View style={fmS.header}>
            <Text style={[fmS.title, { color: c.text }]}>Filtres avancés</Text>
            <TouchableOpacity onPress={onClose}><Ionicons name="close" size={22} color={c.text} /></TouchableOpacity>
          </View>
          <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
            <Text style={fmS.sectionLabel}>STATUT</Text>
            <View style={fmS.pillRow}>
              {STATUTS.map(s => (
                <TouchableOpacity key={s} onPress={() => onChange('statut', filters.statut === s ? '' : s)}
                  style={[fmS.pill, filters.statut === s && { backgroundColor: TOKENS.COLORS.PRIMARY, borderColor: TOKENS.COLORS.PRIMARY }]}>
                  <Text style={[fmS.pillTxt, { color: filters.statut === s ? '#fff' : '#94a3b8' }]}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {zones.length > 0 && (<>
              <Text style={fmS.sectionLabel}>ZONE</Text>
              <View style={fmS.pillRow}>
                <TouchableOpacity onPress={() => onChange('zone', '')}
                  style={[fmS.pill, !filters.zone && { backgroundColor: TOKENS.COLORS.PRIMARY, borderColor: TOKENS.COLORS.PRIMARY }]}>
                  <Text style={[fmS.pillTxt, { color: !filters.zone ? '#fff' : '#94a3b8' }]}>Toutes</Text>
                </TouchableOpacity>
                {zones.map(z => (
                  <TouchableOpacity key={z} onPress={() => onChange('zone', filters.zone === z ? '' : z)}
                    style={[fmS.pill, filters.zone === z && { backgroundColor: TOKENS.COLORS.PRIMARY, borderColor: TOKENS.COLORS.PRIMARY }]}>
                    <Text style={[fmS.pillTxt, { color: filters.zone === z ? '#fff' : '#94a3b8' }]}>{z}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>)}
            {types.length > 0 && (<>
              <Text style={fmS.sectionLabel}>TYPE D'AUDIT</Text>
              <View style={fmS.pillRow}>
                {types.map(t => (
                  <TouchableOpacity key={t} onPress={() => onChange('typeAudit', filters.typeAudit === t ? '' : t)}
                    style={[fmS.pill, filters.typeAudit === t && { backgroundColor: TOKENS.COLORS.PRIMARY, borderColor: TOKENS.COLORS.PRIMARY }]}>
                    <Text style={[fmS.pillTxt, { color: filters.typeAudit === t ? '#fff' : '#94a3b8' }]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>)}
          </ScrollView>
          <TouchableOpacity onPress={onReset} style={fmS.resetBtn}>
            <Text style={fmS.resetBtnTxt}>Réinitialiser les filtres</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} style={fmS.applyBtn}>
            <Text style={fmS.applyBtnTxt}>APPLIQUER</Text>
          </TouchableOpacity>
        </GlassCard>
      </View>
    </Modal>
  );
};

const fmS = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end', padding: 16, paddingBottom: 30 },
  card: { padding: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  title: { fontSize: 20, fontWeight: '900' },
  sectionLabel: { fontSize: 9, fontWeight: '900', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10, marginTop: 4 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  pill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'rgba(255,255,255,0.04)' },
  pillTxt: { fontSize: 11, fontWeight: '700' },
  resetBtn: { paddingVertical: 10, alignItems: 'center' },
  resetBtnTxt: { color: '#f43f5e', fontSize: 12, fontWeight: '700' },
  applyBtn: { paddingVertical: 14, backgroundColor: TOKENS.COLORS.PRIMARY, borderRadius: 14, alignItems: 'center', marginTop: 4 },
  applyBtnTxt: { color: '#fff', fontWeight: '900', fontSize: 14 },
});

// ══ LAUNCH MODE MODAL ══════════════════════════════════════════
const LaunchModeModal: React.FC<{
  mission: Mission;
  onClose: () => void;
  onDirect: () => void;
  onSSH: () => void;
}> = ({ mission, onClose, onDirect, onSSH }) => {
  const [mode, setMode] = useState<'direct' | 'ssh'>('direct');

  return (
    <Modal visible animationType="fade" transparent>
      <View style={lmS.overlay}>
        <View style={lmS.card}>
          {/* Header */}
          <View style={lmS.header}>
            <View style={lmS.headerIcon}>
              <Ionicons name="play-circle" size={20} color="#10b981" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={lmS.headerTitle}>Lancer l'audit</Text>
              <Text style={lmS.headerSub} numberOfLines={1}>{mission.equipement} — {mission.zone}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={lmS.closeBtn}>
              <Ionicons name="close" size={18} color="#64748b" />
            </TouchableOpacity>
          </View>

          {/* Info banner */}
          <View style={lmS.infoBanner}>
            <Ionicons name="information-circle-outline" size={14} color="#6366f1" />
            <Text style={lmS.infoBannerTxt}>
              <Text style={{ fontWeight: '700', color: '#e2e8f0' }}>Sans SSH</Text> : checklist manuelle sur place.{' '}
              <Text style={{ fontWeight: '700', color: '#e2e8f0' }}>Avec SSH</Text> : inspection automatique de la machine.
            </Text>
          </View>

          {/* Mode cards */}
          <View style={lmS.modesRow}>
            {/* Direct */}
            <TouchableOpacity onPress={() => setMode('direct')}
              style={[lmS.modeCard, mode === 'direct' && lmS.modeCardActive_direct]}>
              <View style={lmS.modeCardTop}>
                <View style={[lmS.modeIcon, { backgroundColor: '#10b98120' }]}>
                  <Ionicons name="play" size={20} color="#10b981" />
                </View>
                <View style={[lmS.radioCircle, mode === 'direct' && { backgroundColor: '#10b981', borderColor: '#10b981' }]}>
                  {mode === 'direct' && <View style={lmS.radioDot} />}
                </View>
              </View>
              <Text style={[lmS.modeTitle, mode === 'direct' && { color: '#10b981' }]}>Sans SSH</Text>
              <Text style={lmS.modeDesc}>Audit manuel — checklist sur place</Text>
              <View style={[lmS.modeBadge, mode === 'direct' && { backgroundColor: '#10b98118', borderColor: '#10b98130' }]}>
                <Text style={[lmS.modeBadgeTxt, mode === 'direct' && { color: '#10b981' }]}>⚡ RAPIDE</Text>
              </View>
            </TouchableOpacity>

            {/* SSH */}
            <TouchableOpacity onPress={() => setMode('ssh')}
              style={[lmS.modeCard, mode === 'ssh' && lmS.modeCardActive_ssh]}>
              <View style={lmS.modeCardTop}>
                <View style={[lmS.modeIcon, { backgroundColor: '#8b5cf620' }]}>
                  <Ionicons name="terminal" size={20} color="#8b5cf6" />
                </View>
                <View style={[lmS.radioCircle, mode === 'ssh' && { backgroundColor: '#8b5cf6', borderColor: '#8b5cf6' }]}>
                  {mode === 'ssh' && <View style={lmS.radioDot} />}
                </View>
              </View>
              <Text style={[lmS.modeTitle, mode === 'ssh' && { color: '#8b5cf6' }]}>Avec SSH</Text>
              <Text style={lmS.modeDesc}>Connexion machine automatique</Text>
              <View style={[lmS.modeBadge, mode === 'ssh' && { backgroundColor: '#8b5cf618', borderColor: '#8b5cf630' }]}>
                <Text style={[lmS.modeBadgeTxt, mode === 'ssh' && { color: '#8b5cf6' }]}>🔌 AUTO</Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* SSH IP info si disponible */}
          {mode === 'ssh' && mission.sshHost && (
            <View style={lmS.sshInfoBanner}>
              <Ionicons name="wifi" size={13} color="#10b981" />
              <Text style={lmS.sshInfoTxt}>IP déjà configurée : <Text style={{ fontFamily: 'monospace', fontWeight: '700' }}>{mission.sshHost}</Text></Text>
            </View>
          )}

          {/* Buttons */}
          <View style={lmS.btnRow}>
            <TouchableOpacity onPress={onClose} style={lmS.cancelBtn}>
              <Text style={lmS.cancelBtnTxt}>Annuler</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => mode === 'direct' ? onDirect() : onSSH()}
              style={[lmS.confirmBtn, { backgroundColor: mode === 'direct' ? '#10b981' : '#8b5cf6' }]}>
              <Ionicons name={mode === 'direct' ? 'play' : 'terminal'} size={14} color="#fff" />
              <Text style={lmS.confirmBtnTxt}>
                {mode === 'direct' ? 'Lancer directement' : 'Configurer SSH'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const lmS = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  card: { width: '100%', backgroundColor: '#0e1420', borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', padding: 20 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  headerIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#10b98118', borderWidth: 1, borderColor: '#10b98130', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 15, fontWeight: '900', color: '#f1f5f9' },
  headerSub: { fontSize: 11, color: '#64748b', marginTop: 1 },
  closeBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center', justifyContent: 'center' },
  infoBanner: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 10, backgroundColor: '#6366f10a', borderWidth: 1, borderColor: '#6366f120', borderRadius: 12, marginBottom: 16 },
  infoBannerTxt: { fontSize: 11, color: '#94a3b8', flex: 1, lineHeight: 16 },
  modesRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  modeCard: { flex: 1, padding: 14, borderRadius: 16, borderWidth: 2, borderColor: 'rgba(255,255,255,0.08)', backgroundColor: 'rgba(255,255,255,0.03)' },
  modeCardActive_direct: { backgroundColor: '#10b98110', borderColor: '#10b98160' },
  modeCardActive_ssh: { backgroundColor: '#8b5cf610', borderColor: '#8b5cf660' },
  modeCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  modeIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  radioCircle: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
  modeTitle: { fontSize: 13, fontWeight: '900', color: '#e2e8f0', marginBottom: 4 },
  modeDesc: { fontSize: 10, color: '#64748b', lineHeight: 14, marginBottom: 10 },
  modeBadge: { alignSelf: 'flex-start', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'rgba(255,255,255,0.05)' },
  modeBadgeTxt: { fontSize: 8, fontWeight: '900', color: '#64748b' },
  sshInfoBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, backgroundColor: '#10b98108', borderWidth: 1, borderColor: '#10b98125', borderRadius: 12, marginBottom: 14 },
  sshInfoTxt: { fontSize: 11, color: '#10b981', flex: 1 },
  btnRow: { flexDirection: 'row', gap: 10 },
  cancelBtn: { flex: 1, paddingVertical: 13, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', alignItems: 'center' },
  cancelBtnTxt: { fontSize: 13, fontWeight: '700', color: '#64748b' },
  confirmBtn: { flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 13, borderRadius: 14 },
  confirmBtnTxt: { fontSize: 13, fontWeight: '700', color: '#fff' },
});

// ══ SSH CONNECT MODAL ══════════════════════════════════════════
const SSHConnectModal: React.FC<{
  mission: Mission;
  onClose: () => void;
  onConnected: (sshInfo: SshInfo) => void;
}> = ({ mission, onClose, onConnected }) => {
  const [ip, setIp] = useState(mission.sshHost || '');
  const [user, setUser] = useState(mission.sshUser || 'auditeur');
  const [password, setPassword] = useState('');
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{ success: boolean; output: string } | null>(null);

  const handleTest = async () => {
    if (!ip) return;
    setTesting(true); setResult(null);
    try {
      const { data } = await api.post('/ssh/test', { host: ip, username: user, password: password || undefined, equipement_id: mission.equipementId });
      setResult({ success: true, output: data.output || 'Connexion SSH établie ✓' });
    } catch (e: any) {
      setResult({ success: false, output: e.response?.data?.message || 'Connexion échouée' });
    } finally { setTesting(false); }
  };

  const handleConfirm = async () => {
    if (mission.equipementId && ip) {
      try { await api.patch(`/equipements/${mission.equipementId}/ssh`, { ssh_host: ip, ssh_user: user }); } catch {}
    }
    onConnected({ ip, user, password: password || undefined });
    onClose();
  };

  return (
    <Modal visible animationType="slide" transparent>
      <View style={sshS.overlay}>
        <View style={sshS.card}>
          <View style={sshS.header}>
            <View style={sshS.headerIcon}>
              <Ionicons name="terminal" size={18} color="#8b5cf6" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={sshS.headerTitle}>Connexion SSH</Text>
              <Text style={sshS.headerSub} numberOfLines={1}>{mission.equipement} — {mission.zone}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={sshS.closeBtn}>
              <Ionicons name="close" size={18} color="#64748b" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* IP status */}
            <View style={[sshS.statusBanner, { borderColor: ip ? '#10b98130' : '#f59e0b30', backgroundColor: ip ? '#10b98108' : '#f59e0b08' }]}>
              <Ionicons name={ip ? 'wifi' : 'wifi-outline'} size={14} color={ip ? '#10b981' : '#f59e0b'} />
              <Text style={[sshS.statusTxt, { color: ip ? '#10b981' : '#f59e0b' }]}>
                {ip ? `SSH prêt — ${ip}` : 'Saisissez l\'adresse IP de la machine'}
              </Text>
            </View>

            {/* Fields */}
            <Text style={sshS.label}>ADRESSE IP MACHINE</Text>
            <TextInput value={ip} onChangeText={setIp} placeholder="192.168.1.50"
              placeholderTextColor="#3d5068" style={sshS.input}
              keyboardType="decimal-pad" autoCapitalize="none" />

            <Text style={sshS.label}>UTILISATEUR SSH</Text>
            <TextInput value={user} onChangeText={setUser} placeholder="auditeur"
              placeholderTextColor="#3d5068" style={sshS.input} autoCapitalize="none" />

            <Text style={sshS.label}>MOT DE PASSE (optionnel)</Text>
            <TextInput value={password} onChangeText={setPassword} placeholder="••••••••"
              placeholderTextColor="#3d5068" style={sshS.input} secureTextEntry />

            {/* Result */}
            {result && (
              <View style={[sshS.resultBanner, { borderColor: result.success ? '#10b98130' : '#f43f5e30', backgroundColor: result.success ? '#10b98108' : '#f43f5e08' }]}>
                <Ionicons name={result.success ? 'checkmark-circle' : 'close-circle'} size={14} color={result.success ? '#10b981' : '#f43f5e'} />
                <Text style={[sshS.resultTxt, { color: result.success ? '#10b981' : '#f43f5e' }]}>{result.output}</Text>
              </View>
            )}
          </ScrollView>

          {/* Buttons */}
          <View style={sshS.btnRow}>
            <TouchableOpacity onPress={handleTest} disabled={testing || !ip} style={[sshS.testBtn, (!ip || testing) && { opacity: 0.5 }]}>
              {testing
                ? <ActivityIndicator size="small" color="#8b5cf6" />
                : <Ionicons name="flash" size={14} color="#8b5cf6" />}
              <Text style={sshS.testBtnTxt}>Tester</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleConfirm} disabled={!ip} style={[sshS.confirmBtn, !ip && { opacity: 0.5 }]}>
              <Ionicons name="checkmark-circle" size={14} color="#fff" />
              <Text style={sshS.confirmBtnTxt}>Confirmer & Lancer</Text>
            </TouchableOpacity>
          </View>
          <Text style={sshS.hint}>Vous pouvez confirmer sans tester si l'IP est correcte</Text>
        </View>
      </View>
    </Modal>
  );
};

const sshS = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  card: { backgroundColor: '#0e1420', borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', padding: 24, maxHeight: '85%' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  headerIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#8b5cf618', borderWidth: 1, borderColor: '#8b5cf630', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 15, fontWeight: '900', color: '#f1f5f9' },
  headerSub: { fontSize: 11, color: '#64748b', marginTop: 1 },
  closeBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center', justifyContent: 'center' },
  statusBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderWidth: 1, borderRadius: 12, marginBottom: 16 },
  statusTxt: { fontSize: 12, fontWeight: '700', flex: 1 },
  label: { fontSize: 9, fontWeight: '900', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 },
  input: { backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', borderRadius: 12, padding: 12, fontSize: 13, color: '#e2e8f0', marginBottom: 16 },
  resultBanner: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 10, borderWidth: 1, borderRadius: 12, marginBottom: 16 },
  resultTxt: { fontSize: 11, flex: 1, lineHeight: 16 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  testBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 13, borderRadius: 14, borderWidth: 1, borderColor: '#8b5cf630', backgroundColor: '#8b5cf610' },
  testBtnTxt: { fontSize: 13, fontWeight: '700', color: '#8b5cf6' },
  confirmBtn: { flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 13, borderRadius: 14, backgroundColor: TOKENS.COLORS.PRIMARY },
  confirmBtnTxt: { fontSize: 13, fontWeight: '700', color: '#fff' },
  hint: { fontSize: 10, color: '#475569', textAlign: 'center', marginTop: 10 },
});

// ══ MAIN SCREEN ════════════════════════════════════════════════
export default function MissionsScreen() {
  const c = useAppColors();
  const navigation = useNavigation<any>();
  const [activeTab, setActiveTab] = useState<'missions' | 'actions'>('missions');
  const [view, setView] = useState<'list' | 'kanban'>('list');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({ statut: '', zone: '', typeAudit: '' });
  const [data, setData] = useState<{ missions: Mission[]; total: number; pages: number; filterOptions?: any } | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [myActionsCount, setMyActionsCount] = useState(0);
  const [showLaunchModal, setShowLaunchModal] = useState(false);
  const [showSSHModal, setShowSSHModal] = useState(false);
  const [launchTarget, setLaunchTarget] = useState<Mission | null>(null);
  const [activeSshInfo, setActiveSshInfo] = useState<SshInfo | null>(null);

  const activeFiltersCount = Object.values(filters).filter(Boolean).length;

  const fetchMissions = useCallback(async () => {
    setLoading(true);
    try {
      const { data: res } = await api.get('/missions', { params: { search, page, limit: 20, ...filters } });
      setData(res);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, [search, page, filters]);

  useEffect(() => { if (activeTab === 'missions') fetchMissions(); }, [fetchMissions, activeTab]);

  useEffect(() => {
    api.get('/actions', { params: { my: true } })
      .then(({ data: d }) => {
        const mine = (d.actions || d || []).filter((a: any) => !a.isIgnored && a.statut !== 'CLOTUREE');
        setMyActionsCount(mine.length);
      }).catch(() => {});
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchMissions();
    setRefreshing(false);
  }, [fetchMissions]);

  const handleLaunch = (m: Mission) => {
    const sn = normalizeStatut(m.statut ?? '');
    if (sn === 'En cours' || isAuditToday(m.date)) {
      setLaunchTarget(m);
      setShowLaunchModal(true);
    }
  };

  const handleSSHConfirmed = async (sshInfo: SshInfo) => {
    setShowSSHModal(false);
    setActiveSshInfo(sshInfo);
    if (launchTarget && launchTarget.equipementId && sshInfo.ip) {
      try { await api.patch(`/equipements/${launchTarget.equipementId}/ssh`, { ssh_host: sshInfo.ip, ssh_user: sshInfo.user }); } catch {}
    }
    if (launchTarget) {
      navigation.navigate('AuditExecution', { planifId: String(launchTarget.id) });
    }
    setLaunchTarget(null);
  };

  const handleDelete = (id: number) => {
    Alert.alert('Supprimer cette mission ?', '', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        setDeleting(id);
        try { await api.delete(`/missions/${id}`); fetchMissions(); }
        catch (e: any) { Alert.alert('Erreur', e.response?.data?.message || 'Impossible de supprimer'); }
        finally { setDeleting(null); }
      }},
    ]);
  };

  const handleFilter = (k: string, v: string) => { setFilters(p => ({ ...p, [k]: v })); setPage(1); };

  const missions = data?.missions || [];
  const filterOptions = data?.filterOptions || { zones: [], types: [] };

  return (
    <MainBackground>
      <View style={s.container}>

        {/* HEADER */}
        <View style={s.header}>
          <View style={{ flex: 1 }}>
            <Text style={s.h1}>
              Gestion <Text style={{ color: TOKENS.COLORS.PRIMARY }}>Missions</Text>
            </Text>
            {data && <Text style={s.total}>{data.total} mission{data.total > 1 ? 's' : ''} trouvée{data.total > 1 ? 's' : ''}</Text>}
          </View>
        </View>

        {/* INFO BANNER */}
        <View style={s.infoBanner}>
          <Ionicons name="time-outline" size={13} color="#f59e0b" style={{ marginTop: 1 }} />
          <Text style={s.infoBannerTxt}>
            Lancez un audit <Text style={{ color: '#f59e0b', fontWeight: '700' }}>le jour même</Text> de sa planification. Les audits{' '}
            <Text style={{ color: TOKENS.COLORS.PRIMARY, fontWeight: '700' }}>en cours</Text> restent accessibles à tout moment.
          </Text>
        </View>

        {/* TAB BAR */}
        <View style={s.tabContainer}>
          <TouchableOpacity onPress={() => setActiveTab('missions')}
            style={[s.tabBtn, activeTab === 'missions' && { backgroundColor: TOKENS.COLORS.PRIMARY }]}>
            <Ionicons name="clipboard-outline" size={13} color={activeTab === 'missions' ? '#fff' : '#94a3b8'} />
            <Text style={[s.tabLabel, { color: activeTab === 'missions' ? '#fff' : '#94a3b8' }]}>MISSIONS</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setActiveTab('actions')}
            style={[s.tabBtn, activeTab === 'actions' && { backgroundColor: '#f59e0b' }]}>
            <Ionicons name="flag-outline" size={13} color={activeTab === 'actions' ? '#fff' : '#94a3b8'} />
            <Text style={[s.tabLabel, { color: activeTab === 'actions' ? '#fff' : '#94a3b8' }]}>MES ACTIONS</Text>
            {myActionsCount > 0 && (
              <View style={[s.countBadge, { backgroundColor: activeTab === 'actions' ? 'rgba(255,255,255,0.25)' : '#f59e0b25' }]}>
                <Text style={{ fontSize: 8, color: activeTab === 'actions' ? '#fff' : '#f59e0b', fontWeight: '900' }}>{myActionsCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* MISSIONS TAB */}
        {activeTab === 'missions' && (
          <>
            {/* Toolbar */}
            <View style={s.toolbar}>
              <View style={[s.searchBox, { backgroundColor: c.surfaceMuted, borderColor: c.border ?? 'rgba(255,255,255,0.1)' }]}>
                <Ionicons name="search" size={15} color={c.textMuted} />
                <TextInput value={search} onChangeText={t => { setSearch(t); setPage(1); }}
                  placeholder="Rechercher..." placeholderTextColor={c.textMuted}
                  style={[s.searchInput, { color: c.text }]} />
                {search.length > 0 && (
                  <TouchableOpacity onPress={() => setSearch('')}>
                    <Ionicons name="close-circle" size={15} color={c.textMuted} />
                  </TouchableOpacity>
                )}
              </View>
              <TouchableOpacity onPress={() => setShowFilters(true)}
                style={[s.iconBtn, activeFiltersCount > 0 && { backgroundColor: TOKENS.COLORS.PRIMARY + '25', borderColor: TOKENS.COLORS.PRIMARY }]}>
                <Ionicons name="options-outline" size={18} color={activeFiltersCount > 0 ? TOKENS.COLORS.PRIMARY : c.text} />
                {activeFiltersCount > 0 && (
                  <View style={s.filterBadge}>
                    <Text style={{ fontSize: 7, color: '#fff', fontWeight: '900' }}>{activeFiltersCount}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            {/* Active filter chips */}
            {activeFiltersCount > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ paddingHorizontal: 16, marginBottom: 8 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {filters.statut && (
                    <TouchableOpacity onPress={() => handleFilter('statut', '')} style={s.filterChip}>
                      <Text style={s.filterChipTxt}>Statut: {filters.statut}</Text>
                      <Ionicons name="close" size={10} color={TOKENS.COLORS.PRIMARY} />
                    </TouchableOpacity>
                  )}
                  {filters.zone && (
                    <TouchableOpacity onPress={() => handleFilter('zone', '')} style={s.filterChip}>
                      <Text style={s.filterChipTxt}>Zone: {filters.zone}</Text>
                      <Ionicons name="close" size={10} color={TOKENS.COLORS.PRIMARY} />
                    </TouchableOpacity>
                  )}
                  {filters.typeAudit && (
                    <TouchableOpacity onPress={() => handleFilter('typeAudit', '')} style={s.filterChip}>
                      <Text style={s.filterChipTxt}>Type: {filters.typeAudit}</Text>
                      <Ionicons name="close" size={10} color={TOKENS.COLORS.PRIMARY} />
                    </TouchableOpacity>
                  )}
                </View>
              </ScrollView>
            )}

            {/* View toggle */}
            <View style={s.viewToggle}>
              <TouchableOpacity onPress={() => setView('list')}
                style={[s.viewBtn, view === 'list' && { backgroundColor: TOKENS.COLORS.PRIMARY }]}>
                <Ionicons name="list-outline" size={14} color={view === 'list' ? '#fff' : '#94a3b8'} />
                <Text style={[s.viewBtnTxt, { color: view === 'list' ? '#fff' : '#94a3b8' }]}>Liste</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setView('kanban')}
                style={[s.viewBtn, view === 'kanban' && { backgroundColor: TOKENS.COLORS.PRIMARY }]}>
                <MaterialCommunityIcons name="view-column-outline" size={14} color={view === 'kanban' ? '#fff' : '#94a3b8'} />
                <Text style={[s.viewBtnTxt, { color: view === 'kanban' ? '#fff' : '#94a3b8' }]}>Kanban</Text>
              </TouchableOpacity>
            </View>

            {/* Content */}
            {loading ? (
              <View style={s.loadingContainer}>
                <ActivityIndicator size="large" color={TOKENS.COLORS.PRIMARY} />
                <Text style={{ color: '#94a3b8', marginTop: 8, fontSize: 13 }}>Chargement...</Text>
              </View>
            ) : view === 'kanban' ? (
              <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.textMuted} />}>
                <KanbanView missions={missions} onPress={handleLaunch} />
              </ScrollView>
            ) : (
              <FlatList
                data={missions}
                keyExtractor={item => String(item.id)}
                contentContainerStyle={s.list}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.textMuted} />}
                renderItem={({ item }) => {
                  const canLaunch = normalizeStatut(item.statut) === 'En cours' || isAuditToday(item.date);
                  return (
                    <MissionCard
                      item={item}
                      canLaunch={canLaunch}
                      onPress={() => handleLaunch(item)}
                      onDelete={() => handleDelete(item.id)}
                    />
                  );
                }}
                ListEmptyComponent={
                  <GlassCard style={{ padding: 28, alignItems: 'center', marginTop: 20 }}>
                    <Text style={{ fontSize: 28, marginBottom: 8 }}>📋</Text>
                    <Text style={{ color: '#64748b', fontSize: 13, fontStyle: 'italic', textAlign: 'center' }}>
                      {activeFiltersCount > 0 ? 'Aucune mission correspond aux filtres.' : 'Aucune mission trouvée.'}
                    </Text>
                  </GlassCard>
                }
                ListFooterComponent={
                  data && data.pages > 1 ? (
                    <View style={s.pagination}>
                      <TouchableOpacity onPress={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                        style={[s.pageBtn, page === 1 && { opacity: 0.4 }]}>
                        <Ionicons name="chevron-back" size={16} color={c.text} />
                      </TouchableOpacity>
                      <Text style={{ color: '#94a3b8', fontSize: 12 }}>Page {page} / {data.pages}</Text>
                      <TouchableOpacity onPress={() => setPage(p => Math.min(data.pages, p + 1))} disabled={page === data.pages}
                        style={[s.pageBtn, page === data.pages && { opacity: 0.4 }]}>
                        <Ionicons name="chevron-forward" size={16} color={c.text} />
                      </TouchableOpacity>
                    </View>
                  ) : null
                }
              />
            )}
          </>
        )}

        {/* ACTIONS TAB */}
        {activeTab === 'actions' && (
          <ScrollView contentContainerStyle={s.list}>
            <View style={s.actionsSectionHeader}>
              <View style={s.actionsSectionIcon}>
                <Ionicons name="flag" size={18} color="#f59e0b" />
              </View>
              <View>
                <Text style={{ color: '#e2e8f0', fontWeight: '900', fontSize: 14 }}>Mes Actions</Text>
                <Text style={{ color: '#94a3b8', fontSize: 11 }}>Actions affectées par le manager</Text>
              </View>
            </View>
            <MesActionsTab />
          </ScrollView>
        )}
      </View>

      {/* Launch Mode Modal */}
      {showLaunchModal && launchTarget && (
        <LaunchModeModal
          mission={launchTarget}
          onClose={() => { setShowLaunchModal(false); setLaunchTarget(null); }}
          onDirect={() => {
            setShowLaunchModal(false);
            setActiveSshInfo(null);
            navigation.navigate('AuditExecution', { planifId: String(launchTarget.id) });
            setLaunchTarget(null);
          }}
          onSSH={() => {
            setShowLaunchModal(false);
            setShowSSHModal(true);
          }}
        />
      )}

      {/* SSH Connect Modal */}
      {showSSHModal && launchTarget && (
        <SSHConnectModal
          mission={launchTarget}
          onClose={() => { setShowSSHModal(false); setLaunchTarget(null); }}
          onConnected={handleSSHConfirmed}
        />
      )}

      {/* Filter Modal */}
      <FilterModal
        visible={showFilters}
        filters={filters}
        zones={filterOptions.zones || []}
        types={filterOptions.types || []}
        onChange={handleFilter}
        onClose={() => setShowFilters(false)}
        onReset={() => { setFilters({ statut: '', zone: '', typeAudit: '' }); setPage(1); }}
      />
    </MainBackground>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 16, paddingTop: 52, paddingBottom: 8 },
  h1: { fontSize: 26, fontWeight: '900', color: '#f1f5f9' },
  total: { fontSize: 11, color: '#64748b', marginTop: 3 },
  infoBanner: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginHorizontal: 16, marginBottom: 12, padding: 10, backgroundColor: '#f59e0b0a', borderWidth: 1, borderColor: '#f59e0b20', borderRadius: 12 },
  infoBannerTxt: { fontSize: 11, color: '#94a3b8', flex: 1, lineHeight: 16 },
  iconBtn: { width: 42, height: 42, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', position: 'relative' },
  filterBadge: { position: 'absolute', top: -4, right: -4, width: 16, height: 16, borderRadius: 8, backgroundColor: TOKENS.COLORS.PRIMARY, alignItems: 'center', justifyContent: 'center' },
  tabContainer: { flexDirection: 'row', marginHorizontal: 16, backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 14, padding: 4, gap: 4, marginBottom: 12 },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 10, borderRadius: 11 },
  tabLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  countBadge: { paddingHorizontal: 5, paddingVertical: 2, borderRadius: 5 },
  toolbar: { flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginBottom: 10 },
  searchBox: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, height: 44, borderRadius: 12, borderWidth: 1, gap: 8 },
  searchInput: { flex: 1, fontSize: 13 },
  filterChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: TOKENS.COLORS.PRIMARY + '15', borderWidth: 1, borderColor: TOKENS.COLORS.PRIMARY + '30', borderRadius: 20 },
  filterChipTxt: { fontSize: 9, fontWeight: '900', color: TOKENS.COLORS.PRIMARY },
  viewToggle: { flexDirection: 'row', marginHorizontal: 16, backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 12, padding: 3, gap: 3, marginBottom: 10 },
  viewBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 8, borderRadius: 9 },
  viewBtnTxt: { fontSize: 11, fontWeight: '900' },
  list: { paddingHorizontal: 16, paddingBottom: 100 },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60 },
  pagination: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 16, paddingVertical: 16 },
  pageBtn: { width: 38, height: 38, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  actionsSectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  actionsSectionIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#f59e0b15', borderWidth: 1, borderColor: '#f59e0b20', alignItems: 'center', justifyContent: 'center' },
});