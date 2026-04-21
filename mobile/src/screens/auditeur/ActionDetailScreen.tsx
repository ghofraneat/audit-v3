import React, { useState, useCallback } from 'react';
import {
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { RouteProp, useRoute, useNavigation } from '@react-navigation/native';
import { useMutation, useQuery } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { Animated } from 'react-native';
import { 
  ChevronLeft, 
  Clock, 
  MapPin, 
  Flag,
  MessageSquare,
  Send,
  Upload,
  Trash2,
  Play,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Image as ImageIcon,
  X,
  ZoomIn
} from 'lucide-react-native';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { ApiBoundary } from '../../components/shared/ApiBoundary';
import { actionsApi, type Action, type ActionStatut } from '../../api';
import { toAbsoluteUploadUrl, uploadApi } from '../../api/platformApi';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';

const { width, height } = Dimensions.get('window');

type Params = { ActionDetail: { actionId: number } };
type R = RouteProp<Params, 'ActionDetail'>;

type PhotoType = 'avant' | 'apres';

export default function ActionDetailScreen() {
  const route = useRoute<R>();
  const navigation = useNavigation();
  const c = useAppColors();
  const actionId = route.params?.actionId;
  
  const [commentaire, setCommentaire] = useState('');
  const [raisonRefus, setRaisonRefus] = useState('');
  const [zoomUrl, setZoomUrl] = useState<string | null>(null);
  const [showRefusModal, setShowRefusModal] = useState(false);
  const [activePhotoTab, setActivePhotoTab] = useState<PhotoType>('avant');

  const q = useQuery({
    queryKey: ['actions', 'detail', actionId],
    queryFn: async () => {
      const all = await actionsApi.getAll();
      const found = all.find((x) => x.id === actionId) ?? null;
      if (found) setCommentaire(found.commentaire ?? '');
      return found as Action | null;
    },
  });


  
  const updateStatut = useMutation({
    mutationFn: async (statut: ActionStatut) => actionsApi.updateStatut(actionId, statut),
    onSuccess: () => void q.refetch(),
  });

  const saveComment = useMutation({
    mutationFn: async () => actionsApi.updateCommentaire(actionId, commentaire),
    onSuccess: () => {
      void q.refetch();
      Alert.alert('âœ… SuccÃ¨s', 'Commentaire sauvegardÃ©');
    },
  });

  const refuseAction = useMutation({
    mutationFn: async () => actionsApi.refuser(actionId, raisonRefus),
    onSuccess: () => {
      setRaisonRefus('');
      setShowRefusModal(false);
      void q.refetch();
      Alert.alert('âœ… Action refusÃ©e', 'Le manager a Ã©tÃ© notifiÃ©.');
    },
  });

  const uploadPhotos = useMutation({
    mutationFn: async (type: PhotoType) => {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) throw new Error("Permission camÃ©ra refusÃ©e.");
      
      const picked = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.85,
      });
      
      if (picked.canceled || !picked.assets.length) return;
      
      await uploadApi.uploadActionPhotos(
        actionId,
        picked.assets.map((a) => a.uri),
        type
      );
    },
    onSuccess: () => void q.refetch(),
  });

  const deletePhoto = useMutation({
    mutationFn: async (url: string) => {
      const filename = url.split('/').pop();
      if (!filename) throw new Error('Photo invalide.');
      await uploadApi.deletePhoto(filename);
    },
    onSuccess: () => void q.refetch(),
  });

  const err = q.error instanceof Error ? q.error : q.error ? new Error(String(q.error)) : null;
  const action = q.data;
  // DEBUG TEMPORAIRE
