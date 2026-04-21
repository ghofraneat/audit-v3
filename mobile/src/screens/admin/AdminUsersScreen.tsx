import React from 'react';
import { FlatList, Text, StyleSheet } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { ApiBoundary } from '../../components/shared/ApiBoundary';
import { usersApi, type User } from '../../api';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

export default function AdminUsersScreen() {
  const c = useAppColors();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['users', 'admin'],
    queryFn: () => usersApi.getAll(),
  });

  const err = error instanceof Error ? error : error ? new Error(String(error)) : null;

  return (
    <MainBackground>
      <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>Utilisateurs</Text>
      <ApiBoundary loading={isLoading} error={err} onRetry={() => void refetch()}>
        <FlatList
          data={data ?? []}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={{ color: c.textMuted, textAlign: 'center' }}>Aucun utilisateur.</Text>
          }
          renderItem={({ item }: { item: User }) => (
            <GlassCard style={styles.card}>
              <Text style={[styles.name, { color: c.text }]}>{item.name}</Text>
              <Text style={[styles.meta, { color: c.textMuted }]}>{item.email}</Text>
              <Text style={[styles.meta, { color: c.textMuted }]}>
                {item.role} · {item.is_active ? 'actif' : 'inactif'}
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
  name: { fontFamily: FONTS.sansBold, fontSize: 16 },
  meta: { fontSize: 13, marginTop: 4 },
});
