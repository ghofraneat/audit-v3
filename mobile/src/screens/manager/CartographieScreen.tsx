import React from 'react';
import { FlatList, Text, StyleSheet } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { ApiBoundary } from '../../components/shared/ApiBoundary';
import { cartographieApi } from '../../api/platformApi';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

export default function CartographieScreen() {
  const c = useAppColors();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['cartographie'],
    queryFn: () => cartographieApi.get() as Promise<{ zones?: { id: number; name: string; equipements?: unknown[] }[] }>,
  });

  const err = error instanceof Error ? error : error ? new Error(String(error)) : null;
  const zones = data?.zones ?? [];

  return (
    <MainBackground>
      <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>Cartographie</Text>
      <ApiBoundary loading={isLoading} error={err} onRetry={() => void refetch()}>
        <FlatList
          data={zones}
          keyExtractor={(z) => String(z.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={{ color: c.textMuted, textAlign: 'center' }}>Aucune zone.</Text>
          }
          renderItem={({ item }) => (
            <GlassCard style={styles.card}>
              <Text style={[styles.title, { color: c.text }]}>{item.name}</Text>
              <Text style={[styles.meta, { color: c.textMuted }]}>
                Équipements: {Array.isArray(item.equipements) ? item.equipements.length : 0}
              </Text>
            </GlassCard>
          )}
        />
      </ApiBoundary>
    </MainBackground>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: 26, marginBottom: TOKENS.SPACING.MD, paddingHorizontal: TOKENS.SPACING.XL, paddingTop: TOKENS.SPACING.XL },
  list: { paddingHorizontal: TOKENS.SPACING.XL, paddingBottom: TOKENS.SPACING.XXXL },
  card: { marginBottom: TOKENS.SPACING.MD },
  title: { fontFamily: FONTS.sansBold, fontSize: 16 },
  meta: { fontSize: 13, marginTop: 4 },
});
