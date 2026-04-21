import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, Linking } from 'react-native';
import { useRoute } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { ApiBoundary } from '../../components/shared/ApiBoundary';
import { rapportsApi, getApiRootUrl } from '../../api/platformApi';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function RapportDetailScreen() {
  const route = useRoute<any>();
  const c = useAppColors();
  const [activeTab, setActiveTab] = useState<'synthese' | 'nc' | 'actions'>('synthese');
  const rapportId = route.params?.rapportId;

  const { data, isLoading, error } = useQuery({
    queryKey: ['rapport', rapportId],
    queryFn: () => rapportsApi.detail(rapportId),
  });

  const r = data?.rapport;
  const ncs = data?.nonConformites || [];
  const actions = data?.actions || [];

  const handleExport = async () => {
    const url = `${getApiRootUrl()}/api/rapports/${rapportId}/pdf`;
    Linking.openURL(url);
  };

  return (
    <MainBackground>
      <ApiBoundary loading={isLoading} error={error as any}>
        <ScrollView contentContainerStyle={styles.container}>
          {/* Header Card */}
          <GlassCard style={styles.headerCard}>
            <View style={{flexDirection: 'row', justifyContent: 'space-between'}}>
              <View style={{flex: 1}}>
                <Text style={[styles.title, { color: c.text }]}>{r?.titre}</Text>
                <Text style={{ color: c.textMuted, fontSize: 12 }}>{r?.zone_name} • {r?.type_audit}</Text>
              </View>
              <View style={[styles.scoreBadge, { backgroundColor: c.primary + '20' }]}>
                <Text style={[styles.scoreVal, { color: c.primary }]}>{r?.score}%</Text>
              </View>
            </View>
            <TouchableOpacity onPress={handleExport} style={styles.pdfBtn}>
              <MaterialCommunityIcons name="file-pdf-box" size={18} color="#fff" />
              <Text style={styles.pdfBtnTxt}>Exporter PDF</Text>
            </TouchableOpacity>
          </GlassCard>

          {/* Navigation Tabs */}
          <View style={styles.tabs}>
            {[
              { id: 'synthese', label: 'Synthèse', icon: 'file-document-outline' },
              { id: 'nc', label: `NC (${ncs.length})`, icon: 'alert-circle-outline' },
              { id: 'actions', label: `Actions (${actions.length})`, icon: 'playlist-check' },
            ].map((t) => (
              <TouchableOpacity key={t.id} onPress={() => setActiveTab(t.id as any)} style={[styles.tab, activeTab === t.id && styles.activeTab]}>
                <Text style={[styles.tabLabel, { color: activeTab === t.id ? c.primary : c.textMuted }]}>{t.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Content */}
          {activeTab === 'synthese' && (
            <View style={{ gap: 12 }}>
              <GlassCard style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>🎯 Objectif</Text>
                <Text style={[styles.body, { color: c.text }]}>{r?.objectif || 'Non renseigné'}</Text>
              </GlassCard>
              <GlassCard style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>📝 Synthèse</Text>
                <Text style={[styles.body, { color: c.text }]}>{r?.synthese || 'En attente...'}</Text>
              </GlassCard>
              <GlassCard style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>🏁 Conclusion</Text>
                <Text style={[styles.body, { color: c.text }]}>{r?.conclusion || 'Non renseigné'}</Text>
              </GlassCard>
            </View>
          )}

          {activeTab === 'nc' && (
            <View style={{ gap: 10 }}>
              {ncs.map((nc: any) => (
                <GlassCard key={nc.id} style={styles.ncCard}>
                  <View style={styles.ncHeader}>
                    <Text style={styles.ncRef}>{nc.reference}</Text>
                    <View style={[styles.gravite, { backgroundColor: nc.gravite === 'MAJEUR' ? '#f43f5e20' : '#f59e0b20' }]}>
                      <Text style={{ color: nc.gravite === 'MAJEUR' ? '#f43f5e' : '#f59e0b', fontSize: 10, fontWeight: '900' }}>{nc.gravite}</Text>
                    </View>
                  </View>
                  <Text style={[styles.body, { color: c.text, marginTop: 8 }]}>{nc.description}</Text>
                  {nc.commentaire && <Text style={styles.comment}>"{nc.commentaire}"</Text>}
                </GlassCard>
              ))}
            </View>
          )}

          {activeTab === 'actions' && (
            <View style={{ gap: 10 }}>
              {actions.map((a: any) => (
                <GlassCard key={a.id} style={styles.actionCard}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={[styles.body, { color: c.text, flex: 1, fontWeight: '700' }]}>{a.description}</Text>
                    <Text style={[styles.status, { color: a.statut === 'CLOTUREE' ? '#10b981' : '#f59e0b' }]}>
                      {a.statut === 'CLOTUREE' ? '✅' : '⏳'}
                    </Text>
                  </View>
                  <Text style={{ color: c.textMuted, fontSize: 11, marginTop: 4 }}>Responsable: {a.responsable_name || 'N/A'}</Text>
                </GlassCard>
              ))}
            </View>
          )}
        </ScrollView>
      </ApiBoundary>
    </MainBackground>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 60 },
  headerCard: { padding: 16, marginBottom: 16 },
  title: { fontSize: 18, fontWeight: '900', marginBottom: 4 },
  scoreBadge: { padding: 10, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  scoreVal: { fontSize: 20, fontWeight: '900' },
  pdfBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: TOKENS.COLORS.PRIMARY, padding: 8, borderRadius: 8, alignSelf: 'flex-start', marginTop: 15 },
  pdfBtnTxt: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  tabs: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  activeTab: { borderBottomColor: TOKENS.COLORS.PRIMARY },
  tabLabel: { fontSize: 12, fontWeight: '800' },
  sectionCard: { padding: 16 },
  sectionTitle: { color: TOKENS.COLORS.PRIMARY, fontSize: 12, fontWeight: '900', marginBottom: 8, textTransform: 'uppercase' },
  body: { fontSize: 14, lineHeight: 20 },
  ncCard: { padding: 16 },
  ncHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ncRef: { color: TOKENS.COLORS.PRIMARY, fontSize: 10, fontWeight: 'bold' },
  gravite: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  comment: { fontStyle: 'italic', color: '#94a3b8', fontSize: 12, marginTop: 8 },
  actionCard: { padding: 16 },
  status: { fontSize: 14 },
});