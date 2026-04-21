import React, { useState, useMemo } from 'react';
import { 
  FlatList, Text, StyleSheet, View, TouchableOpacity, 
  TextInput, ScrollView, Alert, Modal, KeyboardAvoidingView, Platform 
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { ApiBoundary } from '../../components/shared/ApiBoundary';
import { commentairesApi, authApi } from '../../api/platformApi';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

const TAGS = {
  INFO:       { label: 'Info',       icon: 'information-circle', color: '#3b82f6' },
  PROBLÈME:   { label: 'Problème',   icon: 'alert-circle',       color: '#f43f5e' },
  SUGGESTION: { label: 'Suggestion', icon: 'bulb',               color: '#10b981' },
  ALERTE:     { label: 'Alerte',     icon: 'flash',              color: '#f59e0b' },
} as const;

type TagType = keyof typeof TAGS;

export default function CommentairesScreen() {
  const c = useAppColors();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [activeTag, setActiveTag] = useState<TagType | null>(null);

  // États du formulaire de création
  const [showForm, setShowForm] = useState(false);
  const [formAuditId, setFormAuditId] = useState<number | null>(null);
  const [formTag, setFormTag] = useState<TagType>('INFO');
  const [formTexte, setFormTexte] = useState('');

  // 1. Fetch Data
  const { data: user } = useQuery({ 
    queryKey: ['me'], 
    queryFn: () => authApi?.me ? authApi.me() : Promise.resolve(null) 
  });
  
  const { data: comments = [], isLoading, error, refetch } = useQuery({
    queryKey: ['commentaires'],
    queryFn: async () => {
      const res = await commentairesApi.list() as any;
      return res.commentaires || [];
    },
  });

  // Charger les audits pour le sélecteur
  const { data: auditOptions = [] } = useQuery({
    queryKey: ['commentaires', 'audits-options'],
    queryFn: async () => {
      const res = await commentairesApi.listAudits() as any;
      return res.audits || [];
    },
    enabled: showForm
  });

  // 2. Mutations
  const createMutation = useMutation({
    mutationFn: (payload: { audit_id: number; tag: string; texte: string }) => 
      commentairesApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['commentaires'] });
      setShowForm(false);
      setFormTexte('');
      setFormAuditId(null);
      Alert.alert("Succès", "Observation publiée.");
    },
    onError: () => Alert.alert("Erreur", "Impossible de publier le commentaire.")
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => commentairesApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['commentaires'] });
    }
  });

  // 3. Logic: Filtering
  const filteredComments = useMemo(() => {
    return comments.filter((item: any) => {
      const matchSearch = !search || 
        item.texte?.toLowerCase().includes(search.toLowerCase()) ||
        item.auditLabel?.toLowerCase().includes(search.toLowerCase());
      const matchTag = !activeTag || item.tag === activeTag;
      return matchSearch && matchTag;
    });
  }, [comments, search, activeTag]);

  const handleSubmit = () => {
    if (!formAuditId) return Alert.alert("Erreur", "Veuillez sélectionner un audit.");
    if (formTexte.trim().length < 5) return Alert.alert("Erreur", "Le texte est trop court.");
    
    createMutation.mutate({
      audit_id: formAuditId,
      tag: formTag,
      texte: formTexte.trim()
    });
  };

  return (
    <MainBackground>
      {/* HEADER */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.h1, { color: c.text, fontFamily: FONTS.display }]}>
            Mes <Text style={{ color: c.primary }}>Commentaires</Text>
          </Text>
          <Text style={[styles.sub, { color: c.textMuted }]}>{comments.length} observations terrain</Text>
        </View>
        <TouchableOpacity 
          style={[styles.addBtn, { backgroundColor: c.primary }]}
          onPress={() => setShowForm(true)}
        >
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <ApiBoundary loading={isLoading} error={error as any} onRetry={() => void refetch()}>
        
        {/* BARRE DE RECHERCHE & FILTRES */}
        <View style={styles.filterSection}>
          <View style={[styles.searchBar, { backgroundColor: c.card, borderColor: c.border }]}>
            <Ionicons name="search" size={18} color={c.textMuted} />
            <TextInput
              placeholder="Rechercher..."
              placeholderTextColor={c.textMuted}
              style={[styles.searchInput, { color: c.text }]}
              value={search}
              onChangeText={setSearch}
            />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tagScroll}>
            <TouchableOpacity 
              onPress={() => setActiveTag(null)}
              style={[styles.tagFilter, !activeTag && { backgroundColor: c.primary }]}
            >
              <Text style={[styles.tagFilterText, { color: !activeTag ? '#fff' : c.textMuted }]}>TOUS</Text>
            </TouchableOpacity>
            {(Object.keys(TAGS) as TagType[]).map((t) => (
              <TouchableOpacity 
                key={t}
                onPress={() => setActiveTag(t)}
                style={[
                  styles.tagFilter, 
                  activeTag === t && { backgroundColor: TAGS[t].color + '30', borderColor: TAGS[t].color }
                ]}
              >
                <Ionicons name={TAGS[t].icon as any} size={14} color={activeTag === t ? TAGS[t].color : c.textMuted} />
                <Text style={[styles.tagFilterText, { color: activeTag === t ? TAGS[t].color : c.textMuted }]}>
                  {TAGS[t].label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* LISTE */}
        <FlatList
          data={filteredComments}
          keyExtractor={(x) => String(x.id)}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const tag = TAGS[item.tag as TagType] || TAGS.INFO;
            const isOwner = user?.id === item.userId;

            return (
              <GlassCard style={styles.card}>
                <View style={[styles.sideBar, { backgroundColor: tag.color }]} />
                <View style={styles.cardContent}>
                  <View style={styles.cardHeader}>
                    <View style={[styles.tagBadge, { backgroundColor: tag.color + '15', borderColor: tag.color + '30' }]}>
                      <Ionicons name={tag.icon as any} size={10} color={tag.color} />
                      <Text style={[styles.tagText, { color: tag.color }]}>{tag.label}</Text>
                    </View>
                    <Text style={[styles.date, { color: c.textMuted }]}>{item.createdAtFmt}</Text>
                    {isOwner && (
                      <TouchableOpacity onPress={() => Alert.alert("Supprimer", "Confirmer ?", [{text:"Non"},{text:"Oui", onPress:()=>deleteMutation.mutate(item.id)}])} style={styles.deleteBtn}>
                        <Ionicons name="trash-outline" size={16} color={TOKENS.COLORS.ROSE_400} />
                      </TouchableOpacity>
                    )}
                  </View>
                  <Text style={[styles.body, { color: c.text }]}>"{item.texte}"</Text>
                  <View style={styles.cardFooter}>
                    <Ionicons name="pricetag-outline" size={12} color={c.textMuted} />
                    <Text style={[styles.auditLabel, { color: c.textMuted }]} numberOfLines={1}>
                      {item.auditLabel}
                    </Text>
                  </View>
                </View>
              </GlassCard>
            );
          }}
        />
      </ApiBoundary>

      {/* MODAL DE CRÉATION */}
      <Modal visible={showForm} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: c.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: c.text }]}>Nouvelle Observation</Text>
              <TouchableOpacity onPress={() => setShowForm(false)}><Ionicons name="close" size={24} color={c.text} /></TouchableOpacity>
            </View>

            <ScrollView>
              <Text style={styles.label}>1. Sélectionner l'audit</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.auditList}>
                {auditOptions.map((a: any) => (
                  <TouchableOpacity key={a.id} onPress={() => setFormAuditId(a.id)} style={[styles.auditOption, { borderColor: formAuditId === a.id ? c.primary : c.border }]}>
                    <Text style={{ color: formAuditId === a.id ? c.primary : c.text, fontSize: 12 }}>{a.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.label}>2. Type</Text>
              <View style={styles.tagGrid}>
                {(Object.keys(TAGS) as TagType[]).map(t => (
                  <TouchableOpacity key={t} onPress={() => setFormTag(t)} style={[styles.tagBtn, { backgroundColor: formTag === t ? TAGS[t].color : 'transparent', borderColor: TAGS[t].color }]}>
                    <Text style={{ color: formTag === t ? '#fff' : TAGS[t].color, fontSize: 10, fontWeight: 'bold' }}>{TAGS[t].label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>3. Message</Text>
              <TextInput 
                multiline numberOfLines={4} style={[styles.textArea, { color: c.text, borderColor: c.border }]}
                placeholder="Rédigez votre observation..." placeholderTextColor={c.textMuted}
                value={formTexte} onChangeText={setFormTexte}
              />

              <TouchableOpacity 
                style={[styles.submitBtn, { backgroundColor: c.primary }]} 
                onPress={handleSubmit}
                disabled={createMutation.isPending}
              >
                <Text style={styles.submitBtnText}>{createMutation.isPending ? "Envoi..." : "Publier"}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

    </MainBackground>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: TOKENS.SPACING.XL, paddingTop: TOKENS.SPACING.XL, marginBottom: TOKENS.SPACING.MD },
  h1: { fontSize: 26, fontWeight: '900' },
  sub: { fontSize: 12, marginTop: 2 },
  addBtn: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  filterSection: { paddingHorizontal: TOKENS.SPACING.XL, marginBottom: 15 },
  searchBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, height: 44, borderRadius: 12, borderWidth: 1, marginBottom: 12 },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 14, fontFamily: FONTS.sansMedium },
  tagScroll: { flexDirection: 'row' },
  tagFilter: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, marginRight: 8, borderWidth: 1, borderColor: 'transparent', backgroundColor: 'rgba(255,255,255,0.05)' },
  tagFilterText: { fontSize: 10, fontWeight: '900', marginLeft: 4 },
  list: { paddingHorizontal: TOKENS.SPACING.XL, paddingBottom: 100 },
  card: { marginBottom: TOKENS.SPACING.MD, padding: 0, overflow: 'hidden', flexDirection: 'row' },
  sideBar: { width: 4, height: '100%' },
  cardContent: { flex: 1, padding: 14 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  tagBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, borderWidth: 1 },
  tagText: { fontSize: 9, fontWeight: '900', marginLeft: 4, textTransform: 'uppercase' },
  date: { fontSize: 10, marginLeft: 8, flex: 1 },
  deleteBtn: { padding: 4 },
  body: { fontSize: 14, lineHeight: 20, fontFamily: FONTS.sansMedium, fontStyle: 'italic' },
  cardFooter: { flexDirection: 'row', alignItems: 'center', marginTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)', paddingTop: 10 },
  auditLabel: { fontSize: 10, marginLeft: 6, flex: 1, fontWeight: '600' },
  // Modal Styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20, alignItems: 'center' },
  modalTitle: { fontSize: 18, fontWeight: 'bold' },
  label: { fontSize: 11, fontWeight: 'bold', color: '#94a3b8', marginTop: 15, marginBottom: 8, textTransform: 'uppercase' },
  auditList: { marginBottom: 10 },
  auditOption: { paddingHorizontal: 15, paddingVertical: 10, borderWidth: 1, borderRadius: 10, marginRight: 10 },
  tagGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tagBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1 },
  textArea: { borderWidth: 1, borderRadius: 12, padding: 12, height: 100, textAlignVertical: 'top', fontSize: 14 },
  submitBtn: { marginTop: 25, padding: 15, borderRadius: 12, alignItems: 'center' },
  submitBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 14 }
});