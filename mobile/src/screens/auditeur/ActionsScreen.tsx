import React, { useState, useEffect, useCallback } from 'react';
import {
  FlatList,
  Text,
  StyleSheet,
  TouchableOpacity,
  View,
  TextInput,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import { 
  Search, 
  X, 
  Flag, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  XCircle, 
  ChevronRight,
  LayoutGrid,
  List,
  AlertTriangle,
  MapPin
} from 'lucide-react-native';
import { Animated } from 'react-native';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { ApiBoundary } from '../../components/shared/ApiBoundary';
import { actionsApi, authApi, type Action } from '../../api';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

const { width } = Dimensions.get('window');

type FilterStatus = 'all' | 'OUVERTE' | 'EN_COURS' | 'CLOTUREE' | 'REFUSEE';

const TABS = [
  { id: 'all' as FilterStatus, label: 'Toutes', color: TOKENS.COLORS.PRIMARY },
  { id: 'OUVERTE' as FilterStatus, label: 'Ouvertes', color: TOKENS.COLORS.SKY_400 },
  { id: 'EN_COURS' as FilterStatus, label: 'En cours', color: TOKENS.COLORS.AMBER_400 },
  { id: 'CLOTUREE' as FilterStatus, label: 'ClÃ´turÃ©es', color: TOKENS.COLORS.EMERALD_500 },
  { id: 'REFUSEE' as FilterStatus, label: 'RefusÃ©es', color: TOKENS.COLORS.ROSE_500 },
];

export default function ActionsScreen() {
  const c = useAppColors();
  const navigation = useNavigation();
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [filterStatut, setFilterStatut] = useState<FilterStatus>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'compact'>('list');

  // RÃ©cupÃ©rer l'utilisateur connectÃ©
  useEffect(() => {
    authApi.me().then(u => setCurrentUserId(u.id)).catch(() => {});
  }, []);

  const { data: allActions, isLoading, error, refetch } = useQuery({
    queryKey: ['actions', 'auditeur', currentUserId],
    queryFn: () => actionsApi.getAll(),
    enabled: currentUserId !== null,
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  // Filtrer uniquement les actions assignÃ©es Ã  cet auditeur
  const myActions = React.useMemo(() => {
    if (!allActions) return [];
    return allActions.filter((a: Action) => 
      !a.isIgnored && a.responsableId === currentUserId
    );
  }, [allActions, currentUserId]);

  // Filtres locaux (recherche + statut)
  const filteredActions = React.useMemo(() => {
    return myActions.filter((a: Action) => {
      const matchStatut = filterStatut === 'all' || a.statut === filterStatut;
      const matchSearch = !search ||
        a.description.toLowerCase().includes(search.toLowerCase()) ||
        (a.zone || '').toLowerCase().includes(search.toLowerCase());
      return matchStatut && matchSearch;
    });
  }, [myActions, filterStatut, search]);

  const counts = {
    all: myActions.length,
    OUVERTE: myActions.filter((a: Action) => a.statut === 'OUVERTE').length,
    EN_COURS: myActions.filter((a: Action) => a.statut === 'EN_COURS').length,
    CLOTUREE: myActions.filter((a: Action) => a.statut === 'CLOTUREE').length,
    REFUSEE: myActions.filter((a: Action) => a.statut === 'REFUSEE').length,
  };

  const overdueCount = myActions.filter((a: Action) => a.overdue && a.statut !== 'CLOTUREE').length;

  const err = error instanceof Error ? error : error ? new Error(String(error)) : null;

  const getStatusConfig = (action: Action) => {
    const isRefused = action.statut === 'REFUSEE';
    const isClosed = action.statut === 'CLOTUREE';
    
    if (isRefused) return {
      dot: TOKENS.COLORS.ROSE_500,
      bg: 'rgba(244, 63, 94, 0.08)',
      border: 'rgba(244, 63, 94, 0.2)',
      text: 'ðŸš« RefusÃ©e',
      textColor: TOKENS.COLORS.ROSE_400,
      icon: XCircle,
    };
    if (isClosed) return {
      dot: TOKENS.COLORS.EMERALD_400,
      bg: 'rgba(52, 211, 153, 0.08)',
      border: 'rgba(52, 211, 153, 0.2)',
      text: 'âœ… ClÃ´turÃ©e',
      textColor: TOKENS.COLORS.EMERALD_400,
      icon: CheckCircle2,
    };
    if (action.overdue) return {
      dot: TOKENS.COLORS.ROSE_400,
      bg: 'rgba(244, 63, 94, 0.08)',
      border: 'rgba(244, 63, 94, 0.2)',
      text: 'âš  En retard',
      textColor: TOKENS.COLORS.ROSE_400,
      icon: AlertTriangle,
    };
    if (action.statut === 'EN_COURS') return {
      dot: TOKENS.COLORS.AMBER_400,
      bg: 'rgba(251, 191, 36, 0.08)',
      border: 'rgba(251, 191, 36, 0.2)',
      text: 'En cours',
      textColor: TOKENS.COLORS.AMBER_400,
      icon: Clock,
    };
    return {
      dot: TOKENS.COLORS.SKY_400,
      bg: 'rgba(56, 189, 248, 0.08)',
      border: 'rgba(56, 189, 248, 0.2)',
      text: 'Ouverte',
      textColor: TOKENS.COLORS.SKY_400,
      icon: Flag,
    };
  };

  const renderActionCard = ({ item, index }: { item: Action; index: number }) => {
    const status = getStatusConfig(item);
    const StatusIcon = status.icon;
    const isDone = item.statut === 'CLOTUREE' || item.statut === 'REFUSEE';

    return (
      <Animated.View


      >
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            (navigation as any).navigate('ActionDetail', { actionId: item.id });
          }}
        >
          <GlassCard style={[styles.card, { borderColor: status.border }]}>
            {/* Header avec statut */}
            <View style={[styles.cardHeader, { backgroundColor: status.bg }]}>
              <View style={styles.headerLeft}>
                <View style={[styles.statusDot, { backgroundColor: status.dot }]} />
                <Text style={[styles.typeBadge, { 
                  color: item.type === 'CORRECTIVE' ? TOKENS.COLORS.ROSE_400 : TOKENS.COLORS.VIOLET_400,
                  backgroundColor: item.type === 'CORRECTIVE' ? 'rgba(244, 63, 94, 0.1)' : 'rgba(167, 139, 250, 0.1)',
                }]}>
                  {item.type}
                </Text>
                <Text style={[styles.statusText, { color: status.textColor }]}>
                  {status.text}
                </Text>
              </View>
              {(item.photoUrls?.length ?? 0) > 0 && (
                <Text style={styles.photoBadge}>ðŸ“· {item.photoUrls?.length}</Text>
              )}
            </View>

            {/* Contenu */}
            <View style={styles.cardBody}>
              <Text 
                style={[
                  styles.description,
                  { color: c.text },
                  isDone && styles.strikethrough
                ]} 
                numberOfLines={3}
              >
                {item.description}
              </Text>

              {/* Meta info */}
              <View style={styles.metaRow}>
                {item.zone && item.zone !== 'N/A' && (
                  <View style={styles.metaItem}>
                    <MapPin size={12} color={c.textMuted} />
                    <Text style={[styles.metaText, { color: c.textMuted }]}>
                      {item.zone}{item.equipement ? ` â€” ${item.equipement}` : ''}
                    </Text>
                  </View>
                )}
                {item.dateLimite && (
                  <View style={styles.metaItem}>
                    <Clock size={12} color={item.overdue ? TOKENS.COLORS.ROSE_400 : c.textMuted} />
                    <Text style={[
                      styles.metaText, 
                      { color: item.overdue ? TOKENS.COLORS.ROSE_400 : c.textMuted }
                    ]}>
                      {item.dateLimite}
                    </Text>
                  </View>
                )}
              </View>

              {/* FlÃ¨che */}
              <View style={styles.arrowContainer}>
                <ChevronRight size={20} color={c.textMuted} />
              </View>
            </View>
          </GlassCard>
        </TouchableOpacity>
      </Animated.View>
    );
  };

  return (
    <MainBackground>
      <View style={styles.container}>
        {/* Header */}
        <Animated.View style={styles.header}>
          <View style={styles.headerTop}>
            <View>
              <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>
                Mes <Text style={{ color: TOKENS.COLORS.PRIMARY }}>Actions</Text>
              </Text>
              <View style={styles.subtitleRow}>
                <Text style={[styles.subtitle, { color: c.textMuted }]}>
                  {myActions.length} action{myActions.length > 1 ? 's' : ''} affectÃ©e{myActions.length > 1 ? 's' : ''}
                </Text>
                {overdueCount > 0 && (
                  <View style={styles.overdueBadge}>
                    <AlertCircle size={12} color={TOKENS.COLORS.ROSE_400} />
                    <Text style={styles.overdueText}>{overdueCount} en retard</Text>
                  </View>
                )}
                {counts.REFUSEE > 0 && (
                  <View style={styles.refusedBadge}>
                    <XCircle size={12} color={TOKENS.COLORS.ROSE_400} />
                    <Text style={styles.refusedText}>{counts.REFUSEE} refusÃ©e{counts.REFUSEE > 1 ? 's' : ''}</Text>
                  </View>
                )}
              </View>
            </View>
            
            {/* Toggle vue */}
            <View style={styles.viewToggle}>
              <TouchableOpacity
                style={[styles.toggleBtn, viewMode === 'list' && styles.toggleBtnActive]}
                onPress={() => setViewMode('list')}
              >
                <List size={16} color={viewMode === 'list' ? '#fff' : c.textMuted} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleBtn, viewMode === 'compact' && styles.toggleBtnActive]}
                onPress={() => setViewMode('compact')}
              >
                <LayoutGrid size={16} color={viewMode === 'compact' ? '#fff' : c.textMuted} />
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>

        {/* Search Bar */}
        <Animated.View style={styles.searchContainer}>
          <Search size={20} color={c.textMuted} style={styles.searchIcon} />
          <TextInput
            style={[styles.searchInput, { color: c.text }]}
            placeholder="Rechercher une action, zone..."
            placeholderTextColor={c.textMuted}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')} style={styles.clearBtn}>
              <X size={16} color={c.textMuted} />
            </TouchableOpacity>
          )}
        </Animated.View>

        {/* Filter Tabs */}
        <Animated.View style={styles.tabsContainer}>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={TABS}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.tabsList}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.tab,
                  filterStatut === item.id && { 
                    backgroundColor: item.color,
                    borderColor: item.color,
                  },
                  { borderColor: filterStatut === item.id ? item.color : c.border }
                ]}
                onPress={() => setFilterStatut(item.id)}
              >
                <Text style={[
                  styles.tabText,
                  { color: filterStatut === item.id ? '#fff' : c.textMuted }
                ]}>
                  {item.label}
                </Text>
                <View style={[
                  styles.tabCount,
                  { backgroundColor: filterStatut === item.id ? 'rgba(255,255,255,0.2)' : c.surface }
                ]}>
                  <Text style={[
                    styles.tabCountText,
                    { color: filterStatut === item.id ? '#fff' : c.textMuted }
                  ]}>
                    {counts[item.id]}
                  </Text>
                </View>
              </TouchableOpacity>
            )}
          />
        </Animated.View>

        {/* Content */}
        <ApiBoundary loading={isLoading} error={err} onRetry={() => void refetch()}>
          <FlatList
            data={filteredActions}
            keyExtractor={(a: Action) => String(a.id)}
            contentContainerStyle={styles.list}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.textMuted} />
            }
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIconContainer}>
                  <Flag size={32} color={c.textMuted} style={{ opacity: 0.3 }} />
                </View>
                <Text style={[styles.emptyText, { color: c.textMuted }]}>
                  Aucune action trouvÃ©e.
                </Text>
              </View>
            }
            renderItem={renderActionCard}
          />
        </ApiBoundary>
      </View>
    </MainBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: TOKENS.SPACING.XL,
    paddingTop: TOKENS.SPACING.XL,
    paddingBottom: TOKENS.SPACING.MD,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  h1: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOKENS.SPACING.SM,
    marginTop: TOKENS.SPACING.XS,
    flexWrap: 'wrap',
  },
  subtitle: {
    fontSize: 13,
  },
  overdueBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  overdueText: {
    fontSize: 11,
    color: TOKENS.COLORS.ROSE_400,
    fontWeight: '700',
  },
  refusedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  refusedText: {
    fontSize: 11,
    color: TOKENS.COLORS.ROSE_400,
    fontWeight: '700',
  },
  viewToggle: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: TOKENS.RADIUS.LG,
    padding: 4,
    gap: 4,
  },
  toggleBtn: {
    paddingHorizontal: TOKENS.SPACING.SM,
    paddingVertical: TOKENS.SPACING.XS,
    borderRadius: TOKENS.RADIUS.MD,
  },
  toggleBtnActive: {
    backgroundColor: TOKENS.COLORS.PRIMARY,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: TOKENS.SPACING.XL,
    marginBottom: TOKENS.SPACING.MD,
    paddingHorizontal: TOKENS.SPACING.MD,
    paddingVertical: TOKENS.SPACING.SM,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: TOKENS.RADIUS.XL,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  searchIcon: {
    marginRight: TOKENS.SPACING.SM,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: FONTS.sans,
  },
  clearBtn: {
    padding: TOKENS.SPACING.XS,
  },
  tabsContainer: {
    marginBottom: TOKENS.SPACING.MD,
  },
  tabsList: {
    paddingHorizontal: TOKENS.SPACING.XL,
    gap: TOKENS.SPACING.SM,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOKENS.SPACING.SM,
    paddingHorizontal: TOKENS.SPACING.MD,
    paddingVertical: TOKENS.SPACING.SM,
    borderRadius: TOKENS.RADIUS.XL,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  tabText: {
    fontSize: 12,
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
    fontSize: 10,
    fontWeight: '700',
  },
  list: {
    paddingHorizontal: TOKENS.SPACING.XL,
    paddingBottom: TOKENS.SPACING.XXXL,
    gap: TOKENS.SPACING.MD,
  },
  card: {
    borderRadius: TOKENS.RADIUS.XL,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: TOKENS.SPACING.MD,
    paddingVertical: TOKENS.SPACING.SM,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOKENS.SPACING.SM,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  typeBadge: {
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    letterSpacing: 0.5,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  photoBadge: {
    fontSize: 10,
    color: TOKENS.COLORS.BLUE_400,
    fontWeight: '700',
  },
  cardBody: {
    padding: TOKENS.SPACING.MD,
  },
  description: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 22,
    marginBottom: TOKENS.SPACING.SM,
  },
  strikethrough: {
    textDecorationLine: 'line-through',
    opacity: 0.6,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: TOKENS.SPACING.MD,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
  },
  arrowContainer: {
    position: 'absolute',
    right: TOKENS.SPACING.MD,
    bottom: TOKENS.SPACING.MD,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: TOKENS.SPACING.XXXL,
  },
  emptyIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: TOKENS.SPACING.MD,
  },
  emptyText: {
    fontSize: 15,
    fontWeight: '500',
  },
});


