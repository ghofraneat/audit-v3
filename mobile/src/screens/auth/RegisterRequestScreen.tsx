import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';
import { registrationApi, type UserRole } from '../../api';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

type Nav = StackNavigationProp<AuthStackParamList, 'RegisterRequest'>;

const ROLES: { key: UserRole; label: string }[] = [
  { key: 'MANAGER', label: 'Manager' },
  { key: 'AUDITEUR', label: 'Auditeur' },
  { key: 'SUPERVISEUR', label: 'Superviseur' },
  { key: 'ADMIN', label: 'Administrateur' },
];

export default function RegisterRequestScreen() {
  const navigation = useNavigation<Nav>();
  const c = useAppColors();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('AUDITEUR');
  const [justification, setJustification] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    try {
      await registrationApi.submit({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
        requested_role: role,
        justification: justification.trim() || undefined,
      });
      Alert.alert('Demande envoyée', 'Votre demande sera traitée par un administrateur.', [
        { text: 'OK', onPress: () => navigation.navigate('Login') },
      ]);
    } catch {
      Alert.alert('Erreur', "Impossible d'envoyer la demande.");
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
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>Demande d&apos;accès</Text>
          <Text style={[styles.p, { color: c.textMuted }]}>Comme sur le web (/auth/register).</Text>
          <Field label="Prénom" value={firstName} onChangeText={setFirstName} />
          <Field label="Nom" value={lastName} onChangeText={setLastName} />
          <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
          <Text style={styles.label}>Rôle souhaité</Text>
          <View style={styles.roleRow}>
            {ROLES.map((r) => (
              <TouchableOpacity
                key={r.key}
                style={[
                  styles.roleChip,
                  { borderColor: c.border, backgroundColor: c.surfaceMuted },
                  role === r.key && { backgroundColor: TOKENS.COLORS.PRIMARY, borderColor: TOKENS.COLORS.PRIMARY },
                ]}
                onPress={() => setRole(r.key)}
              >
                <Text
                  style={[
                    styles.roleChipText,
                    { color: c.text },
                    role === r.key && { color: '#fff', fontFamily: FONTS.sansBold },
                  ]}
                >
                  {r.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.label}>Justification (optionnel)</Text>
          <TextInput
            style={[
              styles.textArea,
              { color: c.text, borderColor: c.border, backgroundColor: c.surfaceMuted, fontFamily: FONTS.sans },
            ]}
            value={justification}
            onChangeText={setJustification}
            multiline
            numberOfLines={3}
            placeholderTextColor={c.textMuted}
          />
          <TouchableOpacity style={[styles.btn, loading && { opacity: 0.7 }]} onPress={() => void submit()} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Envoyer la demande</Text>}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  value,
  onChangeText,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  keyboardType?: 'default' | 'email-address';
}) {
  const c = useAppColors();
  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surfaceMuted, fontFamily: FONTS.sans }]}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
        placeholderTextColor={c.textMuted}
      />
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  back: { position: 'absolute', top: 56, left: TOKENS.SPACING.LG, zIndex: 10 },
  scroll: { padding: TOKENS.SPACING.XL, paddingTop: 100, paddingBottom: TOKENS.SPACING.XXXL },
  card: { borderRadius: TOKENS.RADIUS.ROUND, padding: TOKENS.SPACING.XXL, borderWidth: 1 },
  h1: { fontSize: 22, marginBottom: TOKENS.SPACING.SM },
  p: { fontSize: 14, marginBottom: TOKENS.SPACING.LG },
  label: {
    fontSize: 10,
    fontFamily: FONTS.sansBold,
    color: TOKENS.COLORS.SLATE_400,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: TOKENS.SPACING.SM,
    marginTop: TOKENS.SPACING.SM,
  },
  input: {
    borderWidth: 1,
    borderRadius: TOKENS.RADIUS.XL,
    paddingHorizontal: TOKENS.SPACING.LG,
    paddingVertical: 12,
    marginBottom: TOKENS.SPACING.SM,
    fontSize: 15,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: TOKENS.RADIUS.XL,
    paddingHorizontal: TOKENS.SPACING.LG,
    paddingVertical: 12,
    minHeight: 88,
    textAlignVertical: 'top',
    marginBottom: TOKENS.SPACING.LG,
    fontSize: 15,
  },
  roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: TOKENS.SPACING.SM, marginBottom: TOKENS.SPACING.MD },
  roleChip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: TOKENS.RADIUS.XL,
    borderWidth: 1,
  },
  roleChipText: { fontSize: 13 },
  btn: {
    backgroundColor: TOKENS.COLORS.PRIMARY,
    paddingVertical: 15,
    borderRadius: TOKENS.RADIUS.XL,
    alignItems: 'center',
  },
  btnText: { color: '#fff', fontFamily: FONTS.sansBold, fontSize: 16 },
});
