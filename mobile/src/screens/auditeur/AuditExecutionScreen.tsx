import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { ApiBoundary } from '../../components/shared/ApiBoundary';
import { auditExecutionApi, sshApi, uploadApi } from '../../api/platformApi';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';
import { useAuthStore } from '../../store/auth.store';

type Params = { AuditExecution: { planifId?: string } };
type R = RouteProp<Params, 'AuditExecution'>;

type ExecPayload = {
  planifId: number;
  typeAudit?: string;
  equipement?: string;
  zone?: string;
  progress?: number;
  score?: number | null;
  auditId?: number | null;
  auditeurId?: number;
  categories?: Record<
    string,
    {
      id: number;
      libelle: string;
      reponse?: 'CONFORME' | 'NON_CONFORME' | 'NA' | null;
      commentaire?: string | null;
      modeVerification?: 'MANUEL' | 'SSH';
      sshCommand?: string | null;
      sshExpected?: string | null;
      sshOutput?: string | null;
    }[]
  >;
  actions?: { id: number; description: string; statut: string; type: string; dateLimite?: string | null }[];
};

type SshFromQr = { host: string; username: string; password?: string; port?: number };

function parseQrPayload(raw: string): { ok: boolean; info: string; ssh?: SshFromQr } {
  const normalized = String(raw || '').trim();
  if (!normalized) return { ok: false, info: 'QR vide' };

  // JSON {host,user,password,port}
  if (normalized.startsWith('{') && normalized.endsWith('}')) {
    try {
      const obj = JSON.parse(normalized) as Partial<{ host: string; ip: string; user: string; username: string; password: string; port: number }>;
      const host = String(obj.host ?? obj.ip ?? '').trim();
      const username = String(obj.username ?? obj.user ?? '').trim();
      const password = obj.password ? String(obj.password) : undefined;
      const port = typeof obj.port === 'number' ? obj.port : undefined;
      if (host && username) return { ok: true, info: `SSH ${username}@${host}`, ssh: { host, username, password, port } };
    } catch {}
  }

  // "AUDIT_PRO360:host:user:password(:port?)"
  const m = normalized.match(/^AUDIT_PRO360:([^:]+):([^:]+)(?::([^:]+))?(?::(\d+))?$/i);
  if (m) {
    const host = m[1].trim();
    const username = m[2].trim();
    const password = m[3] ? m[3].trim() : undefined;
    const port = m[4] ? Number(m[4]) : undefined;
    if (host && username) return { ok: true, info: `SSH ${username}@${host}`, ssh: { host, username, password, port } };
  }

  // "ip;user;pass" or "ip,user,pass"
  const sep = normalized.includes(';') ? ';' : normalized.includes(',') ? ',' : null;
  if (sep) {
    const [host, username, password] = normalized.split(sep).map((s) => s.trim());
    if (host && username) return { ok: true, info: `SSH ${username}@${host}`, ssh: { host, username, password: password || undefined } };
  }

  return { ok: false, info: 'QR non reconnu (format SSH attendu).' };
}

