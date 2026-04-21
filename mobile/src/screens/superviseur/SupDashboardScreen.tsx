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

type Stats = {
  kpis?: {
    conformite?: number;
    auditsThisMonth?: number;
    auditsTermines?: number;
    auditsEnCours?: number;
    actionsOuvertes?: number;
    scoreRisque?: number;
  };
};

export default function SupDashboardScreen() {
  const c = useAppColors();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard', 'superviseur'],
    queryFn: () => dashboardApi.superviseurStats() as Promise<Stats>,
  });

  const err = error instanceof Error ? error : error ? new Error(String(error)) : null;
  const k = data?.kpis;

  const cells = [
    { label: 'Conformité (%)', val: k?.conformite ?? '—' },
    { label: 'Audits (mois)', val: k?.auditsThisMonth ?? '—' },
    { label: 'Terminés', val: k?.auditsTermines ?? '—' },
    { label: 'En cours', val: k?.auditsEnCours ?? '—' },
    { label: 'Actions ouvertes', val: k?.actionsOuvertes ?? '—' },
    { label: 'Score risque', val: k?.scoreRisque ?? '—' },
  ];

  return (
    <MainBackground>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>Supervision</Text>
        <GlassCard>
          <Text style={[styles.note, { color: c.textMuted }]}>
            Données lecture seule depuis <Text style={{ fontFamily: FONTS.mono }}>/api/dashboard/superviseur/stats</Text>.
          </Text>
        </GlassCard>
        <ApiBoundary loading={isLoading} error={err} onRetry={() => void refetch()}>
          <View style={styles.grid}>
            {cells.map((cell) => (
              <GlassCard key={cell.label} style={styles.kpi}>
                <Text style={[styles.kpiVal, { color: TOKENS.COLORS.PRIMARY }]}>{String(cell.val)}</Text>
                <Text style={[styles.kpiLbl, { color: c.textMuted }]}>{cell.label}</Text>
              </GlassCard>
            ))}
          </View>
        </ApiBoundary>
      </ScrollView>
    </MainBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: TOKENS.SPACING.XL, paddingBottom: TOKENS.SPACING.XXXL },
  h1: { fontSize: 26, marginBottom: TOKENS.SPACING.LG },
  note: { fontSize: 13, lineHeight: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: TOKENS.SPACING.MD },
  kpi: { width: '48%', marginBottom: TOKENS.SPACING.MD },
  kpiVal: { fontSize: 22, fontFamily: FONTS.displayBold },
  kpiLbl: { fontSize: 10, marginTop: 4, textTransform: 'uppercase' },
});
