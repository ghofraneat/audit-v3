import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  TextInput, ActivityIndicator, Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppColors } from '../../theme/useAppColors';
import { TOKENS } from '../../theme/tokens';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import api from '../../api';

// ── Types ──────────────────────────────────────────────────────
interface Manager {
  id: number; name: string; email: string; is_active: boolean;
}
interface Auditeur {
  id: number; name: string; email: string; is_active: boolean;
  manager_id: number | null; nb_audits: number; nb_clotures: number;
  score_moyen: string | number; level: number; xp: number; streak: number;
}
interface Commentaire {
  auditeur_id: number; auditeur_name: string; texte: string;
  reponse: string | null; zone: string | null; critere: string | null;
  date: string; source?: string;
}
interface Stats {
  nb_managers?: number; nb_auditeurs?: number; auditeurs_actifs?: number;
}

// ── Helpers ────────────────────────────────────────────────────
function getInitials(name = '') {
  return name.split(' ').map(n => n[0] || '').join('').toUpperCase().slice(0, 2);
}
function timeAgo(d: string) {
  if (!d) return '—';
  const diff = Date.now() - new Date(d).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "Aujourd'hui";
  if (days === 1) return 'Hier';
  if (days < 7) return `Il y a ${days}j`;
  if (days < 30) return `Il y a ${Math.floor(days / 7)}sem`;
  return `Il y a ${Math.floor(days / 30)}mois`;
}

const AVATAR_COLORS = ['#6366f1','#8b5cf6','#f43f5e','#f59e0b','#10b981','#38bdf8'];
function avatarBg(name = '') {
  return AVATAR_COLORS[(name.charCodeAt(0) || 0) % AVATAR_COLORS.length];
}

const TAG_CFG: Record<string, { bg: string; text: string }> = {
  CONFORME:     { bg: '#10b98118', text: '#10b981' },
  NON_CONFORME: { bg: '#f43f5e18', text: '#f43f5e' },
  NA:           { bg: '#64748b18', text: '#64748b' },
  CORRECTIVE:   { bg: '#f59e0b18', text: '#f59e0b' },
  PREVENTIVE:   { bg: '#a855f718', text: '#a855f7' },
  OUVERTE:      { bg: '#38bdf818', text: '#38bdf8' },
  EN_COURS:     { bg: '#f59e0b18', text: '#f59e0b' },
  CLOTUREE:     { bg: '#10b98118', text: '#10b981' },
};

// ── Avatar ─────────────────────────────────────────────────────
const Avatar: React.FC<{ name: string; size?: number }> = ({ name, size = 40 }) => (
  <View style={[avS.container, { width: size, height: size, borderRadius: size * 0.28, backgroundColor: avatarBg(name) }]}>
    <Text style={[avS.initials, { fontSize: size * 0.33 }]}>{getInitials(name)}</Text>
  </View>
);
const avS = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center' },
  initials: { color: '#fff', fontWeight: '900' },
});

// ── Score Ring ──────────────────────────────────────────────────
const ScoreRing: React.FC<{ score: number; size?: number }> = ({ score, size = 48 }) => {
  const color = score >= 85 ? '#10b981' : score >= 70 ? '#f59e0b' : '#f43f5e';
  return (
    <View style={[srS.container, { width: size, height: size, borderRadius: size / 2, borderColor: color + '30' }]}>
      <View style={[srS.fill, { borderColor: color }]}>
        <Text style={[srS.score, { color, fontSize: size * 0.2 }]}>{score}%</Text>
      </View>
    </View>
  );
};
const srS = StyleSheet.create({
  container: { borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  fill: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderRadius: 100, padding: 4 },
  score: { fontWeight: '900' },
});

