import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TOKENS } from '../../theme/tokens';

export function SuperviseurBanner() {
  return (
    <View style={styles.wrap}>
      <Ionicons name="shield-outline" size={14} color={TOKENS.COLORS.ROSE_400} />
      <Text style={styles.text}>
        Mode lecture seule — aucune modification possible
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: TOKENS.SPACING.LG,
    backgroundColor: 'rgba(244,63,94,0.12)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(244,63,94,0.25)',
  },
  text: {
    color: TOKENS.COLORS.ROSE_400,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
});
