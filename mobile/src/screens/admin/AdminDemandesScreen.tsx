import React, { useState } from 'react';
import { FlatList, Text, View, StyleSheet, TouchableOpacity } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { ApiBoundary } from '../../components/shared/ApiBoundary';
import { registrationApi, type RequestStatus } from '../../api';
import type { RegistrationRequest } from '../../api';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

const TABS: { label: string; status: RequestStatus }[] = [
  { label: 'En attente', status: 'PENDING' },
  { label: 'Acceptées', status: 'ACCEPTED' },
  { label: 'Refusées', status: 'REFUSED' },
];

export default function AdminDemandesScreen() {
  const c = useAppColors();
  const [tab, setTab] = useState<RequestStatus>('PENDING');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['registration-requests', tab],
    queryFn: async () => {
      const raw = await registrationApi.getAll(tab);
      return Array.isArray(raw) ? raw : [];
    },
  });

  const err = error instanceof Error ? error : error ? new Error(String(error)) : null;

  return (
    <MainBackground>
      <View style={styles.header}>
        <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>Demandes reçues</Text>
        <View style={styles.tabs}>
          {TABS.map((t) => {
            const active = tab === t.status;
            return (
              <TouchableOpacity
                key={t.status}
                style={[styles.tab, active && { backgroundColor: TOKENS.COLORS.PRIMARY }]}
                onPress={() => setTab(t.status)}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: active ? '#fff' : c.textMuted },
                    active && { fontFamily: FONTS.sansBold },
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
      <ApiBoundary loading={isLoading} error={err} onRetry={() => void refetch()}>
        <FlatList
          data={data ?? []}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={{ color: c.textMuted, textAlign: 'center', padding: TOKENS.SPACING.LG }}>Aucune demande.</Text>
          }
          renderItem={({ item }: { item: RegistrationRequest }) => (
            <GlassCard style={styles.card}>
              <Text style={[styles.name, { color: c.text }]}>
                {item.first_name} {item.last_name}
              </Text>
              <Text style={[styles.meta, { color: c.textMuted }]}>{item.email}</Text>
              <Text style={[styles.meta, { color: c.textMuted }]}>Rôle demandé: {item.requested_role}</Text>
            </GlassCard>
          )}
        />
      </ApiBoundary>
    </MainBackground>
  );
}

const styles = StyleSheet.create({
  header: { padding: TOKENS.SPACING.XL, paddingBottom: 0 },
  h1: { fontSize: 26, marginBottom: TOKENS.SPACING.MD },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: TOKENS.SPACING.SM, marginBottom: TOKENS.SPACING.MD },
  tab: { paddingHorizontal: TOKENS.SPACING.MD, paddingVertical: TOKENS.SPACING.SM, borderRadius: TOKENS.RADIUS.MD },
  tabText: { fontSize: 12 },
  list: { padding: TOKENS.SPACING.XL, paddingTop: 0, paddingBottom: TOKENS.SPACING.XXXL },
  card: { marginBottom: TOKENS.SPACING.MD },
  name: { fontFamily: FONTS.sansBold, fontSize: 16 },
  meta: { fontSize: 13, marginTop: 4 },
});
