// src/store/themeStore.ts
import { create } from 'zustand';

interface ThemeStore {
  isDarkMode: boolean;
  toggleTheme: () => void;
}

// ✅ Lire le thème sauvegardé dès le chargement du module
const savedTheme   = localStorage.getItem('theme');
const prefersDark  = window.matchMedia('(prefers-color-scheme: dark)').matches;
const initialDark  = savedTheme === 'dark' || (!savedTheme && prefersDark);

// ✅ Appliquer immédiatement sur <html> (nécessaire pour Tailwind dark:)
if (initialDark) {
  document.documentElement.classList.add('dark');
} else {
  document.documentElement.classList.remove('dark');
}

export const useThemeStore = create<ThemeStore>((set, get) => ({
  isDarkMode: initialDark,

  toggleTheme: () => {
    const next = !get().isDarkMode;

    // ✅ La classe 'dark' DOIT être sur document.documentElement (<html>)
    // C'est ce que Tailwind cherche pour activer les classes dark:xxx
    if (next) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    localStorage.setItem('theme', next ? 'dark' : 'light');
    set({ isDarkMode: next });
  },
}));

