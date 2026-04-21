import React from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { TOKENS } from '../../theme/tokens';
import { useAppColors } from '../../theme/useAppColors';

type Props = { children: React.ReactNode; style?: StyleProp<ViewStyle> };

export function GlassCard({ children, style }: Props) {
  const c = useAppColors();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: c.isDark ? 'rgba(17,24,39,0.85)' : 'rgba(255,255,255,0.9)',
          borderColor: c.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: TOKENS.RADIUS.XL,
    borderWidth: 1,
    padding: TOKENS.SPACING.LG,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 6,
  },
});
