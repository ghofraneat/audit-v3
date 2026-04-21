import { create } from 'zustand';

interface OfflineState {
  isOnline: boolean;
  queueSize: number;
  setOnlineStatus: (status: boolean) => void;
  setQueueSize: (size: number) => void;
}

export const useOfflineStore = create<OfflineState>((set) => ({
  isOnline: true,
  queueSize: 0,
  setOnlineStatus: (status) => set({ isOnline: status }),
  setQueueSize: (size) => set({ queueSize: size }),
}));
