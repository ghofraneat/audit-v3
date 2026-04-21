import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  Alert, ActivityIndicator, TextInput, Modal, Image,
  Animated as RNAnimated,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useAppColors } from '../../theme/useAppColors';
import { TOKENS } from '../../theme/tokens';
import { MainBackground } from '../../components/shell/MainBackground';
import { GlassCard } from '../../components/shell/GlassCard';
import { auditExecutionApi, sshApi, api } from '../../api/platformApi';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

// ── Types ────────────────────────────────────────────────────
type Reponse = 'CONFORME' | 'NON_CONFORME' | 'NA' | null;

interface Critere {
  id: number; libelle: string; categorie: string;
  criticite: string; coefficient: number; instruction: string | null;
  reponse: Reponse; commentaire: string; nbActions: number;
  modeVerification: 'MANUEL' | 'SSH' | 'AUTO' | 'IA';
  sshCommand: string | null; sshExpected: string | null;
  sshOutput: string | null; photoUrls: string[];
}

interface Action {
  id: number; description: string; type: string; statut: string;
  dateLimite: string | null; responsable: string; responsableId: number | null;
  critereRef: string | null; commentaire: string | null; photoUrls: string[];
  overdue?: boolean;
}

interface AuditData {
  planifId: number; typeAudit: string; zone: string; equipement: string;
  auditeur: string; checklistName: string; passingThreshold: number;
  auditId: number | null; auditStatut: string | null;
  score: number | null; checksOk: number; checksNok: number;
  observations: string; totalCriteres: number; answered: number;
  progress: number; sshCriteres: number; manuelCriteres: number;
  categories: Record<string, Critere[]>; actions: Action[];
}

// ══════════════════════════════════════════════════════════════
// SSH CONSOLE
// ══════════════════════════════════════════════════════════════
const SSHConsole: React.FC<{
  critere: Critere; auditId: number; readonly: boolean;
  onResult: (autoReponse: Reponse) => void;
}> = ({ critere, auditId, readonly, onResult }) => {
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState<string | null>(critere.sshOutput);
  const [autoR, setAutoR] = useState<Reponse>(critere.reponse);
  const [showCmd, setShowCmd] = useState(false);

  const handleRun = async () => {
    if (running || readonly) return;
    setRunning(true);
    setOutput(null);
    try {
      const { data } = await api.post(
        `/planification/audit/${auditId}/critere/${critere.id}/ssh-run`, {}
      );
      setOutput(data.output || '(sortie vide)');
      if (data.autoReponse) {
        setAutoR(data.autoReponse);
        onResult(data.autoReponse);
      }
    } catch (e: any) {
      setOutput(e.response?.data?.message || 'Connexion SSH impossible');
    } finally {
      setRunning(false);
    }
  };

  return (
    <View style={sshStyles.container}>
      {/* Barre top */}
      <View style={sshStyles.topBar}>
        <View style={sshStyles.dots}>
          <View style={[sshStyles.dot, { backgroundColor: '#ef4444' }]} />
          <View style={[sshStyles.dot, { backgroundColor: '#f59e0b' }]} />
          <View style={[sshStyles.dot, { backgroundColor: '#22c55e' }]} />
        </View>
        <TouchableOpacity onPress={() => setShowCmd(v => !v)} style={sshStyles.cmdBtn}>
          <MaterialCommunityIcons name="terminal" size={10} color="#a855f7" />
          <Text style={sshStyles.cmdBtnTxt}>{showCmd ? 'masquer' : 'voir cmd'}</Text>
        </TouchableOpacity>
        {autoR && (
          <View style={[sshStyles.autoBadge, {
            backgroundColor: autoR === 'CONFORME' ? '#10b98120' : '#f43f5e20',
            borderColor: autoR === 'CONFORME' ? '#10b981' : '#f43f5e',
          }]}>
            <Text style={[sshStyles.autoBadgeTxt, { color: autoR === 'CONFORME' ? '#10b981' : '#f43f5e' }]}>
              {autoR === 'CONFORME' ? '✓ OK' : '✗ NOK'}
            </Text>
          </View>
        )}
        {!readonly && (
          <TouchableOpacity onPress={handleRun} disabled={running}
            style={[sshStyles.runBtn, running && { backgroundColor: '#a855f730' }]}>
            {running
              ? <ActivityIndicator size="small" color="#a855f7" />
              : <Text style={sshStyles.runBtnTxt}>{output ? 'Ré-exec' : '⚡ Exécuter'}</Text>
            }
          </TouchableOpacity>
        )}
      </View>

      {/* Commande */}
      {showCmd && critere.sshCommand && (
        <View style={sshStyles.cmdBlock}>
          <Text style={sshStyles.cmdText}>
            <Text style={{ color: '#a855f7' }}>$ </Text>
            {critere.sshCommand}
          </Text>
          {critere.sshExpected && (
            <Text style={sshStyles.expectedTxt}>attendu: {critere.sshExpected}</Text>
          )}
        </View>
      )}

      {/* Output */}
      <View style={sshStyles.output}>
        {running && (
          <Text style={sshStyles.runningTxt}>▋ Connexion SSH en cours...</Text>
        )}
        {!running && !output && (
          <Text style={sshStyles.emptyTxt}>
            {readonly ? '— aucune exécution —' : 'Cliquez Exécuter SSH pour lancer'}
          </Text>
        )}
        {!running && output && (
          <Text style={[sshStyles.outputTxt, { color: output.includes('impossible') ? '#fca5a5' : '#86efac' }]}>
            {output}
          </Text>
        )}
      </View>
    </View>
  );
};

