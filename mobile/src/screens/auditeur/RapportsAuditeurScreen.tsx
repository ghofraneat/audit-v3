import React, { useState, useMemo } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View, ScrollView, Linking } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { ApiBoundary } from '../../components/shared/ApiBoundary';
import { rapportsApi } from '../../api/platformApi';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

// --- Helpers de style (identiques au Web) ---
const getScoreColor = (v: number) => v >= 85 ? TOKENS.COLORS.EMERALD_400 : v >= 70 ? TOKENS.COLORS.AMBER_400 : TOKENS.COLORS.ROSE_400;

const BADGE_META: Record<string, { icon: string; label: string; color: string }> = {
  EARLY_BIRD: { icon: 'flash', label: 'Early Bird', color: TOKENS.COLORS.AMBER_400 },
  PRECISION: { icon: 'target', label: 'Precision', color: TOKENS.COLORS.ACCENT },
  CLOSER: { icon: 'check-decagram', label: 'Closer', color: TOKENS.COLORS.EMERALD_400 },
  RISK_MASTER: { icon: 'shield-check', label: 'Risk Master', color: TOKENS.COLORS.ROSE_400 },
};

export default function RapportsAuditeurScreen() {
  const c = useAppColors();
  const navigation = useNavigation<any>();
  const [activeTab, setActiveTab] = useState<'kpis' | 'rapports' | 'conseils'>('kpis');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['rapports', 'full-stats'],
    queryFn: async () => {
      const stats = await rapportsApi.stats();
      const list = await rapportsApi.list();
      return { ...stats, rapports: list?.rapports || [] };
    },
  });

  const k = data?.kpis || {};
  const gamif = data?.gamification || null;
  const rapports = data?.rapports || [];

  // --- Logique des conseils (Portage du Web) ---
  const conseils = useMemo(() => {
    const res = [];
    if (k.conformite >= 85) res.push({ title: 'Excellent niveau', msg: 'Documentez vos bonnes pratiques.', type: 'success', icon: 'star' });
    else if (k.conformite < 70 && k.conformite > 0) res.push({ title: 'Score critique', msg: 'Analysez les NC récurrentes.', type: 'danger', icon: 'alert-circle' });
    if (k.nonConformites > 5) res.push({ title: 'Trop de NC', msg: 'Priorisez les actions correctives.', type: 'warning', icon: 'shield-alert' });
    if (gamif?.streak >= 3) res.push({ title: `🔥 Streak de ${gamif.streak}j`, msg: 'Continuez ainsi !', type: 'success', icon: 'fire' });
    return res;
  }, [k, gamif]);

  const renderKPIs = () => (
    <View style={styles.tabContent}>
      <View style={styles.kpiGrid}>
        {[
          { label: 'Conformité', val: `${Math.round(k.conformite || 0)}%`, sub: `${k.auditsTermines || 0} terminés`, icon: 'trending-up', color: getScoreColor(k.conformite) },
          { label: 'Non-conformités', val: k.nonConformites || 0, sub: 'À traiter', icon: 'alert', color: k.nonConformites > 5 ? TOKENS.COLORS.ROSE_400 : TOKENS.COLORS.AMBER_400 },
          { label: 'Actions ouv.', val: k.actionsOuvertes || 0, sub: `${k.actionsCloturees || 0} closes`, icon: 'flag', color: TOKENS.COLORS.ACCENT },
          { label: 'En cours', val: k.auditEnCours || 0, sub: 'Audits actifs', icon: 'clock', color: TOKENS.COLORS.PRIMARY },
        ].map((item, i) => (
          <GlassCard key={i} style={[styles.kpiCard, { borderColor: item.color + '40', borderWidth: 1 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <MaterialCommunityIcons name={item.icon as any} size={14} color={item.color} />
              <Text style={[styles.kpiLabel, { color: c.textMuted }]}>{item.label}</Text>
            </View>
            <Text style={[styles.kpiVal, { color: item.color }]}>{item.val}</Text>
            <Text style={[styles.kpiSub, { color: c.textMuted }]}>{item.sub}</Text>
          </GlassCard>
        ))}
      </View>

      {/* Badges */}
      {gamif?.badges?.length > 0 && (
        <View style={{ marginTop: 20 }}>
          <Text style={[styles.sectionTitle, { color: c.text }]}>Mes Badges</Text>
          <View style={styles.badgeRow}>
            {gamif.badges.map((b: string, i: number) => (
              <View key={i} style={[styles.badgeItem, { backgroundColor: (BADGE_META[b]?.color || c.primary) + '20' }]}>
                <MaterialCommunityIcons name={BADGE_META[b]?.icon as any || 'medal'} size={18} color={BADGE_META[b]?.color || c.primary} />
                <Text style={[styles.badgeText, { color: c.text }]}>{BADGE_META[b]?.label || b}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );

  const renderRapports = () => (
    <View style={styles.tabContent}>
      {rapports.length === 0 ? (
        <Text style={{ color: c.textMuted, textAlign: 'center', marginTop: 40 }}>Aucun rapport généré.</Text>
      ) : (
        rapports.map((r: any) => (
          <TouchableOpacity key={r.id} onPress={() => navigation.navigate('RapportDetail', { rapportId: r.id })}>
            <GlassCard style={styles.reportItem}>
              <View style={[styles.scoreCircle, { borderColor: getScoreColor(r.score) }]}>
                <Text style={[styles.scoreText, { color: getScoreColor(r.score) }]}>{Math.round(r.score)}%</Text>
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.reportTitle, { color: c.text }]} numberOfLines={1}>{r.titre || 'Rapport sans titre'}</Text>
                <Text style={[styles.reportMeta, { color: c.textMuted }]}>{r.zone_name} • {new Date(r.generated_at).toLocaleDateString()}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
            </GlassCard>
          </TouchableOpacity>
        ))
      )}
    </View>
  );

  const renderConseils = () => (
    <View style={styles.tabContent}>
      {conseils.map((item, i) => (
        <GlassCard key={i} style={[styles.adviceCard, { borderLeftWidth: 4, borderLeftColor: item.type === 'success' ? '#10b981' : '#f43f5e' }]}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <MaterialCommunityIcons name={item.icon as any} size={20} color={item.type === 'success' ? '#10b981' : '#f43f5e'} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.adviceTitle, { color: c.text }]}>{item.title}</Text>
              <Text style={[styles.adviceMsg, { color: c.textMuted }]}>{item.msg}</Text>
            </View>
          </View>
        </GlassCard>
      ))}
    </View>
  );

  return (
    <MainBackground>
      <ScrollView contentContainerStyle={styles.container}>
        {/* Header & Gamification */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.h1, { color: c.text }]}>Rapports & <Text style={{ color: c.primary }}>KPIs</Text></Text>
            <Text style={{ color: c.textMuted, fontSize: 12 }}>{k.auditsRealises || 0} audits réalisés</Text>
          </View>
          
          {gamif && (
            <GlassCard style={styles.gamifBar}>
              <View style={styles.levelCircle}><Text style={styles.levelTxt}>{gamif.level}</Text></View>
              <View style={{ flex: 1, marginHorizontal: 10 }}>
                <View style={styles.xpRow}>
                  <Text style={styles.xpTxt}>XP</Text>
                  <Text style={styles.xpTxt}>{gamif.xp % 1000}/1000</Text>
                </View>
                <View style={styles.xpBarBg}><View style={[styles.xpBarFill, { width: `${(gamif.xp % 1000) / 10}%` }]} /></View>
              </View>
              {gamif.streak > 0 && <Text style={styles.streakTxt}>🔥 {gamif.streak}</Text>}
            </GlassCard>
          )}
        </View>

        {/* Tabs */}
        <View style={styles.tabs}>
          {['kpis', 'rapports', 'conseils'].map((t) => (
            <TouchableOpacity key={t} onPress={() => setActiveTab(t as any)} style={[styles.tabBtn, activeTab === t && { borderBottomColor: c.primary, borderBottomWidth: 2 }]}>
              <Text style={[styles.tabLabel, { color: activeTab === t ? c.primary : c.textMuted }]}>{t.toUpperCase()}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <ApiBoundary loading={isLoading} error={error as any} onRetry={refetch}>
          {activeTab === 'kpis' && renderKPIs()}
          {activeTab === 'rapports' && renderRapports()}
          {activeTab === 'conseils' && renderConseils()}
        </ApiBoundary>
      </ScrollView>
    </MainBackground>
  );
}

const styles = StyleSheet.create({
  container: { padding: TOKENS.SPACING.LG, paddingBottom: 100 },
  header: { marginBottom: 20 },
  h1: { fontSize: 24, fontFamily: FONTS.display, fontWeight: '900' },
  gamifBar: { flexDirection: 'row', alignItems: 'center', padding: 10, marginTop: 15 },
  levelCircle: { width: 32, height: 32, borderRadius: 16, backgroundColor: TOKENS.COLORS.PRIMARY, alignItems: 'center', justifyContent: 'center' },
  levelTxt: { color: '#fff', fontWeight: '900', fontSize: 14 },
  xpRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  xpTxt: { fontSize: 10, color: '#fff', fontWeight: 'bold' },
  xpBarBg: { height: 6, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 3, overflow: 'hidden' },
  xpBarFill: { height: '100%', backgroundColor: TOKENS.COLORS.PRIMARY },
  streakTxt: { fontSize: 14, fontWeight: '900' },
  tabs: { flexDirection: 'row', marginBottom: 20 },
  tabBtn: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  tabLabel: { fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  tabContent: { gap: 12 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: { width: '48%', padding: 12 },
  kpiLabel: { fontSize: 10, fontWeight: '700' },
  kpiVal: { fontSize: 22, fontWeight: '900', marginVertical: 4 },
  kpiSub: { fontSize: 10 },
  reportItem: { flexDirection: 'row', alignItems: 'center', padding: 12 },
  scoreCircle: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  scoreText: { fontSize: 12, fontWeight: '900' },
  reportTitle: { fontSize: 14, fontWeight: '700' },
  reportMeta: { fontSize: 11, marginTop: 2 },
  adviceCard: { padding: 15 },
  adviceTitle: { fontSize: 14, fontWeight: '700', marginBottom: 4 },
  adviceMsg: { fontSize: 12, lineHeight: 18 },
  sectionTitle: { fontSize: 14, fontWeight: '900', marginBottom: 10, textTransform: 'uppercase' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badgeItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, gap: 6 },
  badgeText: { fontSize: 11, fontWeight: '700' },
});