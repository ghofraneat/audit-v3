import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  StyleSheet,
  Animated,
  Dimensions,
  SafeAreaView,
} from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/auth.store';
import { TOKENS } from '../../theme/tokens';

const { width } = Dimensions.get('window');
const C = TOKENS.COLORS;
const R = TOKENS.RADIUS;
const S = TOKENS.SPACING;

export default function BiometricPrompt({ onSuccess }: { onSuccess: () => void }) {
  const { logout } = useAuthStore();

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const ringAnim1 = useRef(new Animated.Value(0)).current;
  const ringAnim2 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(fadeAnim, { toValue: 1, tension: 50, friction: 8, useNativeDriver: true }).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    ).start();

    const animateRing = (anim: Animated.Value, delay: number) => {
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, { toValue: 1, duration: 1800, useNativeDriver: true }),
          Animated.timing(anim, { toValue: 0, duration: 0, useNativeDriver: true }),
        ])
      ).start();
    };
    animateRing(ringAnim1, 0);
    animateRing(ringAnim2, 900);

    handleAuth();
  }, []);

  const handleAuth = async () => {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    if (!hasHardware || !isEnrolled) { onSuccess(); return; }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Déverrouiller AuditPro360',
      fallbackLabel: 'Utiliser le mot de passe',
      disableDeviceFallback: false,
    });
    if (result.success) {
      onSuccess();
    } else {
      Alert.alert('Authentification échouée', 'Veuillez réessayer.');
    }
  };

  const ring1Scale = ringAnim1.interpolate({ inputRange: [0, 1], outputRange: [1, 2.2] });
  const ring1Opacity = ringAnim1.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.5, 0.2, 0] });
  const ring2Scale = ringAnim2.interpolate({ inputRange: [0, 1], outputRange: [1, 2.2] });
  const ring2Opacity = ringAnim2.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.5, 0.2, 0] });

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.bgGlow} pointerEvents="none" />
      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        <View style={styles.brandRow}>
          <Ionicons name="shield-checkmark" size={16} color={C.PRIMARY} />
          <Text style={styles.brandText}>AuditPro<Text style={{ color: C.PRIMARY }}>360</Text></Text>
        </View>
        <View style={styles.iconContainer}>
          <Animated.View style={[styles.ring, { transform: [{ scale: ring1Scale }], opacity: ring1Opacity }]} />
          <Animated.View style={[styles.ring, { transform: [{ scale: ring2Scale }], opacity: ring2Opacity }]} />
          <Animated.View style={[styles.iconBadge, { transform: [{ scale: pulseAnim }] }]}>
            <Ionicons name="finger-print" size={52} color={C.PRIMARY} />
          </Animated.View>
        </View>
        <Text style={styles.title}>Application Verrouillée</Text>
        <Text style={styles.subtitle}>
          Veuillez vous authentifier pour accéder{'\n'}à vos données d'audit sécurisées.
        </Text>
        <View style={styles.statusChip}>
          <View style={styles.statusDot} />
          <Text style={styles.statusText}>Authentification biométrique requise</Text>
        </View>
        <TouchableOpacity style={styles.unlockBtn} onPress={handleAuth} activeOpacity={0.85}>
          <Ionicons name="finger-print-outline" size={20} color="#fff" />
          <Text style={styles.unlockBtnText}>Déverrouiller</Text>
        </TouchableOpacity>
        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>ou</Text>
          <View style={styles.dividerLine} />
        </View>
        <TouchableOpacity style={styles.logoutBtn} onPress={() => void logout()} activeOpacity={0.7}>
          <Ionicons name="log-out-outline" size={16} color={C.DANGER} />
          <Text style={styles.logoutText}>Se déconnecter</Text>
        </TouchableOpacity>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.DARK_BG, justifyContent: 'center', alignItems: 'center' },
  bgGlow: { position: 'absolute', bottom: -80, left: width / 2 - 150, width: 300, height: 300, borderRadius: 150, backgroundColor: C.PRIMARY, opacity: 0.05 },
  content: { alignItems: 'center', paddingHorizontal: S.XL, width: '100%' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: S.XXL, backgroundColor: '#111827', paddingHorizontal: S.MD, paddingVertical: 6, borderRadius: R.XL, borderWidth: 1, borderColor: '#1e293b' },
  brandText: { color: C.WHITE, fontWeight: '700', fontSize: 13, letterSpacing: 0.3 },
  iconContainer: { width: 140, height: 140, justifyContent: 'center', alignItems: 'center', marginBottom: S.XL },
  ring: { position: 'absolute', width: 100, height: 100, borderRadius: 50, borderWidth: 1.5, borderColor: C.PRIMARY },
  iconBadge: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#0f172a', borderWidth: 1.5, borderColor: '#1e3a5f', justifyContent: 'center', alignItems: 'center', shadowColor: C.PRIMARY, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.5, shadowRadius: 20, elevation: 10 },
  title: { fontSize: 24, fontWeight: '800', color: C.WHITE, marginBottom: S.SM, letterSpacing: -0.3 },
  subtitle: { color: C.TEXT_MUTED, fontSize: 14, textAlign: 'center', lineHeight: 22, marginBottom: S.LG },
  statusChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#0f172a', borderWidth: 1, borderColor: '#1e293b', paddingHorizontal: S.MD, paddingVertical: 6, borderRadius: R.XL, marginBottom: S.XL },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.WARNING },
  statusText: { color: C.TEXT_MUTED, fontSize: 12, letterSpacing: 0.3 },
  unlockBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.PRIMARY, paddingHorizontal: S.XL, paddingVertical: 14, borderRadius: R.MD, shadowColor: C.PRIMARY, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.45, shadowRadius: 12, elevation: 6, width: '100%', justifyContent: 'center' },
  unlockBtnText: { color: C.WHITE, fontWeight: '700', fontSize: 16 },
  divider: { flexDirection: 'row', alignItems: 'center', width: '100%', marginVertical: S.LG, gap: S.SM },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#1e293b' },
  dividerText: { color: '#374151', fontSize: 12 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: S.SM, paddingHorizontal: S.MD, borderRadius: R.SM, borderWidth: 1, borderColor: '#1e293b' },
  logoutText: { color: C.DANGER, fontWeight: '600', fontSize: 14 },
});