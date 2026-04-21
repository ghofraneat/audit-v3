import React, { useState, useCallback, useMemo } from 'react';
import {
  FlatList,
  Text,
  StyleSheet,
  TouchableOpacity,
  View,
  TextInput,
  RefreshControl,
  ScrollView,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Animated } from 'react-native';
import {
  FileCheck,
  Flag,
  BarChart2,
  Award,
  Target,
  Search,
  MapPin,
  Calendar,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Image as ImageIcon,
  Filter,
  X,
} from 'lucide-react-native';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { ApiBoundary } from '../../components/shared/ApiBoundary';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';
import api from '../../api';

const { width } = Dimensions.get('window');

// â”€â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
interface HistAudit {
  id: number;
  planifId: number;
  auditId: number;
  typeAudit: string;
  zone: string;
  equipement: string;
  date: string;
  completedAt: string | null;
  checklistName: string;
  score: number;
  passingThreshold: number;
  checksOk: number;
  checksNok: number;
  totalChecks: number;
  observations: string | null;
  managerName: string;
  nbActions: number;
}

interface HistAction {
  id: number;
  description: string;
  type: string;
  statut: string;
  dateLimite: string | null;
  completedAt: string | null;
  commentaire: string | null;
  photoCount: number;
  zone: string;
  auditType: string;
}

interface HistStats {
  total: number;
  avgScore: number;
  bestScore: number;
  passRate: number;
  actionsClosees: number;
}

// â”€â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function formatDate(d: string | null): string {
  if (!d) return 'â€”';
  try {
    return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch { return d; }
}

function scoreColor(s: number, threshold = 70): string {
  return s >= threshold ? TOKENS.COLORS.EMERALD_500 : s >= threshold * 0.8 ? TOKENS.COLORS.AMBER_400 : TOKENS.COLORS.ROSE_500;
}

const TYPE_COLORS: Record<string, string> = {
  TECHNIQUE:  TOKENS.COLORS.SKY_400,
  SECURITE:   TOKENS.COLORS.ROSE_500,
  INTERNE:    TOKENS.COLORS.AMBER_400,
  EXTERNE:    TOKENS.COLORS.VIOLET_400,
  CERTIFICAT: TOKENS.COLORS.EMERALD_500,
  SOCIAL:     '#ec4899',
};
const getTypeColor = (t: string) => TYPE_COLORS[t] ?? TOKENS.COLORS.PRIMARY;

// â”€â”€â”€ KPI Card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function KpiCard({ icon: Icon, label, value, sub, accent }: {
  icon: any; label: string; value: string | number; sub?: string; accent?: string;
}) {
  const c = useAppColors();
  const color = accent ?? TOKENS.COLORS.PRIMARY;
  return (
    <GlassCard style={styles.kpiCard}>
      <View style={[styles.kpiIcon, { backgroundColor: `${color}20` }]}>
        <Icon size={16} color={color} />
      </View>
      <Text style={[styles.kpiLabel, { color: c.textMuted }]}>{label}</Text>
      <Text style={[styles.kpiValue, { color: c.text }]}>{value}</Text>
      {sub && <Text style={[styles.kpiSub, { color: c.textMuted }]}>{sub}</Text>}
    </GlassCard>
  );
}

