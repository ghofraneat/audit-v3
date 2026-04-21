// src/store/theme.store.ts
import { create } from 'zustand';

interface ThemeState {
  isDarkMode: boolean;
  toggleTheme: () => void;
  setDarkMode: (v: boolean) => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  isDarkMode: true, // dark par défaut
  toggleTheme: () => set((s) => ({ isDarkMode: !s.isDarkMode })),
  setDarkMode: (v) => set({ isDarkMode: v }),
}));