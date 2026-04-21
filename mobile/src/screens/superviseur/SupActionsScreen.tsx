import React from 'react';
import { FlatList, Text, StyleSheet } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { ApiBoundary } from '../../components/shared/ApiBoundary';
import { actionsApi, type Action } from '../../api';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

export default function SupActionsScreen() {
  const c = useAppColors();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['actions', 'superviseur'],
    queryFn: () => actionsApi.getAll(),
  });

  const err = error instanceof Error ? error : error ? new Error(String(error)) : null;

  return (
    <MainBackground>
      <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>Plan d&apos;actions</Text>
      <GlassCard style={styles.banner}>
        <Text style={[styles.bannerText, { color: c.textMuted }]}>
          Lecture seule — aucune modification possible (web superviseur).
        </Text>
      </GlassCard>
      <ApiBoundary loading={isLoading} error={err} onRetry={() => void refetch()}>
        <FlatList
          data={data ?? []}
          keyExtractor={(a) => String(a.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={{ color: c.textMuted, textAlign: 'center' }}>Aucune action.</Text>
          }
          renderItem={({ item }: { item: Action }) => (
            <GlassCard style={styles.card}>
              <Text style={[styles.desc, { color: c.text }]} numberOfLines={3}>
                {item.description}
              </Text>
              <Text style={[styles.meta, { color: c.textMuted }]}>
                {item.statut} · {item.type} · {item.zone ?? '—'}
              </Text>
            </GlassCard>
          )}
        />
      </ApiBoundary>
    </MainBackground>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: 26, marginBottom: TOKENS.SPACING.SM, paddingHorizontal: TOKENS.SPACING.XL, paddingTop: TOKENS.SPACING.XL },
  banner: { marginHorizontal: TOKENS.SPACING.XL, marginBottom: TOKENS.SPACING.MD },
  bannerText: { fontSize: 12 },
  list: { paddingHorizontal: TOKENS.SPACING.XL, paddingBottom: TOKENS.SPACING.XXXL },
  card: { marginBottom: TOKENS.SPACING.MD },
  desc: { fontFamily: FONTS.sansBold, fontSize: 14 },
  meta: { fontSize: 12, marginTop: 6 },
});
