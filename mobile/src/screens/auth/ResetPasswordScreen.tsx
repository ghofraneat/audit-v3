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
  StyleSheet,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';
import { authApi } from '../../api';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

type Nav = StackNavigationProp<AuthStackParamList, 'ResetPassword'>;
type R = RouteProp<AuthStackParamList, 'ResetPassword'>;

export default function ResetPasswordScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<R>();
  const c = useAppColors();
  const [email, setEmail] = useState(route.params?.email ?? '');
  const [token, setToken] = useState(route.params?.token ?? '');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email || !token || !password) {
      Alert.alert('Champs requis', 'Email, jeton et nouveau mot de passe sont obligatoires.');
      return;
    }
    setLoading(true);
    try {
      await authApi.resetPassword(email.trim(), token.trim(), password);
      Alert.alert('Succès', 'Mot de passe réinitialisé.', [
        { text: 'Connexion', onPress: () => navigation.navigate('Login') },
      ]);
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
      Alert.alert('Erreur', msg ?? 'Lien invalide ou expiré.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: TOKENS.COLORS.SECONDARY }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <TouchableOpacity style={styles.back} onPress={() => navigation.goBack()}>
        <Ionicons name="arrow-back" size={22} color="#fff" />
      </TouchableOpacity>
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>Réinitialiser</Text>
        <Text style={[styles.p, { color: c.textMuted }]}>
          Collez le jeton reçu par email (web: /auth/reset-password). API: POST /api/auth/reset-password
        </Text>
        <Text style={styles.label}>Email</Text>
        <TextInput
          style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholderTextColor={c.textMuted}
        />
        <Text style={styles.label}>Jeton</Text>
        <TextInput
          style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
          value={token}
          onChangeText={setToken}
          autoCapitalize="none"
          placeholderTextColor={c.textMuted}
        />
        <Text style={styles.label}>Nouveau mot de passe</Text>
        <TextInput
          style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surfaceMuted }]}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholderTextColor={c.textMuted}
        />
        <TouchableOpacity style={[styles.btn, loading && { opacity: 0.7 }]} onPress={() => void submit()} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Valider</Text>}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', padding: TOKENS.SPACING.XL },
  back: { position: 'absolute', top: 56, left: TOKENS.SPACING.LG, zIndex: 10 },
  card: { borderRadius: TOKENS.RADIUS.ROUND, padding: TOKENS.SPACING.XXL, borderWidth: 1 },
  h1: { fontSize: 22, marginBottom: TOKENS.SPACING.SM },
  p: { fontSize: 14, lineHeight: 20, marginBottom: TOKENS.SPACING.LG },
  label: {
    fontSize: 10,
    fontFamily: FONTS.sansBold,
    color: TOKENS.COLORS.SLATE_400,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: TOKENS.SPACING.SM,
  },
  input: {
    borderWidth: 1,
    borderRadius: TOKENS.RADIUS.XL,
    paddingHorizontal: TOKENS.SPACING.LG,
    paddingVertical: 14,
    marginBottom: TOKENS.SPACING.MD,
    fontSize: 15,
    fontFamily: FONTS.sans,
  },
  btn: {
    marginTop: TOKENS.SPACING.MD,
    backgroundColor: TOKENS.COLORS.PRIMARY,
    paddingVertical: 15,
    borderRadius: TOKENS.RADIUS.XL,
    alignItems: 'center',
  },
  btnText: { color: '#fff', fontFamily: FONTS.sansBold, fontSize: 16 },
});
