import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { ApiBoundary } from '../../components/shared/ApiBoundary';
import { trackerApi } from '../../api/platformApi';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

const { width: SCREEN_W } = Dimensions.get('window');

// ─── Types (calqués sur le backend web) ────────────────────────────────────
type AudStat = {
  id: number;
  name: string;
  role?: string;
  totalMissions?: number;
  enCours?: number;
  terminees?: number;
  enRetard?: number;
  scoreMoyen?: number;
  tauxConformite?: number;
  actionsOuvertes?: number;
  actionsCloturees?: number;
  actionsEnRetard?: number;
  criteresSsh?: number;
  sshExecutes?: number;
  streak?: number;
  level?: number;
  xp?: number;
  badges?: string[];
  tendanceScore?: 'up' | 'down' | 'stable';
  deltaScore?: number;
};

type ActionItem = {
  id: number;
  description: string;
  type: string;
  statut: string;
  responsable?: string;
  dateLimite?: string | null;
  overdue?: boolean;
  zone?: string;
};

type TrackerData = {
  totalMissions?: number;
  enCours?: number;
  termineesMonth?: number;
  tauxConformiteMoyen?: number;
  actionsOuvertes?: number;
  actionsEnRetard?: number;
  criteresSshTotal?: number;
  sshExecutesTotal?: number;
  alertesActives?: number;
  auditeurs?: AudStat[];
  auditeurStats?: AudStat[];
  actionsRecentes?: ActionItem[];
};

type TabId = 'equipe' | 'actions' | 'ssh';

// ─── Mini composants ────────────────────────────────────────────────────────

function scoreColor(s: number): string {
  if (s >= 85) return '#10b981';
  if (s >= 70) return '#f59e0b';
  return '#ef4444';
}

function scoreBg(s: number): string {
  if (s >= 85) return 'rgba(16,185,129,0.12)';
  if (s >= 70) return 'rgba(245,158,11,0.12)';
  return 'rgba(239,68,68,0.12)';
}

const RANK_MEDALS = ['🥇', '🥈', '🥉'];

// KPI Card
function KpiCard({
  label,
  value,
  color,
  bg,
  c,
}: {
  label: string;
  value: string | number;
  color: string;
  bg: string;
  c: ReturnType<typeof useAppColors>;
}) {
  return (
    <View style={[kpiStyles.wrap, { backgroundColor: bg }]}>
      <Text style={[kpiStyles.val, { color }]}>{String(value)}</Text>
      <Text style={[kpiStyles.lbl, { color: c.textMuted }]}>{label}</Text>
    </View>
  );
}

const kpiStyles = StyleSheet.create({
  wrap: {
    flex: 1,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    minWidth: (SCREEN_W - 64) / 2,
  },
  val: { fontSize: 22, fontWeight: '700', lineHeight: 26 },
  lbl: { fontSize: 11, marginTop: 4, textAlign: 'center' },
});

// Progress Bar
function ProgressBar({ value, color }: { value: number; color: string }) {
  return (
    <View style={pbStyles.track}>
      <View style={[pbStyles.fill, { width: `${Math.min(value, 100)}%`, backgroundColor: color }]} />
    </View>
  );
}
const pbStyles = StyleSheet.create({
  track: { height: 6, backgroundColor: 'rgba(0,0,0,0.08)', borderRadius: 4, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 4 },
});

// Badge pill
function StatusPill({ label, color, bg }: { label: string; color: string; bg: string }) {
  return (
    <View style={[pillS.wrap, { backgroundColor: bg }]}>
      <Text style={[pillS.txt, { color }]}>{label}</Text>
    </View>
  );
}
const pillS = StyleSheet.create({
  wrap: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  txt: { fontSize: 10, fontWeight: '700' },
});

