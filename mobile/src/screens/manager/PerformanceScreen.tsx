import React from 'react';
import { ScrollView, Text, StyleSheet } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { ApiBoundary } from '../../components/shared/ApiBoundary';
import { profileApi } from '../../api/platformApi';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

export default function PerformanceScreen() {
  const c = useAppColors();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['profile', 'performance'],
    queryFn: () => profileApi.me() as Promise<Record<string, unknown>>,
  });

  const err = error instanceof Error ? error : error ? new Error(String(error)) : null;

  return (
    <MainBackground>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>Paramètres</Text>
        <GlassCard>
          <Text style={[styles.p, { color: c.textMuted }]}>
            Préférences du compte (API <Text style={{ fontFamily: FONTS.mono }}>/api/users/me</Text>), alignées sur le web
            /manager/performance.
          </Text>
        </GlassCard>
        <ApiBoundary loading={isLoading} error={err} onRetry={() => void refetch()}>
          {data ? (
            <GlassCard>
              <Text style={[styles.line, { color: c.text }]}>XP: {String(data.xp ?? 0)}</Text>
              <Text style={[styles.line, { color: c.text }]}>Niveau: {String(data.level ?? '—')}</Text>
              <Text style={[styles.line, { color: c.text }]}>Série: {String(data.streak ?? 0)}</Text>
              <Text style={[styles.line, { color: c.textMuted, marginTop: 12 }]}>
                Fuseau: {String(data.timezone ?? '—')}
              </Text>
            </GlassCard>
          ) : null}
        </ApiBoundary>
      </ScrollView>
    </MainBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: TOKENS.SPACING.XL, paddingBottom: TOKENS.SPACING.XXXL },
  h1: { fontSize: 26, marginBottom: TOKENS.SPACING.LG },
  p: { fontSize: 14, lineHeight: 22 },
  line: { fontSize: 15, marginBottom: TOKENS.SPACING.SM },
});