// ── Comment Card ────────────────────────────────────────────────
const CommentCard: React.FC<{ c: Commentaire }> = ({ c }) => {
  const tag = c.reponse ? TAG_CFG[c.reponse] : null;
  return (
    <View style={ccS.container}>
      <Avatar name={c.auditeur_name || '?'} size={32} />
      <View style={{ flex: 1 }}>
        <View style={ccS.topRow}>
          <Text style={ccS.name}>{c.auditeur_name || 'Inconnu'}</Text>
          {tag && (
            <View style={[ccS.tag, { backgroundColor: tag.bg }]}>
              <Text style={[ccS.tagTxt, { color: tag.text }]}>{c.reponse}</Text>
            </View>
          )}
          {c.source === 'ACTION' && (
            <View style={[ccS.tag, { backgroundColor: '#a855f718' }]}>
              <Text style={[ccS.tagTxt, { color: '#a855f7' }]}>Action</Text>
            </View>
          )}
        </View>
        <Text style={ccS.texte} numberOfLines={2}>"{c.texte}"</Text>
        <View style={ccS.metaRow}>
          {c.zone && c.zone !== 'N/A' && <Text style={ccS.meta}>📍 {c.zone}</Text>}
          {c.critere && <Text style={ccS.meta} numberOfLines={1}>🔍 {c.critere}</Text>}
          <Text style={[ccS.meta, { marginLeft: 'auto' }]}>{timeAgo(c.date)}</Text>
        </View>
      </View>
    </View>
  );
};
const ccS = StyleSheet.create({
  container: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.03)', marginBottom: 6 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' },
  name: { fontSize: 12, fontWeight: '900', color: '#e2e8f0' },
  tag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  tagTxt: { fontSize: 8, fontWeight: '900', textTransform: 'uppercase' },
  texte: { fontSize: 11, color: '#94a3b8', fontStyle: 'italic', marginBottom: 6, lineHeight: 16 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  meta: { fontSize: 9, color: '#64748b' },
});

