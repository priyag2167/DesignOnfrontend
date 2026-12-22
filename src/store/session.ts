import { create } from 'zustand';
import type { User } from '../types';
export const useSession = create<{ user: User | null; setUser: (user: User | null) => void }>(
  (set) => ({ user: null, setUser: (user) => set({ user }) }),
);
export const useUi = create<{ notice: string; notify: (notice: string) => void }>((set) => ({
  notice: '',
  notify: (notice) => set({ notice }),
}));
