import React from 'react';
import { FlatList, Text, StyleSheet } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { ApiBoundary } from '../../components/shared/ApiBoundary';
import { politiquesApi } from '../../api/platformApi';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

type ExecRow = {
  id: string;
  status?: string;
  score?: number | null;
  lastRun?: string;
  machineIp?: string;
};

export default function PolitiquesScreen() {
  const c = useAppColors();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['politiques', 'results'],
    queryFn: async () => {
      const res = (await politiquesApi.results()) as { results?: ExecRow[]; globalScore?: number | null };
      return res;
    },
  });

  const err = error instanceof Error ? error : error ? new Error(String(error)) : null;
  const rows = data?.results ?? [];

  return (
    <MainBackground>
      <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>Politiques</Text>
      {data?.globalScore != null ? (
        <GlassCard style={styles.scoreCard}>
          <Text style={[styles.globalLabel, { color: c.textMuted }]}>Score global</Text>
          <Text style={[styles.globalVal, { color: TOKENS.COLORS.PRIMARY }]}>{String(data.globalScore)}</Text>
        </GlassCard>
      ) : null}
      <ApiBoundary loading={isLoading} error={err} onRetry={() => void refetch()}>
        <FlatList
          data={rows}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={{ color: c.textMuted, textAlign: 'center' }}>Aucune exécution enregistrée.</Text>
          }
          renderItem={({ item }) => (
            <GlassCard style={styles.card}>
              <Text style={[styles.title, { color: c.text }]}>{item.id}</Text>
              <Text style={[styles.meta, { color: c.textMuted }]}>
                {item.status ?? '—'} · score {item.score ?? '—'} · {item.machineIp ?? '—'}
              </Text>
              <Text style={[styles.meta, { color: c.textMuted }]}>{item.lastRun ? String(item.lastRun) : ''}</Text>
            </GlassCard>
          )}
        />
      </ApiBoundary>
    </MainBackground>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: 26, marginBottom: TOKENS.SPACING.MD, paddingHorizontal: TOKENS.SPACING.XL, paddingTop: TOKENS.SPACING.XL },
  scoreCard: { marginHorizontal: TOKENS.SPACING.XL, marginBottom: TOKENS.SPACING.MD, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  globalLabel: { fontSize: 14 },
  globalVal: { fontSize: 22, fontFamily: FONTS.displayBold },
  list: { paddingHorizontal: TOKENS.SPACING.XL, paddingBottom: TOKENS.SPACING.XXXL },
  card: { marginBottom: TOKENS.SPACING.MD },
  title: { fontFamily: FONTS.sansBold, fontSize: 15 },
  meta: { fontSize: 12, marginTop: 4 },
});