// ── Auditeur Card ───────────────────────────────────────────────
const AuditeurCard: React.FC<{ a: Auditeur; commentaires: Commentaire[]; onPress: (a: Auditeur) => void }> = ({ a, commentaires, onPress }) => {
  const nbComments = commentaires.filter(c => c.auditeur_id === a.id).length;
  const score = parseInt(String(a.score_moyen)) || 0;
  return (
    <TouchableOpacity onPress={() => onPress(a)} activeOpacity={0.8}>
      <GlassCard style={acS.card}>
        {/* Header */}
        <View style={acS.header}>
          <Avatar name={a.name} size={40} />
          <View style={{ flex: 1 }}>
            <Text style={acS.name} numberOfLines={1}>{a.name}</Text>
            <Text style={acS.email} numberOfLines={1}>{a.email}</Text>
            <View style={acS.statusRow}>
              <View style={[acS.statusDot, { backgroundColor: a.is_active ? '#10b981' : '#64748b' }]} />
              <Text style={[acS.statusTxt, { color: a.is_active ? '#10b981' : '#64748b' }]}>
                {a.is_active ? 'Actif' : 'Inactif'}
              </Text>
            </View>
          </View>
          {score > 0 && <ScoreRing score={score} size={44} />}
        </View>

        {/* Stats */}
        <View style={acS.statsRow}>
          {[
            { val: a.nb_audits || 0, lbl: 'Audits', color: '#e2e8f0' },
            { val: a.nb_clotures || 0, lbl: 'Clôturés', color: '#10b981' },
            { val: nbComments, lbl: 'Cmntrs', color: TOKENS.COLORS.PRIMARY },
          ].map((s, i) => (
            <View key={i} style={acS.statBox}>
              <Text style={[acS.statVal, { color: s.color }]}>{s.val}</Text>
              <Text style={acS.statLbl}>{s.lbl}</Text>
            </View>
          ))}
        </View>

        {/* Footer */}
        <View style={acS.footer}>
          <View style={acS.levelBadge}>
            <Ionicons name="flash" size={12} color="#f59e0b" />
            <Text style={acS.levelTxt}>Niv. {a.level || 1} · {a.xp || 0} xp</Text>
          </View>
          <Text style={acS.detailsTxt}>Détails →</Text>
        </View>
      </GlassCard>
    </TouchableOpacity>
  );
};
const acS = StyleSheet.create({
  card: { padding: 14, marginBottom: 10 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 12 },
  name: { fontSize: 14, fontWeight: '900', color: '#f1f5f9', marginBottom: 2 },
  email: { fontSize: 10, color: '#64748b', marginBottom: 4 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusTxt: { fontSize: 9, fontWeight: '900', textTransform: 'uppercase' },
  statsRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  statBox: { flex: 1, alignItems: 'center', paddingVertical: 8, backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
  statVal: { fontSize: 16, fontWeight: '900' },
  statLbl: { fontSize: 8, color: '#64748b', fontWeight: '900', textTransform: 'uppercase', marginTop: 2 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)', paddingTop: 10 },
  levelBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: '#f59e0b10', borderRadius: 8 },
  levelTxt: { fontSize: 10, color: '#f59e0b', fontWeight: '900' },
  detailsTxt: { fontSize: 10, color: TOKENS.COLORS.PRIMARY, fontWeight: '700' },
});

// ── Auditeur Modal ──────────────────────────────────────────────
const AuditeurModal: React.FC<{ auditeur: Auditeur; commentaires: Commentaire[]; onClose: () => void }> = ({ auditeur: a, commentaires, onClose }) => {
  const myComments = commentaires.filter(c => c.auditeur_id === a.id);
  const score = parseInt(String(a.score_moyen)) || 0;
  return (
    <Modal visible animationType="slide" transparent>
      <View style={amS.overlay}>
        <View style={amS.card}>
          {/* Header */}
          <View style={amS.header}>
            <Avatar name={a.name} size={52} />
            <View style={{ flex: 1 }}>
              <Text style={amS.name}>{a.name}</Text>
              <Text style={amS.email}>{a.email}</Text>
              <View style={amS.badgesRow}>
                <View style={amS.levelBadge}>
                  <Ionicons name="flash" size={11} color="#f59e0b" />
                  <Text style={amS.levelTxt}>Niv. {a.level || 1} · {a.xp || 0} xp</Text>
                </View>
                <View style={amS.streakBadge}>
                  <Ionicons name="trending-up" size={11} color="#10b981" />
                  <Text style={amS.streakTxt}>{a.streak || 0}j streak</Text>
                </View>
              </View>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 8 }}>
              {score > 0 && <ScoreRing score={score} size={52} />}
              <TouchableOpacity onPress={onClose} style={amS.closeBtn}>
                <Ionicons name="close" size={16} color="#64748b" />
              </TouchableOpacity>
            </View>
          </View>

          {/* KPIs */}
          <View style={amS.kpiRow}>
            {[
              { lbl: 'Audits totaux', val: a.nb_audits || 0, color: '#e2e8f0' },
              { lbl: 'Clôturés', val: a.nb_clotures || 0, color: '#10b981' },
              { lbl: 'Commentaires', val: myComments.length, color: TOKENS.COLORS.PRIMARY },
            ].map((k, i) => (
              <View key={i} style={amS.kpi}>
                <Text style={[amS.kpiVal, { color: k.color }]}>{k.val}</Text>
                <Text style={amS.kpiLbl}>{k.lbl}</Text>
              </View>
            ))}
          </View>

          {/* Comments */}
          <Text style={amS.sectionLbl}>💬 Commentaires</Text>
          <ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>
            {myComments.length === 0 ? (
              <Text style={{ color: '#64748b', fontSize: 12, fontStyle: 'italic', textAlign: 'center', paddingVertical: 20 }}>
                Aucun commentaire pour cet auditeur.
              </Text>
            ) : (
              myComments.map((c, i) => <CommentCard key={i} c={c} />)
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
const amS = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  card: { backgroundColor: '#0e1420', borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', padding: 24, maxHeight: '90%' },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 20 },
  name: { fontSize: 16, fontWeight: '900', color: '#f1f5f9', marginBottom: 2 },
  email: { fontSize: 11, color: '#64748b', marginBottom: 8 },
  badgesRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  levelBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: '#f59e0b10', borderRadius: 8 },
  levelTxt: { fontSize: 10, color: '#f59e0b', fontWeight: '900' },
  streakBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: '#10b98110', borderRadius: 8 },
  streakTxt: { fontSize: 10, color: '#10b981', fontWeight: '900' },
  closeBtn: { width: 30, height: 30, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center', justifyContent: 'center' },
  kpiRow: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.06)', marginBottom: 16 },
  kpi: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRightWidth: 1, borderRightColor: 'rgba(255,255,255,0.06)' },
  kpiVal: { fontSize: 22, fontWeight: '900' },
  kpiLbl: { fontSize: 9, color: '#64748b', fontWeight: '900', textTransform: 'uppercase', marginTop: 2 },
  sectionLbl: { fontSize: 11, fontWeight: '900', color: '#64748b', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 },
});