const sshStyles = StyleSheet.create({
  container: { marginTop: 10, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#a855f730', backgroundColor: '#000' },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: '#0f0f0f', borderBottomWidth: 1, borderBottomColor: '#a855f715' },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  cmdBtn: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  cmdBtnTxt: { color: '#a855f7', fontSize: 9, fontWeight: '900' },
  autoBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5, borderWidth: 1 },
  autoBadgeTxt: { fontSize: 8, fontWeight: '900' },
  runBtn: { marginLeft: 'auto', backgroundColor: '#a855f7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 7 },
  runBtnTxt: { color: '#fff', fontSize: 9, fontWeight: '900' },
  cmdBlock: { padding: 8, borderBottomWidth: 1, borderBottomColor: '#a855f715' },
  cmdText: { color: '#d4d4d4', fontFamily: 'monospace', fontSize: 9 },
  expectedTxt: { color: '#f59e0b', fontFamily: 'monospace', fontSize: 8, marginTop: 2 },
  output: { minHeight: 40, padding: 10 },
  runningTxt: { color: '#a855f7', fontFamily: 'monospace', fontSize: 9 },
  emptyTxt: { color: '#4b5563', fontFamily: 'monospace', fontSize: 9 },
  outputTxt: { fontFamily: 'monospace', fontSize: 9, lineHeight: 14 },
});

// ══════════════════════════════════════════════════════════════
// CRITERE ROW
// ══════════════════════════════════════════════════════════════
const CritereRow: React.FC<{
  critere: Critere; auditId: number;
  onUpdate: (id: number, reponse: Reponse, commentaire: string) => void;
  onActionAdded: () => void; readonly: boolean;
}> = ({ critere, auditId, onUpdate, onActionAdded, readonly }) => {
  const c = useAppColors();
  const [localReponse, setLocalReponse] = useState<Reponse>(critere.reponse);
  const [saving, setSaving] = useState(false);
  const [showComment, setShowComment] = useState(!!critere.commentaire);
  const [showSSH, setShowSSH] = useState(false);
  const [showAction, setShowAction] = useState(false);
  const [commentaire, setCommentaire] = useState(critere.commentaire || '');
  const [actionDesc, setActionDesc] = useState('');
  const [savingAction, setSavingAction] = useState(false);

  const isSSH = critere.modeVerification === 'SSH';

  const handleReponse = async (r: Reponse) => {
    if (readonly || saving) return;
    const newR = localReponse === r ? null : r;
    setLocalReponse(newR);
    setSaving(true);
    try {
      await api.patch(`/planification/audit/${auditId}/critere/${critere.id}`, {
        reponse: newR || 'NA', commentaire,
      });
      onUpdate(critere.id, newR, commentaire);
      if (newR === 'NON_CONFORME') setShowComment(true);
    } catch { setLocalReponse(critere.reponse); }
    finally { setSaving(false); }
  };

  const handleSaveComment = async () => {
    if (!localReponse || !commentaire.trim()) return;
    setSaving(true);
    try {
      await api.patch(`/planification/audit/${auditId}/critere/${critere.id}`, {
        reponse: localReponse, commentaire,
      });
      onUpdate(critere.id, localReponse, commentaire);
    } finally { setSaving(false); }
  };

  const handleSSHResult = (autoR: Reponse) => {
    if (autoR) {
      setLocalReponse(autoR);
      onUpdate(critere.id, autoR, '[SSH Auto]');
    }
  };

  const handleAddAction = async () => {
    if (!actionDesc.trim()) return;
    setSavingAction(true);
    try {
      await api.post(`/planification/audit/${auditId}/action`, {
        description: actionDesc,
        type: 'CORRECTIVE',
        critere_ref: critere.libelle.slice(0, 80),
      });
      setActionDesc('');
      setShowAction(false);
      onActionAdded();
      Alert.alert('✅', 'Action signalée avec succès');
    } catch { Alert.alert('Erreur', 'Impossible de créer l\'action'); }
    finally { setSavingAction(false); }
  };

  const rowBorderColor =
    localReponse === 'CONFORME' ? '#10b981' :
    localReponse === 'NON_CONFORME' ? '#f43f5e' :
    localReponse === 'NA' ? '#64748b' :
    isSSH ? '#a855f7' : 'transparent';

  return (
    <View style={[crStyles.container, { borderLeftColor: rowBorderColor }]}>
      <View style={crStyles.row}>
        {/* Coefficient */}
        <View style={crStyles.coeffCol}>
          <Text style={crStyles.coeff}>×{critere.coefficient}</Text>
          {isSSH && <Text style={crStyles.sshBadge}>SSH</Text>}
        </View>

        {/* Content */}
        <View style={{ flex: 1 }}>
          <Text style={[crStyles.libelle, { color: c.text }]}>{critere.libelle}</Text>
          {critere.instruction && (
            <Text style={crStyles.instruction}>{critere.instruction}</Text>
          )}

          {/* SSH Console */}
          {isSSH && (showSSH || critere.sshOutput) && (
            <SSHConsole
              critere={critere} auditId={auditId}
              readonly={readonly} onResult={handleSSHResult}
            />
          )}
          {isSSH && !showSSH && !critere.sshOutput && (
            <TouchableOpacity onPress={() => setShowSSH(true)} style={crStyles.openSSHBtn}>
              <MaterialCommunityIcons name="terminal" size={11} color="#a855f7" />
              <Text style={crStyles.openSSHTxt}>Ouvrir console SSH</Text>
            </TouchableOpacity>
          )}

          {/* Comment input */}
          {showComment && !readonly && (
            <View style={crStyles.commentRow}>
              <TextInput
                value={commentaire}
                onChangeText={setCommentaire}
                onBlur={handleSaveComment}
                placeholder="Commentaire..."
                placeholderTextColor={c.textMuted}
                style={[crStyles.commentInput, { color: c.text, borderColor: c.border, backgroundColor: c.card }]}
              />
              {saving && <ActivityIndicator size="small" color={TOKENS.COLORS.PRIMARY} />}
            </View>
          )}
          {critere.commentaire && readonly && (
            <Text style={crStyles.readonlyComment}>💬 {critere.commentaire}</Text>
          )}
        </View>
      </View>

      {/* Action buttons */}
      {!readonly && (
        <View style={crStyles.actions}>
          {isSSH && (
            <TouchableOpacity
              onPress={() => setShowSSH(v => !v)}
              style={[crStyles.btn, showSSH && { backgroundColor: '#a855f7', borderColor: '#a855f7' }]}
            >
              <MaterialCommunityIcons name="terminal" size={14} color={showSSH ? '#fff' : '#a855f7'} />
            </TouchableOpacity>
          )}

          {(['CONFORME', 'NON_CONFORME', 'NA'] as Reponse[]).map(type => (
            <TouchableOpacity
              key={type}
              onPress={() => handleReponse(type)}
              disabled={saving}
              style={[crStyles.btn, localReponse === type && {
                backgroundColor: type === 'CONFORME' ? '#10b981' : type === 'NON_CONFORME' ? '#f43f5e' : '#64748b',
                borderColor: type === 'CONFORME' ? '#10b981' : type === 'NON_CONFORME' ? '#f43f5e' : '#64748b',
              }]}
            >
              <Text style={[crStyles.btnTxt, localReponse === type && { color: '#fff' }]}>
                {type === 'CONFORME' ? '✓' : type === 'NON_CONFORME' ? '✗' : 'N/A'}
              </Text>
            </TouchableOpacity>
          ))}

          <TouchableOpacity
            onPress={() => setShowComment(v => !v)}
            style={[crStyles.btn, showComment && { backgroundColor: TOKENS.COLORS.PRIMARY + '20', borderColor: TOKENS.COLORS.PRIMARY }]}
          >
            <Ionicons name="chatbubble-outline" size={14} color={showComment ? TOKENS.COLORS.PRIMARY : '#64748b'} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setShowAction(v => !v)}
            style={[crStyles.btn, critere.nbActions > 0 && { borderColor: '#f59e0b' }]}
          >
            <Ionicons name="flag-outline" size={14} color={critere.nbActions > 0 ? '#f59e0b' : '#64748b'} />
            {critere.nbActions > 0 && (
              <View style={crStyles.badge}><Text style={crStyles.badgeTxt}>{critere.nbActions}</Text></View>
            )}
          </TouchableOpacity>
        </View>
      )}

      {readonly && localReponse && (
        <View style={[crStyles.readonlyBadge, {
          backgroundColor: localReponse === 'CONFORME' ? '#10b98115' : localReponse === 'NON_CONFORME' ? '#f43f5e15' : '#64748b15',
        }]}>
          <Text style={[crStyles.readonlyBadgeTxt, {
            color: localReponse === 'CONFORME' ? '#10b981' : localReponse === 'NON_CONFORME' ? '#f43f5e' : '#64748b',
          }]}>
            {localReponse === 'CONFORME' ? '✓ CONFORME' : localReponse === 'NON_CONFORME' ? '✗ NON CONFORME' : 'N/A'}
          </Text>
        </View>
      )}

      {/* Action form */}
      {showAction && !readonly && (
        <View style={crStyles.actionForm}>
          <Text style={crStyles.actionFormTitle}>🚩 Signaler une action</Text>
          <Text style={crStyles.actionFormHint}>Le manager affectera cette action à un responsable.</Text>
          <TextInput
            value={actionDesc}
            onChangeText={setActionDesc}
            placeholder="Décrivez l'action à réaliser..."
            placeholderTextColor="#64748b"
            multiline
            numberOfLines={3}
            style={crStyles.actionInput}
          />
          <View style={crStyles.actionFormBtns}>
            <TouchableOpacity onPress={() => setShowAction(false)} style={crStyles.cancelBtn}>
              <Text style={crStyles.cancelBtnTxt}>Annuler</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleAddAction}
              disabled={savingAction || !actionDesc.trim()}
              style={[crStyles.signalBtn, (!actionDesc.trim() || savingAction) && { opacity: 0.5 }]}
            >
              {savingAction
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text style={crStyles.signalBtnTxt}>Signaler</Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

const crStyles = StyleSheet.create({
  container: { borderLeftWidth: 2, borderLeftColor: 'transparent', marginBottom: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.03)', overflow: 'hidden' },
  row: { flexDirection: 'row', padding: 12, gap: 8 },
  coeffCol: { width: 28, alignItems: 'center', gap: 4 },
  coeff: { fontSize: 9, fontWeight: '900', color: '#64748b', fontFamily: 'monospace' },
  sshBadge: { fontSize: 7, fontWeight: '900', color: '#a855f7', backgroundColor: '#a855f715', paddingHorizontal: 3, paddingVertical: 1, borderRadius: 3 },
  libelle: { fontSize: 13, fontWeight: '600', lineHeight: 18, marginBottom: 4 },
  instruction: { fontSize: 9, color: '#94a3b8', fontStyle: 'italic', marginBottom: 4 },
  openSSHBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  openSSHTxt: { color: '#a855f7', fontSize: 10, fontWeight: '900' },
  commentRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  commentInput: { flex: 1, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, fontSize: 12 },
  readonlyComment: { fontSize: 9, color: '#94a3b8', fontStyle: 'italic', marginTop: 4, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 6 },
  actions: { flexDirection: 'row', gap: 6, paddingHorizontal: 12, paddingBottom: 10 },
  btn: { width: 36, height: 36, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'rgba(255,255,255,0.03)', alignItems: 'center', justifyContent: 'center', position: 'relative' },
  btnTxt: { color: '#94a3b8', fontWeight: '900', fontSize: 13 },
  badge: { position: 'absolute', top: -4, right: -4, width: 14, height: 14, borderRadius: 7, backgroundColor: '#f59e0b', alignItems: 'center', justifyContent: 'center' },
  badgeTxt: { fontSize: 7, color: '#fff', fontWeight: '900' },
  readonlyBadge: { marginHorizontal: 12, marginBottom: 10, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, alignSelf: 'flex-start' },
  readonlyBadgeTxt: { fontSize: 9, fontWeight: '900', textTransform: 'uppercase' },
  actionForm: { margin: 12, marginTop: 0, padding: 12, backgroundColor: '#f59e0b08', borderWidth: 1, borderColor: '#f59e0b30', borderRadius: 12 },
  actionFormTitle: { fontSize: 9, fontWeight: '900', color: '#f59e0b', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 },
  actionFormHint: { fontSize: 9, color: '#94a3b8', fontStyle: 'italic', marginBottom: 8 },
  actionInput: { backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', color: '#fff', fontSize: 12, padding: 10, textAlignVertical: 'top', marginBottom: 8 },
  actionFormBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  cancelBtn: { paddingHorizontal: 12, paddingVertical: 6 },
  cancelBtnTxt: { color: '#94a3b8', fontSize: 12 },
  signalBtn: { backgroundColor: '#f59e0b', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10 },
  signalBtnTxt: { color: '#fff', fontWeight: '900', fontSize: 12 },
});

// ══════════════════════════════════════════════════════════════
// ACTION CARD
// ══════════════════════════════════════════════════════════════
const ActionCardItem: React.FC<{
  action: Action; auditId: number; onUpdated: () => void;
}> = ({ action: a, auditId, onUpdated }) => {
  const c = useAppColors();
  const [expanded, setExpanded] = useState(a.statut !== 'CLOTUREE');
  const [commentaire, setCommentaire] = useState(a.commentaire || '');
  const [saving, setSaving] = useState(false);
  const [cloturing, setCloturing] = useState(false);

  const isClosed = a.statut === 'CLOTUREE';
  const isOverdue = a.overdue;

  const borderColor = isClosed ? '#10b981' : isOverdue ? '#f43f5e' : a.statut === 'EN_COURS' ? '#f59e0b' : '#38bdf8';
  const headerBg = isClosed ? '#10b98110' : isOverdue ? '#f43f5e10' : a.statut === 'EN_COURS' ? '#f59e0b10' : 'rgba(255,255,255,0.03)';

  const statusLabel = isClosed ? '✅ Clôturée' : isOverdue ? '⚠ En retard' : a.statut === 'EN_COURS' ? 'En cours' : 'Ouverte';
  const statusColor = isClosed ? '#10b981' : isOverdue ? '#f43f5e' : a.statut === 'EN_COURS' ? '#f59e0b' : '#38bdf8';

  const saveComment = async () => {
    if (!commentaire.trim()) return;
    setSaving(true);
    try {
      await api.patch(`/actions/${a.id}/commentaire`, { commentaire });
    } finally { setSaving(false); }
  };

  const handleStartWork = async () => {
    try {
      await api.patch(`/actions/${a.id}/statut`, { statut: 'EN_COURS' });
      onUpdated();
    } catch { Alert.alert('Erreur', 'Impossible de démarrer l\'action'); }
  };

  const handleCloturer = async () => {
    if (!commentaire.trim()) {
      Alert.alert('Attention', 'Ajoutez un commentaire avant de clôturer.');
      return;
    }
    Alert.alert('Confirmation', 'Confirmer la clôture ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Clôturer', style: 'destructive',
        onPress: async () => {
          setCloturing(true);
          try {
            await api.patch(`/actions/${a.id}/commentaire`, { commentaire });
            await api.patch(`/actions/${a.id}/statut`, { statut: 'CLOTUREE' });
            onUpdated();
          } catch { Alert.alert('Erreur', 'Impossible de clôturer'); }
          finally { setCloturing(false); }
        },
      },
    ]);
  };

  return (
    <View style={[acStyles.container, { borderColor }]}>
      {/* Header */}
      <TouchableOpacity
        onPress={() => setExpanded(v => !v)}
        style={[acStyles.header, { backgroundColor: headerBg, borderBottomColor: borderColor + '30' }]}
      >
        <View style={[acStyles.dot, { backgroundColor: borderColor }]} />
        <View style={[acStyles.typeBadge, { backgroundColor: a.type === 'CORRECTIVE' ? '#f43f5e15' : '#a855f715' }]}>
          <Text style={[acStyles.typeBadgeTxt, { color: a.type === 'CORRECTIVE' ? '#f43f5e' : '#a855f7' }]}>
            {a.type}
          </Text>
        </View>
        <Text style={[acStyles.statusTxt, { color: statusColor }]}>{statusLabel}</Text>
        {a.critereRef && <Text style={acStyles.critereRef} numberOfLines={1}>{a.critereRef}</Text>}
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={14} color="#64748b" style={{ marginLeft: 'auto' }} />
      </TouchableOpacity>

      {/* Description */}
      <View style={acStyles.body}>
        <Text style={[acStyles.desc, { color: c.text, textDecorationLine: isClosed ? 'line-through' : 'none' }]}>
          {a.description}
        </Text>
        <View style={acStyles.metaRow}>
          {a.responsable && a.responsable !== 'N/A' && (
            <Text style={acStyles.meta}><Ionicons name="person-outline" size={9} color="#64748b" /> {a.responsable}</Text>
          )}
          {a.dateLimite && (
            <Text style={[acStyles.meta, isOverdue && !isClosed && { color: '#f43f5e' }]}>
              🕐 {a.dateLimite}
            </Text>
          )}
        </View>
        {!isClosed && a.statut === 'OUVERTE' && (
          <TouchableOpacity onPress={handleStartWork} style={acStyles.startBtn}>
            <Ionicons name="play" size={10} color="#f59e0b" />
            <Text style={acStyles.startBtnTxt}>Commencer</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Expanded: Comment + Clôture */}
      {expanded && !isClosed && (
        <View style={acStyles.expandedSection}>
          <Text style={acStyles.sectionLabel}>💬 Commentaire / Rapport</Text>
          <TextInput
            value={commentaire}
            onChangeText={setCommentaire}
            onBlur={saveComment}
            placeholder="Décrivez les actions réalisées..."
            placeholderTextColor="#64748b"
            multiline
            numberOfLines={3}
            style={acStyles.commentInput}
          />
          <View style={acStyles.clotureRow}>
            <Text style={acStyles.clotureHint}>
              {!commentaire.trim() ? '⚠ Ajoutez un commentaire' : '✓ Prêt à clôturer'}
            </Text>
            <TouchableOpacity
              onPress={handleCloturer}
              disabled={cloturing || !commentaire.trim()}
              style={[acStyles.clotureBtn, (!commentaire.trim() || cloturing) && { opacity: 0.4 }]}
            >
              {cloturing
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text style={acStyles.clotureBtnTxt}>✓ Clôturer</Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      )}
      {expanded && isClosed && commentaire && (
        <View style={acStyles.closedComment}>
          <Text style={acStyles.closedCommentTxt}>💬 {commentaire}</Text>
          <Text style={acStyles.closedLabel}>✅ Action clôturée</Text>
        </View>
      )}
    </View>
  );
};

const acStyles = StyleSheet.create({
  container: { borderWidth: 1, borderRadius: 14, overflow: 'hidden', marginBottom: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  typeBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  typeBadgeTxt: { fontSize: 7, fontWeight: '900', textTransform: 'uppercase' },
  statusTxt: { fontSize: 8, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.5 },
  critereRef: { fontSize: 8, color: '#94a3b8', fontStyle: 'italic', flex: 1 },
  body: { padding: 12 },
  desc: { fontSize: 13, fontWeight: '600', lineHeight: 18, marginBottom: 6 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  meta: { fontSize: 9, color: '#94a3b8' },
  startBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: '#f59e0b15', borderWidth: 1, borderColor: '#f59e0b40', borderRadius: 8, alignSelf: 'flex-start' },
  startBtnTxt: { fontSize: 9, fontWeight: '900', color: '#f59e0b', textTransform: 'uppercase' },
  expandedSection: { paddingHorizontal: 12, paddingBottom: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)' },
  sectionLabel: { fontSize: 9, fontWeight: '900', color: '#64748b', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6, marginTop: 10 },
  commentInput: { backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', color: '#fff', fontSize: 12, padding: 10, textAlignVertical: 'top', marginBottom: 10 },
  clotureRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  clotureHint: { fontSize: 9, color: '#94a3b8', fontStyle: 'italic', flex: 1 },
  clotureBtn: { backgroundColor: '#10b981', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  clotureBtnTxt: { color: '#fff', fontWeight: '900', fontSize: 12 },
  closedComment: { paddingHorizontal: 12, paddingBottom: 12 },
  closedCommentTxt: { fontSize: 11, color: '#94a3b8', fontStyle: 'italic', marginBottom: 4 },
  closedLabel: { fontSize: 10, fontWeight: '900', color: '#10b981' },
});

// ══════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════
export default function AuditExecutionScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const c = useAppColors();
  const planifId = route.params?.planifId;

  const [data, setData] = useState<AuditData | null>(null);
  const [loading, setLoading] = useState(true);
  const [launching, setLaunching] = useState(false);
  const [cloturer, setCloturer] = useState(false);
  const [runningAll, setRunningAll] = useState(false);
  const [obsText, setObsText] = useState('');
  const [showCloture, setShowCloture] = useState(false);
  const [error, setError] = useState('');
  const [openCats, setOpenCats] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<'all' | 'manuel' | 'ssh'>('all');
  const [sshRunResult, setSSHRunResult] = useState<{ total: number; ok: number; nok: number } | null>(null);
  const [activeSection, setActiveSection] = useState<'criteres' | 'actions'>('criteres');

  const load = useCallback(async () => {
    try {
      const { data: res } = await api.get<AuditData>(`/planification/${planifId}/execution`);
      setData(res);
      setObsText(res.observations || '');
      const cats: Record<string, boolean> = {};
      Object.keys(res.categories).forEach(cat => { cats[cat] = true; });
      setOpenCats(cats);
    } catch { setError('Impossible de charger l\'audit.'); }
    finally { setLoading(false); }
  }, [planifId]);

  useEffect(() => { load(); }, [load]);

  const handleLancer = async () => {
    setLaunching(true);
    try {
      await api.post(`/planification/${planifId}/lancer`);
      await load();
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.message || 'Impossible de lancer');
    } finally { setLaunching(false); }
  };

  const handleCloturer = async () => {
    if (!data?.auditId) return;
    setCloturer(true);
    try {
      const { data: res } = await api.post(`/planification/audit/${data.auditId}/cloturer`, { observations: obsText });
      Alert.alert('✅ Audit clôturé', `Score: ${res.score}%`);
      await load();
      setShowCloture(false);
    } catch (e: any) {
      Alert.alert('Erreur', e.response?.data?.message || 'Impossible de clôturer');
    } finally { setCloturer(false); }
  };

  const handleRunAllSSH = async () => {
    if (!data?.auditId) return;
    setRunningAll(true);
    setSSHRunResult(null);
    try {
      const { data: res } = await api.post(`/planification/audit/${data.auditId}/ssh-run-all`);
      setSSHRunResult({ total: res.total, ok: res.ok, nok: res.nok });
      await load();
    } catch (e: any) {
      Alert.alert('Erreur SSH', e.response?.data?.message || 'Échec exécution SSH');
    } finally { setRunningAll(false); }
  };

  const handleUpdate = (critereId: number, reponse: Reponse, commentaire: string) => {
    setData(prev => {
      if (!prev) return prev;
      const cats = { ...prev.categories };
      for (const cat in cats) {
        cats[cat] = cats[cat].map(c => c.id === critereId ? { ...c, reponse, commentaire } : c);
      }
      const all = Object.values(cats).flat();
      const answered = all.filter(c => c.reponse !== null).length;
      const progress = prev.totalCriteres > 0 ? Math.round((answered / prev.totalCriteres) * 100) : 0;
      return { ...prev, categories: cats, answered, progress };
    });
  };

  if (loading) return (
    <View style={s.center}>
      <ActivityIndicator size="large" color={TOKENS.COLORS.PRIMARY} />
    </View>
  );

  if (error || !data) return (
    <View style={s.center}>
      <Text style={{ color: '#f43f5e', fontSize: 14 }}>{error || 'Erreur inconnue'}</Text>
    </View>
  );

  const isClosed = data.auditStatut === 'CLOTURE';
  const isActive = data.auditStatut === 'EN_COURS';
  const notStarted = !data.auditId;
  const sshCount = Object.values(data.categories).flat().filter(c => c.modeVerification === 'SSH').length;
  const sshAnswered = Object.values(data.categories).flat().filter(c => c.modeVerification === 'SSH' && c.reponse !== null).length;
  const scoreColor = (data.score || 0) >= data.passingThreshold ? '#10b981' : '#f43f5e';

  const filteredCats: Record<string, Critere[]> = {};
  Object.entries(data.categories).forEach(([cat, criteres]) => {
    const filtered = criteres.filter(c => {
      if (activeTab === 'ssh') return c.modeVerification === 'SSH';
      if (activeTab === 'manuel') return c.modeVerification !== 'SSH';
      return true;
    });
    if (filtered.length > 0) filteredCats[cat] = filtered;
  });

  return (
    <MainBackground>
      <ScrollView contentContainerStyle={s.scroll}>

        {/* ══ HEADER ══ */}
        <View style={s.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
            <Ionicons name="arrow-back" size={18} color={c.text} />
          </TouchableOpacity>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[s.checklistName, { color: c.text }]} numberOfLines={1}>{data.checklistName}</Text>
            <Text style={s.headerSub}>{data.zone} · {data.typeAudit}</Text>
          </View>
          {/* Status badge */}
          {isClosed && <View style={[s.statBadge, { backgroundColor: '#10b98115', borderColor: '#10b98140' }]}><Text style={{ color: '#10b981', fontSize: 8, fontWeight: '900' }}>CLÔTURÉ</Text></View>}
          {isActive && <View style={[s.statBadge, { backgroundColor: TOKENS.COLORS.PRIMARY + '15', borderColor: TOKENS.COLORS.PRIMARY + '40' }]}><Text style={{ color: TOKENS.COLORS.PRIMARY, fontSize: 8, fontWeight: '900' }}>EN COURS</Text></View>}
          {notStarted && <View style={[s.statBadge, { backgroundColor: '#f59e0b15', borderColor: '#f59e0b40' }]}><Text style={{ color: '#f59e0b', fontSize: 8, fontWeight: '900' }}>NON DÉMARRÉ</Text></View>}
        </View>

        {/* ══ INFOS GRILLE ══ */}
        <View style={s.infoGrid}>
          {[
            { label: 'Auditeur', val: data.auditeur, icon: '👤' },
            { label: 'Zone', val: data.zone, icon: '📍' },
            { label: 'Équipement', val: data.equipement || 'N/A', icon: '🏭' },
            { label: 'Seuil', val: `${data.passingThreshold}%`, icon: '📊' },
          ].map(info => (
            <View key={info.label} style={[s.infoCard, { backgroundColor: c.card, borderColor: c.border }]}>
              <Text style={s.infoIcon}>{info.icon}</Text>
              <Text style={s.infoLabel}>{info.label}</Text>
              <Text style={[s.infoVal, { color: c.text }]} numberOfLines={1}>{info.val}</Text>
            </View>
          ))}
        </View>

        {/* ══ KPIs ══ */}
        <View style={s.kpiRow}>
          {[
            { label: 'Total', val: String(data.totalCriteres), color: '#94a3b8' },
            { label: 'Répondus', val: `${data.answered}/${data.totalCriteres}`, color: TOKENS.COLORS.PRIMARY },
            { label: '✓ OK', val: String(data.checksOk), color: '#10b981' },
            { label: '✗ NOK', val: String(data.checksNok), color: '#f43f5e' },
            { label: '⚡ SSH', val: `${sshAnswered}/${sshCount}`, color: '#a855f7' },
          ].map(k => (
            <View key={k.label} style={[s.kpi, { backgroundColor: c.card, borderColor: c.border }]}>
              <Text style={[s.kpiVal, { color: k.color }]}>{k.val}</Text>
              <Text style={s.kpiLabel}>{k.label}</Text>
            </View>
          ))}
        </View>

        {/* ══ PROGRESSION ══ */}
        <GlassCard style={s.progressCard}>
          <View style={s.progressHeader}>
            <Text style={{ color: '#94a3b8', fontSize: 10, fontWeight: '900', textTransform: 'uppercase' }}>Progression</Text>
            <Text style={{ color: data.progress === 100 ? '#10b981' : TOKENS.COLORS.PRIMARY, fontWeight: '900', fontSize: 13 }}>{data.progress}%</Text>
          </View>
          <View style={s.progressBg}>
            <View style={[s.progressFill, {
              width: `${data.progress}%` as any,
              backgroundColor: data.progress === 100 ? '#10b981' : TOKENS.COLORS.PRIMARY,
            }]} />
          </View>

          {data.score !== null && (
            <View style={s.scoreRow}>
              <Text style={{ color: '#94a3b8', fontSize: 10 }}>Score temps réel</Text>
              <View style={s.scoreRight}>
                <View style={s.scoreBarBg}>
                  <View style={[s.scoreBarFill, { width: `${data.score}%` as any, backgroundColor: scoreColor }]} />
                </View>
                <Text style={[s.scoreVal, { color: scoreColor }]}>{data.score}%</Text>
              </View>
            </View>
          )}
        </GlassCard>

        {/* ══ RÉSULTAT SSH GLOBAL ══ */}
        {sshRunResult && (
          <View style={s.sshResultBanner}>
            <Text style={s.sshResultTxt}>⚡ SSH terminé — {sshRunResult.total} critères</Text>
            <Text style={{ color: '#10b981', fontSize: 10, fontWeight: '900' }}>✓ {sshRunResult.ok}</Text>
            <Text style={{ color: '#f43f5e', fontSize: 10, fontWeight: '900' }}>✗ {sshRunResult.nok}</Text>
            <TouchableOpacity onPress={() => setSSHRunResult(null)}>
              <Ionicons name="close" size={14} color="#94a3b8" />
            </TouchableOpacity>
          </View>
        )}

        {/* ══ ACTION BUTTONS ══ */}
        <View style={s.actionBtns}>
          {notStarted && (
            <TouchableOpacity onPress={handleLancer} disabled={launching} style={[s.primaryBtn, { backgroundColor: TOKENS.COLORS.PRIMARY }]}>
              {launching
                ? <ActivityIndicator size="small" color="#fff" />
                : <><Ionicons name="play" size={14} color="#fff" /><Text style={s.primaryBtnTxt}>Lancer l'audit</Text></>
              }
            </TouchableOpacity>
          )}
          {isActive && sshCount > 0 && (
            <TouchableOpacity onPress={handleRunAllSSH} disabled={runningAll} style={[s.primaryBtn, { backgroundColor: '#a855f7', flex: 0, paddingHorizontal: 16 }]}>
              {runningAll
                ? <ActivityIndicator size="small" color="#fff" />
                : <><Ionicons name="flash" size={14} color="#fff" /><Text style={s.primaryBtnTxt}>Tout SSH ({sshCount})</Text></>
              }
            </TouchableOpacity>
          )}
          {isActive && (
            <TouchableOpacity onPress={() => setShowCloture(true)} style={[s.primaryBtn, { backgroundColor: '#10b981' }]}>
              <Ionicons name="lock-closed" size={14} color="#fff" />
              <Text style={s.primaryBtnTxt}>Clôturer</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* ══ TABS SSH/MANUEL ══ */}
        {sshCount > 0 && (
          <View style={s.tabRow}>
            {(['all', 'manuel', 'ssh'] as const).map(tab => (
              <TouchableOpacity
                key={tab}
                onPress={() => setActiveTab(tab)}
                style={[s.tabBtn, activeTab === tab && { backgroundColor: TOKENS.COLORS.PRIMARY }]}
              >
                <Text style={[s.tabBtnTxt, { color: activeTab === tab ? '#fff' : '#94a3b8' }]}>
                  {tab === 'all' ? `Tous (${data.totalCriteres})` : tab === 'manuel' ? `🙋 Manuel (${data.manuelCriteres})` : `⚡ SSH (${sshCount})`}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* ══ SECTION TABS: Critères / Actions ══ */}
        <View style={s.sectionTabs}>
          <TouchableOpacity
            onPress={() => setActiveSection('criteres')}
            style={[s.sectionTab, activeSection === 'criteres' && { borderBottomColor: TOKENS.COLORS.PRIMARY, borderBottomWidth: 2 }]}
          >
            <Text style={[s.sectionTabTxt, { color: activeSection === 'criteres' ? TOKENS.COLORS.PRIMARY : '#94a3b8' }]}>
              Critères ({data.totalCriteres})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setActiveSection('actions')}
            style={[s.sectionTab, activeSection === 'actions' && { borderBottomColor: '#f59e0b', borderBottomWidth: 2 }]}
          >
            <Text style={[s.sectionTabTxt, { color: activeSection === 'actions' ? '#f59e0b' : '#94a3b8' }]}>
              🚩 Actions ({data.actions?.length || 0})
            </Text>
          </TouchableOpacity>
        </View>

        {/* ══ CATÉGORIES ══ */}
        {activeSection === 'criteres' && Object.entries(filteredCats).map(([categorie, criteres]) => {
          const catOk = criteres.filter(c => c.reponse === 'CONFORME').length;
          const catNok = criteres.filter(c => c.reponse === 'NON_CONFORME').length;
          const catSSH = criteres.filter(c => c.modeVerification === 'SSH').length;
          const isOpen = openCats[categorie] !== false;

          return (
            <GlassCard key={categorie} style={s.catCard}>
              <TouchableOpacity
                onPress={() => setOpenCats(p => ({ ...p, [categorie]: !isOpen }))}
                style={s.catHeader}
              >
                <Text style={[s.catTitle, { color: c.text }]}>{categorie.toUpperCase()}</Text>
                <View style={s.catHeaderRight}>
                  {catSSH > 0 && <Text style={s.catSSHBadge}>⚡{catSSH}</Text>}
                  {catOk > 0 && <Text style={s.catOk}>✓{catOk}</Text>}
                  {catNok > 0 && <Text style={s.catNok}>✗{catNok}</Text>}
                  <Text style={s.catCount}>{criteres.length}</Text>
                  <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={16} color={c.textMuted} />
                </View>
              </TouchableOpacity>

              {isOpen && (
                <View style={s.critereList}>
                  {criteres.map(cr => (
                    <CritereRow
                      key={cr.id}
                      critere={cr}
                      auditId={data.auditId!}
                      onUpdate={handleUpdate}
                      onActionAdded={load}
                      readonly={!isActive || isClosed}
                    />
                  ))}
                </View>
              )}
            </GlassCard>
          );
        })}

        {/* ══ ACTIONS ══ */}
        {activeSection === 'actions' && (
          <View style={{ marginBottom: 20 }}>
            {(!data.actions || data.actions.length === 0) ? (
              <GlassCard style={s.emptyCard}>
                <Text style={s.emptyTxt}>🚩 Aucune action pour cet audit</Text>
              </GlassCard>
            ) : (
              data.actions.map(action => (
                <ActionCardItem key={action.id} action={action} auditId={data.auditId!} onUpdated={load} />
              ))
            )}
          </View>
        )}

      </ScrollView>

      {/* ══ MODAL CLÔTURE ══ */}
      <Modal visible={showCloture} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <GlassCard style={s.modalCard}>
            <View style={s.modalHeader}>
              <Text style={[s.modalTitle, { color: c.text }]}>Clôturer l'audit</Text>
              <TouchableOpacity onPress={() => setShowCloture(false)}>
                <Ionicons name="close" size={22} color={c.text} />
              </TouchableOpacity>
            </View>

            {/* Résumé */}
            <View style={s.modalSummary}>
              {[
                { label: 'ID Audit', val: `#${data.auditId}`, color: TOKENS.COLORS.PRIMARY },
                { label: 'Zone', val: data.zone, color: c.text },
                { label: 'Répondus', val: `${data.answered}/${data.totalCriteres}`, color: c.text },
                { label: 'Score', val: `${data.score || 0}%`, color: scoreColor },
              ].map(row => (
                <View key={row.label} style={s.modalRow}>
                  <Text style={s.modalRowLabel}>{row.label}</Text>
                  <Text style={[s.modalRowVal, { color: row.color }]}>{row.val}</Text>
                </View>
              ))}
              {data.answered < data.totalCriteres && (
                <View style={s.warnBanner}>
                  <Ionicons name="warning-outline" size={12} color="#f59e0b" />
                  <Text style={s.warnTxt}>{data.totalCriteres - data.answered} critère(s) non répondu(s)</Text>
                </View>
              )}
            </View>

            <Text style={s.obsLabel}>Observations finales</Text>
            <TextInput
              value={obsText}
              onChangeText={setObsText}
              placeholder="Remarques générales..."
              placeholderTextColor="#64748b"
              multiline
              numberOfLines={3}
              style={s.obsInput}
            />

            <View style={s.modalBtns}>
              <TouchableOpacity onPress={() => setShowCloture(false)} style={s.cancelModalBtn}>
                <Text style={{ color: '#94a3b8', fontWeight: '700' }}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleCloturer} disabled={cloturer} style={[s.confirmBtn, cloturer && { opacity: 0.6 }]}>
                {cloturer
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <><Ionicons name="lock-closed" size={14} color="#fff" /><Text style={s.confirmBtnTxt}>Confirmer</Text></>
                }
              </TouchableOpacity>
            </View>
          </GlassCard>
        </View>
      </Modal>
    </MainBackground>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { padding: 16, paddingTop: 50, paddingBottom: 100 },

  // Header
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  backBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.07)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  checklistName: { fontSize: 17, fontWeight: '900' },
  headerSub: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  statBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1 },

  // Info grid
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  infoCard: { width: '48%', flexGrow: 1, borderRadius: 12, borderWidth: 1, padding: 10 },
  infoIcon: { fontSize: 14, marginBottom: 3 },
  infoLabel: { fontSize: 8, fontWeight: '900', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  infoVal: { fontSize: 12, fontWeight: '700' },

  // KPIs
  kpiRow: { flexDirection: 'row', gap: 6, marginBottom: 14 },
  kpi: { flex: 1, borderRadius: 12, borderWidth: 1, padding: 8, alignItems: 'center' },
  kpiVal: { fontSize: 14, fontWeight: '900', fontFamily: 'monospace' },
  kpiLabel: { fontSize: 7, color: '#64748b', fontWeight: '900', textTransform: 'uppercase', textAlign: 'center', marginTop: 2 },

  // Progress
  progressCard: { padding: 14, marginBottom: 14 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  progressBg: { height: 6, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 3, overflow: 'hidden', marginBottom: 10 },
  progressFill: { height: '100%', borderRadius: 3 },
  scoreRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  scoreRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  scoreBarBg: { height: 4, width: 80, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 2, overflow: 'hidden' },
  scoreBarFill: { height: '100%', borderRadius: 2 },
  scoreVal: { fontSize: 14, fontWeight: '900' },

  // SSH result banner
  sshResultBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, backgroundColor: '#a855f715', borderRadius: 12, borderWidth: 1, borderColor: '#a855f730', marginBottom: 14 },
  sshResultTxt: { color: '#a855f7', fontSize: 10, fontWeight: '900', flex: 1 },

  // Action buttons
  actionBtns: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  primaryBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 12 },
  primaryBtnTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },

  // Tabs
  tabRow: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 12, padding: 3, gap: 3, marginBottom: 14 },
  tabBtn: { flex: 1, paddingVertical: 7, alignItems: 'center', borderRadius: 9 },
  tabBtnTxt: { fontSize: 9, fontWeight: '900' },

  // Section tabs
  sectionTabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)', marginBottom: 14 },
  sectionTab: { flex: 1, paddingBottom: 10, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  sectionTabTxt: { fontSize: 12, fontWeight: '900' },

  // Categories
  catCard: { marginBottom: 12, padding: 0, overflow: 'hidden' },
  catHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14 },
  catTitle: { fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  catHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  catSSHBadge: { fontSize: 9, fontWeight: '900', color: '#a855f7' },
  catOk: { fontSize: 9, fontWeight: '900', color: '#10b981' },
  catNok: { fontSize: 9, fontWeight: '900', color: '#f43f5e' },
  catCount: { fontSize: 9, color: '#64748b', fontFamily: 'monospace' },
  critereList: { paddingHorizontal: 8, paddingBottom: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)' },

  // Empty
  emptyCard: { padding: 24, alignItems: 'center' },
  emptyTxt: { color: '#64748b', fontSize: 13, fontStyle: 'italic' },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end', padding: 16, paddingBottom: 30 },
  modalCard: { padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: '900' },
  modalSummary: { backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 12, padding: 12, marginBottom: 14, gap: 6 },
  modalRow: { flexDirection: 'row', justifyContent: 'space-between' },
  modalRowLabel: { fontSize: 11, color: '#94a3b8' },
  modalRowVal: { fontSize: 11, fontWeight: '900' },
  warnBanner: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, padding: 8, backgroundColor: '#f59e0b10', borderRadius: 8, borderWidth: 1, borderColor: '#f59e0b30' },
  warnTxt: { fontSize: 9, color: '#f59e0b', fontWeight: '700' },
  obsLabel: { fontSize: 9, fontWeight: '900', color: '#64748b', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 },
  obsInput: { backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', color: '#fff', fontSize: 12, padding: 10, textAlignVertical: 'top', marginBottom: 14 },
  modalBtns: { flexDirection: 'row', gap: 10 },
  cancelModalBtn: { flex: 1, paddingVertical: 13, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 12, alignItems: 'center' },
  confirmBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 13, backgroundColor: '#10b981', borderRadius: 12 },
  confirmBtnTxt: { color: '#fff', fontWeight: '900', fontSize: 13 },
});