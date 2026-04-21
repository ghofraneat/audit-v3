import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { ApiBoundary } from '../../components/shared/ApiBoundary';
import { chatbotApi } from '../../api/platformApi';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

type Message = {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  created_at?: string;
};

export default function AuditBotScreen() {
  const c = useAppColors();
  const [input, setInput] = useState('');

  const historyQ = useQuery({
    queryKey: ['chatbot', 'history'],
    queryFn: async () => {
      const res = (await chatbotApi.history()) as { messages?: Message[] };
      return res.messages ?? [];
    },
  });

  const sendQ = useMutation({
    mutationFn: async (message: string) => chatbotApi.sendMessage(message),
    onSuccess: () => {
      setInput('');
      void historyQ.refetch();
    },
  });

  const clearQ = useMutation({
    mutationFn: () => chatbotApi.clear(),
    onSuccess: () => void historyQ.refetch(),
  });

  const err = historyQ.error instanceof Error ? historyQ.error : historyQ.error ? new Error(String(historyQ.error)) : null;
  const messages = useMemo(() => historyQ.data ?? [], [historyQ.data]);

  return (
    <MainBackground>
      <View style={styles.header}>
        <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>AuditBot IA</Text>
        <TouchableOpacity onPress={() => clearQ.mutate()} style={styles.clearBtn}>
          <Text style={styles.clearTxt}>Effacer</Text>
        </TouchableOpacity>
      </View>
      <ApiBoundary loading={historyQ.isLoading} error={err} onRetry={() => void historyQ.refetch()}>
        <FlatList
          data={messages}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={{ color: c.textMuted, textAlign: 'center' }}>Posez votre première question à AuditBot.</Text>}
          renderItem={({ item }) => (
            <GlassCard
              style={[
                styles.msg,
                item.role === 'user' ? styles.user : styles.bot,
              ]}
            >
              <Text style={[styles.role, { color: item.role === 'user' ? TOKENS.COLORS.PRIMARY : TOKENS.COLORS.ACCENT }]}>
                {item.role === 'user' ? 'Vous' : 'AuditBot'}
              </Text>
              <Text style={[styles.content, { color: c.text }]}>{item.content}</Text>
            </GlassCard>
          )}
        />
      </ApiBoundary>
      <View style={[styles.composer, { borderColor: c.border, backgroundColor: c.surface }]}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Ex: Quels sont mes points faibles ce mois-ci ?"
          placeholderTextColor={c.textMuted}
          style={[styles.input, { color: c.text }]}
          multiline
        />
        <TouchableOpacity
          style={[styles.send, { opacity: !input.trim() || sendQ.isPending ? 0.5 : 1 }]}
          disabled={!input.trim() || sendQ.isPending}
          onPress={() => sendQ.mutate(input.trim())}
        >
          <Text style={styles.sendTxt}>{sendQ.isPending ? '...' : 'Envoyer'}</Text>
        </TouchableOpacity>
      </View>
    </MainBackground>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: TOKENS.SPACING.XL, paddingTop: TOKENS.SPACING.XL, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  h1: { fontSize: 26 },
  clearBtn: { borderWidth: 1, borderColor: TOKENS.COLORS.SLATE_700, borderRadius: TOKENS.RADIUS.MD, paddingHorizontal: 10, paddingVertical: 6 },
  clearTxt: { color: TOKENS.COLORS.SLATE_200, fontSize: 12, fontFamily: FONTS.sansBold },
  list: { padding: TOKENS.SPACING.XL, paddingBottom: 120 },
  msg: { marginBottom: TOKENS.SPACING.SM },
  user: { borderLeftWidth: 3, borderLeftColor: TOKENS.COLORS.PRIMARY },
  bot: { borderLeftWidth: 3, borderLeftColor: TOKENS.COLORS.ACCENT },
  role: { fontFamily: FONTS.sansBold, fontSize: 11, textTransform: 'uppercase', marginBottom: 4 },
  content: { fontSize: 14, lineHeight: 20 },
  composer: { position: 'absolute', left: TOKENS.SPACING.XL, right: TOKENS.SPACING.XL, bottom: TOKENS.SPACING.XL, borderWidth: 1, borderRadius: TOKENS.RADIUS.LG, padding: TOKENS.SPACING.SM, flexDirection: 'row', alignItems: 'flex-end', gap: TOKENS.SPACING.SM },
  input: { flex: 1, minHeight: 42, maxHeight: 110, fontSize: 14 },
  send: { backgroundColor: TOKENS.COLORS.PRIMARY, borderRadius: TOKENS.RADIUS.MD, paddingHorizontal: 12, paddingVertical: 10 },
  sendTxt: { color: '#fff', fontFamily: FONTS.sansBold, fontSize: 12 },
});