// ── Manager Section ─────────────────────────────────────────────
const ManagerSection: React.FC<{ manager: Manager; auditeurs: Auditeur[]; commentaires: Commentaire[] }> = ({ manager, auditeurs, commentaires }) => {
  const [open, setOpen] = useState(true);
  const [selected, setSelected] = useState<Auditeur | null>(null);
  const myAuditeurs = auditeurs.filter(a => a.manager_id === manager.id);
  const myComments = commentaires.filter(c => myAuditeurs.some(a => a.id === c.auditeur_id));

  return (
    <GlassCard style={msS.card}>
      {/* Manager row */}
      <TouchableOpacity onPress={() => setOpen(v => !v)} style={msS.managerRow}>
        <Avatar name={manager.name} size={48} />
        <View style={{ flex: 1 }}>
          <View style={msS.managerNameRow}>
            <Text style={msS.managerName}>{manager.name}</Text>
            <View style={msS.managerBadge}>
              <Text style={msS.managerBadgeTxt}>Manager</Text>
            </View>
            <View style={[msS.activeBadge, { backgroundColor: manager.is_active ? '#10b98118' : '#64748b18' }]}>
              <Text style={[msS.activeBadgeTxt, { color: manager.is_active ? '#10b981' : '#64748b' }]}>
                {manager.is_active ? '● Actif' : '○ Inactif'}
              </Text>
            </View>
          </View>
          <Text style={msS.managerEmail}>{manager.email}</Text>
        </View>
        <View style={msS.managerStats}>
          <View style={{ alignItems: 'center' }}>
            <Text style={msS.managerStatVal}>{myAuditeurs.length}</Text>
            <Text style={msS.managerStatLbl}>Auditeurs</Text>
          </View>
          <View style={msS.divider} />
          <View style={{ alignItems: 'center' }}>
            <Text style={[msS.managerStatVal, { color: TOKENS.COLORS.PRIMARY }]}>{myComments.length}</Text>
            <Text style={msS.managerStatLbl}>Cmntrs</Text>
          </View>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color="#64748b" />
      </TouchableOpacity>

      {/* Body */}
      {open && (
        <View style={msS.body}>
          {myAuditeurs.length === 0 ? (
            <Text style={msS.emptyTxt}>Aucun auditeur assigné à ce manager.</Text>
          ) : (
            <>
              {myAuditeurs.map(a => (
                <AuditeurCard key={a.id} a={a} commentaires={commentaires} onPress={setSelected} />
              ))}
              {/* Recent comments */}
              {myComments.length > 0 && (
                <View style={msS.commentsSection}>
                  <Text style={msS.commentsSectionLbl}>💬 Commentaires récents</Text>
                  {myComments.slice(0, 4).map((c, i) => <CommentCard key={i} c={c} />)}
                  {myComments.length > 4 && (
                    <Text style={msS.moreComments}>+ {myComments.length - 4} autres commentaires</Text>
                  )}
                </View>
              )}
            </>
          )}
        </View>
      )}

      {selected && (
        <AuditeurModal auditeur={selected} commentaires={commentaires} onClose={() => setSelected(null)} />
      )}
    </GlassCard>
  );
};
const msS = StyleSheet.create({
  card: { padding: 0, marginBottom: 12, overflow: 'hidden' },
  managerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  managerNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 3 },
  managerName: { fontSize: 14, fontWeight: '900', color: '#f1f5f9' },
  managerBadge: { paddingHorizontal: 7, paddingVertical: 2, backgroundColor: TOKENS.COLORS.PRIMARY + '18', borderRadius: 6 },
  managerBadgeTxt: { fontSize: 8, fontWeight: '900', color: TOKENS.COLORS.PRIMARY, textTransform: 'uppercase' },
  activeBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  activeBadgeTxt: { fontSize: 8, fontWeight: '900' },
  managerEmail: { fontSize: 10, color: '#64748b' },
  managerStats: { flexDirection: 'row', alignItems: 'center', gap: 12, marginRight: 8 },
  managerStatVal: { fontSize: 20, fontWeight: '900', color: '#f1f5f9', textAlign: 'center' },
  managerStatLbl: { fontSize: 8, color: '#64748b', fontWeight: '900', textTransform: 'uppercase' },
  divider: { width: 1, height: 32, backgroundColor: 'rgba(255,255,255,0.06)' },
  body: { paddingHorizontal: 12, paddingBottom: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)' },
  emptyTxt: { color: '#64748b', fontSize: 12, fontStyle: 'italic', textAlign: 'center', paddingVertical: 20 },
  commentsSection: { backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: 14, padding: 12, marginTop: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  commentsSectionLbl: { fontSize: 9, fontWeight: '900', color: '#64748b', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 },
  moreComments: { fontSize: 10, color: TOKENS.COLORS.PRIMARY, fontWeight: '700', textAlign: 'center', marginTop: 6 },
});