export default function AuditExecutionScreen() {
  const route = useRoute<R>();
  const navigation = useNavigation();
  const c = useAppColors();
  const user = useAuthStore((s) => s.user);
  const planifId = route.params?.planifId;
  const [tab, setTab] = useState<'CRITERES' | 'NC' | 'ACTIONS'>('CRITERES');
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [sshByCategorie, setSshByCategorie] = useState<Record<string, SshFromQr>>({});
  const [scanVisible, setScanVisible] = useState(false);
  const [scanCategorie, setScanCategorie] = useState<string | null>(null);
  const [camPerm, requestCamPerm] = useCameraPermissions();
  const [photoMap, setPhotoMap] = useState<Record<number, string[]>>({});
  const [actionModalOpen, setActionModalOpen] = useState(false);
  const [actionDescription, setActionDescription] = useState('');
  const [actionType, setActionType] = useState<'CORRECTIVE' | 'PREVENTIVE'>('CORRECTIVE');
  const [actionPhotoMap, setActionPhotoMap] = useState<Record<number, string[]>>({});
  const [newActionUris, setNewActionUris] = useState<string[]>([]);
  const [commentModalOpen, setCommentModalOpen] = useState(false);
  const [commentCritereId, setCommentCritereId] = useState<number | null>(null);
  const [commentCritereReponse, setCommentCritereReponse] = useState<'CONFORME' | 'NON_CONFORME' | 'NA' | null>(null);
  const [commentText, setCommentText] = useState('');

  const execQ = useQuery({
    queryKey: ['audit-execution', planifId],
    enabled: Boolean(planifId),
    queryFn: async () => {
      const data = (await auditExecutionApi.get(String(planifId))) as ExecPayload;
      if (!data.auditId) {
        await auditExecutionApi.start(String(planifId));
        return (await auditExecutionApi.get(String(planifId))) as ExecPayload;
      }
      return data;
    },
  });

  const saveAnswer = useMutation({
    mutationFn: async (params: { critereId: number; reponse: 'CONFORME' | 'NON_CONFORME' | 'NA' }) => {
      const auditId = execQ.data?.auditId;
      if (!auditId) return;
      // blocage : uniquement l'auditeur assignÃ© (comme web)
      if (user?.id && execQ.data?.auditeurId && execQ.data.auditeurId !== user.id) {
        Alert.alert('AccÃ¨s refusÃ©', "Cet audit n'est pas affectÃ© Ã  votre compte.");
        return;
      }
      await auditExecutionApi.saveCritere(auditId, params.critereId, { reponse: params.reponse });
    },
    onSuccess: () => {
      void execQ.refetch();
    },
  });

  const allRows = useMemo(() => {
    const cats = execQ.data?.categories ?? {};
    return Object.entries(cats);
  }, [execQ.data?.categories]);

  const metrics = useMemo(() => {
    const rows = allRows.flatMap(([, r]) => r);
    const total = rows.length;
    const answered = rows.filter((r) => r.reponse === 'CONFORME' || r.reponse === 'NON_CONFORME' || r.reponse === 'NA')
      .length;
    const ok = rows.filter((r) => r.reponse === 'CONFORME').length;
    const nc = rows.filter((r) => r.reponse === 'NON_CONFORME').length;
    const ssh = rows.filter((r) => /ssh/i.test(r.libelle)).length;
    const progress = total > 0 ? Math.round((answered / total) * 100) : 0;
    return { total, answered, ok, nc, ssh, progress };
  }, [allRows]);

  const ncRows = useMemo(
    () =>
      allRows.flatMap(([cat, rows]) =>
        rows
          .filter((r) => r.reponse === 'NON_CONFORME')
          .map((r) => ({ ...r, categorie: cat }))
      ),
    [allRows]
  );

  const err = execQ.error instanceof Error ? execQ.error : execQ.error ? new Error(String(execQ.error)) : null;

  const pickAndUploadPhoto = async (critereId: number) => {
    const auditId = execQ.data?.auditId;
    if (!auditId) return;
    const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!p.granted) {
      Alert.alert('Permission', "Autorisez l'accÃ¨s Ã  la galerie.");
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
    });
    if (picked.canceled || !picked.assets?.length) return;
    const uri = picked.assets[0].uri;
    await uploadApi.uploadResultatPhotos(auditId, critereId, [uri]);
    setPhotoMap((prev) => ({ ...prev, [critereId]: [...(prev[critereId] ?? []), uri].slice(0, 5) }));
  };

  const pickAndUploadActionPhoto = async (actionId: number) => {
    const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!p.granted) {
      Alert.alert('Permission', "Autorisez l'accÃ¨s Ã  la galerie.");
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
    });
    if (picked.canceled || !picked.assets?.length) return;
    const uri = picked.assets[0].uri;
    const res = await uploadApi.uploadActionPhotos(actionId, [uri]);
    const url = res.urls?.[0] ?? uri;
    setActionPhotoMap((prev) => ({ ...prev, [actionId]: [...(prev[actionId] ?? []), url].slice(0, 5) }));
  };

  const pickNewActionPhoto = async () => {
    const remaining = 5 - newActionUris.length;
    if (remaining <= 0) {
      Alert.alert('Photos', 'Maximum 5 photos.');
      return;
    }
    const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!p.granted) {
      Alert.alert('Permission', "Autorisez l'accÃ¨s Ã  la galerie.");
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
    });
    if (picked.canceled || !picked.assets?.length) return;
    const uri = picked.assets[0].uri;
    setNewActionUris((prev) => [...prev, uri].slice(0, 5));
  };

  const openCommentModal = (critere: { id: number; reponse?: 'CONFORME' | 'NON_CONFORME' | 'NA' | null; commentaire?: string | null }) => {
    if (!critere.reponse) {
      Alert.alert('Commentaire', 'Choisissez dâ€™abord âœ“ / âœ— / N/A, puis ajoutez un commentaire.');
      return;
    }
    setCommentCritereId(critere.id);
    setCommentCritereReponse(critere.reponse);
    setCommentText(String(critere.commentaire ?? ''));
    setCommentModalOpen(true);
  };

  const saveCommentM = useMutation({
    mutationFn: async () => {
      const auditId = execQ.data?.auditId;
      if (!auditId) return;
      if (!commentCritereId || !commentCritereReponse) return;
      if (user?.id && execQ.data?.auditeurId && execQ.data.auditeurId !== user.id) {
        Alert.alert('AccÃ¨s refusÃ©', "Cet audit n'est pas affectÃ© Ã  votre compte.");
        return;
      }
      await auditExecutionApi.saveCritere(auditId, commentCritereId, {
        reponse: commentCritereReponse,
        commentaire: commentText.trim(),
      });
    },
    onSuccess: () => {
      setCommentModalOpen(false);
      setCommentCritereId(null);
      setCommentCritereReponse(null);
      setCommentText('');
      void execQ.refetch();
    },
  });

  const openScannerForCategorie = async (categorie: string) => {
    if (!camPerm?.granted) {
      const p = await requestCamPerm();
      if (!p.granted) return;
    }
    setScanCategorie(categorie);
    setScanVisible(true);
  };

  const addActionM = useMutation({
    mutationFn: async () => {
      const auditId = execQ.data?.auditId;
      if (!auditId) return;
      if (!actionDescription.trim()) {
        Alert.alert('Action', 'DÃ©crivez lâ€™action Ã  rÃ©aliser.');
        return;
      }
      if (user?.id && execQ.data?.auditeurId && execQ.data.auditeurId !== user.id) {
        Alert.alert('AccÃ¨s refusÃ©', "Cet audit n'est pas affectÃ© Ã  votre compte.");
        return;
      }
      const res = await auditExecutionApi.addAction(auditId, {
        description: actionDescription.trim(),
        type: actionType,
      });
      const actionId = res?.actionId;
      if (actionId && newActionUris.length) {
        await uploadApi.uploadActionPhotos(actionId, newActionUris);
      }
    },
    onSuccess: () => {
      setActionModalOpen(false);
      setActionDescription('');
      setActionType('CORRECTIVE');
      setNewActionUris([]);
      void execQ.refetch();
    },
  });

  return (
    <MainBackground>
      <View style={styles.head}>
        <View style={styles.topbar}>
          <TouchableOpacity
            style={[styles.iconSquare, { borderColor: 'rgba(255,255,255,0.10)' }]}
            onPress={() => (navigation as unknown as { goBack: () => void }).goBack()}
            accessibilityLabel="Retour"
          >
            <Ionicons name="arrow-back" size={18} color={c.text} />
          </TouchableOpacity>
          <View style={styles.topbarTitle}>
            <Text style={[styles.title, { color: c.text, fontFamily: FONTS.display }]} numberOfLines={1}>
              {execQ.data?.typeAudit ?? 'Checklist'}
            </Text>
            <Text style={[styles.subTitle, { color: c.textMuted }]} numberOfLines={1}>
              {execQ.data?.equipement ?? 'â€”'} Â· {execQ.data?.zone ?? 'â€”'}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.iconSquare, { borderColor: 'rgba(255,255,255,0.10)' }]}
            onPress={() => setHeaderCollapsed((v) => !v)}
            accessibilityLabel={headerCollapsed ? 'Afficher les informations' : 'Masquer les informations'}
          >
            <Ionicons name={headerCollapsed ? 'chevron-down' : 'chevron-up'} size={18} color={c.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Bande compacte toujours visible */}
        <View style={styles.compactRow}>
          <Text style={[styles.compactText, { color: c.textMuted }]}>
            Progression {metrics.progress}% Â· OK {metrics.ok} Â· NC {metrics.nc} Â· SSH {metrics.ssh}
          </Text>
          <Text style={[styles.compactText, { color: TOKENS.COLORS.EMERALD_400 }]}>
            Score {execQ.data?.score ?? 0}%
          </Text>
        </View>

        {!headerCollapsed ? (
          <>
            <View style={styles.grid}>
              {[
                { label: 'ID Audit', value: planifId ? `#${planifId}` : 'â€”', icon: 'pricetag-outline' as const },
                { label: 'Zone', value: execQ.data?.zone ?? 'â€”', icon: 'location-outline' as const },
                { label: 'Ã‰quipement', value: execQ.data?.equipement ?? 'â€”', icon: 'business-outline' as const },
                { label: 'Type', value: execQ.data?.typeAudit ?? 'â€”', icon: 'albums-outline' as const },
              ].map((cell) => (
                <View key={cell.label} style={[styles.gridCell, { borderColor: 'rgba(255,255,255,0.08)' }]}>
                  <Ionicons name={cell.icon} size={16} color={c.textMuted} />
                  <Text style={[styles.gridLabel, { color: c.textMuted }]}>{cell.label}</Text>
                  <Text style={[styles.gridValue, { color: c.text }]} numberOfLines={1}>
                    {cell.value}
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.kpis}>
              {[
                { label: 'CritÃ¨res', value: String(metrics.total) },
                { label: 'RÃ©ponses', value: `${metrics.answered}/${metrics.total}` },
                { label: 'âœ“ OK', value: String(metrics.ok) },
                { label: 'âœ— NC', value: String(metrics.nc) },
              ].map((k) => (
                <View key={k.label} style={[styles.kpi, { borderColor: 'rgba(255,255,255,0.08)' }]}>
                  <Text style={[styles.kpiValue, { color: c.text }]}>{k.value}</Text>
                  <Text style={[styles.kpiLabel, { color: c.textMuted }]}>{k.label}</Text>
                </View>
              ))}
            </View>

            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${metrics.progress}%` }]} />
            </View>
          </>
        ) : null}
      </View>

      <View style={styles.tabs}>
        {(['CRITERES', 'NC', 'ACTIONS'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tab, tab === t && { backgroundColor: TOKENS.COLORS.PRIMARY }]}
            onPress={() => setTab(t)}
          >
            <Text style={[styles.tabText, tab === t && { color: '#fff' }]}>
              {t === 'CRITERES' ? 'CritÃ¨res' : t}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ApiBoundary loading={execQ.isLoading} error={err} onRetry={() => void execQ.refetch()}>
        {tab === 'CRITERES' ? (
          <FlatList
            data={allRows}
            keyExtractor={([cat]) => cat}
            contentContainerStyle={styles.list}
            onScroll={(e) => {
              const y = e.nativeEvent.contentOffset.y;
              if (y > 24 && !headerCollapsed) setHeaderCollapsed(true);
              if (y < 4 && headerCollapsed) setHeaderCollapsed(false);
            }}
            scrollEventThrottle={16}
            renderItem={({ item: [cat, rows] }) => (
              <GlassCard style={styles.card}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setExpanded((p) => ({ ...p, [cat]: !p[cat] }))}
                  style={styles.catHeader}
                >
                  <Ionicons
                    name={expanded[cat] ? 'chevron-down' : 'chevron-forward'}
                    size={16}
                    color={c.textMuted}
                  />
                  <Text style={[styles.cat, { color: c.text }]} numberOfLines={1}>
                    {cat}
                  </Text>
                  <View style={{ flex: 1 }} />
                  <Text style={[styles.catMeta, { color: c.textMuted }]}>
                    {rows.length} critÃ¨res
                  </Text>
                  {rows.some((x) => x.modeVerification === 'SSH') ? (
                    <TouchableOpacity
                      style={[
                        styles.catQrBtn,
                        {
                          borderColor: sshByCategorie[cat] ? 'rgba(16,185,129,0.40)' : 'rgba(139,92,246,0.40)',
                          backgroundColor: sshByCategorie[cat] ? 'rgba(16,185,129,0.12)' : 'rgba(139,92,246,0.10)',
                        },
                      ]}
                      onPress={() => openScannerForCategorie(cat)}
                      accessibilityLabel={sshByCategorie[cat] ? 'Rescanner QR Ã©quipement' : 'Scanner QR Ã©quipement'}
                    >
                      <Ionicons
                        name={sshByCategorie[cat] ? 'checkmark-circle-outline' : 'qr-code-outline'}
                        size={16}
                        color={sshByCategorie[cat] ? TOKENS.COLORS.EMERALD_400 : '#c4b5fd'}
                      />
                      <Text
                        style={[
                          styles.catQrText,
                          { color: sshByCategorie[cat] ? TOKENS.COLORS.EMERALD_400 : '#c4b5fd' },
                        ]}
                      >
                        {sshByCategorie[cat] ? 'ScannÃ©' : 'Scanner'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </TouchableOpacity>

                {expanded[cat]
                  ? rows.map((r) => (
                      <View key={r.id} style={styles.critere}>
                        <Text style={[styles.libelle, { color: c.text }]}>{r.libelle}</Text>
                        <View style={styles.btnRow}>
                          {(['CONFORME', 'NON_CONFORME', 'NA'] as const).map((rep) => {
                            const active = r.reponse === rep;
                            const bg =
                              rep === 'CONFORME'
                                ? 'rgba(16,185,129,0.18)'
                                : rep === 'NON_CONFORME'
                                  ? 'rgba(244,63,94,0.15)'
                                  : 'rgba(148,163,184,0.12)';
                            const bd =
                              rep === 'CONFORME'
                                ? 'rgba(16,185,129,0.40)'
                                : rep === 'NON_CONFORME'
                                  ? 'rgba(244,63,94,0.35)'
                                  : 'rgba(148,163,184,0.22)';
                            return (
                              <TouchableOpacity
                                key={rep}
                                style={[
                                  styles.repBtn,
                                  { borderColor: active ? bd : 'rgba(255,255,255,0.10)', backgroundColor: active ? bg : 'rgba(15,23,42,0.10)' },
                                ]}
                                onPress={() => saveAnswer.mutate({ critereId: r.id, reponse: rep })}
                                accessibilityLabel={rep === 'CONFORME' ? 'Conforme' : rep === 'NON_CONFORME' ? 'Non conforme' : 'Non applicable'}
                              >
                                <Text style={[styles.repBtnText, { color: c.text }]}>
                                  {rep === 'CONFORME' ? 'âœ“' : rep === 'NON_CONFORME' ? 'âœ—' : 'N/A'}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                          <View style={{ flex: 1 }} />
                          <TouchableOpacity style={styles.iconMini} onPress={() => void pickAndUploadPhoto(r.id)} accessibilityLabel="Ajouter photo">
                            <Ionicons name="camera-outline" size={16} color={c.textMuted} />
                            <Text style={[styles.iconMiniText, { color: c.textMuted }]}>{photoMap[r.id]?.length ?? 0}</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.iconMini}
                            onPress={() => openCommentModal(r)}
                            accessibilityLabel="Ajouter un commentaire"
                          >
                            <Ionicons name="chatbubble-ellipses-outline" size={16} color={c.textMuted} />
                          </TouchableOpacity>
                        </View>

                        {/* Bouton exÃ©cution SSH (uniquement pour les critÃ¨res SSH) */}
                        {(r as unknown as { modeVerification?: string; sshCommand?: string | null }).modeVerification === 'SSH' ? (
                          <TouchableOpacity
                            style={[styles.sshBtn, { borderColor: 'rgba(139,92,246,0.45)', backgroundColor: 'rgba(139,92,246,0.10)' }]}
                            onPress={async () => {
                              const auditId = execQ.data?.auditId;
                              if (!auditId) return;
                              const ssh = sshByCategorie[cat];
                              if (!ssh) {
                                Alert.alert('SSH', `Scannez d'abord le QR du testeur "${cat}".`);
                                return;
                              }
                              try {
                                const res = (await sshApi.runCritere(auditId, r.id, {
                                  ssh_host: ssh.host,
                                  ssh_user: ssh.username,
                                  ssh_password: ssh.password,
                                  ssh_port: ssh.port,
                                })) as { success?: boolean; autoReponse?: 'CONFORME' | 'NON_CONFORME' | null; output?: string; error?: string };
                                if (res?.autoReponse) {
                                  Alert.alert('SSH', `RÃ©sultat automatique: ${res.autoReponse}`);
                                  void execQ.refetch();
                                } else if (res?.success) {
                                  Alert.alert('SSH', "Commande exÃ©cutÃ©e (pas d'auto-vÃ©rification configurÃ©e).");
                                } else {
                                  Alert.alert('SSH', res?.error || 'Erreur SSH');
                                }
                              } catch (e) {
                                Alert.alert('SSH', e instanceof Error ? e.message : 'Erreur SSH');
                              }
                            }}
                            accessibilityLabel="ExÃ©cuter SSH"
                          >
                            <Ionicons name="flash-outline" size={16} color="#c4b5fd" />
                            <Text style={[styles.sshBtnText, { color: '#c4b5fd' }]}>ExÃ©cuter SSH</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ))
                  : null}
              </GlassCard>
            )}
          />
        ) : tab === 'NC' ? (
          <FlatList
            data={ncRows}
            keyExtractor={(x) => String(x.id)}
            contentContainerStyle={styles.list}
            ListEmptyComponent={<Text style={{ color: c.textMuted, textAlign: 'center' }}>Aucune non-conformitÃ©.</Text>}
            renderItem={({ item }) => (
              <GlassCard style={styles.card}>
                <Text style={[styles.cat, { color: TOKENS.COLORS.ROSE_400 }]}>{item.categorie}</Text>
                <Text style={[styles.libelle, { color: c.text }]}>{item.libelle}</Text>
              </GlassCard>
            )}
          />
        ) : (
          <>
            <View style={styles.actionsTop}>
              <TouchableOpacity
                style={[styles.addActionBtn, { borderColor: 'rgba(16,185,129,0.45)', backgroundColor: 'rgba(16,185,129,0.12)' }]}
                onPress={() => setActionModalOpen(true)}
                accessibilityLabel="Ajouter une action"
              >
                <Ionicons name="flag-outline" size={16} color={TOKENS.COLORS.EMERALD_400} />
                <Text style={[styles.addActionText, { color: TOKENS.COLORS.EMERALD_400 }]}>Ajouter une action</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              data={execQ.data?.actions ?? []}
              keyExtractor={(x) => String(x.id)}
              contentContainerStyle={styles.list}
              ListEmptyComponent={<Text style={{ color: c.textMuted, textAlign: 'center' }}>Aucune action.</Text>}
              renderItem={({ item }) => (
                <GlassCard style={styles.card}>
                  <Text style={[styles.libelle, { color: c.text }]}>{item.description}</Text>
                  <Text style={[styles.sub, { color: c.textMuted }]}>{item.type} Â· {item.statut}</Text>
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={[styles.iconMini, { borderColor: 'rgba(255,255,255,0.12)' }]}
                      onPress={() => void pickAndUploadActionPhoto(item.id)}
                      accessibilityLabel="Ajouter une photo Ã  l'action"
                    >
                      <Ionicons name="camera-outline" size={16} color={c.textMuted} />
                      <Text style={[styles.iconMiniText, { color: c.textMuted }]}>
                        {actionPhotoMap[item.id]?.length ?? 0}/5
                      </Text>
                    </TouchableOpacity>
                  </View>
                </GlassCard>
              )}
            />
          </>
        )}
      </ApiBoundary>

      <Modal visible={actionModalOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { borderColor: 'rgba(255,255,255,0.10)' }]}>
            <Text style={[styles.modalTitle, { color: c.text, fontFamily: FONTS.sansBold }]}>Ajouter une action</Text>

            <Text style={[styles.modalLabel, { color: c.textMuted }]}>Type</Text>
            <View style={styles.typeRow}>
              {(['CORRECTIVE', 'PREVENTIVE'] as const).map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[
                    styles.typePill,
                    { borderColor: 'rgba(255,255,255,0.10)' },
                    actionType === t && { borderColor: 'rgba(16,185,129,0.45)', backgroundColor: 'rgba(16,185,129,0.12)' },
                  ]}
                  onPress={() => setActionType(t)}
                >
                  <Text style={[styles.typePillText, { color: actionType === t ? TOKENS.COLORS.EMERALD_400 : c.textMuted }]}>
                    {t === 'CORRECTIVE' ? 'Corrective' : 'PrÃ©ventive'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.modalLabel, { color: c.textMuted }]}>Description</Text>
            <TextInput
              value={actionDescription}
              onChangeText={setActionDescription}
              placeholder="DÃ©crivez lâ€™action Ã  rÃ©aliserâ€¦"
              placeholderTextColor={c.textMuted}
              multiline
              style={[styles.modalInput, { color: c.text, borderColor: 'rgba(255,255,255,0.10)' }]}
            />

            <View style={styles.modalPhotoRow}>
              <TouchableOpacity
                style={[styles.iconMini, { borderColor: 'rgba(255,255,255,0.12)' }]}
                onPress={() => void pickNewActionPhoto()}
                accessibilityLabel="Ajouter une photo"
              >
                <Ionicons name="camera-outline" size={16} color={c.textMuted} />
                <Text style={[styles.iconMiniText, { color: c.textMuted }]}>Photos {newActionUris.length}/5</Text>
              </TouchableOpacity>
              {newActionUris.length ? (
                <TouchableOpacity
                  style={[styles.iconMini, { borderColor: 'rgba(244,63,94,0.30)', backgroundColor: 'rgba(244,63,94,0.10)' }]}
                  onPress={() => setNewActionUris([])}
                  accessibilityLabel="Retirer les photos"
                >
                  <Ionicons name="trash-outline" size={16} color={TOKENS.COLORS.ROSE_400} />
                  <Text style={[styles.iconMiniText, { color: TOKENS.COLORS.ROSE_400 }]}>Vider</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <View style={styles.modalBtns}>
              <TouchableOpacity style={[styles.modalBtn, { borderColor: 'rgba(255,255,255,0.10)' }]} onPress={() => setActionModalOpen(false)}>
                <Text style={[styles.modalBtnText, { color: c.textMuted }]}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { borderColor: 'rgba(16,185,129,0.45)', backgroundColor: 'rgba(16,185,129,0.12)' }]}
                onPress={() => addActionM.mutate()}
              >
                <Text style={[styles.modalBtnText, { color: TOKENS.COLORS.EMERALD_400 }]}>Ajouter</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={commentModalOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { borderColor: 'rgba(255,255,255,0.10)' }]}>
            <Text style={[styles.modalTitle, { color: c.text, fontFamily: FONTS.sansBold }]}>Commentaire</Text>
            <TextInput
              value={commentText}
              onChangeText={setCommentText}
              placeholder="Ajouter un commentaireâ€¦"
              placeholderTextColor={c.textMuted}
              multiline
              style={[styles.modalInput, { color: c.text, borderColor: 'rgba(255,255,255,0.10)' }]}
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={[styles.modalBtn, { borderColor: 'rgba(255,255,255,0.10)' }]} onPress={() => setCommentModalOpen(false)}>
                <Text style={[styles.modalBtnText, { color: c.textMuted }]}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { borderColor: 'rgba(16,185,129,0.45)', backgroundColor: 'rgba(16,185,129,0.12)' }]}
                onPress={() => saveCommentM.mutate()}
              >
                <Text style={[styles.modalBtnText, { color: TOKENS.COLORS.EMERALD_400 }]}>Enregistrer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={scanVisible} animationType="slide">
        <View style={styles.scanRoot}>
          <CameraView
            style={StyleSheet.absoluteFillObject}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => {
              const parsed = parseQrPayload(data);
              if (!parsed.ok) {
                Alert.alert('QR', parsed.info);
                return;
              }
              if (!parsed.ssh) {
                Alert.alert('QR', parsed.info);
                return;
              }
              if (scanCategorie) {
                setSshByCategorie((p) => ({ ...p, [scanCategorie]: parsed.ssh! }));
                setScanVisible(false);
                Alert.alert('Testeur scannÃ©', `${scanCategorie}\n${parsed.info}`);
                return;
              }
            }}
          />
          <View style={styles.scanOverlay} />
          <TouchableOpacity style={styles.scanClose} onPress={() => setScanVisible(false)}>
            <Text style={styles.scanCloseTxt}>Fermer</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </MainBackground>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: TOKENS.SPACING.XL, paddingTop: TOKENS.SPACING.XL, paddingBottom: TOKENS.SPACING.MD },
  topbar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: TOKENS.SPACING.MD },
  topbarTitle: { flex: 1 },
  iconSquare: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(30,41,59,0.35)',
  },
  title: { fontSize: 18 },
  subTitle: { marginTop: 2, fontSize: 12, fontFamily: FONTS.sans },
  compactRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  compactText: { fontSize: 12, fontFamily: FONTS.sans },
  sub: { fontSize: 12, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  gridCell: { width: '48%', borderRadius: TOKENS.RADIUS.XL, borderWidth: 1, padding: 12, backgroundColor: 'rgba(30,41,59,0.35)' },
  gridLabel: { marginTop: 8, fontSize: 11, fontFamily: FONTS.sans },
  gridValue: { marginTop: 4, fontSize: 12, fontFamily: FONTS.sansBold },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  kpi: { width: '48%', borderRadius: TOKENS.RADIUS.LG, borderWidth: 1, paddingVertical: 10, paddingHorizontal: 10, backgroundColor: 'rgba(15,23,42,0.20)' },
  kpiValue: { fontSize: 14, fontFamily: FONTS.sansBold },
  kpiLabel: { marginTop: 4, fontSize: 11, fontFamily: FONTS.sans },
  progressTrack: { height: 6, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 999, marginTop: TOKENS.SPACING.MD },
  progressFill: { height: 6, backgroundColor: TOKENS.COLORS.PRIMARY, borderRadius: 999 },
  score: { marginTop: 8, fontFamily: FONTS.sansBold },
  tabs: { flexDirection: 'row', gap: TOKENS.SPACING.SM, paddingHorizontal: TOKENS.SPACING.XL },
  tab: { flex: 1, borderRadius: TOKENS.RADIUS.MD, borderWidth: 1, borderColor: TOKENS.COLORS.SLATE_700, alignItems: 'center', paddingVertical: 8 },
  tabText: { color: TOKENS.COLORS.SLATE_200, fontSize: 12, fontFamily: FONTS.sansBold },
  list: { padding: TOKENS.SPACING.XL, paddingTop: TOKENS.SPACING.MD, paddingBottom: TOKENS.SPACING.XXXL },
  card: { marginBottom: TOKENS.SPACING.MD },
  catHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: TOKENS.SPACING.MD },
  cat: { fontFamily: FONTS.sansBold, marginBottom: TOKENS.SPACING.SM },
  catMeta: { fontSize: 12, fontFamily: FONTS.sans },
  critere: { marginBottom: TOKENS.SPACING.MD },
  libelle: { fontSize: 14, marginBottom: 8 },
  btnRow: { flexDirection: 'row', gap: TOKENS.SPACING.SM },
  quickRow: { flexDirection: 'row', gap: TOKENS.SPACING.SM, marginTop: TOKENS.SPACING.SM, flexWrap: 'wrap' },
  repBtn: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  repBtnText: { fontSize: 12, fontFamily: FONTS.sansBold },
  iconMini: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)', backgroundColor: 'rgba(15,23,42,0.10)' },
  iconMiniText: { fontSize: 12, fontFamily: FONTS.sansBold },
  catQrBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 999, borderWidth: 1, marginLeft: 10 },
  catQrText: { fontSize: 12, fontFamily: FONTS.sansBold },
  sshBtn: { marginTop: 10, borderRadius: TOKENS.RADIUS.LG, borderWidth: 1, paddingVertical: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  sshBtnText: { fontSize: 13, fontFamily: FONTS.sansBold },
  actionsTop: { paddingHorizontal: TOKENS.SPACING.XL, paddingTop: TOKENS.SPACING.MD },
  addActionBtn: { borderRadius: TOKENS.RADIUS.LG, borderWidth: 1, paddingVertical: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  addActionText: { fontSize: 13, fontFamily: FONTS.sansBold },
  actionRow: { marginTop: 10, flexDirection: 'row', gap: 10 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalCard: { margin: 16, borderRadius: TOKENS.RADIUS.XL, borderWidth: 1, backgroundColor: 'rgba(17,24,39,0.92)', padding: 16 },
  modalTitle: { fontSize: 16, marginBottom: 12 },
  modalLabel: { fontSize: 12, fontFamily: FONTS.sans, marginTop: 10, marginBottom: 6 },
  typeRow: { flexDirection: 'row', gap: 10 },
  typePill: { flex: 1, borderRadius: 999, borderWidth: 1, paddingVertical: 10, alignItems: 'center', backgroundColor: 'rgba(15,23,42,0.20)' },
  typePillText: { fontSize: 13, fontFamily: FONTS.sansBold },
  modalInput: { minHeight: 90, borderRadius: TOKENS.RADIUS.LG, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, fontFamily: FONTS.sans },
  modalPhotoRow: { flexDirection: 'row', gap: 10, marginTop: 12, flexWrap: 'wrap' },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 14 },
  modalBtn: { flex: 1, borderRadius: TOKENS.RADIUS.LG, borderWidth: 1, paddingVertical: 12, alignItems: 'center', backgroundColor: 'rgba(15,23,42,0.20)' },
  modalBtnText: { fontSize: 13, fontFamily: FONTS.sansBold },
  smallBtn: { borderRadius: 999, borderWidth: 1, borderColor: TOKENS.COLORS.SLATE_700, paddingHorizontal: 10, paddingVertical: 6 },
  smallBtnText: { color: TOKENS.COLORS.SLATE_100, fontSize: 11, fontFamily: FONTS.sansBold },
  scanRoot: { flex: 1, backgroundColor: '#000' },
  scanOverlay: {
    position: 'absolute',
    left: '15%',
    top: '25%',
    width: '70%',
    height: '40%',
    borderWidth: 2,
    borderColor: TOKENS.COLORS.PRIMARY,
    borderRadius: TOKENS.RADIUS.LG,
    backgroundColor: 'transparent',
  },
  scanClose: {
    position: 'absolute',
    top: 56,
    left: 24,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 999,
  },
  scanCloseTxt: { color: '#fff', fontFamily: FONTS.sansBold },
});
