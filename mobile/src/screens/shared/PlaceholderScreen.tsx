import React from 'react';
import { ScrollView, Text, StyleSheet, View } from 'react-native';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

type Props = {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
};

export default function PlaceholderScreen({ title, subtitle, children }: Props) {
  const c = useAppColors();
  return (
    <MainBackground>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <GlassCard>
          <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>{title}</Text>
          {subtitle ? (
            <Text style={[styles.sub, { color: c.textMuted, fontFamily: FONTS.sans }]}>{subtitle}</Text>
          ) : null}
          {children ?? (
            <Text style={[styles.body, { color: c.textMuted, fontFamily: FONTS.sans }]}>
              Module aligné sur la plateforme web — données via l&apos;API existante.
            </Text>
          )}
        </GlassCard>
        <View style={{ height: TOKENS.SPACING.XXXL }} />
      </ScrollView>
    </MainBackground>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: TOKENS.SPACING.XL,
    paddingBottom: TOKENS.SPACING.XXXL,
  },
  h1: { fontSize: 22, marginBottom: TOKENS.SPACING.SM },
  sub: { fontSize: 14, marginBottom: TOKENS.SPACING.LG, lineHeight: 20 },
  body: { fontSize: 14, lineHeight: 22 },
});
