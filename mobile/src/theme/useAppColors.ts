import { useMemo } from 'react';
import { useThemeStore } from '../store/theme.store';
import { TOKENS } from './tokens';

export function useAppColors() {
  const isDark = useThemeStore((s) => s.isDarkMode);
  return useMemo(
    () => ({
      isDark,
      bg:          isDark ? TOKENS.COLORS.DARK_BG      : TOKENS.COLORS.SLATE_50,
      surface:     isDark ? TOKENS.COLORS.DARK_SURFACE  : TOKENS.COLORS.WHITE,
      surfaceMuted:isDark ? TOKENS.COLORS.SLATE_900     : TOKENS.COLORS.SLATE_100,
      border:      isDark ? 'rgba(255,255,255,0.08)'    : TOKENS.COLORS.SLATE_200,
      card:        isDark ? TOKENS.COLORS.DARK_SURFACE  : TOKENS.COLORS.WHITE,
      text:        isDark ? TOKENS.COLORS.SLATE_100     : TOKENS.COLORS.SLATE_900,
      textMuted:   isDark ? TOKENS.COLORS.SLATE_400     : TOKENS.COLORS.SLATE_500,
      primary:     TOKENS.COLORS.PRIMARY,
      accent:      TOKENS.COLORS.ACCENT,
      danger:      TOKENS.COLORS.DANGER,
      warning:     TOKENS.COLORS.WARNING,
      sidebarBg:   TOKENS.COLORS.SLATE_900,
    }),
    [isDark]
  );
}
