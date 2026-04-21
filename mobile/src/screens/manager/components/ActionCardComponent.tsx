import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { GlassCard } from '../../../components/shell/GlassCard';
import { api, uploadApi } from '../../../api/platformApi';
import { useAppColors } from '../../../theme/useAppColors';
import { TOKENS } from '../../../theme/tokens'; // <--- IMPORT CORRIGÉ

export default function ActionCardComponent({ action, onUpdated }: { action: any, onUpdated: () => void }) {
  const c = useAppColors();
  const [expanded, setExpanded] = useState(action.statut !== 'CLOTUREE');
  const [comment, setComment] = useState(action.commentaire || '');
  const [loading, setLoading] = useState(false);

  const handleSave = async (close: boolean = false) => {
    if (!comment.trim()) return Alert.alert("Erreur", "Saisissez un commentaire.");
    setLoading(true);
    try {
      await api.patch(`/actions/${action.id}/commentaire`, { commentaire: comment });
      if (close) await api.patch(`/actions/${action.id}/statut`, { statut: 'CLOTUREE' });
      Alert.alert("Succès", "Action mise à jour.");
      onUpdated();
    } catch {
      Alert.alert("Erreur", "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  };

  const handlePickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7 });
    if (!res.canceled) {
      setLoading(true);
      try {
        await uploadApi.uploadActionPhotos(action.id, [res.assets[0].uri]);
        onUpdated();
      } finally { setLoading(false); }
    }
  };

  return (
    <GlassCard style={[styles.card, action.statut === 'CLOTUREE' && styles.closedCard]}>
      <TouchableOpacity style={styles.header} onPress={() => setExpanded(!expanded)}>
        <View style={[styles.dot, { backgroundColor: action.overdue ? '#f43f5e' : '#3b82f6' }]} />
        <Text style={[styles.type, { color: c.text }]}>{action.type}</Text>
        <Text style={[styles.statut, { color: action.statut === 'CLOTUREE' ? '#10b981' : '#f59e0b' }]}>{action.statut}</Text>
        <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={16} color={c.textMuted} />
      </TouchableOpacity>

      <Text style={[styles.desc, { color: c.text }]}>{action.description}</Text>
      
      {expanded && (
        <View style={styles.expandArea}>
          <TextInput 
            multiline value={comment} onChangeText={setComment}
            placeholder="Rapport de traitement..." placeholderTextColor={c.textMuted}
            style={[styles.input, { color: c.text, borderColor: c.border }]}
          />
          <View style={styles.btnRow}>
            <TouchableOpacity onPress={handlePickPhoto} style={styles.iconAction}>
                <Ionicons name="camera" size={20} color={c.primary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => handleSave(false)} style={styles.saveBtn}>
                <Text style={styles.btnTxt}>SAUVEGARDER</Text>
            </TouchableOpacity>
            {action.statut !== 'CLOTUREE' && (
              <TouchableOpacity onPress={() => handleSave(true)} style={[styles.saveBtn, { backgroundColor: '#10b981' }]}>
                  <Text style={styles.btnTxt}>CLÔTURER</Text>
              </TouchableOpacity>
            )}
          </View>
          {loading && <ActivityIndicator size="small" color={c.primary} style={{ marginTop: 10 }} />}
        </View>
      )}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 15, marginBottom: 12 },
  closedCard: { opacity: 0.7 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  type: { fontSize: 10, fontWeight: '900', flex: 1 },
  statut: { fontSize: 10, fontWeight: '900' },
  desc: { fontSize: 14, fontWeight: '600' },
  expandArea: { marginTop: 15, paddingTop: 15, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)' },
  input: { borderWidth: 1, borderRadius: 8, padding: 10, minHeight: 60, textAlignVertical: 'top', fontSize: 13 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 15, alignItems: 'center' },
  iconAction: { width: 40, height: 40, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center', justifyContent: 'center' },
  saveBtn: { flex: 1, height: 40, borderRadius: 10, backgroundColor: TOKENS.COLORS.PRIMARY, alignItems: 'center', justifyContent: 'center' },
  btnTxt: { color: '#fff', fontSize: 10, fontWeight: '900' }
});