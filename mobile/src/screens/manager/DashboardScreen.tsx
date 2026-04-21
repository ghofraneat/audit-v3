import React, { useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { dashboardApi } from '../../api/platformApi';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';
import { useAuthStore } from '../../store/auth.store';

const CHART = [
  { label: 'Jan', planned: 0.8, realized: 0.6 },
  { label: 'Fév', planned: 1,   realized: 1    },
  { label: 'Mar', planned: 1,   realized: 0.65 },
  { label: 'Avr', planned: 0.35,realized: 0.2  },
];

type DashKpis = {
  conformite?: number;
  auditsThisMonth?: number;
  auditsTermines?: number;
  auditsEnCours?: number;
  actionsOuvertes?: number;
  scoreRisque?: number;
};

export default function DashboardScreen() {
  const c       = useAppColors();
  const { logout, user } = useAuthStore();

  const { data: dash } = useQuery({
    queryKey: ['dashboard', 'superviseur', 'manager'],
    queryFn: () => dashboardApi.superviseurStats() as Promise<{ kpis?: DashKpis }>,
  });
  const k = dash?.kpis;

  const kpiItems = useMemo(() => [
    { label: 'Audits (mois)', val: k?.auditsThisMonth != null ? String(k.auditsThisMonth) : '—' },
    { label: 'Conformité %',  val: k?.conformite       != null ? String(k.conformite)       : '—' },
    { label: 'En cours',      val: k?.auditsEnCours    != null ? String(k.auditsEnCours)    : '—' },
    { label: 'Actions ouv.',  val: k?.actionsOuvertes  != null ? String(k.actionsOuvertes)  : '—' },
  ], [k]);

  const handleLogout = () => {
    Alert.alert(
      'Déconnexion',
      'Voulez-vous vraiment vous déconnecter ?',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Déconnecter', style: 'destructive', onPress: () => void logout() },
      ]
    );
  };

  return (
    <MainBackground>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* ── Header avec user + logout ── */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.greeting, { color: c.textMuted }]}>Bonjour,</Text>
            <Text style={[styles.pageTitle, { color: c.text, fontFamily: FONTS.display }]}>
              {user?.name ?? 'Manager'}
            </Text>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn} activeOpacity={0.8}>
            <Ionicons name="log-out-outline" size={18} color={TOKENS.COLORS.DANGER} />
            <Text style={styles.logoutText}>Déco.</Text>
          </TouchableOpacity>
        </View>

        <GlassCard style={styles.alertCard}>
          <Text style={styles.alertTag}>Alerte critique (live)</Text>
          <Text style={[styles.alertBody, { color: c.text, fontFamily: FONTS.sans }]}>
            Zone B : Taux de non-conformité {'>'} 15%
          </Text>
        </GlassCard>

        <View style={styles.kpiGrid}>
          {kpiItems.map((kpi) => (
            <GlassCard key={kpi.label} style={styles.kpiCell}>
              <Text style={[styles.kpiVal, { color: TOKENS.COLORS.PRIMARY, fontFamily: FONTS.displayBold }]}>
                {kpi.val}
              </Text>
              <Text style={[styles.kpiLabel, { color: c.textMuted, fontFamily: FONTS.sans }]}>
                {kpi.label}
              </Text>
            </GlassCard>
          ))}
        </View>

        <GlassCard style={styles.chartCard}>
          <Text style={[styles.sectionTitle, { color: c.text, fontFamily: FONTS.display }]}>
            Réalisation vs Planifié
          </Text>
          {CHART.map((row) => (
            <View key={row.label} style={styles.chartRow}>
              <Text style={[styles.chartLabel, { color: c.textMuted }]}>{row.label}</Text>
              <View style={[styles.barTrack, { backgroundColor: c.surfaceMuted }]}>
                <View style={[styles.barSeg, { width: `${row.planned  * 45}%`, backgroundColor: TOKENS.COLORS.ACCENT   }]} />
                <View style={[styles.barSeg, { width: `${row.realized * 45}%`, backgroundColor: TOKENS.COLORS.PRIMARY  }]} />
              </View>
            </View>
          ))}
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: TOKENS.COLORS.ACCENT }]} />
              <Text style={[styles.legendText, { color: c.textMuted }]}>Planifié</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: TOKENS.COLORS.PRIMARY }]} />
              <Text style={[styles.legendText, { color: c.textMuted }]}>Réalisé</Text>
            </View>
          </View>
        </GlassCard>

        <View style={{ height: TOKENS.SPACING.XXXL }} />
      </ScrollView>
    </MainBackground>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: TOKENS.SPACING.XL,
    paddingBottom: TOKENS.SPACING.XXXL,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: TOKENS.SPACING.LG,
  },
  greeting: {
    fontSize: 12,
    marginBottom: 2,
  },
  pageTitle: {
    fontSize: 24,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,23,68,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,23,68,0.25)',
    borderRadius: TOKENS.RADIUS.LG,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 4,
  },
  logoutText: {
    color: TOKENS.COLORS.DANGER,
    fontSize: 12,
    fontFamily: FONTS.sansBold,
  },
  alertCard: {
    marginBottom: TOKENS.SPACING.LG,
    borderLeftWidth: 4,
    borderLeftColor: TOKENS.COLORS.DANGER,
    backgroundColor: 'rgba(255,23,68,0.08)',
  },
  alertTag: {
    color: TOKENS.COLORS.DANGER,
    fontFamily: FONTS.sansBold,
    fontSize: 11,
    textTransform: 'uppercase',
    marginBottom: TOKENS.SPACING.XS,
  },
  alertBody: {
    fontSize: 14,
    lineHeight: 20,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: TOKENS.SPACING.LG,
  },
  kpiCell: {
    width: '48%',
    marginBottom: TOKENS.SPACING.MD,
  },
  kpiVal: {
    fontSize: 28,
  },
  kpiLabel: {
    fontSize: 11,
    marginTop: TOKENS.SPACING.XS,
    textTransform: 'uppercase',
  },
  chartCard: {
    marginBottom: TOKENS.SPACING.XL,
  },
  sectionTitle: {
    fontSize: 18,
    marginBottom: TOKENS.SPACING.MD,
  },
  chartRow:   { marginBottom: TOKENS.SPACING.MD },
  chartLabel: { fontSize: 12, marginBottom: 4, fontFamily: FONTS.sansBold },
  barTrack: {
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
  },
  barSeg:     { height: '100%', borderRadius: 5 },
  legend:     { flexDirection: 'row', gap: TOKENS.SPACING.LG, marginTop: TOKENS.SPACING.MD },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot:  { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 12 },
});