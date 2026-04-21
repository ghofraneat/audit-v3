import React from 'react';
import { View, Text, ActivityIndicator, TouchableOpacity, StyleSheet } from 'react-native';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';

type Props = {
  loading: boolean;
  error: Error | null;
  onRetry?: () => void;
  children: React.ReactNode;
};

export function ApiBoundary({ loading, error, onRetry, children }: Props) {
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={TOKENS.COLORS.PRIMARY} />
      </View>
    );
  }
  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.err}>{error.message || 'Erreur réseau'}</Text>
        {onRetry ? (
          <TouchableOpacity onPress={onRetry} style={styles.retryBtn}>
            <Text style={styles.retryText}>Réessayer</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }
  return <>{children}</>;
}

const styles = StyleSheet.create({
  center: { padding: TOKENS.SPACING.XXL, alignItems: 'center', justifyContent: 'center' },
  err: { color: TOKENS.COLORS.DANGER, textAlign: 'center', fontFamily: FONTS.sans },
  retryBtn: { marginTop: TOKENS.SPACING.LG },
  retryText: { color: TOKENS.COLORS.PRIMARY, fontFamily: FONTS.sansBold },
});
