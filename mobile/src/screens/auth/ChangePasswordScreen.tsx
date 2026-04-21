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
import { Ionicons } from '@expo/vector-icons';
import { authApi } from '../../api';
import { useAuthStore } from '../../store/auth.store';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

export default function ChangePasswordScreen() {
  const c = useAppColors();
  const { setUser } = useAuthStore();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (next !== confirm) {
      Alert.alert('Erreur', 'Les mots de passe ne correspondent pas.');
      return;
    }
    setLoading(true);
    try {
      await authApi.changePassword(current, next);
      const user = await authApi.me();
      setUser(user);
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
      Alert.alert('Échec', msg ?? 'Impossible de changer le mot de passe.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: TOKENS.COLORS.SECONDARY }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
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
          <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>
            Nouveau mot de passe
          </Text>
          <Text style={[styles.p, { color: c.textMuted }]}>
            Votre administrateur exige un changement de mot de passe avant de continuer.
          </Text>
          <Text style={styles.label}>Mot de passe actuel</Text>
          <View style={[styles.inputRow, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
            <Ionicons name="lock-closed-outline" size={18} color={c.textMuted} />
            <TextInput
              style={[styles.input, { color: c.text }]}
              secureTextEntry={!show}
              value={current}
              onChangeText={setCurrent}
              placeholder="••••••••"
              placeholderTextColor={c.textMuted}
            />
            <TouchableOpacity onPress={() => setShow(!show)}>
              <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={18} color={c.textMuted} />
            </TouchableOpacity>
          </View>
          <Text style={styles.label}>Nouveau mot de passe</Text>
          <View style={[styles.inputRow, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
            <Ionicons name="key-outline" size={18} color={c.textMuted} />
            <TextInput
              style={[styles.input, { color: c.text }]}
              secureTextEntry={!show}
              value={next}
              onChangeText={setNext}
              placeholder="Min. 8 car., majuscule, chiffre"
              placeholderTextColor={c.textMuted}
            />
          </View>
          <Text style={styles.label}>Confirmer</Text>
          <View style={[styles.inputRow, { borderColor: c.border, backgroundColor: c.surfaceMuted }]}>
            <Ionicons name="key-outline" size={18} color={c.textMuted} />
            <TextInput
              style={[styles.input, { color: c.text }]}
              secureTextEntry
              value={confirm}
              onChangeText={setConfirm}
              placeholder="••••••••"
              placeholderTextColor={c.textMuted}
            />
          </View>
          <TouchableOpacity
            style={[styles.btn, loading && { opacity: 0.7 }]}
            onPress={() => void submit()}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnText}>Enregistrer</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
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
  },
  logoMarkText: { color: '#fff', fontFamily: FONTS.displayBold, fontSize: 22 },
  logoTitle: { fontFamily: FONTS.displayBold, fontSize: 22, flex: 1 },
  h1: { fontSize: 22, marginBottom: TOKENS.SPACING.SM },
  p: { fontSize: 14, marginBottom: TOKENS.SPACING.LG, lineHeight: 20 },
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
  input: { flex: 1, paddingVertical: 14, fontSize: 15, fontFamily: FONTS.sans },
  btn: {
    marginTop: TOKENS.SPACING.LG,
    backgroundColor: TOKENS.COLORS.PRIMARY,
    paddingVertical: 15,
    borderRadius: TOKENS.RADIUS.XL,
    alignItems: 'center',
  },
  btnText: { color: '#fff', fontFamily: FONTS.sansBold, fontSize: 16 },
});
