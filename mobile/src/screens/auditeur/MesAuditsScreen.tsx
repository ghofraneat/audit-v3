import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  TextInput,
  Animated,
  Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { planificationApi } from '../../api/platformApi';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';
import { useAuthStore } from '../../store/auth.store';

const MOCK_AUDITS = [
  {
    id: '1',
    planifId: '1',
    title: 'Checklist Quotidienne - M001',
    zone: 'Atelier A',
    status: 'Planifié',
    date: '2026-04-10',
    type: 'TECHNIQUE',
    checklist: 'Checklist Quotidienne',
    criteriaCount: 33,
    sshCount: 2,
    score: 0,
  },
  {
    id: '2',
    planifId: '2',
    title: 'Audit Sécurité Q3',
    zone: 'Entrepôt',
    status: 'En cours',
    date: '2026-04-09',
    type: 'SECURITE',
    checklist: 'Audit Sécurité Q3',
    criteriaCount: 33,
    sshCount: 1,
    score: 12,
  },
  {
    id: '3',
    planifId: '3',
    title: 'Inspection 5S',
    zone: 'Atelier B',
    status: 'Alerte',
    date: '2026-04-08',
    type: 'INTERNE',
    checklist: 'Inspection 5S',
    criteriaCount: 33,
    sshCount: 0,
    score: 38,
  },
];

type AuditStatus = 'planned' | 'in_progress' | 'alert' | 'closed';
type AuditType = 'TECHNIQUE' | 'SECURITE' | 'INTERNE' | 'CERTIFICAT' | 'SOCIAL';
type Row = {
  id: string;
  planifId: string;
  title: string;
  zone: string;
  status: string;
  date: string;
  type?: string;
  checklist?: string;
  criteriaCount?: number;
  sshCount?: number;
  score?: number | null;
};

function normalizeStatus(raw: string | undefined | null): AuditStatus {
  const s = String(raw ?? '').toLowerCase();
  if (s.includes('clotur') || s.includes('clôtur') || s.includes('termin') || s.includes('closed')) return 'closed';
  if (s.includes('cours') || s.includes('progress')) return 'in_progress';
  if (s.includes('alerte') || s.includes('echou') || s.includes('échec') || s.includes('fail')) return 'alert';
  return 'planned';
}

function normalizeType(raw: string | undefined | null): AuditType | undefined {
  const s = String(raw ?? '').toLowerCase();
  if (s.includes('secur') || s.includes('sécur')) return 'SECURITE';
  if (s.includes('certif')) return 'CERTIFICAT';
  if (s.includes('social')) return 'SOCIAL';
  if (s.includes('inter')) return 'INTERNE';
  if (s.includes('tech')) return 'TECHNIQUE';
  return undefined;
}

function typeColor(type: AuditType | undefined) {
  if (type === 'TECHNIQUE') return '#60a5fa'; // blue-400
  if (type === 'SECURITE') return TOKENS.COLORS.ROSE_400;
  if (type === 'INTERNE') return TOKENS.COLORS.AMBER_400;
  if (type === 'CERTIFICAT') return TOKENS.COLORS.EMERALD_400;
  if (type === 'SOCIAL') return '#f472b6'; // pink-400
  return TOKENS.COLORS.SLATE_400;
}

function statusColor(status: AuditStatus) {
  if (status === 'planned') return TOKENS.COLORS.AMBER_400;
  if (status === 'in_progress') return TOKENS.COLORS.EMERALD_400;
  if (status === 'alert') return TOKENS.COLORS.ROSE_400;
  return TOKENS.COLORS.SLATE_500;
}

function StatusPulseDot({ color, reducedMotion }: { color: string; reducedMotion: boolean }) {
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reducedMotion) return;
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.15, duration: 900, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [reducedMotion, scale]);
  return (
    <Animated.View
      style={[
        styles.statusDot,
        { backgroundColor: color, transform: [{ scale: reducedMotion ? 1 : scale }] },
      ]}
    />
  );
}

