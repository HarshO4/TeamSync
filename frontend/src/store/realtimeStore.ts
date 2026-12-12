import { create } from 'zustand';
import type { PresenceStatus } from '@/types';

interface RealtimeState {
  connected: boolean;
  presenceByUserId: Record<string, PresenceStatus>;
  setConnected: (connected: boolean) => void;
  setPresence: (userId: string, status: PresenceStatus) => void;
  seedPresences: (entries: Array<{ userId: string; presence: PresenceStatus }>) => void;
}

export const useRealtimeStore = create<RealtimeState>((set) => ({
  connected: false,
  presenceByUserId: {},
  setConnected: (connected) => set({ connected }),
  setPresence: (userId, status) =>
    set((state) => ({
      presenceByUserId: { ...state.presenceByUserId, [userId]: status },
    })),
  seedPresences: (entries) =>
    set((state) => {
      const next = { ...state.presenceByUserId };
      for (const entry of entries) {
        next[entry.userId] = entry.presence;
      }
      return { presenceByUserId: next };
    }),
}));