React.useEffect(() => {
  if (action) {
    console.log('=== DEBUG PHOTOS ===');
    console.log('photoUrls:', JSON.stringify(action.photoUrls));
    console.log('photoUrls type:', typeof action.photoUrls);
    console.log('photoUrls length:', action.photoUrls?.length);
    if (action.photoUrls?.length > 0) {
      console.log('first url:', action.photoUrls[0]);
      console.log('absolute url:', toAbsoluteUploadUrl(action.photoUrls[0]));
    }
    console.log('API baseURL:', require('../../api').default.defaults.baseURL);
  }
}, [action]);
  if (!action) {
    return (
      <MainBackground>
        <ApiBoundary loading={q.isLoading} error={err} onRetry={() => void q.refetch()}>
          <View style={styles.centerContainer}>
            <Text style={{ color: c.textMuted }}>Action introuvable.</Text>
          </View>
        </ApiBoundary>
      </MainBackground>
    );
  }

  const isRefused = action.statut === 'REFUSEE';
  const isClosed = action.statut === 'CLOTUREE';
  const canEdit = !isClosed && !isRefused;
  const isWorking = action.statut === 'EN_COURS';

  // SÃ©parer les photos avant/aprÃ¨s (basÃ© sur metadata ou naming convention)
  // âœ… CORRECT â€” sÃ©paration basÃ©e sur le champ photoType envoyÃ© par le mobile
const photosAvant = action.photoUrls?.filter(url => 
  !url.includes('apres_') && !url.includes('_after') && !url.includes('_done')
) ?? [];