export default function MesAuditsScreen() {
  const c = useAppColors();
  const navigation = useNavigation();
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<'TOUS' | 'PLANIFIES' | 'EN_COURS' | 'ALERTE'>('TOUS');
  const [search, setSearch] = useState('');
  const reducedMotion = useMemo(() => Platform.OS === 'web', []);

  const { data: missionRows, isLoading } = useQuery({
    queryKey: ['planifications', 'auditeur', user?.id, search],
    queryFn: async () => {
      const now = new Date();
      // backend expects month 1..12
      const year = now.getFullYear();
      const month = now.getMonth() + 1;
      const res = (await planificationApi.calendrier(year, month)) as {
        planifications?: {
          id: number;
          dateStr?: string;
          typeAudit?: string;
          statut?: string;
          checklistName?: string;
          zone?: string;
          equipement?: string;
          auditeurId?: number;
          auditId?: number | null;
          auditStatut?: string | null;
          score?: number | null;
        }[];
      };
      const items = res.planifications ?? [];
      // Important: "comme app web" — auditeur voit uniquement ses missions
      const mine = user?.id ? items.filter((p) => p.auditeurId === user.id) : items;
      // search client-side to avoid refetch spam
      if (!search.trim()) return mine;
      const q = search.trim().toLowerCase();
      return mine.filter((p) =>
        `${p.checklistName ?? ''} ${p.zone ?? ''} ${p.equipement ?? ''} ${p.typeAudit ?? ''}`.toLowerCase().includes(q)
      );
    },
    enabled: Boolean(user?.id),
  });

  const listItems: Row[] = useMemo(() => {
    if (!missionRows?.length) return MOCK_AUDITS;
    return missionRows.map((p) => ({
      id: String(p.auditId ?? p.id),
      planifId: String(p.id),
      title: p.equipement ? `${p.equipement}` : p.checklistName ?? `Mission ${p.id}`,
      zone: p.zone ?? '—',
      status: p.auditStatut ?? p.statut ?? '—',
      date: p.dateStr ?? '',
      type: p.typeAudit ?? undefined,
      checklist: p.checklistName ?? undefined,
      score: p.score ?? undefined,
    }));
  }, [missionRows]);

  const openItems = useMemo(() => {
    // Screen requirement: exclude completed/closed audits (in History)
    return listItems.filter((x) => normalizeStatus(x.status) !== 'closed');
  }, [listItems]);

  const filteredItems = useMemo(() => {
    const normalized = openItems.filter((it) =>
      `${it.title} ${it.zone}`.toLowerCase().includes(search.toLowerCase())
    );
    if (tab === 'TOUS') return normalized;
    if (tab === 'PLANIFIES') return normalized.filter((x) => normalizeStatus(x.status) === 'planned');
    if (tab === 'EN_COURS') return normalized.filter((x) => x.status.toLowerCase().includes('cours'));
    return normalized.filter((x) => normalizeStatus(x.status) === 'alert');
  }, [openItems, search, tab]);

  const summary = useMemo(() => {
    const assigned = openItems.length;
    const inProgress = openItems.filter((x) => normalizeStatus(x.status) === 'in_progress').length;
    const planned = openItems.filter((x) => normalizeStatus(x.status) === 'planned').length;
    const alert = openItems.filter((x) => normalizeStatus(x.status) === 'alert').length;
    return { assigned, inProgress, planned, alert };
  }, [openItems]);

  const [scan, setScan] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  const openScanner = async () => {
    if (!permission?.granted) {
      const r = await requestPermission();
      if (!r.granted) return;
    }
    setScan(true);
  };

  const onOpenChecklist = (planifId: string) => {
    (navigation as unknown as { navigate: (n: string, p?: { planifId: string }) => void }).navigate(
      'AuditExecution',
      { planifId }
    );
  };

  if (scan && permission?.granted) {
    return (
      <View style={styles.scanRoot}>
        <CameraView
          style={StyleSheet.absoluteFillObject}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => {
            setScan(false);
            onOpenChecklist(data);
          }}
        />
        <TouchableOpacity style={styles.scanClose} onPress={() => setScan(false)}>
          <Ionicons name="close" size={28} color="#fff" />
        </TouchableOpacity>
        <View style={styles.scanHint}>
          <Text style={styles.scanHintText}>Scannez le QR code machine</Text>
        </View>
      </View>
    );
  }

  return (
    <MainBackground>
      <View style={styles.inner}>
        <Text style={[styles.pageTitle, { color: c.text, fontFamily: FONTS.display }]}>Mes audits</Text>

        <View style={styles.pillsRow}>
          <View
            style={[
              styles.pill,
              { backgroundColor: 'rgba(30,41,59,0.80)', borderColor: 'rgba(255,255,255,0.08)' },
            ]}
          >
            <Text style={[styles.pillLabel, { color: c.text }]}>● {summary.assigned} affecté(s)</Text>
          </View>
          <View
            style={[
              styles.pill,
              { backgroundColor: 'rgba(30,41,59,0.80)', borderColor: 'rgba(255,255,255,0.08)' },
            ]}
          >
            <Text style={[styles.pillLabel, { color: c.text }]}>● {summary.inProgress} en cours</Text>
          </View>
        </View>

        <View style={styles.searchRow}>
          <View
            style={[
              styles.searchWrap,
              { borderColor: 'rgba(255,255,255,0.08)', backgroundColor: 'rgba(30,41,59,0.75)' },
            ]}
          >
            <Ionicons name="search" size={18} color={c.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Rechercher zone, équipement..."
              placeholderTextColor={c.textMuted}
              style={[styles.searchInput, { color: c.text }]}
            />
          </View>
          <TouchableOpacity
            style={[
              styles.filterBtn,
              { borderColor: 'rgba(255,255,255,0.08)', backgroundColor: 'rgba(30,41,59,0.75)' },
            ]}
            accessibilityLabel="Filtrer"
          >
            <Ionicons name="options-outline" size={18} color={c.textMuted} />
            <Text style={[styles.filterText, { color: c.textMuted }]}>Filtrer</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="information-circle-outline" size={16} color={c.textMuted} />
          <Text style={[styles.infoText, { color: c.textMuted }]}>Les audits clôturés sont dans l’historique</Text>
        </View>

        <View style={[styles.tabs, { borderColor: 'rgba(255,255,255,0.08)', backgroundColor: 'rgba(30,41,59,0.55)' }]}>
          {[
            { key: 'TOUS', label: 'Tous' },
            { key: 'PLANIFIES', label: 'Planifiés' },
            { key: 'EN_COURS', label: 'En cours' },
            { key: 'ALERTE', label: 'Alerte' },
          ].map((item) => (
            <TouchableOpacity
              key={item.key}
              style={[
                styles.tab,
                tab === item.key && { backgroundColor: 'rgba(16,185,129,0.22)', borderColor: 'rgba(16,185,129,0.35)' },
              ]}
              onPress={() => setTab(item.key as 'TOUS' | 'PLANIFIES' | 'EN_COURS' | 'ALERTE')}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: c.textMuted },
                  tab === item.key && { color: c.text, fontFamily: FONTS.sansBold },
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {isLoading ? (
          <ActivityIndicator color={TOKENS.COLORS.PRIMARY} style={{ marginTop: 24 }} />
        ) : null}

        <FlatList
          data={filteredItems}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 120 }}
          renderItem={({ item }) => {
            const t = normalizeType(item.type ?? item.title);
            const s = normalizeStatus(item.status);
            const border = statusColor(s);
            const checklist = item.checklist ?? item.title;
            const criteriaCount = item.criteriaCount ?? 33;
            const sshCount = item.sshCount ?? 0;
            const score = item.score ?? null;
            return (
              <GlassCard style={StyleSheet.compose(styles.card, { borderColor: 'rgba(255,255,255,0.08)' })}>
                <View style={styles.cardTopRow}>
                  <View
                    style={[
                      styles.typeBadge,
                      { backgroundColor: 'rgba(15,23,42,0.65)', borderColor: 'rgba(255,255,255,0.08)' },
                    ]}
                  >
                    <Text style={[styles.typeText, { color: typeColor(t), fontFamily: FONTS.sansBold }]}>
                      {(t ?? 'AUDIT').slice(0, 10)}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusPill,
                      { borderColor: 'rgba(255,255,255,0.08)', backgroundColor: 'rgba(15,23,42,0.35)' },
                    ]}
                  >
                    <StatusPulseDot color={border} reducedMotion={reducedMotion} />
                    <Text style={[styles.statusText, { color: c.textMuted }]} numberOfLines={1}>
                      {item.status}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardMain}>
                  <View style={styles.cardLeft}>
                    <View style={styles.rowLine}>
                      <Ionicons name="location-outline" size={16} color={c.textMuted} />
                      <Text style={[styles.zoneText, { color: c.text, fontFamily: FONTS.sansBold }]} numberOfLines={1}>
                        {item.zone}
                      </Text>
                    </View>
                    <Text style={[styles.title2, { color: c.textMuted }]} numberOfLines={1}>
                      {item.title}
                    </Text>

                    <View style={styles.rowLine}>
                      <Ionicons name="time-outline" size={16} color={c.textMuted} />
                      <Text style={[styles.mono, { color: c.textMuted }]} numberOfLines={1}>
                        {item.date || '—'}
                      </Text>
                    </View>

                    <Text style={[styles.mono, { color: c.text }]} numberOfLines={1}>
                      {checklist}
                    </Text>
                    <Text style={[styles.subMono, { color: c.textMuted }]} numberOfLines={1}>
                      {criteriaCount} critères • {sshCount} SSH
                    </Text>
                  </View>

                  <View style={styles.cardRight}>
                    <View style={[styles.scoreWrap, { borderColor: 'rgba(255,255,255,0.08)' }]}>
                      <Text
                        style={[
                          styles.scoreText,
                          {
                            color:
                              score == null ? c.textMuted : score >= 70 ? TOKENS.COLORS.EMERALD_400 : TOKENS.COLORS.ROSE_400,
                          },
                        ]}
                      >
                        {score == null ? '—' : `${score}%`}
                      </Text>
                      <Text style={[styles.scoreLabel, { color: c.textMuted }]}>Score</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={[
                      styles.actionBtn,
                      { borderColor: 'rgba(139,92,246,0.45)', backgroundColor: 'rgba(139,92,246,0.12)' },
                    ]}
                    onPress={openScanner}
                    accessibilityLabel="Scanner QR"
                  >
                    <Ionicons name="qr-code-outline" size={16} color="#a78bfa" />
                    <Text style={[styles.actionText, { color: '#c4b5fd' }]}>Scanner QR</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.actionBtn,
                      {
                        borderColor: 'rgba(16,185,129,0.55)',
                        backgroundColor: s === 'planned' ? 'rgba(16,185,129,0.18)' : 'rgba(251,191,36,0.14)',
                      },
                    ]}
                    onPress={() => onOpenChecklist(item.planifId)}
                    accessibilityLabel={s === 'planned' ? 'Lancer' : 'Continuer'}
                  >
                    <Ionicons
                      name="play-outline"
                      size={16}
                      color={s === 'planned' ? TOKENS.COLORS.EMERALD_400 : TOKENS.COLORS.AMBER_400}
                    />
                    <Text
                      style={[
                        styles.actionText,
                        { color: s === 'planned' ? TOKENS.COLORS.EMERALD_400 : TOKENS.COLORS.AMBER_400 },
                      ]}
                    >
                      {s === 'planned' ? 'Lancer' : 'Continuer'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.iconBtn,
                      { borderColor: 'rgba(255,255,255,0.10)', backgroundColor: 'rgba(15,23,42,0.25)' },
                    ]}
                    onPress={() => onOpenChecklist(item.planifId)}
                    accessibilityLabel="Voir"
                  >
                    <Ionicons name="eye-outline" size={18} color={c.textMuted} />
                  </TouchableOpacity>
                </View>

                <View style={[styles.cardAccent, { backgroundColor: border }]} />
              </GlassCard>
            );
          }}
        />

        <TouchableOpacity style={styles.fab} onPress={openScanner} activeOpacity={0.9}>
          <Ionicons name="qr-code-outline" size={28} color="#fff" />
        </TouchableOpacity>
      </View>
    </MainBackground>
  );
}