// ─── Auditeur Card ──────────────────────────────────────────────────────────
function AuditeurCard({ auditeur: a, rank, c }: { auditeur: AudStat; rank: number; c: ReturnType<typeof useAppColors> }) {
  const [expanded, setExpanded] = useState(false);
  const score = a.scoreMoyen ?? 0;
  const sshPct = (a.criteresSsh ?? 0) > 0
    ? Math.round(((a.sshExecutes ?? 0) / (a.criteresSsh ?? 1)) * 100)
    : 0;
  const medal = RANK_MEDALS[rank - 1] ?? null;
  const hasRetard = (a.actionsEnRetard ?? 0) > 0;

  return (
    <GlassCard
      style={[
        audStyles.card,
        hasRetard ? { borderColor: 'rgba(239,68,68,0.25)', borderWidth: 1 } : undefined,
      ]}
    >
      {/* Header row */}
      <TouchableOpacity style={audStyles.row} onPress={() => setExpanded(v => !v)} activeOpacity={0.7}>
        {/* Avatar */}
        <View style={[audStyles.avatar, { backgroundColor: 'rgba(59,130,246,0.12)' }]}>
          <Text style={[audStyles.avatarTxt, { color: '#3b82f6' }]}>
            {a.name.slice(0, 2).toUpperCase()}
          </Text>
          {a.level != null && (
            <View style={audStyles.levelBadge}>
              <Text style={audStyles.levelTxt}>{a.level}</Text>
            </View>
          )}
        </View>

        {/* Name + XP */}
        <View style={{ flex: 1, marginHorizontal: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {medal && <Text style={{ fontSize: 14 }}>{medal}</Text>}
            <Text style={[audStyles.name, { color: c.text }]} numberOfLines={1}>
              {a.name}
            </Text>
            {hasRetard && (
              <View style={audStyles.retardBadge}>
                <Text style={{ color: '#ef4444', fontSize: 9, fontWeight: '700' }}>
                  ⚠ {a.actionsEnRetard}
                </Text>
              </View>
            )}
          </View>
          {a.xp != null && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 5 }}>
              <View style={{ flex: 1 }}>
                <ProgressBar value={(a.xp % 1000) / 10} color="#3b82f6" />
              </View>
              <Text style={{ fontSize: 10, color: c.textMuted }}>{a.xp % 1000}/1000 xp</Text>
            </View>
          )}
        </View>

        {/* Score */}
        <View style={[audStyles.scoreBox, { backgroundColor: scoreBg(score) }]}>
          <Text style={[audStyles.scoreVal, { color: scoreColor(score) }]}>
            {score > 0 ? `${score}%` : '—'}
          </Text>
          <Text style={{ fontSize: 9, color: scoreColor(score), opacity: 0.7, marginTop: 1 }}>Score</Text>
        </View>

        <Text style={{ color: c.textMuted, fontSize: 16, marginLeft: 6 }}>
          {expanded ? '▲' : '▼'}
        </Text>
      </TouchableOpacity>

      {/* Stats grid */}
      <View style={audStyles.statsGrid}>
        {[
          { lbl: 'Missions', val: String(a.totalMissions ?? 0), sub: `${a.enCours ?? 0} en cours`, color: c.text },
          { lbl: 'Actions', val: String(a.actionsOuvertes ?? 0), sub: `${a.actionsCloturees ?? 0} clôt.`, color: hasRetard ? '#ef4444' : '#f59e0b' },
          { lbl: 'Conform.', val: `${a.tauxConformite ?? 0}%`, sub: a.tendanceScore === 'up' ? `↑${a.deltaScore}` : a.tendanceScore === 'down' ? `↓${a.deltaScore}` : '—', color: scoreColor(a.tauxConformite ?? 0) },
          { lbl: 'SSH', val: `${a.sshExecutes ?? 0}/${a.criteresSsh ?? 0}`, sub: `${sshPct}%`, color: '#8b5cf6' },
        ].map((s, i) => (
          <View key={i} style={[audStyles.statCell, i < 3 && { borderRightWidth: 0.5, borderRightColor: 'rgba(0,0,0,0.08)' }]}>
            <Text style={[audStyles.statVal, { color: s.color }]}>{s.val}</Text>
            <Text style={[audStyles.statLbl, { color: c.textMuted }]}>{s.lbl}</Text>
            <Text style={[audStyles.statSub, { color: c.textMuted }]}>{s.sub}</Text>
          </View>
        ))}
      </View>

      {/* Expanded: SSH progress */}
      {expanded && (a.criteresSsh ?? 0) > 0 && (
        <View style={[audStyles.sshBlock, { backgroundColor: 'rgba(139,92,246,0.07)', borderColor: 'rgba(139,92,246,0.15)', borderWidth: 1 }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}>
            <Text style={{ fontSize: 10, fontWeight: '700', color: '#8b5cf6' }}>SSH exécutés</Text>
            <Text style={{ fontSize: 10, fontWeight: '700', color: '#8b5cf6' }}>{sshPct}%</Text>
          </View>
          <ProgressBar value={sshPct} color="#8b5cf6" />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
            <Text style={{ fontSize: 9, color: c.textMuted }}>{a.sshExecutes} exécutés</Text>
            <Text style={{ fontSize: 9, color: c.textMuted }}>{(a.criteresSsh ?? 0) - (a.sshExecutes ?? 0)} restants</Text>
          </View>
        </View>
      )}

      {/* Badges */}
      {expanded && (a.badges?.length ?? 0) > 0 && (
        <View style={{ marginTop: 10 }}>
          <Text style={{ fontSize: 10, color: c.textMuted, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.8 }}>Badges</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: 'row' }}>
            {a.badges!.map(b => (
              <View key={b} style={[audStyles.badge, { backgroundColor: 'rgba(0,0,0,0.05)' }]}>
                <Text style={{ fontSize: 10, color: c.text, fontWeight: '600' }}>{b.replace('_', ' ')}</Text>
              </View>
            ))}
          </ScrollView>
        </View>
      )}
    </GlassCard>
  );
}

