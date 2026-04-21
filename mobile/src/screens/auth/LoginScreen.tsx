//LoginScreen.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';
import { authApi, type UserRole } from '../../api';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { useAuthStore } from '../../store/auth.store';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

type Nav = StackNavigationProp<AuthStackParamList, 'Login'>;

const ROLES: { key: UserRole; label: string }[] = [
  { key: 'ADMIN', label: 'Administrateur' },
  { key: 'MANAGER', label: 'Manager' },
  { key: 'AUDITEUR', label: 'Auditeur' },
  { key: 'SUPERVISEUR', label: 'Superviseur' },
];

export default function LoginScreen() {
  const navigation = useNavigation<Nav>();
  const c = useAppColors();
  const { setAuth } = useAuthStore();

  const [role, setRole] = useState<UserRole>('MANAGER');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const handleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await authApi.login(email.trim(), password);
      setAuth(data.user, data.accessToken);
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(msg ?? 'Email ou mot de passe incorrect.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: TOKENS.COLORS.SECONDARY }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.blobTop} pointerEvents="none" />
      <View style={styles.blobBottom} pointerEvents="none" />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={styles.logoRow}>
            <View style={styles.logoMark}>
              <Text style={styles.logoMarkText}>A</Text>
            </View>
            <Text style={[styles.logoTitle, { color: c.text }]}>
              Audit<Text style={{ color: TOKENS.COLORS.PRIMARY }}>Pro</Text>
              <Text style={{ color: TOKENS.COLORS.ACCENT }}>360</Text>
            </Text>
          </View>

          <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>Connexion</Text>
          <Text style={[styles.sub, { color: c.textMuted, fontFamily: FONTS.sans }]}>
            Accédez à votre espace sécurisé
          </Text>

          {error ? (
            <View style={styles.errBox}>
              <Text style={styles.errText}>{error}</Text>
            </View>
          ) : null}

          <Text style={styles.label}>Rôle</Text>
          <View style={[styles.inputRow, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
            <Ionicons name="shield-checkmark-outline" size={18} color={c.textMuted} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.roleScroll}>
              {ROLES.map((r) => (
                <TouchableOpacity
                  key={r.key}
                  onPress={() => setRole(r.key)}
                  style={[
                    styles.rolePill,
                    role === r.key && { backgroundColor: TOKENS.COLORS.PRIMARY },
                  ]}
                >
                  <Text
                    style={[
                      styles.rolePillText,
                      { color: c.text },
                      role === r.key && { color: '#fff', fontFamily: FONTS.sansBold },
                    ]}
                  >
                    {r.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <Text style={styles.label}>Email professionnel</Text>
          <View style={[styles.inputRow, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
            <Ionicons name="mail-outline" size={18} color={c.textMuted} />
            <TextInput
              style={[styles.input, { color: c.text, fontFamily: FONTS.sans }]}
              placeholder="vous@email.com"
              placeholderTextColor={c.textMuted}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          <Text style={styles.label}>Mot de passe</Text>
          <View style={[styles.inputRow, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
            <Ionicons name="lock-closed-outline" size={18} color={c.textMuted} />
            <TextInput
              style={[styles.input, { color: c.text, fontFamily: FONTS.sans }]}
              placeholder="••••••••"
              placeholderTextColor={c.textMuted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPw}
            />
            <TouchableOpacity onPress={() => setShowPw(!showPw)} hitSlop={8}>
              <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={18} color={c.textMuted} />
            </TouchableOpacity>
          </View>

          <View style={styles.linksRow}>
            <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword')}>
              <Text style={styles.link}>Mot de passe oublié ?</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => navigation.navigate('RegisterRequest')}>
              <Text style={styles.link}>Demander un accès</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.cta, loading && { opacity: 0.7 }]}
            onPress={() => void handleLogin()}
            disabled={loading}
            activeOpacity={0.9}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <View style={styles.ctaInner}>
                <Text style={styles.ctaText}>Se connecter</Text>
                <Ionicons name="arrow-forward" size={20} color="#fff" />
              </View>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  blobTop: {
    position: 'absolute',
    top: -80,
    left: -80,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: TOKENS.COLORS.PRIMARY,
    opacity: 0.1,
  },
  blobBottom: {
    position: 'absolute',
    bottom: -40,
    right: -20,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: TOKENS.COLORS.ACCENT,
    opacity: 0.1,
  },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: TOKENS.SPACING.XL },
  card: {
    borderRadius: TOKENS.RADIUS.ROUND,
    padding: TOKENS.SPACING.XXL,
    borderWidth: 1,
  },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: TOKENS.SPACING.MD, marginBottom: TOKENS.SPACING.XL },
  logoMark: {
    width: 48,
    height: 48,
    borderRadius: TOKENS.RADIUS.LG,
    backgroundColor: TOKENS.COLORS.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: TOKENS.COLORS.PRIMARY,
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  logoMarkText: { color: '#fff', fontFamily: FONTS.displayBold, fontSize: 22 },
  logoTitle: { fontFamily: FONTS.displayBold, fontSize: 22, flex: 1 },
  h1: { fontSize: 24, textAlign: 'center', marginBottom: TOKENS.SPACING.XS },
  sub: { fontSize: 14, textAlign: 'center', marginBottom: TOKENS.SPACING.LG },
  errBox: {
    padding: TOKENS.SPACING.MD,
    borderRadius: TOKENS.RADIUS.XL,
    backgroundColor: 'rgba(255,23,68,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,23,68,0.35)',
    marginBottom: TOKENS.SPACING.MD,
  },
  errText: { color: TOKENS.COLORS.DANGER, fontSize: 13, fontFamily: FONTS.sans },
  label: {
    fontSize: 10,
    fontFamily: FONTS.sansBold,
    color: TOKENS.COLORS.SLATE_400,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: TOKENS.SPACING.SM,
    marginLeft: 2,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOKENS.SPACING.SM,
    borderWidth: 1,
    borderRadius: TOKENS.RADIUS.XL,
    paddingHorizontal: TOKENS.SPACING.LG,
    marginBottom: TOKENS.SPACING.MD,
  },
  roleScroll: { flex: 1, maxHeight: 44 },
  rolePill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: TOKENS.RADIUS.MD,
    marginRight: TOKENS.SPACING.SM,
    backgroundColor: 'rgba(0,0,0,0.04)',
  },
  rolePillText: { fontSize: 12 },
  input: { flex: 1, paddingVertical: 14, fontSize: 15 },
  linksRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: TOKENS.SPACING.LG,
    paddingHorizontal: 2,
  },
  link: { color: TOKENS.COLORS.PRIMARY, fontSize: 12, fontFamily: FONTS.sansBold },
  cta: {
    backgroundColor: TOKENS.COLORS.PRIMARY,
    borderRadius: TOKENS.RADIUS.XL,
    paddingVertical: 15,
    alignItems: 'center',
    shadowColor: TOKENS.COLORS.PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  ctaInner: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ctaText: { color: '#fff', fontFamily: FONTS.sansBold, fontSize: 16 },
});