const styles = StyleSheet.create({
  inner: { flex: 1, paddingHorizontal: TOKENS.SPACING.XL, paddingTop: TOKENS.SPACING.XL },
  pageTitle: { fontSize: 28, marginBottom: TOKENS.SPACING.SM },
  pillsRow: { marginTop: 8, flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  pill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  pillLabel: { fontSize: 12, fontFamily: FONTS.sans },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: TOKENS.SPACING.MD },
  searchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: TOKENS.RADIUS.LG,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  searchInput: { flex: 1, fontSize: 14, fontFamily: FONTS.sans },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: TOKENS.RADIUS.LG,
  },
  filterText: { fontSize: 13, fontFamily: FONTS.sansBold },
  infoRow: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: TOKENS.SPACING.MD },
  infoText: { fontSize: 12, fontFamily: FONTS.sans },
  tabs: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
    marginBottom: TOKENS.SPACING.LG,
    borderWidth: 1,
    gap: 6,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: 'transparent' },
  tabText: { fontSize: 13 },
  card: { marginBottom: TOKENS.SPACING.MD, overflow: 'hidden' },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: TOKENS.SPACING.MD },
  typeBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  typeText: { fontSize: 11, letterSpacing: 0.5 },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 999, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6, maxWidth: 190 },
  statusText: { fontSize: 12, fontFamily: FONTS.sans },
  statusDot: { width: 8, height: 8, borderRadius: 999 },
  cardMain: { flexDirection: 'row', gap: 14 },
  cardLeft: { flex: 1 },
  cardRight: { width: 90, alignItems: 'flex-end' },
  rowLine: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  zoneText: { fontSize: 14, flex: 1 },
  title2: { marginTop: 6, fontSize: 12, fontFamily: FONTS.sans },
  mono: { marginTop: 8, fontSize: 12, fontFamily: FONTS.mono },
  subMono: { marginTop: 4, fontSize: 11, fontFamily: FONTS.mono },
  scoreWrap: { width: 84, borderRadius: TOKENS.RADIUS.LG, borderWidth: 1, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' },
  scoreText: { fontSize: 18, fontFamily: FONTS.sansBold },
  scoreLabel: { marginTop: 2, fontSize: 11, fontFamily: FONTS.sans },
  cardActions: { marginTop: TOKENS.SPACING.LG, flexDirection: 'row', gap: 10, alignItems: 'center' },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: TOKENS.RADIUS.LG, borderWidth: 1 },
  actionText: { fontSize: 13, fontFamily: FONTS.sansBold },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 1 },
  cardAccent: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, opacity: 0.95 },
  fab: {
    position: 'absolute',
    right: TOKENS.SPACING.XL,
    bottom: TOKENS.SPACING.XL,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#10b981',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: TOKENS.COLORS.PRIMARY,
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 8,
  },
  scanRoot: { flex: 1, backgroundColor: '#000' },
  scanClose: {
    position: 'absolute',
    top: 56,
    left: TOKENS.SPACING.LG,
    zIndex: 10,
    padding: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 999,
  },
  scanHint: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', paddingBottom: 80, alignItems: 'center' },
  scanHintText: { color: '#fff', fontFamily: FONTS.sansBold, fontSize: 15, backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: TOKENS.RADIUS.MD },
});