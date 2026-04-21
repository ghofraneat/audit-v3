import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  ActivityIndicator, RefreshControl, Linking, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppColors } from '../../theme/useAppColors';
import { TOKENS } from '../../theme/tokens';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import api from '../../api';
import { getApiRootUrl } from '../../api/platformApi';

// ── Types ──────────────────────────────────────────────────────
interface RapportItem {
  id: number; audit_id: number; titre: string; statut_rapport: string;
  taux_conformite: number; nb_non_conformites: number;
  nb_actions_ouvertes: number; nb_actions_cloturees: number;
  generated_at: string; type_audit: string; score: number;
  auditeur_name: string; zone_name: string; equipement_name: string;
  date_planifiee: string;
}
interface AuditCloture {
  id: number; type_audit: string; score: number; statut: string;
  date_cloture: string | null; date_planifiee: string;
  auditeur_name: string; zone_name: string; equipement_name: string;
  nb_nc: number; nb_actions: number; rapport_id: number | null;
}
interface KPIs {
  conformite: number; auditsRealises: number; nonConformites: number;
  actionsOuvertes: number; actionsCloturees: number;
}

// ── Helpers ────────────────────────────────────────────────────
function scoreColor(s: number) {
  return s >= 80 ? '#10b981' : s >= 60 ? '#f59e0b' : '#f43f5e';
}
function scoreLabel(s: number) {
  return s >= 80 ? 'Excellent' : s >= 60 ? 'Acceptable' : 'Critique';
}
function fmtDate(d: string | null) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}

// ── Score Ring ──────────────────────────────────────────────────
const ScoreRing: React.FC<{ score: number; size?: number }> = ({ score, size = 52 }) => {
  const color = scoreColor(score);
  return (
    <View style={[srS.container, { width: size, height: size, borderRadius: size / 2, borderColor: color + '40' }]}>
      <Text style={[srS.score, { color, fontSize: size * 0.22 }]}>{score}%</Text>
    </View>
  );
};
const srS = StyleSheet.create({
  container: { borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  score: { fontWeight: '900' },
});

// ── KPI Card ────────────────────────────────────────────────────
const KPICard: React.FC<{ label: string; val: string | number; color: string; icon: string }> = ({ label, val, color, icon }) => (
  <View style={[kpiS.card, { backgroundColor: color + '10', borderColor: color + '25' }]}>
    <Text style={kpiS.icon}>{icon}</Text>
    <Text style={[kpiS.val, { color }]}>{val}</Text>
    <Text style={kpiS.label}>{label}</Text>
  </View>
);
const kpiS = StyleSheet.create({
  card: { flex: 1, borderRadius: 16, borderWidth: 1, padding: 12, alignItems: 'center', minWidth: 70 },
  icon: { fontSize: 18, marginBottom: 4 },
  val: { fontSize: 22, fontWeight: '900' },
  label: { fontSize: 8, color: '#64748b', fontWeight: '900', textTransform: 'uppercase', textAlign: 'center', marginTop: 2 },
});

// ── PDF Handler ─────────────────────────────────────────────────
function handlePDF(rapportId: number) {
  const url = `${getApiRootUrl()}/api/rapports/${rapportId}/pdf`;
  Linking.canOpenURL(url).then(supported => {
    if (supported) {
      Linking.openURL(url);
    } else {
      Alert.alert('Erreur', 'Impossible d\'ouvrir le lien PDF.');
    }
  });
}

// ── Rapport Card ────────────────────────────────────────────────
const RapportCard: React.FC<{ item: RapportItem }> = ({ item: r }) => {
  const color = scoreColor(r.taux_conformite);
  return (
    <GlassCard style={[rcS.card, { borderColor: color + '30' }]}>
      <View style={rcS.header}>
        <ScoreRing score={r.taux_conformite} size={52} />
        <View style={{ flex: 1 }}>
          <Text style={rcS.titre} numberOfLines={2}>{r.titre}</Text>
          <View style={rcS.metaRow}>
            <View style={[rcS.typeBadge, { backgroundColor: TOKENS.COLORS.PRIMARY + '18' }]}>
              <Text style={[rcS.typeTxt, { color: TOKENS.COLORS.PRIMARY }]}>{r.type_audit}</Text>
            </View>
            <View style={[rcS.statutBadge, { backgroundColor: color + '18', borderColor: color + '30' }]}>
              <Text style={[rcS.statutTxt, { color }]}>{r.statut_rapport}</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={rcS.infoRow}>
        <Text style={rcS.infoTxt}>👤 {r.auditeur_name}</Text>
        <Text style={rcS.infoTxt}>📍 {r.zone_name}</Text>
        <Text style={rcS.infoTxt}>📅 {fmtDate(r.date_planifiee)}</Text>
      </View>

      <View style={rcS.statsRow}>
        <View style={[rcS.statBox, { backgroundColor: '#f43f5e10' }]}>
          <Text style={[rcS.statVal, { color: '#f43f5e' }]}>{r.nb_non_conformites}</Text>
          <Text style={rcS.statLbl}>NC</Text>
        </View>
        <View style={[rcS.statBox, { backgroundColor: '#f59e0b10' }]}>
          <Text style={[rcS.statVal, { color: '#f59e0b' }]}>{r.nb_actions_ouvertes}</Text>
          <Text style={rcS.statLbl}>Actions ouv.</Text>
        </View>
        <View style={[rcS.statBox, { backgroundColor: '#10b98110' }]}>
          <Text style={[rcS.statVal, { color: '#10b981' }]}>{r.nb_actions_cloturees}</Text>
          <Text style={rcS.statLbl}>Actions clôt.</Text>
        </View>
        <View style={[rcS.statBox, { backgroundColor: color + '10' }]}>
          <Text style={[rcS.statVal, { color }]}>{scoreLabel(r.taux_conformite)}</Text>
          <Text style={rcS.statLbl}>Niveau</Text>
        </View>
      </View>
      <TouchableOpacity onPress={() => handlePDF(r.id)} style={rcS.pdfBtn}>
        <Ionicons name="download-outline" size={14} color="#38bdf8" />
        <Text style={rcS.pdfBtnTxt}>Télécharger PDF</Text>
      </TouchableOpacity>
    </GlassCard>
  );
};
const rcS = StyleSheet.create({
  card: { padding: 16, marginBottom: 12 },
  header: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  titre: { fontSize: 14, fontWeight: '800', color: '#f1f5f9', lineHeight: 20, marginBottom: 6 },
  metaRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  typeTxt: { fontSize: 9, fontWeight: '900', textTransform: 'uppercase' },
  statutBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1 },
  statutTxt: { fontSize: 9, fontWeight: '900' },
  infoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  infoTxt: { fontSize: 10, color: '#64748b' },
  statsRow: { flexDirection: 'row', gap: 6 },
  statBox: { flex: 1, borderRadius: 10, padding: 8, alignItems: 'center' },
  statVal: { fontSize: 14, fontWeight: '900' },
  statLbl: { fontSize: 8, color: '#64748b', fontWeight: '700', textAlign: 'center', marginTop: 2 },
  pdfBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, marginTop: 10, backgroundColor: '#38bdf818', borderRadius: 10, borderWidth: 1, borderColor: '#38bdf830' },
  pdfBtnTxt: { fontSize: 12, fontWeight: '900', color: '#38bdf8' },
});

