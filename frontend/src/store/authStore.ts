import { create } from 'zustand';
import type { User } from '@/types';

const ACTIVE_WORKSPACE_KEY = 'teamsync_active_workspace_id';

interface AuthState {
  // Stored strictly in memory — never in localStorage
  accessToken: string | null;
  user: User | null;
  initialized: boolean;
  activeWorkspaceId: string | null;
  setSession: (accessToken: string, user: User) => void;
  setUser: (user: User) => void;
  setInitialized: (initialized: boolean) => void;
  setActiveWorkspaceId: (workspaceId: string | null) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  initialized: false,
  activeWorkspaceId: typeof window !== 'undefined' ? window.localStorage.getItem(ACTIVE_WORKSPACE_KEY) : null,

  setSession: (accessToken, user) =>
    set({ accessToken, user, initialized: true }),

  setUser: (user) => set({ user }),

  setInitialized: (initialized) => set({ initialized }),

  setActiveWorkspaceId: (workspaceId) => {
    if (typeof window !== 'undefined') {
      if (workspaceId) {
        window.localStorage.setItem(ACTIVE_WORKSPACE_KEY, workspaceId);
      } else {
        window.localStorage.removeItem(ACTIVE_WORKSPACE_KEY);
      }
    }
    set({ activeWorkspaceId: workspaceId });
  },

  clearSession: () => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(ACTIVE_WORKSPACE_KEY);
    }
    set({ accessToken: null, user: null, initialized: true, activeWorkspaceId: null });
  },
}));
