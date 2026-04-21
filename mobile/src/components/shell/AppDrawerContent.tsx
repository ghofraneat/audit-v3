import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { DrawerContentComponentProps } from '@react-navigation/drawer';
import { Ionicons } from '@expo/vector-icons';
import { TOKENS } from '../../theme/tokens';
import { FONTS } from '../../theme/fonts';
import { useAuthStore } from '../../store/auth.store';
import { useThemeStore } from '../../store/theme.store';
import type { AppVariant, DrawerMenuItem } from '../../navigation/menuConfig';
import { SETTINGS_SCREEN_BY_VARIANT, roleAvatarGradient } from '../../navigation/menuConfig';

type Props = DrawerContentComponentProps & {
  variant: AppVariant;
  items: DrawerMenuItem[];
};

export default function AppDrawerContent({ navigation, state, variant, items }: Props) {
  const { user, logout } = useAuthStore();
  const { isDarkMode, toggleTheme } = useThemeStore();

  const mainRoute = state.routes.find((r) => r.name === 'Main');
  const stackState = mainRoute?.state as { routes?: { name: string }[]; index?: number } | undefined;
  const activeScreen = stackState?.routes?.[stackState.index ?? 0]?.name ?? '';

  const initials = (user?.name ?? '')
    .trim()
    .split(/\s+/)
    .map((w) => w[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'U';

  const [g0] = roleAvatarGradient(user?.role);

  const go = (screen: string) => {
    navigation.navigate('Main', { screen });
    navigation.closeDrawer();
  };

  const goSettings = () => {
    const s = SETTINGS_SCREEN_BY_VARIANT[variant];
    navigation.navigate('Main', { screen: s });
    navigation.closeDrawer();
  };

  return (
    <View style={styles.aside}>
      <View style={styles.logoBlock}>
        <View style={styles.logoRow}>
          <View style={styles.logoMark}>
            <Text style={styles.logoMarkText}>A</Text>
          </View>
          <Text style={styles.logoTitle}>
            AUDIT<Text style={styles.logoPro}>PRO</Text>
            <Text style={styles.logo360}>360</Text>
          </Text>
        </View>

        <TouchableOpacity style={styles.userCard} onPress={goSettings} activeOpacity={0.85}>
          <View style={[styles.avatar, { backgroundColor: g0 }]}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.userMeta}>
            <Text style={styles.userName} numberOfLines={1}>
              {user?.name ?? 'Utilisateur'}
            </Text>
            <Text style={styles.userRole}>{user?.role ?? '—'}</Text>
          </View>
          <Ionicons name="settings-outline" size={16} color={TOKENS.COLORS.SLATE_600} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.nav} showsVerticalScrollIndicator={false}>
        {items.map((item) => {
          const active = activeScreen === item.screen;
          return (
            <TouchableOpacity
              key={item.screen}
              style={[styles.navItem, active && styles.navItemActive]}
              onPress={() => go(item.screen)}
              activeOpacity={0.85}
            >
              <Ionicons
                name={item.icon as never}
                size={22}
                color={active ? TOKENS.COLORS.WHITE : TOKENS.COLORS.SLATE_400}
                style={{ opacity: 0.85 }}
              />
              <Text style={[styles.navLabel, active && styles.navLabelActive]}>{item.label}</Text>
              {item.badge != null && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{item.badge}</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.footerRow}>
          <TouchableOpacity style={styles.footerBtn} onPress={toggleTheme} activeOpacity={0.85}>
            <Ionicons
              name={isDarkMode ? 'sunny-outline' : 'moon-outline'}
              size={18}
              color={isDarkMode ? TOKENS.COLORS.WARNING : TOKENS.COLORS.ACCENT}
            />
            <Text style={styles.footerBtnText}>{isDarkMode ? 'Clair' : 'Sombre'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.footerBtn} onPress={goSettings} activeOpacity={0.85}>
            <Ionicons name="person-outline" size={18} color={TOKENS.COLORS.SLATE_400} />
            <Text style={styles.footerBtnText}>Compte</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.statusRow}>
          <View style={styles.statusDot} />
          <Text style={styles.statusText}>Système connecté</Text>
        </View>
        <Text style={styles.version}>v2.1.0 — AVS/BBS CMS2</Text>
        <TouchableOpacity style={styles.logout} onPress={() => void logout()} activeOpacity={0.85}>
          <Ionicons name="log-out-outline" size={18} color={TOKENS.COLORS.ROSE_400} />
          <Text style={styles.logoutText}>Déconnexion</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  aside: {
    flex: 1,
    backgroundColor: TOKENS.COLORS.SLATE_900,
    borderRightWidth: 1,
    borderRightColor: TOKENS.COLORS.SLATE_800,
  },
  logoBlock: {
    padding: TOKENS.SPACING.XL,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOKENS.SPACING.MD,
    marginBottom: TOKENS.SPACING.LG,
  },
  logoMark: {
    width: 40,
    height: 40,
    borderRadius: TOKENS.RADIUS.MD,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: TOKENS.COLORS.PRIMARY,
    shadowColor: TOKENS.COLORS.PRIMARY,
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 6,
  },
  logoMarkText: {
    color: TOKENS.COLORS.WHITE,
    fontFamily: FONTS.displayBold,
    fontSize: 20,
  },
  logoTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 18,
    color: TOKENS.COLORS.WHITE,
    letterSpacing: -0.5,
    flex: 1,
  },
  logoPro: { color: TOKENS.COLORS.PRIMARY },
  logo360: { color: TOKENS.COLORS.ACCENT },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOKENS.SPACING.MD,
    padding: TOKENS.SPACING.MD,
    borderRadius: TOKENS.RADIUS.LG,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: TOKENS.COLORS.WHITE, fontFamily: FONTS.sansBold, fontSize: 14 },
  userMeta: { flex: 1, minWidth: 0 },
  userName: {
    color: TOKENS.COLORS.WHITE,
    fontFamily: FONTS.sansBold,
    fontSize: 14,
  },
  userRole: {
    color: TOKENS.COLORS.SLATE_400,
    fontFamily: FONTS.mono,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: 2,
  },
  nav: { flex: 1, paddingVertical: TOKENS.SPACING.MD, paddingHorizontal: TOKENS.SPACING.SM },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TOKENS.SPACING.MD,
    paddingVertical: TOKENS.SPACING.MD,
    paddingHorizontal: TOKENS.SPACING.LG,
    borderRadius: TOKENS.RADIUS.MD,
    marginBottom: 4,
  },
  navItemActive: {
    backgroundColor: TOKENS.COLORS.PRIMARY,
    shadowColor: TOKENS.COLORS.PRIMARY,
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 4,
  },
  navLabel: {
    flex: 1,
    color: TOKENS.COLORS.SLATE_400,
    fontFamily: FONTS.sansBold,
    fontSize: 14,
  },
  navLabelActive: { color: TOKENS.COLORS.WHITE },
  badge: {
    backgroundColor: TOKENS.COLORS.DANGER,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeText: { color: TOKENS.COLORS.WHITE, fontSize: 10, fontFamily: FONTS.sansBold },
  footer: {
    padding: TOKENS.SPACING.LG,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    gap: TOKENS.SPACING.SM,
  },
  footerRow: { flexDirection: 'row', gap: TOKENS.SPACING.SM },
  footerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: TOKENS.SPACING.SM,
    borderRadius: TOKENS.RADIUS.MD,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  footerBtnText: {
    color: TOKENS.COLORS.SLATE_400,
    fontSize: 10,
    fontFamily: FONTS.sansBold,
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: TOKENS.COLORS.PRIMARY,
  },
  statusText: { color: TOKENS.COLORS.SLATE_500, fontSize: 10, fontFamily: FONTS.mono },
  version: { color: TOKENS.COLORS.SLATE_600, fontSize: 10, fontFamily: FONTS.mono },
  logout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: TOKENS.SPACING.SM,
  },
  logoutText: { color: TOKENS.COLORS.ROSE_400, fontFamily: FONTS.sansBold, fontSize: 13 },
});
