/**
 * Mirrors frontend/src/index.css @theme — single source of truth for the web app.
 */
export const TOKENS = {
  COLORS: {
    PRIMARY: '#00C853',
    SECONDARY: '#001A2C',
    ACCENT: '#00E5FF',
    WARNING: '#FFB300',
    DANGER: '#FF1744',

    DARK_BG: '#0A0F1C',
    DARK_SURFACE: '#111827',

    SLATE_50: '#f8fafc',
    SLATE_100: '#f1f5f9',
    SLATE_200: '#e2e8f0',
    SLATE_400: '#94a3b8',
    SLATE_500: '#64748b',
    SLATE_600: '#475569',
    SLATE_700: '#334155',
    SLATE_800: '#1e293b',
    SLATE_900: '#0f172a',

    WHITE: '#ffffff',
    /** Legacy / body muted (slate-400 family) */
    TEXT_MUTED: '#94a3b8',
    EMERALD_400: '#34d399',
    ROSE_400: '#fb7185',
    ROSE_500: '#f43f5e',
    AMBER_400: '#fbbf24',
  },
  RADIUS: {
    SM: 10,
    MD: 14,
    LG: 16,
    XL: 20,
    XXL: 28,
    ROUND: 32,
  },
  SPACING: {
    XS: 4,
    SM: 8,
    MD: 12,
    LG: 16,
    XL: 24,
    XXL: 32,
    XXXL: 48,
  },
} as const;

export type ThemeMode = 'light' | 'dark';