// ── All Commentaires ────────────────────────────────────────────
const AllCommentaires: React.FC<{ commentaires: Commentaire[]; search: string }> = ({ commentaires, search }) => {
  const filtered = commentaires.filter(c =>
    !search ||
    c.texte?.toLowerCase().includes(search) ||
    c.auditeur_name?.toLowerCase().includes(search) ||
    (c.zone ?? '').toLowerCase().includes(search)
  );
  return (
    <GlassCard style={{ padding: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 }}>
        <Ionicons name="chatbubbles" size={16} color="#64748b" />
        <Text style={{ fontSize: 11, fontWeight: '900', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1 }}>
          Tous les commentaires
        </Text>
        <View style={{ marginLeft: 'auto', paddingHorizontal: 7, paddingVertical: 3, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 8 }}>
          <Text style={{ fontSize: 10, color: '#64748b', fontWeight: '900' }}>{filtered.length}</Text>
        </View>
      </View>
      {filtered.length === 0 ? (
        <Text style={{ color: '#64748b', fontSize: 12, fontStyle: 'italic', textAlign: 'center', paddingVertical: 20 }}>
          Aucun commentaire trouvé.
        </Text>
      ) : (
        filtered.map((c, i) => <CommentCard key={i} c={c} />)
      )}
    </GlassCard>
  );
};