const audStyles = StyleSheet.create({
  card: { marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 42, height: 42, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarTxt: { fontSize: 13, fontWeight: '700' },
  levelBadge: {
    position: 'absolute', bottom: -4, right: -4,
    width: 16, height: 16, borderRadius: 8,
    backgroundColor: '#3b82f6',
    alignItems: 'center', justifyContent: 'center',
  },
  levelTxt: { fontSize: 8, color: '#fff', fontWeight: '700' },
  name: { fontSize: 14, fontWeight: '700' },
  retardBadge: {
    paddingHorizontal: 6, paddingVertical: 2,
    backgroundColor: 'rgba(239,68,68,0.1)', borderRadius: 6,
  },
  scoreBox: {
    paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 10, alignItems: 'center',
  },
  scoreVal: { fontSize: 15, fontWeight: '700' },
  statsGrid: {
    flexDirection: 'row',
    marginTop: 12,
    borderTopWidth: 0.5,
    borderTopColor: 'rgba(0,0,0,0.07)',
    paddingTop: 10,
  },
  statCell: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  statVal: { fontSize: 14, fontWeight: '700' },
  statLbl: { fontSize: 9, marginTop: 2, textTransform: 'uppercase', letterSpacing: 0.5 },
  statSub: { fontSize: 9, marginTop: 1 },
  sshBlock: { marginTop: 10, borderRadius: 10, padding: 10 },
  badge: {
    paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: 8, marginRight: 6,
  },
});

// ─── Action Card ────────────────────────────────────────────────────────────
function ActionCard({ action: a, c }: { action: ActionItem; c: ReturnType<typeof useAppColors> }) {
  const isClosed = a.statut === 'CLOTUREE';
  const isOverdue = a.overdue && !isClosed;

  const statusColor = isClosed ? '#10b981'
    : a.statut === 'EN_COURS' ? '#f59e0b'
    : isOverdue ? '#ef4444'
    : '#3b82f6';

  const statusLabel = isClosed ? '✓ Clôturée'
    : a.statut === 'EN_COURS' ? 'En cours'
    : isOverdue ? '⚠ En retard'
    : 'Ouverte';

  return (
    <GlassCard style={[actStyles.card, isOverdue && { borderColor: 'rgba(239,68,68,0.2)', borderWidth: 1 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <StatusPill label={statusLabel} color={statusColor} bg={`${statusColor}18`} />
        <StatusPill
          label={a.type === 'CORRECTIVE' ? 'Corrective' : 'Préventive'}
          color={c.textMuted}
          bg="rgba(0,0,0,0.05)"
        />
      </View>
      <Text style={[actStyles.desc, { color: isClosed ? c.textMuted : c.text }]} numberOfLines={2}>
        {a.description}
      </Text>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
        <Text style={[actStyles.meta, { color: c.textMuted }]}>
          👤 {a.responsable && a.responsable !== 'N/A' ? a.responsable : 'Non assigné'}
        </Text>
        {a.dateLimite && (
          <Text style={[actStyles.meta, { color: isOverdue ? '#ef4444' : c.textMuted }]}>
            📅 {a.dateLimite}
          </Text>
        )}
      </View>
      {a.zone && a.zone !== 'N/A' && (
        <Text style={[actStyles.meta, { color: c.textMuted, marginTop: 4 }]}>📍 {a.zone}</Text>
      )}
    </GlassCard>
  );
}

const actStyles = StyleSheet.create({
  card: { marginBottom: 10 },
  desc: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
  meta: { fontSize: 11 },
});

// ─── SSH Tab ────────────────────────────────────────────────────────────────
function SshTab({ auditeurs, sshTotal, sshExecutes, sshPct, c }: {
  auditeurs: AudStat[];
  sshTotal: number;
  sshExecutes: number;
  sshPct: number;
  c: ReturnType<typeof useAppColors>;
}) {
  return (
    <View>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
        {[
          { lbl: 'Critères SSH', val: sshTotal, color: '#8b5cf6', bg: 'rgba(139,92,246,0.08)' },
          { lbl: 'Exécutés', val: sshExecutes, color: '#10b981', bg: 'rgba(16,185,129,0.08)' },
          { lbl: 'Couverture', val: `${sshPct}%`, color: sshPct >= 80 ? '#10b981' : '#f59e0b', bg: sshPct >= 80 ? 'rgba(16,185,129,0.08)' : 'rgba(245,158,11,0.08)' },
        ].map((k, i) => (
          <KpiCard key={i} label={k.lbl} value={k.val} color={k.color} bg={k.bg} c={c} />
        ))}
      </View>
      {auditeurs.filter(a => (a.criteresSsh ?? 0) > 0).map(a => {
        const pct = (a.criteresSsh ?? 0) > 0
          ? Math.round(((a.sshExecutes ?? 0) / (a.criteresSsh ?? 1)) * 100)
          : 0;
        const barColor = pct >= 80 ? '#10b981' : pct >= 50 ? '#f59e0b' : '#ef4444';
        return (
          <GlassCard key={a.id} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={[sshS.avatar, { backgroundColor: 'rgba(59,130,246,0.1)' }]}>
                  <Text style={{ fontSize: 10, color: '#3b82f6', fontWeight: '700' }}>
                    {a.name.slice(0, 2).toUpperCase()}
                  </Text>
                </View>
                <Text style={[sshS.name, { color: c.text }]}>{a.name}</Text>
              </View>
              <Text style={{ fontWeight: '700', fontSize: 14, color: barColor }}>{pct}%</Text>
            </View>
            <ProgressBar value={pct} color={barColor} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 }}>
              <Text style={{ fontSize: 9, color: '#8b5cf6', fontWeight: '600' }}>{a.sshExecutes ?? 0} exécutés</Text>
              <Text style={{ fontSize: 9, color: c.textMuted }}>{(a.criteresSsh ?? 0) - (a.sshExecutes ?? 0)} restants</Text>
            </View>
          </GlassCard>
        );
      })}
    </View>
  );
}

const sshS = StyleSheet.create({
  avatar: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 13, fontWeight: '600' },
});

// ─── Leaderboard podium ─────────────────────────────────────────────────────
function Podium({ auditeurs, c }: { auditeurs: AudStat[]; c: ReturnType<typeof useAppColors> }) {
  const top3 = [...auditeurs].sort((a, b) => (b.scoreMoyen ?? 0) - (a.scoreMoyen ?? 0)).slice(0, 3);
  if (top3.length < 2) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
      {top3.map((a, i) => (
        <GlassCard
          key={a.id}
          style={[
            podS.card,
            i === 0 && { borderColor: 'rgba(245,158,11,0.35)', borderWidth: 1, backgroundColor: 'rgba(245,158,11,0.04)' },
          ]}
        >
          <Text style={{ fontSize: 18, textAlign: 'center' }}>{RANK_MEDALS[i]}</Text>
          <View style={[podS.avatar, { backgroundColor: 'rgba(59,130,246,0.12)' }]}>
            <Text style={{ color: '#3b82f6', fontSize: 11, fontWeight: '700' }}>
              {a.name.slice(0, 2).toUpperCase()}
            </Text>
          </View>
          <Text style={[podS.name, { color: c.text }]} numberOfLines={1}>
            {a.name.split(' ')[0]}
          </Text>
          <Text style={[podS.score, { color: scoreColor(a.scoreMoyen ?? 0) }]}>
            {(a.scoreMoyen ?? 0) > 0 ? `${a.scoreMoyen}%` : '—'}
          </Text>
        </GlassCard>
      ))}
    </View>
  );
}