// â”€â”€â”€ Audit Row â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function AuditRow({ audit, expanded, onToggle }: {
  audit: HistAudit;
  expanded: boolean;
  onToggle: () => void;
}) {
  const c = useAppColors();
  const passing = audit.score >= audit.passingThreshold;
  const typeColor = getTypeColor(audit.typeAudit);
  const sc = scoreColor(audit.score, audit.passingThreshold);

  return (
    <Animated.View>
      <GlassCard style={[styles.auditCard, expanded && { borderColor: TOKENS.COLORS.PRIMARY + '40' }]}>
        <TouchableOpacity activeOpacity={0.85} onPress={onToggle}>
          {/* Top row */}
          <View style={styles.auditTop}>
            <View style={styles.auditTopLeft}>
              {/* Type badge */}
              <View style={[styles.typeBadge, { backgroundColor: typeColor + '20', borderColor: typeColor + '40' }]}>
                <Text style={[styles.typeBadgeText, { color: typeColor }]}>{audit.typeAudit}</Text>
              </View>
              {/* Score */}
              <Text style={[styles.auditScore, { color: sc }]}>{audit.score}%</Text>
              {passing
                ? <TrendingUp size={14} color={TOKENS.COLORS.EMERALD_500} />
                : <TrendingDown size={14} color={TOKENS.COLORS.ROSE_500} />
              }
            </View>
            <View style={styles.auditTopRight}>
              {/* Conform badge */}
              <View style={[styles.conformBadge, {
                backgroundColor: passing ? TOKENS.COLORS.EMERALD_500 + '15' : TOKENS.COLORS.ROSE_500 + '15',
              }]}>
                {passing
                  ? <CheckCircle2 size={10} color={TOKENS.COLORS.EMERALD_500} />
                  : <AlertCircle size={10} color={TOKENS.COLORS.ROSE_500} />
                }
                <Text style={[styles.conformText, { color: passing ? TOKENS.COLORS.EMERALD_500 : TOKENS.COLORS.ROSE_500 }]}>
                  {passing ? 'Conforme' : 'Non conforme'}
                </Text>
              </View>
              <View style={[styles.expandBtn, expanded && { backgroundColor: TOKENS.COLORS.PRIMARY + '20' }]}>
                {expanded
                  ? <ChevronUp size={14} color={expanded ? TOKENS.COLORS.PRIMARY : c.textMuted} />
                  : <ChevronDown size={14} color={c.textMuted} />
                }
              </View>
            </View>
          </View>

          {/* Zone */}
          <View style={styles.auditZoneRow}>
            <MapPin size={12} color={TOKENS.COLORS.PRIMARY} />
            <Text style={[styles.auditZone, { color: c.text }]}>{audit.zone}</Text>
            {audit.equipement && audit.equipement !== 'N/A' && (
              <Text style={[styles.auditEquip, { color: c.textMuted }]}>Â· {audit.equipement}</Text>
            )}
          </View>

          {/* Date + checklist */}
          <View style={styles.auditMeta}>
            <View style={styles.auditMetaItem}>
              <Calendar size={11} color={c.textMuted} />
              <Text style={[styles.auditMetaText, { color: c.textMuted }]}>
                {formatDate(audit.completedAt || audit.date)}
              </Text>
            </View>
            <Text style={[styles.auditChecklist, { color: c.textMuted }]} numberOfLines={1}>
              {audit.checklistName}
            </Text>
          </View>

          {/* Score bar */}
          <View style={styles.scoreBarBg}>
            <View style={[styles.scoreBarFill, { width: `${audit.score}%` as any, backgroundColor: sc }]} />
          </View>
        </TouchableOpacity>

        {/* Expanded detail */}
        {expanded && (
          <Animated.View style={[styles.expandedDetail, { borderTopColor: c.border }]}>
            {/* Checklist results */}
            {audit.totalChecks > 0 && (
              <View style={styles.detailSection}>
                <Text style={[styles.detailLabel, { color: c.textMuted }]}>RÃ©sultats checklist</Text>
                {[
                  { l: 'Conformes', v: audit.checksOk, color: TOKENS.COLORS.EMERALD_500 },
                  { l: 'Non conformes', v: audit.checksNok, color: TOKENS.COLORS.ROSE_500 },
                ].map(r => (
                  <View key={r.l} style={styles.checkRow}>
                    <Text style={[styles.checkLabel, { color: c.textMuted }]}>{r.l}</Text>
                    <Text style={[styles.checkValue, { color: r.color }]}>{r.v}</Text>
                    <View style={styles.checkBarBg}>
                      <View style={[styles.checkBarFill, {
                        width: `${(r.v / audit.totalChecks) * 100}%` as any,
                        backgroundColor: r.color,
                      }]} />
                    </View>
                  </View>
                ))}
                {audit.nbActions > 0 && (
                  <View style={styles.actionsFlag}>
                    <Flag size={10} color={TOKENS.COLORS.AMBER_400} />
                    <Text style={[styles.actionsFlagText, { color: TOKENS.COLORS.AMBER_400 }]}>
                      {audit.nbActions} action{audit.nbActions > 1 ? 's' : ''} signalÃ©e{audit.nbActions > 1 ? 's' : ''}
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* Observations */}
            {audit.observations && (
              <View style={styles.detailSection}>
                <Text style={[styles.detailLabel, { color: c.textMuted }]}>Observations</Text>
                <View style={[styles.observationBox, { backgroundColor: c.surface, borderColor: c.border }]}>
                  <Text style={[styles.observationText, { color: c.text }]}>{audit.observations}</Text>
                </View>
              </View>
            )}

            {/* Manager */}
            {audit.managerName && audit.managerName !== 'â€”' && (
              <Text style={[styles.managerText, { color: c.textMuted }]}>
                Manager : <Text style={{ color: c.text, fontWeight: '600' }}>{audit.managerName}</Text>
              </Text>
            )}
          </Animated.View>
        )}
      </GlassCard>
    </Animated.View>
  );
}

// â”€â”€â”€ Action Card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function ActionCard({ action }: { action: HistAction }) {
  const c = useAppColors();
  return (
    <Animated.View>
      <GlassCard style={[styles.actionCard, { borderColor: TOKENS.COLORS.EMERALD_500 + '25' }]}>
        <View style={styles.actionTop}>
          <View style={[styles.actionDot, { backgroundColor: TOKENS.COLORS.EMERALD_400 }]} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.actionDesc, { color: c.text }]} numberOfLines={2}>
              {action.description}
            </Text>
            <View style={styles.actionMeta}>
              {/* Type */}
              <View style={[styles.actionTypeBadge, {
                backgroundColor: action.type === 'CORRECTIVE' ? TOKENS.COLORS.ROSE_500 + '15' : TOKENS.COLORS.VIOLET_400 + '15',
              }]}>
                <Text style={[styles.actionTypeText, {
                  color: action.type === 'CORRECTIVE' ? TOKENS.COLORS.ROSE_400 : TOKENS.COLORS.VIOLET_400,
                }]}>{action.type}</Text>
              </View>
              {/* Zone */}
              {action.zone && action.zone !== 'â€”' && (
                <View style={styles.actionMetaItem}>
                  <MapPin size={10} color={c.textMuted} />
                  <Text style={[styles.actionMetaText, { color: c.textMuted }]}>{action.zone}</Text>
                </View>
              )}
              {/* Date clÃ´ture */}
              {action.completedAt && (
                <View style={styles.actionMetaItem}>
                  <CheckCircle2 size={10} color={TOKENS.COLORS.EMERALD_500} />
                  <Text style={[styles.actionMetaText, { color: TOKENS.COLORS.EMERALD_500 }]}>
                    {formatDate(action.completedAt)}
                  </Text>
                </View>
              )}
              {/* Photos */}
              {action.photoCount > 0 && (
                <View style={styles.actionMetaItem}>
                  <ImageIcon size={10} color={TOKENS.COLORS.SKY_400} />
                  <Text style={[styles.actionMetaText, { color: TOKENS.COLORS.SKY_400 }]}>
                    {action.photoCount}
                  </Text>
                </View>
              )}
            </View>
            {/* Commentaire */}
            {action.commentaire && (
              <View style={[styles.commentBox, { backgroundColor: c.surface, borderColor: TOKENS.COLORS.EMERALD_500 + '20' }]}>
                <MessageSquare size={11} color={TOKENS.COLORS.EMERALD_500} />
                <Text style={[styles.commentText, { color: c.textMuted }]} numberOfLines={2}>
                  {action.commentaire}
                </Text>
              </View>
            )}
          </View>
          {/* Badge */}
          <View style={styles.closedBadge}>
            <CheckCircle2 size={10} color={TOKENS.COLORS.EMERALD_500} />
            <Text style={[styles.closedText, { color: TOKENS.COLORS.EMERALD_500 }]}>ClÃ´turÃ©e</Text>
          </View>
        </View>
      </GlassCard>
    </Animated.View>
  );
}

