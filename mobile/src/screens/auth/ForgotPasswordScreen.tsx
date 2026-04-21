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
import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';
import { authApi } from '../../api';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

type Nav = StackNavigationProp<AuthStackParamList, 'ForgotPassword'>;

export default function ForgotPasswordScreen() {
  const navigation = useNavigation<Nav>();
  const c = useAppColors();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email.trim()) return;
    setLoading(true);
    try {
      await authApi.forgotPassword(email.trim());
      Alert.alert('Email envoyé', 'Si cet email existe, un lien de réinitialisation a été envoyé.', [
        { text: 'OK', onPress: () => navigation.navigate('ResetPassword', { email: email.trim() }) },
      ]);
    } catch {
      Alert.alert('Erreur', "Impossible d'envoyer l'email pour le moment.");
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
        <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>Mot de passe oublié</Text>
        <Text style={[styles.p, { color: c.textMuted }]}>
          Saisissez votre email professionnel. Vous pourrez ensuite définir un nouveau mot de passe (web: même API
          /auth/forgot-password).
        </Text>
        <Text style={styles.label}>Email</Text>
        <View style={[styles.inputRow, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
          <Ionicons name="mail-outline" size={18} color={c.textMuted} />
          <TextInput
            style={[styles.input, { color: c.text }]}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="vous@entreprise.com"
            placeholderTextColor={c.textMuted}
          />
        </View>
        <TouchableOpacity style={[styles.btn, loading && { opacity: 0.7 }]} onPress={() => void submit()} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Envoyer le lien</Text>}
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
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOKENS.SPACING.SM,
    borderWidth: 1,
    borderRadius: TOKENS.RADIUS.XL,
    paddingHorizontal: TOKENS.SPACING.LG,
    marginBottom: TOKENS.SPACING.LG,
  },
  input: { flex: 1, paddingVertical: 14, fontSize: 15, fontFamily: FONTS.sans },
  btn: {
    backgroundColor: TOKENS.COLORS.PRIMARY,
    paddingVertical: 15,
    borderRadius: TOKENS.RADIUS.XL,
    alignItems: 'center',
  },
  btnText: { color: '#fff', fontFamily: FONTS.sansBold, fontSize: 16 },
});
