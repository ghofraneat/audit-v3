import React from 'react';
import { View, StyleSheet } from 'react-native';
import { TOKENS } from '../../theme/tokens';
import { useAppColors } from '../../theme/useAppColors';

/** Matches web layout decorative blurs (primary / accent). */
export function MainBackground({ children }: { children: React.ReactNode }) {
  const c = useAppColors();
  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={styles.blurWrap} pointerEvents="none">
        <View
          style={[
            styles.blobTop,
            { backgroundColor: TOKENS.COLORS.PRIMARY, opacity: c.isDark ? 0.06 : 0.08 },
          ]}
        />
        <View
          style={[
            styles.blobBottom,
            { backgroundColor: TOKENS.COLORS.ACCENT, opacity: c.isDark ? 0.05 : 0.07 },
          ]}
        />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  blurWrap: { ...StyleSheet.absoluteFillObject, overflow: 'hidden', zIndex: 0 },
  blobTop: {
    position: 'absolute',
    top: -120,
    right: -160,
    width: 320,
    height: 320,
    borderRadius: 160,
  },
  blobBottom: {
    position: 'absolute',
    bottom: -100,
    left: -120,
    width: 260,
    height: 260,
    borderRadius: 130,
  },
});