// â”€â”€â”€ Main Screen â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export default function HistoriqueScreen() {
  const c = useAppColors();
  const [activeTab, setActiveTab] = useState<'audits' | 'actions'>('audits');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [filterType, setFilterType] = useState('');
  const [showFilter, setShowFilter] = useState(false);

  // â”€â”€ Fetch â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['historique-auditeur'],
    queryFn: async () => {
      // 1. Planifications clÃ´turÃ©es
      const { data: calData } = await api.get('/planification', {
        params: { year: new Date().getFullYear(), month: 0 },
      });
      const rawPlanifs = calData.planifications ?? [];
      const closedPlanifs = rawPlanifs.filter((p: any) => {
        const s = p.auditStatut || p.statut;
        return s === 'CLOTURE' || s === 'TERMINE' || s === 'TerminÃ©' || s === 'TERMINÃ‰';
      });

      const audits: HistAudit[] = await Promise.all(
        closedPlanifs.map(async (p: any) => {
          let checksOk = p.checksOk ?? 0;
          let checksNok = p.checksNok ?? 0;
          let totalChecks = p.totalChecks ?? (checksOk + checksNok);
          let observations = p.observations ?? null;
          if (p.auditId && totalChecks === 0) {
            try {
              const { data: execData } = await api.get(`/planification/${p.id}/execution`);
              checksOk    = execData.checksOk    ?? 0;
              checksNok   = execData.checksNok   ?? 0;
              totalChecks = execData.totalCriteres ?? (checksOk + checksNok);
              observations= execData.observations ?? null;
            } catch { /* ignore */ }
          }
          return {
            id:               p.id,
            planifId:         p.id,
            auditId:          p.auditId || 0,
            typeAudit:        p.typeAudit || 'â€”',
            zone:             p.zone || 'N/A',
            equipement:       p.equipement || 'N/A',
            date:             p.dateStr || '',
            completedAt:      p.completedAt || p.dateStr || null,
            checklistName:    p.checklistName || 'â€”',
            score:            p.score ?? 0,
            passingThreshold: p.passingThreshold ?? 70,
            checksOk,
            checksNok,
            totalChecks,
            observations,
            managerName:      p.managerName || p.manager || 'â€”',
            nbActions:        p.nbActions ?? 0,
          };
        })
      );

      const sortedAudits = audits.sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );

      // 2. Actions clÃ´turÃ©es
      const { data: actData } = await api.get('/actions', { params: { my: true } })
        .catch(() => ({ data: [] }));
      const allRaw = actData?.actions ?? actData ?? [];
      const actions: HistAction[] = allRaw
        .filter((a: any) => !a.isIgnored && a.statut === 'CLOTUREE')
        .map((a: any) => ({
          id:          a.id,
          description: a.description,
          type:        a.type,
          statut:      a.statut,
          dateLimite:  a.dateLimite ?? null,
          completedAt: a.completedAt ?? a.date_cloture ?? null,
          commentaire: a.commentaire ?? null,
          photoCount:  Array.isArray(a.photoUrls) ? a.photoUrls.length : 0,
          zone:        a.zone || 'â€”',
          auditType:   a.auditType || '',
        }));

      // 3. Stats
      let stats: HistStats = { total: 0, avgScore: 0, bestScore: 0, passRate: 0, actionsClosees: actions.length };
      if (sortedAudits.length > 0) {
        const scores   = sortedAudits.map(a => a.score);
        const avg      = Math.round(scores.reduce((s, v) => s + v, 0) / scores.length);
        const best     = Math.max(...scores);
        const passRate = Math.round(
          (sortedAudits.filter(a => a.score >= a.passingThreshold).length / sortedAudits.length) * 100
        );
        stats = { total: sortedAudits.length, avgScore: avg, bestScore: best, passRate, actionsClosees: actions.length };
      }

      return { audits: sortedAudits, actions, stats };
    },
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const audits  = data?.audits  ?? [];
  const actions = data?.actions ?? [];
  const stats   = data?.stats   ?? null;

  // â”€â”€ Filters â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const allTypes = useMemo(() => [...new Set(audits.map(a => a.typeAudit))], [audits]);

  const filteredAudits = useMemo(() => audits.filter(a => {
    const q = search.toLowerCase();
    const ms = !q || a.zone.toLowerCase().includes(q) || a.equipement.toLowerCase().includes(q)
               || a.checklistName.toLowerCase().includes(q) || a.typeAudit.toLowerCase().includes(q);
    const mt = !filterType || a.typeAudit === filterType;
    return ms && mt;
  }), [audits, search, filterType]);

  const filteredActions = useMemo(() => actions.filter(a => {
    const q = search.toLowerCase();
    return !q || a.description.toLowerCase().includes(q) || a.zone.toLowerCase().includes(q);
  }), [actions, search]);

  const err = error instanceof Error ? error : error ? new Error(String(error)) : null;

  return (
    <MainBackground>
      <View style={styles.container}>
        {/* Header */}
        <Animated.View style={styles.header}>
          <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>
            Historique <Text style={{ color: TOKENS.COLORS.PRIMARY }}>Audits</Text>
          </Text>
          <Text style={[styles.subtitle, { color: c.textMuted }]}>
            Vos audits clÃ´turÃ©s et actions traitÃ©es
          </Text>
        </Animated.View>

        {/* Tabs */}
        <Animated.View style={styles.tabsRow}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'audits' && { backgroundColor: TOKENS.COLORS.PRIMARY }]}
            onPress={() => setActiveTab('audits')}
          >
            <FileCheck size={13} color={activeTab === 'audits' ? '#fff' : c.textMuted} />
            <Text style={[styles.tabText, { color: activeTab === 'audits' ? '#fff' : c.textMuted }]}>
              Audits clÃ´turÃ©s
            </Text>
            {stats && (
              <View style={[styles.tabCount, { backgroundColor: activeTab === 'audits' ? 'rgba(255,255,255,0.2)' : c.surface }]}>
                <Text style={[styles.tabCountText, { color: activeTab === 'audits' ? '#fff' : c.textMuted }]}>
                  {stats.total}
                </Text>
              </View>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'actions' && { backgroundColor: TOKENS.COLORS.EMERALD_500 }]}
            onPress={() => setActiveTab('actions')}
          >
            <Flag size={13} color={activeTab === 'actions' ? '#fff' : c.textMuted} />
            <Text style={[styles.tabText, { color: activeTab === 'actions' ? '#fff' : c.textMuted }]}>
              Actions clÃ´turÃ©es
            </Text>
            {stats && (
              <View style={[styles.tabCount, { backgroundColor: activeTab === 'actions' ? 'rgba(255,255,255,0.2)' : c.surface }]}>
                <Text style={[styles.tabCountText, { color: activeTab === 'actions' ? '#fff' : c.textMuted }]}>
                  {stats.actionsClosees}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </Animated.View>

        <ApiBoundary loading={isLoading} error={err} onRetry={() => void refetch()}>
          <FlatList
            data={activeTab === 'audits' ? filteredAudits : filteredActions}
            keyExtractor={(item: any) => String(item.id)}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.textMuted} />}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              <>
                {/* KPIs */}
                {stats && (
                  <Animated.View>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.kpiScroll} contentContainerStyle={styles.kpiList}>
                      <KpiCard icon={FileCheck} label="Audits clÃ´turÃ©s" value={stats.total}           sub="rÃ©alisÃ©s par vous" />
                      <KpiCard icon={BarChart2} label="Score moyen"     value={`${stats.avgScore}%`}  sub="tous les audits" />
                      <KpiCard icon={Award}     label="Meilleur score"  value={`${stats.bestScore}%`} sub="votre record" />
                      <KpiCard icon={Target}    label="Taux conforme"   value={`${stats.passRate}%`}  sub="audits â‰¥ seuil"
                        accent={stats.passRate >= 80 ? TOKENS.COLORS.EMERALD_500 : stats.passRate >= 60 ? TOKENS.COLORS.AMBER_400 : TOKENS.COLORS.ROSE_500} />
                    </ScrollView>
                  </Animated.View>
                )}

                {/* Search + filter */}
                <Animated.View style={styles.searchRow}>
                  <View style={[styles.searchBox, { borderColor: c.border }]}>
                    <Search size={16} color={c.textMuted} />
                    <TextInput
                      style={[styles.searchInput, { color: c.text }]}
                      placeholder={activeTab === 'audits' ? 'Zone, Ã©quipement, checklist...' : 'Rechercher une action...'}
                      placeholderTextColor={c.textMuted}
                      value={search}
                      onChangeText={setSearch}
                    />
                    {search.length > 0 && (
                      <TouchableOpacity onPress={() => setSearch('')}>
                        <X size={14} color={c.textMuted} />
                      </TouchableOpacity>
                    )}
                  </View>
                  {activeTab === 'audits' && (
                    <TouchableOpacity
                      style={[styles.filterBtn, filterType ? { backgroundColor: TOKENS.COLORS.PRIMARY } : { borderColor: c.border }]}
                      onPress={() => setShowFilter(v => !v)}
                    >
                      <Filter size={16} color={filterType ? '#fff' : c.textMuted} />
                    </TouchableOpacity>
                  )}
                </Animated.View>

                {/* Type filter chips */}
                {activeTab === 'audits' && showFilter && (
                  <Animated.View style={styles.filterChips}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChipsList}>
                      <TouchableOpacity
                        style={[styles.chip, !filterType && styles.chipActive]}
                        onPress={() => setFilterType('')}
                      >
                        <Text style={[styles.chipText, { color: !filterType ? '#fff' : c.textMuted }]}>Tous</Text>
                      </TouchableOpacity>
                      {allTypes.map(t => {
                        const tc = getTypeColor(t);
                        const active = filterType === t;
                        return (
                          <TouchableOpacity
                            key={t}
                            style={[styles.chip, active && { backgroundColor: tc, borderColor: tc }]}
                            onPress={() => setFilterType(active ? '' : t)}
                          >
                            <Text style={[styles.chipText, { color: active ? '#fff' : c.textMuted }]}>{t}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </Animated.View>
                )}
              </>
            }
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              !isLoading ? (
                <View style={styles.emptyContainer}>
                  <View style={[styles.emptyIcon, { backgroundColor: c.surface }]}>
                    {activeTab === 'audits'
                      ? <FileCheck size={28} color={c.textMuted} />
                      : <CheckCircle2 size={28} color={c.textMuted} />
                    }
                  </View>
                  <Text style={[styles.emptyText, { color: c.textMuted }]}>
                    {activeTab === 'audits'
                      ? audits.length === 0 ? 'Aucun audit clÃ´turÃ©.' : 'Aucun rÃ©sultat pour ces filtres.'
                      : actions.length === 0 ? 'Aucune action clÃ´turÃ©e.' : 'Aucun rÃ©sultat.'
                    }
                  </Text>
                  {((activeTab === 'audits' && audits.length === 0) || (activeTab === 'actions' && actions.length === 0)) && (
                    <Text style={[styles.emptyHint, { color: c.textMuted }]}>
                      {activeTab === 'audits'
                        ? 'Vos audits apparaÃ®tront ici une fois clÃ´turÃ©s.'
                        : 'Les actions clÃ´turÃ©es apparaÃ®tront ici.'
                      }
                    </Text>
                  )}
                </View>
              ) : null
            }
            renderItem={({ item, index }: { item: any; index: number }) =>
              activeTab === 'audits' ? (
                <AuditRow
                  audit={item as HistAudit}
                  expanded={expandedId === item.id}
                  onToggle={() => setExpandedId(expandedId === item.id ? null : item.id)}
                />
              ) : (
                <ActionCard action={item as HistAction} />
              )
            }
          />
        </ApiBoundary>
      </View>
    </MainBackground>
  );
}