// ── Audit Card ──────────────────────────────────────────────────
const AuditCard: React.FC<{ item: AuditCloture; onGenerate: (id: number) => void; generating: number | null }> = ({ item: a, onGenerate, generating }) => {
  const color = scoreColor(a.score);
  const hasR = !!a.rapport_id;
  return (
    <GlassCard style={[auS.card, hasR && { borderColor: color + '30' }]}>
      <View style={[auS.statusBar, { backgroundColor: a.statut === 'CLOTURE' ? '#10b98115' : '#f59e0b15', borderBottomColor: a.statut === 'CLOTURE' ? '#10b98130' : '#f59e0b30' }]}>
        <View style={[auS.statusDot, { backgroundColor: a.statut === 'CLOTURE' ? '#10b981' : '#f59e0b' }]} />
        <Text style={[auS.statusTxt, { color: a.statut === 'CLOTURE' ? '#10b981' : '#f59e0b' }]}>
          {a.statut === 'CLOTURE' ? 'Clôturé' : 'En cours'}
        </Text>
        <Text style={auS.dateTxt}>{fmtDate(a.date_planifiee)}</Text>
      </View>

      <View style={auS.body}>
        <View style={[auS.scoreBox, { backgroundColor: color + '18' }]}>
          <Text style={[auS.scoreVal, { color }]}>{a.score}%</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={auS.equipement} numberOfLines={1}>{a.equipement_name || a.zone_name}</Text>
          <View style={auS.tagsRow}>
            <View style={[auS.tag, { backgroundColor: TOKENS.COLORS.PRIMARY + '18' }]}>
              <Text style={[auS.tagTxt, { color: TOKENS.COLORS.PRIMARY }]}>{a.type_audit}</Text>
            </View>
            <Text style={auS.metaTxt}>👤 {a.auditeur_name}</Text>
            {a.nb_nc > 0 && <Text style={[auS.metaTxt, { color: '#f43f5e' }]}>⚠ {a.nb_nc} NC</Text>}
            {a.nb_actions > 0 && <Text style={[auS.metaTxt, { color: '#f59e0b' }]}>🚩 {a.nb_actions}</Text>}
          </View>
        </View>
        {hasR ? (
          <View style={[auS.rapportBtn, { backgroundColor: '#10b98118', borderColor: '#10b98130' }]}>
            <Ionicons name="eye" size={12} color="#10b981" />
            <Text style={[auS.rapportBtnTxt, { color: '#10b981' }]}>Rapport</Text>
          </View>
        ) : (
          <TouchableOpacity onPress={() => onGenerate(a.id)} disabled={generating === a.id}
            style={[auS.rapportBtn, { backgroundColor: '#a855f718', borderColor: '#a855f730' }]}>
            {generating === a.id
              ? <ActivityIndicator size="small" color="#a855f7" />
              : <Ionicons name="sparkles" size={12} color="#a855f7" />}
            <Text style={[auS.rapportBtnTxt, { color: '#a855f7' }]}>
              {generating === a.id ? 'Génération...' : 'Générer'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </GlassCard>
  );
};
const auS = StyleSheet.create({
  card: { padding: 0, marginBottom: 10, overflow: 'hidden' },
  statusBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 6, borderBottomWidth: 1 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusTxt: { fontSize: 9, fontWeight: '900', textTransform: 'uppercase', flex: 1 },
  dateTxt: { fontSize: 9, color: '#475569' },
  body: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  scoreBox: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  scoreVal: { fontSize: 13, fontWeight: '900' },
  equipement: { fontSize: 13, fontWeight: '800', color: '#f1f5f9', marginBottom: 4 },
  tagsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  tag: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  tagTxt: { fontSize: 9, fontWeight: '900', textTransform: 'uppercase' },
  metaTxt: { fontSize: 10, color: '#64748b' },
  rapportBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  rapportBtnTxt: { fontSize: 10, fontWeight: '900' },
});

// ══ MAIN SCREEN ════════════════════════════════════════════════
export default function RapportsListScreen() {
  const c = useAppColors();
  const [rapports, setRapports] = useState<RapportItem[]>([]);
  const [audits, setAudits] = useState<AuditCloture[]>([]);
  const [kpis, setKpis] = useState<KPIs | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<'analytics' | 'rapports' | 'audits'>('analytics');
  const [generating, setGenerating] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, aRes, rRes] = await Promise.allSettled([
        api.get('/rapports/stats'),
        api.get('/rapports/audits-clotures'),
        api.get('/rapports/list'),
      ]);
      if (sRes.status === 'fulfilled') setKpis(sRes.value.data?.kpis || null);
      if (aRes.status === 'fulfilled') setAudits(aRes.value.data?.audits || []);
      if (rRes.status === 'fulfilled') setRapports(rRes.value.data?.rapports || []);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const handleGenerate = async (auditId: number) => {
    setGenerating(auditId);
    try { await api.post(`/rapports/generate/${auditId}`); await load(); }
    catch { /* ignore */ }
    finally { setGenerating(null); }
  };

  const actionsTaux = kpis
    ? Math.round((kpis.actionsCloturees / Math.max(kpis.actionsCloturees + kpis.actionsOuvertes, 1)) * 100)
    : 0;

  return (
    <MainBackground>
      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.textMuted} />}
      >
        {/* HEADER */}
        <View style={s.header}>
          <View style={s.headerDot} />
          <Text style={s.headerBadge}>ANALYTICS & REPORTING</Text>
        </View>
        <Text style={s.h1}>
          Rapports <Text style={{ color: TOKENS.COLORS.PRIMARY }}>Stratégiques</Text>
        </Text>
        <Text style={s.subtitle}>Rapports finaux · Plans d'actions · Analyse décisionnelle</Text>

        {/* KPIs */}
        {kpis && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
            <View style={{ flexDirection: 'row', gap: 8, paddingRight: 16 }}>
              <KPICard label="Score maturité" val={`${kpis.conformite}%`} color={scoreColor(kpis.conformite)} icon="🎯" />
              <KPICard label="Audits réalisés" val={kpis.auditsRealises} color="#38bdf8" icon="✅" />
              <KPICard label="Non-conform." val={kpis.nonConformites} color={kpis.nonConformites > 20 ? '#f43f5e' : '#f59e0b'} icon="⚠️" />
              <KPICard label="Actions traitées" val={`${actionsTaux}%`} color="#a855f7" icon="🚩" />
            </View>
          </ScrollView>
        )}

        {/* TABS */}
        <View style={s.tabContainer}>
          {[
            { id: 'analytics' as const, label: 'Analytics', icon: 'bar-chart' as const, count: null },
            { id: 'rapports' as const, label: 'Rapports', icon: 'document-text' as const, count: rapports.length },
            { id: 'audits' as const, label: 'Audits', icon: 'eye' as const, count: audits.length },
          ].map(t => (
            <TouchableOpacity key={t.id} onPress={() => setTab(t.id)}
              style={[s.tabBtn, tab === t.id && { backgroundColor: TOKENS.COLORS.PRIMARY }]}>
              <Ionicons name={t.icon} size={13} color={tab === t.id ? '#fff' : '#64748b'} />
              <Text style={[s.tabTxt, { color: tab === t.id ? '#fff' : '#64748b' }]}>{t.label}</Text>
              {t.count !== null && (
                <View style={[s.tabCount, tab === t.id && { backgroundColor: 'rgba(255,255,255,0.25)' }]}>
                  <Text style={{ fontSize: 9, color: tab === t.id ? '#fff' : '#64748b', fontWeight: '900' }}>{t.count}</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>

        {/* LOADING */}
        {loading ? (
          <View style={s.loadingContainer}>
            <ActivityIndicator size="large" color={TOKENS.COLORS.PRIMARY} />
            <Text style={{ color: '#94a3b8', marginTop: 8, fontSize: 13 }}>Chargement...</Text>
          </View>
        ) : (
          <>
            {/* ANALYTICS TAB */}
            {tab === 'analytics' && kpis && (
              <View>
                {/* Score maturité */}
                <GlassCard style={{ padding: 20, marginBottom: 12, alignItems: 'center' }}>
                  <Text style={s.sectionLbl}>Score de Maturité</Text>
                  <View style={{ marginVertical: 16 }}>
                    <ScoreRing score={kpis.conformite} size={100} />
                  </View>
                  <Text style={[s.scoreLabel, { color: scoreColor(kpis.conformite) }]}>
                    {scoreLabel(kpis.conformite)}
                  </Text>
                </GlassCard>

                {/* Stats grid */}
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                  <GlassCard style={{ flex: 1, padding: 14, alignItems: 'center' }}>
                    <Text style={[s.bigVal, { color: '#38bdf8' }]}>{kpis.auditsRealises}</Text>
                    <Text style={s.bigLbl}>Audits réalisés</Text>
                  </GlassCard>
                  <GlassCard style={{ flex: 1, padding: 14, alignItems: 'center' }}>
                    <Text style={[s.bigVal, { color: '#f43f5e' }]}>{kpis.nonConformites}</Text>
                    <Text style={s.bigLbl}>Non-conformités</Text>
                  </GlassCard>
                </View>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                  <GlassCard style={{ flex: 1, padding: 14, alignItems: 'center' }}>
                    <Text style={[s.bigVal, { color: '#f59e0b' }]}>{kpis.actionsOuvertes}</Text>
                    <Text style={s.bigLbl}>Actions ouvertes</Text>
                  </GlassCard>
                  <GlassCard style={{ flex: 1, padding: 14, alignItems: 'center' }}>
                    <Text style={[s.bigVal, { color: '#10b981' }]}>{kpis.actionsCloturees}</Text>
                    <Text style={s.bigLbl}>Actions clôturées</Text>
                  </GlassCard>
                </View>

                {/* Progress barre actions */}
                <GlassCard style={{ padding: 16, marginBottom: 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
                    <Text style={{ color: '#94a3b8', fontSize: 12, fontWeight: '700' }}>Progression plan d'actions</Text>
                    <Text style={[s.bigVal, { fontSize: 18, color: actionsTaux >= 80 ? '#10b981' : '#f59e0b' }]}>{actionsTaux}%</Text>
                  </View>
                  <View style={s.progressBg}>
                    <View style={[s.progressFill, {
                      width: `${actionsTaux}%` as any,
                      backgroundColor: actionsTaux >= 80 ? '#10b981' : '#f59e0b',
                    }]} />
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                    <Text style={{ fontSize: 10, color: '#10b981' }}>✅ {kpis.actionsCloturees} clôturées</Text>
                    <Text style={{ fontSize: 10, color: '#f59e0b' }}>⏳ {kpis.actionsOuvertes} ouvertes</Text>
                  </View>
                </GlassCard>

                {/* Recommandations */}
                {kpis.nonConformites > 0 && (
                  <GlassCard style={{ padding: 16, borderColor: TOKENS.COLORS.PRIMARY + '30' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                      <Ionicons name="sparkles" size={16} color={TOKENS.COLORS.PRIMARY} />
                      <Text style={{ fontSize: 13, fontWeight: '900', color: '#f1f5f9' }}>Recommandations</Text>
                    </View>
                    {[
                      { titre: 'Réduire les NC récurrentes', desc: `${kpis.nonConformites} NC actives. Planifier des actions correctives.`, color: kpis.nonConformites > 10 ? '#f43f5e' : '#f59e0b' },
                      { titre: 'Clôturer les actions', desc: `${kpis.actionsOuvertes} actions encore ouvertes. Affecter responsables.`, color: '#f59e0b' },
                      { titre: 'Maintenir la conformité', desc: `Score ${kpis.conformite}%. Documenter les bonnes pratiques.`, color: '#10b981' },
                    ].map((r, i) => (
                      <View key={i} style={[s.recoCard, { borderColor: r.color + '25', backgroundColor: r.color + '08' }]}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#e2e8f0', flex: 1 }}>{r.titre}</Text>
                        </View>
                        <Text style={{ fontSize: 11, color: '#64748b', lineHeight: 16 }}>{r.desc}</Text>
                      </View>
                    ))}
                  </GlassCard>
                )}
              </View>
            )}

            {/* RAPPORTS TAB */}
            {tab === 'rapports' && (
              rapports.length === 0 ? (
                <GlassCard style={{ padding: 40, alignItems: 'center' }}>
                  <Text style={{ fontSize: 32, marginBottom: 8 }}>📄</Text>
                  <Text style={{ color: '#64748b', fontSize: 14, fontWeight: '700' }}>Aucun rapport généré</Text>
                  <Text style={{ color: '#475569', fontSize: 12, marginTop: 4, textAlign: 'center' }}>
                    Allez dans l'onglet Audits pour générer des rapports
                  </Text>
                </GlassCard>
              ) : (
                rapports.map(r => <RapportCard key={r.id} item={r} />)
              )
            )}

            {/* AUDITS TAB */}
            {tab === 'audits' && (
              audits.length === 0 ? (
                <GlassCard style={{ padding: 40, alignItems: 'center' }}>
                  <Text style={{ fontSize: 32, marginBottom: 8 }}>📋</Text>
                  <Text style={{ color: '#64748b', fontSize: 14, fontWeight: '700' }}>Aucun audit clôturé</Text>
                </GlassCard>
              ) : (
                audits.map(a => (
                  <AuditCard key={a.id} item={a} onGenerate={handleGenerate} generating={generating} />
                ))
              )
            )}
          </>
        )}
      </ScrollView>
    </MainBackground>
  );
}

const s = StyleSheet.create({
  scroll: { padding: 16, paddingTop: 52, paddingBottom: 100 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  headerDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#10b981' },
  headerBadge: { fontSize: 10, color: '#10b981', fontWeight: '700', textTransform: 'uppercase', letterSpacing: 2 },
  h1: { fontSize: 26, fontWeight: '900', color: '#f1f5f9', marginBottom: 4 },
  subtitle: { fontSize: 12, color: '#64748b', marginBottom: 16 },
  tabContainer: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 14, padding: 4, gap: 4, marginBottom: 16 },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 9, borderRadius: 11 },
  tabTxt: { fontSize: 10, fontWeight: '900' },
  tabCount: { paddingHorizontal: 5, paddingVertical: 2, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.08)' },
  loadingContainer: { paddingVertical: 60, alignItems: 'center' },
  sectionLbl: { fontSize: 11, fontWeight: '900', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1 },
  scoreLabel: { fontSize: 16, fontWeight: '900' },
  bigVal: { fontSize: 28, fontWeight: '900' },
  bigLbl: { fontSize: 9, color: '#64748b', fontWeight: '900', textTransform: 'uppercase', marginTop: 2 },
  progressBg: { height: 8, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  recoCard: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 8 },
});