const podS = StyleSheet.create({
  card: { flex: 1, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 6 },
  avatar: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginVertical: 6 },
  name: { fontSize: 11, fontWeight: '600', textAlign: 'center' },
  score: { fontSize: 16, fontWeight: '700', marginTop: 2 },
});

// ─── Main Screen ─────────────────────────────────────────────────────────────
export default function TrackerScreen() {
  const c = useAppColors();
  const [activeTab, setActiveTab] = useState<TabId>('equipe');
  const [refreshing, setRefreshing] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['tracker'],
    queryFn: () => trackerApi.get() as Promise<TrackerData>,
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const err = error instanceof Error ? error : error ? new Error(String(error)) : null;

  const auditeurs: AudStat[] = data?.auditeurs ?? data?.auditeurStats ?? [];
  const actions: ActionItem[] = data?.actionsRecentes ?? [];

  const totalMissions = data?.totalMissions ?? 0;
  const tauxConformite = data?.tauxConformiteMoyen ?? 0;
  const actionsEnRetard = data?.actionsEnRetard ?? 0;
  const sshTotal = data?.criteresSshTotal ?? 0;
  const sshExecutes = data?.sshExecutesTotal ?? 0;
  const sshPct = sshTotal > 0 ? Math.round((sshExecutes / sshTotal) * 100) : 0;
  const alertes = data?.alertesActives ?? 0;
  const termineesMonth = data?.termineesMonth ?? 0;

  const scoreEquipe = auditeurs.filter(a => (a.scoreMoyen ?? 0) > 0).length > 0
    ? Math.round(
        auditeurs
          .filter(a => (a.scoreMoyen ?? 0) > 0)
          .reduce((s, a) => s + (a.scoreMoyen ?? 0), 0) /
          auditeurs.filter(a => (a.scoreMoyen ?? 0) > 0).length
      )
    : 0;

  const sorted = [...auditeurs].sort((a, b) => (b.scoreMoyen ?? 0) - (a.scoreMoyen ?? 0));

  const TABS: { id: TabId; label: string; count: number }[] = [
    { id: 'equipe', label: 'Équipe', count: auditeurs.length },
    { id: 'actions', label: 'Actions', count: actions.filter(a => a.statut !== 'CLOTUREE').length },
    { id: 'ssh', label: 'SSH', count: sshExecutes },
  ];

  return (
    <MainBackground>
      <ApiBoundary loading={isLoading} error={err} onRetry={() => void refetch()}>
        <FlatList
          data={[1]} // hack pour avoir ListHeader + ListFooter avec refreshControl
          keyExtractor={() => 'main'}
          renderItem={() => null}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.textMuted} />
          }
          contentContainerStyle={[styles.container, { paddingBottom: TOKENS.SPACING.XXXL }]}
          ListHeaderComponent={
            <>
              {/* ── Header ── */}
              <View style={styles.header}>
                <View>
                  <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>
                    Mon{' '}
                    <Text style={{ color: '#3b82f6' }}>Tracker</Text>
                  </Text>
                  <Text style={[styles.subtitle, { color: c.textMuted }]}>
                    Activité, objectifs et récompenses
                  </Text>
                </View>
                {alertes > 0 && (
                  <View style={styles.alertBadge}>
                    <Text style={styles.alertTxt}>🔔 {alertes} alerte{alertes > 1 ? 's' : ''}</Text>
                  </View>
                )}
              </View>

              {/* ── Score équipe + missions ── */}
              <GlassCard style={styles.summaryCard}>
                <View style={styles.summaryRow}>
                  <View style={styles.summaryItem}>
                    <Text style={[styles.summaryVal, { color: c.text }]}>
                      {scoreEquipe > 0 ? `${scoreEquipe}%` : '—'}
                    </Text>
                    <Text style={[styles.summaryLbl, { color: c.textMuted }]}>Score équipe</Text>
                  </View>
                  <View style={[styles.divider, { backgroundColor: c.border }]} />
                  <View style={styles.summaryItem}>
                    <Text style={[styles.summaryVal, { color: c.text }]}>
                      {termineesMonth}
                      <Text style={[styles.summaryOf, { color: c.textMuted }]}> / {totalMissions}</Text>
                    </Text>
                    <Text style={[styles.summaryLbl, { color: c.textMuted }]}>Missions / mois</Text>
                  </View>
                </View>
              </GlassCard>

              {/* ── KPIs ── */}
              <View style={styles.kpiGrid}>
                <KpiCard label="Missions actives" value={data?.enCours ?? 0} color="#3b82f6" bg="rgba(59,130,246,0.08)" c={c} />
                <KpiCard
                  label="Conformité moy."
                  value={`${tauxConformite}%`}
                  color={tauxConformite >= 75 ? '#10b981' : '#f59e0b'}
                  bg={tauxConformite >= 75 ? 'rgba(16,185,129,0.08)' : 'rgba(245,158,11,0.08)'}
                  c={c}
                />
                <KpiCard
                  label="Actions en retard"
                  value={actionsEnRetard}
                  color={actionsEnRetard > 0 ? '#ef4444' : '#10b981'}
                  bg={actionsEnRetard > 0 ? 'rgba(239,68,68,0.08)' : 'rgba(16,185,129,0.08)'}
                  c={c}
                />
                <KpiCard label="SSH couverts" value={`${sshPct}%`} color="#8b5cf6" bg="rgba(139,92,246,0.08)" c={c} />
              </View>

              {/* ── Tabs ── */}
              <View style={[styles.tabRow, { borderBottomColor: c.border }]}>
                {TABS.map(tab => (
                  <TouchableOpacity
                    key={tab.id}
                    style={[styles.tab, activeTab === tab.id && styles.tabActive]}
                    onPress={() => setActiveTab(tab.id)}
                    activeOpacity={0.7}
                  >
                    <Text style={[
                      styles.tabTxt,
                      { color: activeTab === tab.id ? '#3b82f6' : c.textMuted },
                    ]}>
                      {tab.label}
                    </Text>
                    <View style={[
                      styles.tabBadge,
                      { backgroundColor: activeTab === tab.id ? 'rgba(59,130,246,0.12)' : 'rgba(0,0,0,0.06)' },
                    ]}>
                      <Text style={{ fontSize: 10, fontWeight: '700', color: activeTab === tab.id ? '#3b82f6' : c.textMuted }}>
                        {tab.count}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>

              {/* ── Tab content ── */}
              {activeTab === 'equipe' && (
                <View style={{ marginTop: 12 }}>
                  <Podium auditeurs={auditeurs} c={c} />
                  {sorted.length === 0 && (
                    <Text style={{ color: c.textMuted, textAlign: 'center', paddingVertical: 20 }}>
                      Aucun auditeur.
                    </Text>
                  )}
                  {sorted.map((a, i) => (
                    <AuditeurCard key={a.id} auditeur={a} rank={i + 1} c={c} />
                  ))}
                </View>
              )}

              {activeTab === 'actions' && (
                <View style={{ marginTop: 12 }}>
                  {actions.length === 0 && (
                    <Text style={{ color: c.textMuted, textAlign: 'center', paddingVertical: 20 }}>
                      Aucune action récente.
                    </Text>
                  )}
                  {actions.map(a => (
                    <ActionCard key={a.id} action={a} c={c} />
                  ))}
                </View>
              )}

              {activeTab === 'ssh' && (
                <View style={{ marginTop: 12 }}>
                  <SshTab
                    auditeurs={auditeurs}
                    sshTotal={sshTotal}
                    sshExecutes={sshExecutes}
                    sshPct={sshPct}
                    c={c}
                  />
                </View>
              )}

              {/* ── Badges équipe ── */}
              {auditeurs.some(a => (a.badges?.length ?? 0) > 0) && (
                <GlassCard style={{ marginTop: 16 }}>
                  <Text style={[styles.sectionTitle, { color: c.text }]}>🏅 Badges de l'équipe</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
                    {Array.from(new Set(auditeurs.flatMap(a => a.badges ?? []))).map(b => {
                      const owners = auditeurs
                        .filter(a => a.badges?.includes(b))
                        .map(a => a.name.split(' ')[0])
                        .join(', ');
                      return (
                        <View key={b} style={[badgeS.wrap, { backgroundColor: 'rgba(0,0,0,0.05)' }]}>
                          <Text style={[badgeS.lbl, { color: c.text }]}>{b.replace('_', ' ')}</Text>
                          <Text style={[badgeS.owners, { color: c.textMuted }]}>{owners}</Text>
                        </View>
                      );
                    })}
                  </ScrollView>
                </GlassCard>
              )}
            </>
          }
        />
      </ApiBoundary>
    </MainBackground>
  );
}

const badgeS = StyleSheet.create({
  wrap: {
    alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 12, marginRight: 8, minWidth: 70,
  },
  lbl: { fontSize: 11, fontWeight: '600', textAlign: 'center' },
  owners: { fontSize: 9, marginTop: 3, textAlign: 'center' },
});

const styles = StyleSheet.create({
  container: {
    padding: TOKENS.SPACING.LG,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: TOKENS.SPACING.LG,
  },
  h1: {
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 33,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 3,
  },
  alertBadge: {
    backgroundColor: 'rgba(239,68,68,0.1)',
    borderColor: 'rgba(239,68,68,0.2)',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  alertTxt: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ef4444',
  },
  summaryCard: {
    marginBottom: TOKENS.SPACING.MD,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryVal: {
    fontSize: 22,
    fontWeight: '700',
  },
  summaryOf: {
    fontSize: 14,
    fontWeight: '400',
  },
  summaryLbl: {
    fontSize: 11,
    marginTop: 3,
  },
  divider: {
    width: 1,
    height: 36,
    opacity: 0.2,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: TOKENS.SPACING.LG,
  },
  tabRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    marginBottom: 4,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: '#3b82f6',
  },
  tabTxt: {
    fontSize: 13,
    fontWeight: '600',
  },
  tabBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
});