// â”€â”€â”€ Styles â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: TOKENS.SPACING.XL,
    paddingTop: TOKENS.SPACING.XL,
    paddingBottom: TOKENS.SPACING.SM,
  },
  h1: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  tabsRow: {
    flexDirection: 'row',
    marginHorizontal: TOKENS.SPACING.XL,
    marginVertical: TOKENS.SPACING.MD,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: TOKENS.RADIUS.XL,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: TOKENS.RADIUS.LG,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '700',
  },
  tabCount: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    minWidth: 20,
    alignItems: 'center',
  },
  tabCountText: {
    fontSize: 9,
    fontWeight: '700',
  },
  kpiScroll: {
    marginBottom: TOKENS.SPACING.MD,
  },
  kpiList: {
    paddingHorizontal: TOKENS.SPACING.XL,
    gap: TOKENS.SPACING.SM,
  },
  kpiCard: {
    width: 140,
    padding: TOKENS.SPACING.MD,
    borderRadius: TOKENS.RADIUS.XL,
  },
  kpiIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: TOKENS.SPACING.SM,
  },
  kpiLabel: {
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 24,
  },
  kpiSub: {
    fontSize: 9,
    marginTop: 2,
  },
  searchRow: {
    flexDirection: 'row',
    paddingHorizontal: TOKENS.SPACING.XL,
    gap: TOKENS.SPACING.SM,
    marginBottom: TOKENS.SPACING.SM,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOKENS.SPACING.SM,
    paddingHorizontal: TOKENS.SPACING.MD,
    paddingVertical: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: TOKENS.RADIUS.XL,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: FONTS.sans,
  },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: TOKENS.RADIUS.XL,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  filterChips: {
    marginBottom: TOKENS.SPACING.SM,
  },
  filterChipsList: {
    paddingHorizontal: TOKENS.SPACING.XL,
    gap: TOKENS.SPACING.SM,
  },
  chip: {
    paddingHorizontal: TOKENS.SPACING.MD,
    paddingVertical: TOKENS.SPACING.XS,
    borderRadius: TOKENS.RADIUS.XL,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  chipActive: {
    backgroundColor: TOKENS.COLORS.PRIMARY,
    borderColor: TOKENS.COLORS.PRIMARY,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  list: {
    paddingHorizontal: TOKENS.SPACING.XL,
    paddingBottom: TOKENS.SPACING.XXXL,
    gap: TOKENS.SPACING.MD,
  },
  // Audit card
  auditCard: {
    borderRadius: TOKENS.RADIUS.XL,
    borderWidth: 1,
    overflow: 'hidden',
  },
  auditTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: TOKENS.SPACING.MD,
    paddingBottom: TOKENS.SPACING.SM,
  },
  auditTopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOKENS.SPACING.SM,
  },
  auditTopRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOKENS.SPACING.SM,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  typeBadgeText: {
    fontSize: 8,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  auditScore: {
    fontSize: 18,
    fontWeight: '900',
  },
  conformBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },
  conformText: {
    fontSize: 9,
    fontWeight: '700',
  },
  expandBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  auditZoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: TOKENS.SPACING.MD,
    marginBottom: 4,
  },
  auditZone: {
    fontSize: 14,
    fontWeight: '700',
  },
  auditEquip: {
    fontSize: 12,
  },
  auditMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOKENS.SPACING.MD,
    paddingHorizontal: TOKENS.SPACING.MD,
    marginBottom: TOKENS.SPACING.SM,
  },
  auditMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  auditMetaText: {
    fontSize: 11,
  },
  auditChecklist: {
    fontSize: 10,
    flex: 1,
    fontFamily: FONTS.sans,
  },
  scoreBarBg: {
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginHorizontal: TOKENS.SPACING.MD,
    marginBottom: TOKENS.SPACING.MD,
    borderRadius: 2,
    overflow: 'hidden',
  },
  scoreBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  expandedDetail: {
    borderTopWidth: 1,
    padding: TOKENS.SPACING.MD,
    gap: TOKENS.SPACING.MD,
  },
  detailSection: {
    gap: TOKENS.SPACING.SM,
  },
  detailLabel: {
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOKENS.SPACING.SM,
  },
  checkLabel: {
    fontSize: 11,
    width: 100,
  },
  checkValue: {
    fontSize: 12,
    fontWeight: '700',
    width: 24,
  },
  checkBarBg: {
    flex: 1,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  checkBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  actionsFlag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  actionsFlagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  observationBox: {
    borderRadius: TOKENS.RADIUS.LG,
    borderWidth: 1,
    padding: TOKENS.SPACING.SM,
  },
  observationText: {
    fontSize: 12,
    lineHeight: 18,
  },
  managerText: {
    fontSize: 11,
  },
  // Action card
  actionCard: {
    borderRadius: TOKENS.RADIUS.XL,
    borderWidth: 1,
    padding: TOKENS.SPACING.MD,
  },
  actionTop: {
    flexDirection: 'row',
    gap: TOKENS.SPACING.SM,
  },
  actionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 5,
    flexShrink: 0,
  },
  actionDesc: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
    textDecorationLine: 'line-through',
    opacity: 0.7,
    marginBottom: TOKENS.SPACING.SM,
  },
  actionMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: TOKENS.SPACING.SM,
    alignItems: 'center',
  },
  actionTypeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  actionTypeText: {
    fontSize: 8,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  actionMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  actionMetaText: {
    fontSize: 10,
  },
  commentBox: {
    flexDirection: 'row',
    gap: TOKENS.SPACING.XS,
    borderRadius: TOKENS.RADIUS.MD,
    borderWidth: 1,
    padding: TOKENS.SPACING.SM,
    marginTop: TOKENS.SPACING.SM,
  },
  commentText: {
    fontSize: 11,
    fontStyle: 'italic',
    flex: 1,
    lineHeight: 16,
  },
  closedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
    backgroundColor: TOKENS.COLORS.EMERALD_500 + '15',
    alignSelf: 'flex-start',
    flexShrink: 0,
  },
  closedText: {
    fontSize: 9,
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: TOKENS.SPACING.XXXL,
    gap: TOKENS.SPACING.MD,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.5,
  },
  emptyText: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyHint: {
    fontSize: 12,
    textAlign: 'center',
    opacity: 0.7,
    maxWidth: 260,
  },
});


