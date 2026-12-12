import { create } from 'zustand';

type Theme = 'light' | 'dark';

const THEME_KEY = 'teamsync_theme';

function applyThemeClass(theme: Theme) {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
}

const initialTheme: Theme = (() => {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') {
      applyThemeClass(saved);
      return saved;
    }
  }
  return 'light';
})();

interface ThemeState {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: initialTheme,
  toggleTheme: () => {
    const next: Theme = get().theme === 'light' ? 'dark' : 'light';
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_KEY, next);
    }
    applyThemeClass(next);
    set({ theme: next });
  },
  setTheme: (theme) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_KEY, theme);
    }
    applyThemeClass(theme);
    set({ theme });
  },
}));
