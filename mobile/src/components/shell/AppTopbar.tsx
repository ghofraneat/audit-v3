// src/components/shell/AppTopbar.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity,
  StyleSheet, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import api from '../../api';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAppColors } from '../../theme/useAppColors';
import { useAuthStore } from '../../store/auth.store';

type NotifData = { total: number; nonLues: number };

type Props = {
  title: string;
  onMenuPress?: () => void;   // ← optionnel maintenant
  showLogout?: boolean;       // ← afficher bouton logout
};

export function AppTopbar({ title, onMenuPress, showLogout = false }: Props) {
  const insets = useSafeAreaInsets();
  const c      = useAppColors();
  const { logout } = useAuthStore();

  const [time,    setTime]    = useState(() => new Date());
  const [notif,   setNotif]   = useState<NotifData | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchNotifs = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<NotifData>('/notifications');
      setNotif(data);
    } catch {
      setNotif(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    void fetchNotifs();
    const iv = setInterval(() => void fetchNotifs(), 30_000);
    return () => clearInterval(iv);
  }, [fetchNotifs]);

  const timeStr = time.toLocaleTimeString('fr-FR', {
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });

  return (
    <View style={[
      styles.bar,
      { paddingTop: insets.top + 8, backgroundColor: c.surface, borderBottomColor: c.border },
    ]}>
      {/* Menu burger — seulement si onMenuPress fourni */}
      {onMenuPress ? (
        <TouchableOpacity onPress={onMenuPress} style={styles.menuBtn} hitSlop={12}>
          <Ionicons name="menu-outline" size={26} color={c.text} />
        </TouchableOpacity>
      ) : (
        <View style={styles.menuBtn} />
      )}

      {/* Titre + heure */}
      <View style={styles.titleBlock}>
        <Text style={[styles.title, { color: c.text, fontFamily: FONTS.display }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.sub, { color: c.textMuted, fontFamily: FONTS.mono }]}>{timeStr}</Text>
      </View>

      {/* Actions droite */}
      <View style={styles.rightActions}>
        {/* Cloche notifications */}
        <TouchableOpacity style={styles.bell} onPress={() => void fetchNotifs()} hitSlop={12}>
          {loading ? (
            <ActivityIndicator size="small" color={c.primary} />
          ) : (
            <>
              <Ionicons name="notifications-outline" size={24} color={c.text} />
              {(notif?.nonLues ?? 0) > 0 && (
                <View style={styles.dot}>
                  <Text style={styles.dotText}>{notif!.nonLues > 9 ? '9+' : notif!.nonLues}</Text>
                </View>
              )}
            </>
          )}
        </TouchableOpacity>

        {/* Bouton logout optionnel */}
        {showLogout && (
          <TouchableOpacity onPress={() => void logout()} style={styles.logoutBtn} hitSlop={12}>
            <Ionicons name="log-out-outline" size={22} color={TOKENS.COLORS.DANGER} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: TOKENS.SPACING.MD,
    paddingHorizontal: TOKENS.SPACING.LG,
    borderBottomWidth: 1,
    zIndex: 20,
  },
  menuBtn:      { marginRight: TOKENS.SPACING.MD, width: 30 },
  titleBlock:   { flex: 1, minWidth: 0 },
  title:        { fontSize: 20, fontWeight: '700' },
  sub:          { fontSize: 11, marginTop: 2, letterSpacing: 0.5 },
  rightActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bell:         { padding: 4, position: 'relative' },
  dot: {
    position: 'absolute', top: 0, right: 0,
    minWidth: 18, height: 18, borderRadius: 9,
    backgroundColor: TOKENS.COLORS.DANGER,
    alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 4,
  },
  dotText:    { color: TOKENS.COLORS.WHITE, fontSize: 9, fontWeight: '800' },
  logoutBtn:  { padding: 4 },
});