// ══ MAIN SCREEN ════════════════════════════════════════════════
export default function EquipesScreen() {
  const c = useAppColors();
  const [data, setData] = useState<{ managers: Manager[]; auditeurs: Auditeur[]; commentaires: Commentaire[]; stats: Stats } | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'equipes' | 'commentaires'>('equipes');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: res } = await api.get('/equipes');
      setData(res);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const managers = data?.managers || [];
  const auditeurs = data?.auditeurs || [];
  const commentaires = data?.commentaires || [];
  const stats = data?.stats || {};
  const sansManager = auditeurs.filter(a => !a.manager_id || !managers.find(m => m.id === a.manager_id));

  const filteredManagers = managers.filter(m =>
    !search ||
    m.name.toLowerCase().includes(search.toLowerCase()) ||
    auditeurs.filter(a => a.manager_id === m.id).some(a => a.name.toLowerCase().includes(search.toLowerCase()))
  );

  const kpis = [
    { label: 'Managers', val: stats.nb_managers ?? managers.length, color: TOKENS.COLORS.PRIMARY, bg: TOKENS.COLORS.PRIMARY + '15' },
    { label: 'Auditeurs', val: stats.nb_auditeurs ?? auditeurs.length, color: '#38bdf8', bg: '#38bdf815' },
    { label: 'Actifs', val: stats.auditeurs_actifs ?? auditeurs.filter(a => a.is_active).length, color: '#10b981', bg: '#10b98115' },
    { label: 'Cmntrs', val: commentaires.length, color: '#f59e0b', bg: '#f59e0b15' },
  ];

  return (
    <MainBackground>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* HEADER */}
        <View style={s.header}>
          <View style={{ flex: 1 }}>
            <Text style={s.h1}>
              Équipes <Text style={{ color: TOKENS.COLORS.PRIMARY }}>& Commentaires</Text>
            </Text>
            <Text style={s.subtitle}>Vue d'ensemble des managers, auditeurs et leurs retours terrain.</Text>
          </View>
        </View>

        {/* KPI PILLS */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
          <View style={{ flexDirection: 'row', gap: 8, paddingRight: 16 }}>
            {kpis.map((k, i) => (
              <View key={i} style={[s.kpiPill, { backgroundColor: k.bg }]}>
                <Text style={[s.kpiVal, { color: k.color }]}>{k.val}</Text>
                <Text style={s.kpiLbl}>{k.label}</Text>
              </View>
            ))}
          </View>
        </ScrollView>

        {/* TABS + SEARCH */}
        <View style={s.tabSearchRow}>
          <View style={s.tabContainer}>
            <TouchableOpacity onPress={() => setTab('equipes')}
              style={[s.tabBtn, tab === 'equipes' && { backgroundColor: '#fff' }]}>
              <Ionicons name="people" size={13} color={tab === 'equipes' ? '#0f172a' : '#64748b'} />
              <Text style={[s.tabTxt, { color: tab === 'equipes' ? '#0f172a' : '#64748b' }]}>Équipes</Text>
              <View style={[s.tabCount, tab === 'equipes' && { backgroundColor: TOKENS.COLORS.PRIMARY + '20' }]}>
                <Text style={[s.tabCountTxt, { color: tab === 'equipes' ? TOKENS.COLORS.PRIMARY : '#64748b' }]}>{managers.length}</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setTab('commentaires')}
              style={[s.tabBtn, tab === 'commentaires' && { backgroundColor: '#fff' }]}>
              <Ionicons name="chatbubbles" size={13} color={tab === 'commentaires' ? '#0f172a' : '#64748b'} />
              <Text style={[s.tabTxt, { color: tab === 'commentaires' ? '#0f172a' : '#64748b' }]}>Commentaires</Text>
              <View style={[s.tabCount, tab === 'commentaires' && { backgroundColor: TOKENS.COLORS.PRIMARY + '20' }]}>
                <Text style={[s.tabCountTxt, { color: tab === 'commentaires' ? TOKENS.COLORS.PRIMARY : '#64748b' }]}>{commentaires.length}</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* SEARCH */}
        <View style={[s.searchBox, { backgroundColor: c.surfaceMuted, borderColor: c.border ?? 'rgba(255,255,255,0.1)' }]}>
          <Ionicons name="search" size={15} color={c.textMuted} />
          <TextInput
            value={search} onChangeText={setSearch}
            placeholder={tab === 'equipes' ? 'Rechercher un membre...' : 'Rechercher un commentaire...'}
            placeholderTextColor={c.textMuted}
            style={[s.searchInput, { color: c.text }]}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={15} color={c.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* CONTENT */}
        {loading ? (
          <View style={s.loadingContainer}>
            <ActivityIndicator size="large" color={TOKENS.COLORS.PRIMARY} />
            <Text style={{ color: '#94a3b8', marginTop: 8, fontSize: 13 }}>Chargement des équipes...</Text>
          </View>
        ) : tab === 'equipes' ? (
          <>
            {filteredManagers.map(m => (
              <ManagerSection key={m.id} manager={m} auditeurs={auditeurs} commentaires={commentaires} />
            ))}
            {sansManager.length > 0 && (
              <GlassCard style={{ padding: 16, borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.1)' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                  <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="person" size={18} color="#64748b" />
                  </View>
                  <View>
                    <Text style={{ fontSize: 13, fontWeight: '900', color: '#94a3b8' }}>Auditeurs non assignés</Text>
                    <Text style={{ fontSize: 10, color: '#64748b' }}>{sansManager.length} auditeur{sansManager.length > 1 ? 's' : ''} sans manager</Text>
                  </View>
                </View>
                {sansManager.map(a => (
                  <AuditeurCard key={a.id} a={a} commentaires={commentaires} onPress={() => {}} />
                ))}
              </GlassCard>
            )}
            {managers.length === 0 && auditeurs.length === 0 && (
              <View style={s.emptyState}>
                <Ionicons name="people-outline" size={40} color="#334155" />
                <Text style={{ color: '#64748b', fontSize: 13, marginTop: 12 }}>Aucune équipe trouvée.</Text>
              </View>
            )}
          </>
        ) : (
          <AllCommentaires commentaires={commentaires} search={search} />
        )}

      </ScrollView>
    </MainBackground>
  );
}

const s = StyleSheet.create({
  scroll: { padding: 16, paddingTop: 52, paddingBottom: 100 },
  header: { marginBottom: 16 },
  h1: { fontSize: 26, fontWeight: '900', color: '#f1f5f9' },
  subtitle: { fontSize: 12, color: '#64748b', marginTop: 4 },
  kpiPill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16 },
  kpiVal: { fontSize: 20, fontWeight: '900' },
  kpiLbl: { fontSize: 10, color: '#64748b', fontWeight: '700' },
  tabSearchRow: { marginBottom: 10 },
  tabContainer: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 14, padding: 4, gap: 4, marginBottom: 10 },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 9, borderRadius: 11 },
  tabTxt: { fontSize: 11, fontWeight: '900' },
  tabCount: { paddingHorizontal: 5, paddingVertical: 2, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.08)' },
  tabCountTxt: { fontSize: 9, fontWeight: '900' },
  searchBox: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, height: 44, borderRadius: 12, borderWidth: 1, gap: 8, marginBottom: 16 },
  searchInput: { flex: 1, fontSize: 13 },
  loadingContainer: { paddingVertical: 60, alignItems: 'center' },
  emptyState: { paddingVertical: 60, alignItems: 'center' },
});