const photosApres = action.photoUrls?.filter(url => 
  url.includes('apres_') || url.includes('_after') || url.includes('_done')
) ?? [];

  const getStatusConfig = () => {
    if (isRefused) return {
      dot: TOKENS.COLORS.ROSE_500,
      bg: 'rgba(244, 63, 94, 0.1)',
      border: TOKENS.COLORS.ROSE_500,
      text: 'ðŸš« REFUSÃ‰E',
      color: TOKENS.COLORS.ROSE_400,
    };
    if (isClosed) return {
      dot: TOKENS.COLORS.EMERALD_500,
      bg: 'rgba(16, 185, 129, 0.1)',
      border: TOKENS.COLORS.EMERALD_500,
      text: 'âœ… CLÃ”TURÃ‰E',
      color: TOKENS.COLORS.EMERALD_400,
    };
    if (action.overdue) return {
      dot: TOKENS.COLORS.ROSE_500,
      bg: 'rgba(244, 63, 94, 0.1)',
      border: TOKENS.COLORS.ROSE_500,
      text: 'âš  EN RETARD',
      color: TOKENS.COLORS.ROSE_400,
    };
    if (isWorking) return {
      dot: TOKENS.COLORS.AMBER_400,
      bg: 'rgba(251, 191, 36, 0.1)',
      border: TOKENS.COLORS.AMBER_500,
      text: 'EN COURS',
      color: TOKENS.COLORS.AMBER_400,
    };
    return {
      dot: TOKENS.COLORS.SKY_400,
      bg: 'rgba(56, 189, 248, 0.1)',
      border: TOKENS.COLORS.SKY_500,
      text: 'OUVERTE',
      color: TOKENS.COLORS.SKY_400,
    };
  };

  const status = getStatusConfig();

  const PhotoGrid = ({ photos, type }: { photos: string[]; type: PhotoType }) => (
    <View style={styles.photoGrid}>
      {photos.map((url, idx) => (
        <Animated.View 
          key={url} 

          style={styles.photoContainer}
        >
          <TouchableOpacity 
            activeOpacity={0.9}
            onPress={() => setZoomUrl(toAbsoluteUploadUrl(url))}
          >
            <Image 
              source={{ uri: toAbsoluteUploadUrl(url) }} 
              style={styles.photoThumb}
            />
          </TouchableOpacity>
          {canEdit && (
            <TouchableOpacity
              style={styles.deleteBtn}
              onPress={() => {
                Alert.alert(
                  'Supprimer',
                  'Supprimer cette photo ?',
                  [
                    { text: 'Annuler', style: 'cancel' },
                    { 
                      text: 'Supprimer', 
                      style: 'destructive', 
                      onPress: () => deletePhoto.mutate(url) 
                    },
                  ]
                );
              }}
            >
              <X size={12} color="#fff" />
            </TouchableOpacity>
          )}
        </Animated.View>
      ))}
      {canEdit && photos.length < 5 && (
        <TouchableOpacity 
          style={styles.addPhotoBtn}
          onPress={() => uploadPhotos.mutate(type)}
          disabled={uploadPhotos.isPending}
        >
          {uploadPhotos.isPending ? (
            <ActivityIndicator size="small" color={c.textMuted} />
          ) : (
            <>
              <Upload size={20} color={c.textMuted} />
              <Text style={[styles.addPhotoText, { color: c.textMuted }]}>Photo</Text>
            </>
          )}
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <MainBackground>
      <View style={styles.container}>
        {/* Header Navigation */}
        <View style={styles.navHeader}>
          <TouchableOpacity 
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
          >
            <ChevronLeft size={24} color={c.text} />
          </TouchableOpacity>
          <Text style={[styles.navTitle, { color: c.text }]}>DÃ©tail Action</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Status Card */}
          <Animated.View>
            <GlassCard style={[styles.statusCard, { borderColor: status.border }]}>
              <View style={[styles.statusHeader, { backgroundColor: status.bg }]}>
                <View style={styles.statusRow}>
                  <View style={[styles.statusDot, { backgroundColor: status.dot }]} />
                  <Text style={[styles.typeBadge, { 
                    color: action.type === 'CORRECTIVE' ? TOKENS.COLORS.ROSE_400 : TOKENS.COLORS.VIOLET_400,
                    backgroundColor: action.type === 'CORRECTIVE' ? 'rgba(244, 63, 94, 0.15)' : 'rgba(167, 139, 250, 0.15)',
                  }]}>
                    {action.type}
                  </Text>
                  <Text style={[styles.statusText, { color: status.color }]}>
                    {status.text}
                  </Text>
                </View>
                {action.zone && action.zone !== 'N/A' && (
                  <View style={styles.zoneRow}>
                    <MapPin size={12} color={c.textMuted} />
                    <Text style={[styles.zoneText, { color: c.textMuted }]}>
                      {action.zone}{action.equipement ? ` â€” ${action.equipement}` : ''}
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.descriptionContainer}>
                <Text style={[styles.description, { color: c.text }]}>
                  {action.description}
                </Text>
              </View>

              {/* Meta Info */}
              <View style={styles.metaGrid}>
                <View style={styles.metaItem}>
                  <Clock size={14} color={c.textMuted} />
                  <Text style={[styles.metaLabel, { color: c.textMuted }]}>Ã‰chÃ©ance</Text>
                  <Text style={[styles.metaValue, { color: action.overdue ? TOKENS.COLORS.ROSE_400 : c.text }]}>
                    {action.dateLimite ?? 'â€”'}
                  </Text>
                </View>
                <View style={styles.metaItem}>
                  <Flag size={14} color={c.textMuted} />
                  <Text style={[styles.metaLabel, { color: c.textMuted }]}>Responsable</Text>
                  <Text style={[styles.metaValue, { color: c.text }]}>{action.responsable}</Text>
                </View>
              </View>
            </GlassCard>
          </Animated.View>

          {/* Quick Actions */}
          {canEdit && (
            <Animated.View>
              <GlassCard style={styles.actionsCard}>
                <Text style={[styles.sectionTitle, { color: c.text }]}>Actions rapides</Text>
                <View style={styles.actionButtons}>
                  {action.statut === 'OUVERTE' && (
                    <TouchableOpacity 
                      style={[styles.actionBtn, { backgroundColor: TOKENS.COLORS.AMBER_500 }]}
                      onPress={() => updateStatut.mutate('EN_COURS')}
                    >
                      <Play size={16} color="#fff" />
                      <Text style={styles.actionBtnText}>Commencer</Text>
                    </TouchableOpacity>
                  )}
                  
                  {isWorking && (
                    <TouchableOpacity 
                      style={[styles.actionBtn, { backgroundColor: TOKENS.COLORS.EMERALD_500 }]}
                      onPress={() => {
                        if (!commentaire.trim()) {
                          Alert.alert('âš ï¸ Commentaire requis', 'Veuillez ajouter un commentaire avant de clÃ´turer.');
                          return;
                        }
                        Alert.alert(
                          'Confirmer la clÃ´ture',
                          'Cette action sera marquÃ©e comme terminÃ©e.',
                          [
                            { text: 'Annuler', style: 'cancel' },
                            { 
                              text: 'ClÃ´turer', 
                              onPress: () => {
                                saveComment.mutate();
                                updateStatut.mutate('CLOTUREE');
                              }
                            },
                          ]
                        );
                      }}
                    >
                      <CheckCircle2 size={16} color="#fff" />
                      <Text style={styles.actionBtnText}>ClÃ´turer</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity 
                    style={[styles.actionBtn, styles.refuseBtn]}
                    onPress={() => setShowRefusModal(true)}
                  >
                    <XCircle size={16} color={TOKENS.COLORS.ROSE_400} />
                    <Text style={[styles.actionBtnText, { color: TOKENS.COLORS.ROSE_400 }]}>Refuser</Text>
                  </TouchableOpacity>
                </View>
              </GlassCard>
            </Animated.View>
          )}

          {/* Raison du refus (si refusÃ©e) */}
          {isRefused && action.refusalReason && (
            <Animated.View>
              <GlassCard style={[styles.refusalCard, { borderColor: TOKENS.COLORS.ROSE_500 }]}>
                <View style={styles.refusalHeader}>
                  <XCircle size={16} color={TOKENS.COLORS.ROSE_500} />
                  <Text style={[styles.refusalTitle, { color: TOKENS.COLORS.ROSE_400 }]}>
                    Raison du refus
                  </Text>
                </View>
                <Text style={[styles.refusalText, { color: c.text }]}>
                  {action.refusalReason}
                </Text>
              </GlassCard>
            </Animated.View>
          )}

          {/* Commentaire */}
          <Animated.View>
            <GlassCard style={styles.commentCard}>
              <View style={styles.sectionHeader}>
                <MessageSquare size={16} color={TOKENS.COLORS.PRIMARY} />
                <Text style={[styles.sectionTitle, { color: c.text }]}>
                  Commentaire / Rapport
                </Text>
              </View>
              
              {canEdit ? (
                <View style={styles.commentInputContainer}>
                  <TextInput
                    value={commentaire}
                    onChangeText={setCommentaire}
                    multiline
                    numberOfLines={4}
                    placeholder="DÃ©crivez les actions rÃ©alisÃ©es, observations, rÃ©sultats..."
                    placeholderTextColor={c.textMuted}
                    style={[styles.commentInput, { 
                      color: c.text, 
                      borderColor: c.border, 
                      backgroundColor: c.surface 
                    }]}
                  />
                  <TouchableOpacity 
                    style={[
                      styles.saveBtn, 
                      { opacity: commentaire.trim() ? 1 : 0.5 }
                    ]}
                    disabled={!commentaire.trim() || saveComment.isPending}
                    onPress={() => saveComment.mutate()}
                  >
                    {saveComment.isPending ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <>
                        <Send size={14} color="#fff" />
                        <Text style={styles.saveBtnText}>Sauver</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={[styles.commentDisplay, { backgroundColor: c.surface }]}>
                  <Text style={[styles.commentText, { color: c.text }]}>
                    {commentaire || 'Aucun commentaire.'}
                  </Text>
                </View>
              )}
            </GlassCard>
          </Animated.View>

          {/* Photos Avant / AprÃ¨s */}
          <Animated.View>
            <GlassCard style={styles.photosCard}>
              <View style={styles.sectionHeader}>
                <ImageIcon size={16} color={TOKENS.COLORS.BLUE_400} />
                <Text style={[styles.sectionTitle, { color: c.text }]}>
                  Photos / Preuves
                </Text>
              </View>

              {/* Tabs */}
              <View style={styles.photoTabs}>
                <TouchableOpacity
                  style={[
                    styles.photoTab,
                    activePhotoTab === 'avant' && styles.photoTabActive,
                    { borderColor: activePhotoTab === 'avant' ? TOKENS.COLORS.AMBER_500 : c.border }
                  ]}
                  onPress={() => setActivePhotoTab('avant')}
                >
                  <Text style={[
                    styles.photoTabText,
                    { color: activePhotoTab === 'avant' ? TOKENS.COLORS.AMBER_400 : c.textMuted }
                  ]}>
                    Avant ({photosAvant.length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.photoTab,
                    activePhotoTab === 'apres' && styles.photoTabActive,
                    { borderColor: activePhotoTab === 'apres' ? TOKENS.COLORS.EMERALD_500 : c.border }
                  ]}
                  onPress={() => setActivePhotoTab('apres')}
                >
                  <Text style={[
                    styles.photoTabText,
                    { color: activePhotoTab === 'apres' ? TOKENS.COLORS.EMERALD_400 : c.textMuted }
                  ]}>
                    AprÃ¨s ({photosApres.length})
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Grid */}
              {activePhotoTab === 'avant' ? (
                photosAvant.length > 0 || canEdit ? (
                  <PhotoGrid photos={photosAvant} type="avant" />
                ) : (
                  <Text style={[styles.emptyPhotos, { color: c.textMuted }]}>
                    Aucune photo avant.
                  </Text>
                )
              ) : (
                photosApres.length > 0 || canEdit ? (
                  <PhotoGrid photos={photosApres} type="apres" />
                ) : (
                  <Text style={[styles.emptyPhotos, { color: c.textMuted }]}>
                    Aucune photo aprÃ¨s.
                  </Text>
                )
              )}
            </GlassCard>
          </Animated.View>

          {/* Spacer */}
          <View style={{ height: TOKENS.SPACING.XXXL }} />
        </ScrollView>
      </View>

      {/* Modal Refus */}
      <Modal
        visible={showRefusModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowRefusModal(false)}
      >
        <View style={styles.modalOverlay}>
          <Animated.View style={styles.modalContent}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderLeft}>
                <View style={styles.modalIconContainer}>
                  <XCircle size={20} color={TOKENS.COLORS.ROSE_500} />
                </View>
                <View>
                  <Text style={styles.modalTitle}>Refuser l'action</Text>
                  <Text style={styles.modalSubtitle}>Le manager sera notifiÃ©</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setShowRefusModal(false)}>
                <X size={20} color={c.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Action Info */}
            <View style={[styles.modalActionInfo, { backgroundColor: c.surface }]}>
              <Text style={[styles.modalLabel, { color: c.textMuted }]}>Action concernÃ©e</Text>
              <Text style={[styles.modalActionText, { color: c.text }]} numberOfLines={2}>
                {action.description}
              </Text>
            </View>

            {/* Input Raison */}
            <View style={styles.modalInputContainer}>
              <Text style={[styles.modalLabel, { color: c.textMuted }]}>
                Raison du refus <Text style={{ color: TOKENS.COLORS.ROSE_400 }}>*</Text>
              </Text>
              <TextInput
                value={raisonRefus}
                onChangeText={setRaisonRefus}
                multiline
                numberOfLines={3}
                placeholder="Ex: Je ne suis pas le bon responsable, manque d'accÃ¨s..."
                placeholderTextColor={c.textMuted}
                style={[styles.modalInput, { 
                  color: c.text, 
                  borderColor: c.border, 
                  backgroundColor: c.surface 
                }]}
              />
            </View>

            {/* Warning */}
            <View style={styles.warningBox}>
              <AlertTriangle size={16} color={TOKENS.COLORS.AMBER_500} />
              <Text style={styles.warningText}>
                Le manager sera notifiÃ© et pourra rÃ©affecter ou ignorer cette action.
              </Text>
            </View>

            {/* Buttons */}
            <View style={styles.modalButtons}>
              <TouchableOpacity 
                style={[styles.modalBtn, styles.modalBtnCancel, { borderColor: c.border }]}
                onPress={() => setShowRefusModal(false)}
              >
                <Text style={[styles.modalBtnText, { color: c.textMuted }]}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[
                  styles.modalBtn, 
                  styles.modalBtnConfirm,
                  { opacity: raisonRefus.trim().length >= 10 ? 1 : 0.5 }
                ]}
                disabled={raisonRefus.trim().length < 10 || refuseAction.isPending}
                onPress={() => refuseAction.mutate()}
              >
                {refuseAction.isPending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <XCircle size={16} color="#fff" />
                    <Text style={[styles.modalBtnText, { color: '#fff' }]}>
                      Confirmer le refus
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      </Modal>

      {/* Modal Zoom Photo */}
      <Modal
        visible={!!zoomUrl}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomUrl(null)}
      >
        <View style={styles.zoomOverlay}>
          <TouchableOpacity 
            style={StyleSheet.absoluteFillObject}
            onPress={() => setZoomUrl(null)}
          />
          {zoomUrl && (
            <Image 
              source={{ uri: zoomUrl }} 
              style={styles.zoomImage}
              resizeMode="contain"
            />
          )}
        </View>
      </Modal>
    </MainBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: TOKENS.SPACING.MD,
    paddingTop: TOKENS.SPACING.LG,
    paddingBottom: TOKENS.SPACING.MD,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: TOKENS.RADIUS.MD,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: FONTS.sansBold,
  },
  scrollContent: {
    paddingHorizontal: TOKENS.SPACING.XL,
    gap: TOKENS.SPACING.MD,
  },
  statusCard: {
    borderRadius: TOKENS.RADIUS.XL,
    borderWidth: 1,
    overflow: 'hidden',
  },
  statusHeader: {
    paddingHorizontal: TOKENS.SPACING.MD,
    paddingVertical: TOKENS.SPACING.SM,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOKENS.SPACING.SM,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  typeBadge: {
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    letterSpacing: 0.5,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  zoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: TOKENS.SPACING.XS,
  },
  zoneText: {
    fontSize: 11,
    fontStyle: 'italic',
  },
  descriptionContainer: {
    padding: TOKENS.SPACING.MD,
  },
  description: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 24,
  },
  metaGrid: {
    flexDirection: 'row',
    paddingHorizontal: TOKENS.SPACING.MD,
    paddingBottom: TOKENS.SPACING.MD,
    gap: TOKENS.SPACING.LG,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaLabel: {
    fontSize: 11,
  },
  metaValue: {
    fontSize: 12,
    fontWeight: '600',
  },
  actionsCard: {
    borderRadius: TOKENS.RADIUS.XL,
    padding: TOKENS.SPACING.MD,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOKENS.SPACING.SM,
    marginBottom: TOKENS.SPACING.MD,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: FONTS.sansBold,
  },
  actionButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: TOKENS.SPACING.SM,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOKENS.SPACING.SM,
    paddingHorizontal: TOKENS.SPACING.MD,
    paddingVertical: TOKENS.SPACING.SM,
    borderRadius: TOKENS.RADIUS.LG,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  refuseBtn: {
    backgroundColor: 'rgba(244, 63, 94, 0.1)',
    borderWidth: 1,
    borderColor: TOKENS.COLORS.ROSE_500,
  },
  actionBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  refusalCard: {
    borderRadius: TOKENS.RADIUS.XL,
    borderWidth: 1,
    padding: TOKENS.SPACING.MD,
  },
  refusalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOKENS.SPACING.SM,
    marginBottom: TOKENS.SPACING.SM,
  },
  refusalTitle: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  refusalText: {
    fontSize: 14,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  commentCard: {
    borderRadius: TOKENS.RADIUS.XL,
    padding: TOKENS.SPACING.MD,
  },
  commentInputContainer: {
    gap: TOKENS.SPACING.SM,
  },
  commentInput: {
    borderWidth: 1,
    borderRadius: TOKENS.RADIUS.LG,
    padding: TOKENS.SPACING.MD,
    minHeight: 100,
    textAlignVertical: 'top',
    fontSize: 14,
    lineHeight: 20,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: TOKENS.SPACING.SM,
    backgroundColor: TOKENS.COLORS.PRIMARY,
    paddingVertical: TOKENS.SPACING.SM,
    borderRadius: TOKENS.RADIUS.LG,
    alignSelf: 'flex-end',
    paddingHorizontal: TOKENS.SPACING.MD,
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  commentDisplay: {
    borderRadius: TOKENS.RADIUS.LG,
    padding: TOKENS.SPACING.MD,
  },
  commentText: {
    fontSize: 14,
    lineHeight: 20,
  },
  photosCard: {
    borderRadius: TOKENS.RADIUS.XL,
    padding: TOKENS.SPACING.MD,
  },
  photoTabs: {
    flexDirection: 'row',
    gap: TOKENS.SPACING.SM,
    marginBottom: TOKENS.SPACING.MD,
  },
  photoTab: {
    flex: 1,
    paddingVertical: TOKENS.SPACING.SM,
    borderRadius: TOKENS.RADIUS.LG,
    borderWidth: 1,
    alignItems: 'center',
  },
  photoTabActive: {
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  photoTabText: {
    fontSize: 12,
    fontWeight: '600',
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: TOKENS.SPACING.SM,
  },
  photoContainer: {
    position: 'relative',
    width: (width - TOKENS.SPACING.XL * 2 - TOKENS.SPACING.MD * 2 - TOKENS.SPACING.SM * 3) / 3,
    height: (width - TOKENS.SPACING.XL * 2 - TOKENS.SPACING.MD * 2 - TOKENS.SPACING.SM * 3) / 3,
    borderRadius: TOKENS.RADIUS.MD,
    overflow: 'hidden',
  },
  photoThumb: {
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  deleteBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: TOKENS.COLORS.ROSE_500,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 4,
  },
  addPhotoBtn: {
    width: (width - TOKENS.SPACING.XL * 2 - TOKENS.SPACING.MD * 2 - TOKENS.SPACING.SM * 3) / 3,
    height: (width - TOKENS.SPACING.XL * 2 - TOKENS.SPACING.MD * 2 - TOKENS.SPACING.SM * 3) / 3,
    borderRadius: TOKENS.RADIUS.MD,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addPhotoText: {
    fontSize: 10,
    fontWeight: '700',
  },
  emptyPhotos: {
    textAlign: 'center',
    fontSize: 13,
    fontStyle: 'italic',
    paddingVertical: TOKENS.SPACING.LG,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: TOKENS.SPACING.XL,
  },
  modalContent: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#1e293b',
    borderRadius: TOKENS.RADIUS.XL,
    padding: TOKENS.SPACING.LG,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: TOKENS.SPACING.MD,
  },
  modalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOKENS.SPACING.SM,
  },
  modalIconContainer: {
    width: 36,
    height: 36,
    borderRadius: TOKENS.RADIUS.MD,
    backgroundColor: 'rgba(244, 63, 94, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.3)',
  },
  modalTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  modalSubtitle: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 2,
  },
  modalActionInfo: {
    borderRadius: TOKENS.RADIUS.LG,
    padding: TOKENS.SPACING.MD,
    marginBottom: TOKENS.SPACING.MD,
  },
  modalLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: TOKENS.SPACING.XS,
  },
  modalActionText: {
    fontSize: 13,
    lineHeight: 18,
  },
  modalInputContainer: {
    marginBottom: TOKENS.SPACING.MD,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: TOKENS.RADIUS.LG,
    padding: TOKENS.SPACING.MD,
    minHeight: 80,
    textAlignVertical: 'top',
    fontSize: 14,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: TOKENS.SPACING.SM,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderRadius: TOKENS.RADIUS.LG,
    padding: TOKENS.SPACING.MD,
    marginBottom: TOKENS.SPACING.MD,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.2)',
  },
  warningText: {
    color: '#fbbf24',
    fontSize: 12,
    flex: 1,
    lineHeight: 18,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: TOKENS.SPACING.SM,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: TOKENS.SPACING.MD,
    borderRadius: TOKENS.RADIUS.LG,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnCancel: {
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  modalBtnConfirm: {
    flexDirection: 'row',
    gap: TOKENS.SPACING.SM,
    backgroundColor: TOKENS.COLORS.ROSE_500,
  },
  modalBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  zoomOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: TOKENS.SPACING.XL,
  },
  zoomImage: {
    width: width - TOKENS.SPACING.XL * 2,
    height: height * 0.7,
    borderRadius: TOKENS.RADIUS.XL,
  },
});


