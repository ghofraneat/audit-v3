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

export default function AdminSettingsScreen() {
  const c = useAppColors();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['profile', 'me'],
    queryFn: () => profileApi.me() as Promise<Record<string, unknown>>,
  });

  const err = error instanceof Error ? error : error ? new Error(String(error)) : null;

  return (
    <MainBackground>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>Paramètres</Text>
        <GlassCard>
          <Text style={[styles.p, { color: c.textMuted }]}>
            Configuration globale (web: /admin/settings). Côté API, les préférences du compte connecté sont exposées sur{' '}
            <Text style={{ fontFamily: FONTS.mono }}>/api/users/me</Text>.
          </Text>
        </GlassCard>
        <ApiBoundary loading={isLoading} error={err} onRetry={() => void refetch()}>
          {data ? (
            <GlassCard>
              <Text style={[styles.sub, { color: c.text }]}>Mon compte</Text>
              <Text style={[styles.line, { color: c.textMuted }]}>Nom: {String(data.name ?? '—')}</Text>
              <Text style={[styles.line, { color: c.textMuted }]}>Email: {String(data.email ?? '—')}</Text>
              <Text style={[styles.line, { color: c.textMuted }]}>Rôle: {String(data.role ?? '—')}</Text>
              <Text style={[styles.line, { color: c.textMuted }]}>
                Notif. audits: {String(data.notif_audits ?? '—')}
              </Text>
              <Text style={[styles.line, { color: c.textMuted }]}>
                Notif. actions: {String(data.notif_actions ?? '—')}
              </Text>
              <Text style={[styles.line, { color: c.textMuted }]}>
                Langue: {String(data.langue ?? '—')}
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
  sub: { fontFamily: FONTS.sansBold, marginBottom: TOKENS.SPACING.MD },
  line: { fontSize: 14, marginBottom: TOKENS.SPACING.SM },
});
