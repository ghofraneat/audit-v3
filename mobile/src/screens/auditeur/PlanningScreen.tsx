import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Dimensions,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';

import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { useOfflineStore } from '../../store/offline.store';
import { planificationApi, authApi } from '../../api/platformApi';
import api from '../../api';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';
import { useAuthStore } from '../../store/auth.store';

const { width } = Dimensions.get('window');

const TYPE_COLORS: Record<string, string> = {
  TECHNIQUE: '#6366f1',
  SECURITE: '#f43f5e',
  INTERNE: '#f59e0b',
  EXTERNE: '#a855f7',
  CERTIFICAT: '#10b981',
};

export default function PlanningScreen() {
  const c = useAppColors();
  const navigation = useNavigation<any>();
  const queryClient = useQueryClient();
  const { isOnline } = useOfflineStore();
  const { logout } = useAuthStore();
  
  const now = useMemo(() => new Date(), []);
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [selectedDay, setSelectedDay] = useState<number | null>(now.getDate());

  // Data Fetching
  const { data: user } = useQuery({ queryKey: ['me'], queryFn: authApi.me });
  const planifQ = useQuery({
    queryKey: ['planification', year, month],
    queryFn: async () => {
      const res = await planificationApi.calendrier(year, month) as any;
      return res.planifications || [];
    },
  });

  const launchMutation = useMutation({
    mutationFn: (id: number) => api.post(`/planification/audit/${id}/lancer`),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['planification'] });
      navigation.navigate('AuditExecution', { planifId: id });
    },
  });

  const planifs = planifQ.data || [];
  const monthTitle = new Date(year, month - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });

  // Statistiques calculées
  const stats = useMemo(() => {
    const total = planifs.length;
    const completed = planifs.filter(p => p.auditStatut === 'CLOTURE').length;
    const ongoing = planifs.filter(p => p.auditStatut === 'EN_COURS' || p.statut === 'EN_COURS').length;
    const progress = total > 0 ? (completed / total) * 100 : 0;
    return { total, completed, ongoing, progress };
  }, [planifs]);

  const dayPlanifs = planifs.filter((p:any) => p.date === selectedDay);

  const shiftMonth = (delta: number) => {
    let newM = month + delta;
    let newY = year;
    if (newM < 1) { newM = 12; newY--; }
    if (newM > 12) { newM = 1; newY++; }
    setMonth(newM);
    setYear(newY);
    setSelectedDay(null);
  };

  return (
    <MainBackground>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        
        {/* TOP BAR / PROFILE SECTION */}
        <View style={styles.topBar}>
          <View>
            <Text style={[styles.welcome, { color: c.textMuted }]}>Bonjour,</Text>
            <Text style={[styles.userName, { color: c.text }]}>{user?.name || 'Auditeur'}</Text>
          </View>
          <TouchableOpacity onPress={() => { logout(); }} style={{ backgroundColor: 'rgba(255,23,68,0.12)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginRight: 8 }}>
            <Text style={{ color: '#f43f5e', fontSize: 10, fontWeight: '900' }}>LOGOUT</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.statusIndicator, { backgroundColor: isOnline ? '#10b98120' : '#f59e0b20' }]}>
            <View style={[styles.statusDot, { backgroundColor: isOnline ? '#10b981' : '#f59e0b' }]} />
            <Text style={[styles.statusText, { color: isOnline ? '#10b981' : '#f59e0b' }]}>{isOnline ? 'Online' : 'Offline'}</Text>
          </TouchableOpacity>
        </View>

        {/* PROGRESS BENTO BOX */}
        <View style={[styles.heroCard, { backgroundColor: c.primary }]}>
          <View style={styles.heroContent}>
            <View>
              <Text style={styles.heroTitle}>Objectifs du mois</Text>
              <Text style={styles.heroSub}>{stats.completed} missions sur {stats.total} validées</Text>
            </View>
            <View style={styles.progressCircle}>
              <Text style={styles.progressPct}>{Math.round(stats.progress)}%</Text>
            </View>
          </View>
          <View style={styles.heroProgressBarBg}>
            <View style={[styles.heroProgressBarFill, { width: `${stats.progress}%` }]} />
          </View>
        </View>

        {/* CALENDAR SECTION */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: c.text }]}>{monthTitle}</Text>
          <View style={styles.navButtons}>
            <TouchableOpacity onPress={() => shiftMonth(-1)} style={styles.iconBtn}><Ionicons name="chevron-back" size={20} color={c.text} /></TouchableOpacity>
            <TouchableOpacity onPress={() => shiftMonth(1)} style={styles.iconBtn}><Ionicons name="chevron-forward" size={20} color={c.text} /></TouchableOpacity>
          </View>
        </View>

        <GlassCard style={styles.calendarCard}>
          <View style={styles.daysNameRow}>
            {['L','Ma','Me','J','V','S','D'].map((d, idx) => <Text key={String(idx)} style={styles.dayNameTxt}>{d}</Text>)}
          </View>
          <View style={styles.calendarGrid}>
            {/* Logique simplifiée pour l'affichage de la grille */}
            {Array.from({ length: 35 }).map((_, i) => {
              const dayNum = i - (new Date(year, month - 1, 1).getDay() || 7) + 2; 
              const isCurrentMonth = dayNum > 0 && dayNum <= new Date(year, month, 0).getDate();
              const hasEvents = planifs.some((p:any) => p.date === dayNum);
              const isSelected = selectedDay === dayNum;

              return (
                <TouchableOpacity 
                  key={i} 
                  disabled={!isCurrentMonth}
                  onPress={() => setSelectedDay(dayNum)}
                  style={[styles.dayCell, isSelected && styles.selectedDayCell]}
                >
                  {isCurrentMonth && (
                    <>
                      <Text style={[styles.dayText, { color: isSelected ? '#fff' : c.text }, !isCurrentMonth && { opacity: 0 }]}>
                        {dayNum}
                      </Text>
                      {hasEvents && !isSelected && <View style={[styles.eventDot, { backgroundColor: c.primary }]} />}
                    </>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </GlassCard>

        {/* MISSIONS DU JOUR */}
        <View style={styles.missionList}>
          <View style={styles.detailHeader}>
            <Text style={[styles.detailTitle, { color: c.text }]}>Missions du jour</Text>
            <View style={styles.badgeCount}><Text style={styles.badgeCountTxt}>{dayPlanifs.length}</Text></View>
          </View>

          {dayPlanifs.length === 0 ? (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="calendar-blank" size={40} color={c.textMuted} />
              <Text style={{ color: c.textMuted, marginTop: 10 }}>Journée libre</Text>
            </View>
          ) : (
            dayPlanifs.map((p: any) => (
              <TouchableOpacity 
                key={p.id} 
                activeOpacity={0.8}
                onPress={() => navigation.navigate('AuditExecution', { planifId: p.id })}
              >
                <GlassCard style={styles.missionCard}>
                  <View style={[styles.typeLine, { backgroundColor: TYPE_COLORS[p.typeAudit] || c.primary }]} />
                  <View style={styles.missionInfo}>
                    <View style={styles.missionHeader}>
                      <Text style={[styles.auditType, { color: TYPE_COLORS[p.typeAudit] }]}>{p.typeAudit}</Text>
                      <Text style={[styles.statutTxt, { color: p.auditStatut === 'CLOTURE' ? '#10b981' : '#f59e0b' }]}>
                        {p.auditStatut || p.statut}
                      </Text>
                    </View>
                    <Text style={[styles.checklistName, { color: c.text }]}>{p.checklistName}</Text>
                    <View style={styles.locationRow}>
                      <Ionicons name="location-sharp" size={12} color={c.textMuted} />
                      <Text style={[styles.locationTxt, { color: c.textMuted }]}>{p.zone} • {p.equipement}</Text>
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={c.textMuted} />
                </GlassCard>
              </TouchableOpacity>
            ))
          )}
        </View>

      </ScrollView>
    </MainBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingBottom: 100 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 25, marginTop: 10 },
  welcome: { fontSize: 14, fontFamily: FONTS.sansMedium },
  userName: { fontSize: 22, fontWeight: '900', letterSpacing: -0.5 },
  statusIndicator: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  statusDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  statusText: { fontSize: 10, fontWeight: '900', textTransform: 'uppercase' },
  
  heroCard: { borderRadius: 24, padding: 20, marginBottom: 30, elevation: 8, shadowColor: '#6366f1', shadowOpacity: 0.3, shadowRadius: 10 },
  heroContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  heroTitle: { color: '#fff', fontSize: 18, fontWeight: '900' },
  heroSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 4 },
  progressCircle: { width: 45, height: 45, borderRadius: 22.5, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  progressPct: { color: '#fff', fontWeight: '900', fontSize: 12 },
  heroProgressBarBg: { height: 6, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 3, overflow: 'hidden' },
  heroProgressBarFill: { height: '100%', backgroundColor: '#fff', borderRadius: 3 },

  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  sectionTitle: { fontSize: 16, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1 },
  navButtons: { flexDirection: 'row', gap: 5 },
  iconBtn: { padding: 5 },

  calendarCard: { padding: 15, borderRadius: 24 },
  daysNameRow: { flexDirection: 'row', marginBottom: 15 },
  dayNameTxt: { flex: 1, textAlign: 'center', fontSize: 11, color: '#94a3b8', fontWeight: '900' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: '14.28%', height: 45, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  selectedDayCell: { backgroundColor: '#6366f1' },
  dayText: { fontSize: 14, fontWeight: '600' },
  eventDot: { width: 4, height: 4, borderRadius: 2, marginTop: 4 },

  missionList: { marginTop: 30 },
  detailHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 15 },
  detailTitle: { fontSize: 18, fontWeight: '900' },
  badgeCount: { backgroundColor: '#6366f1', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  badgeCountTxt: { color: '#fff', fontSize: 10, fontWeight: '900' },
  
  missionCard: { padding: 0, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', marginBottom: 12, paddingRight: 15 },
  typeLine: { width: 5, height: '100%' },
  missionInfo: { flex: 1, padding: 15 },
  missionHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  auditType: { fontSize: 10, fontWeight: '900', textTransform: 'uppercase' },
  statutTxt: { fontSize: 10, fontWeight: '900' },
  checklistName: { fontSize: 15, fontWeight: '700', marginBottom: 8 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  locationTxt: { fontSize: 11 },
  emptyState: { alignItems: 'center', paddingVertical: 40, opacity: 0.5 }
});






