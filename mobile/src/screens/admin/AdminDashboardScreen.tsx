 import React from 'react';
import { ScrollView, Text, View, StyleSheet } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { ApiBoundary } from '../../components/shared/ApiBoundary';
import { dashboardApi } from '../../api/platformApi';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

export default function AdminDashboardScreen() {
  const c = useAppColors();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard', 'admin'],
    queryFn: () => dashboardApi.adminStats() as Promise<Record<string, unknown>>,
  });

  const err = error instanceof Error ? error : error ? new Error(String(error)) : null;

  return (
    <MainBackground>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>Vue d&apos;ensemble</Text>
        <ApiBoundary loading={isLoading} error={err} onRetry={() => void refetch()}>
          {data ? (
            <>
              <View style={styles.row}>
                <GlassCard style={styles.kpi}>
                  <Text style={[styles.kpiVal, { color: TOKENS.COLORS.PRIMARY }]}>{String(data.totalUsers ?? '—')}</Text>
                  <Text style={[styles.kpiLbl, { color: c.textMuted }]}>Utilisateurs</Text>
                </GlassCard>
                <GlassCard style={styles.kpi}>
                  <Text style={[styles.kpiVal, { color: TOKENS.COLORS.PRIMARY }]}>{String(data.activeAccounts ?? '—')}</Text>
                  <Text style={[styles.kpiLbl, { color: c.textMuted }]}>Comptes actifs</Text>
                </GlassCard>
              </View>
              <View style={styles.row}>
                <GlassCard style={styles.kpi}>
                  <Text style={[styles.kpiVal, { color: TOKENS.COLORS.WARNING }]}>{String(data.pendingRequests ?? '—')}</Text>
                  <Text style={[styles.kpiLbl, { color: c.textMuted }]}>Demandes en attente</Text>
                </GlassCard>
                <GlassCard style={styles.kpi}>
                  <Text style={[styles.kpiVal, { color: c.textMuted }]}>{String(data.refusedRequests ?? '—')}</Text>
                  <Text style={[styles.kpiLbl, { color: c.textMuted }]}>Demandes refusées</Text>
                </GlassCard>
              </View>
              {Array.isArray(data.roleDistribution) && data.roleDistribution.length > 0 ? (
                <GlassCard>
                  <Text style={[styles.blockTitle, { color: c.text }]}>Répartition par rôle</Text>
                  {(data.roleDistribution as { label: string; count: number; pct: number }[]).map((r) => (
                    <Text key={r.label} style={[styles.line, { color: c.textMuted }]}>
                      {r.label}: {r.count} ({r.pct}%)
                    </Text>
                  ))}
                </GlassCard>
              ) : null}
              {Array.isArray(data.recentActivities) && data.recentActivities.length > 0 ? (
                <GlassCard>
                  <Text style={[styles.blockTitle, { color: c.text }]}>Activité récente</Text>
                  {(data.recentActivities as { title: string; desc: string; time: string }[]).map((a, i) => (
                    <Text key={i} style={[styles.line, { color: c.textMuted }]}>
                      {a.title} · {a.desc} — {a.time}
                    </Text>
                  ))}
                </GlassCard>
              ) : null}
            </>
          ) : null}
        </ApiBoundary>
      </ScrollView>
    </MainBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: TOKENS.SPACING.XL, paddingBottom: TOKENS.SPACING.XXXL },
  h1: { fontSize: 26, marginBottom: TOKENS.SPACING.LG },
  row: { flexDirection: 'row', gap: TOKENS.SPACING.MD, marginBottom: TOKENS.SPACING.MD },
  kpi: { flex: 1, minWidth: 0 },
  kpiVal: { fontSize: 24, fontFamily: FONTS.displayBold },
  kpiLbl: { fontSize: 11, marginTop: 4, textTransform: 'uppercase' },
  blockTitle: { fontFamily: FONTS.sansBold, marginBottom: TOKENS.SPACING.MD },
  line: { fontSize: 13, marginBottom: TOKENS.SPACING.SM },
});