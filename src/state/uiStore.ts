import { create } from 'zustand';
import type { CategoryId, StorageKind } from '../domain/types';

export type Tab = 'labels' | 'today' | 'printer' | 'kitchen';

export interface PrintSheetState {
  productId: string;
  quantity?: number;
  storage?: StorageKind;
  heard?: string;
}

interface Toast {
  id: number;
  text: string;
  tone: 'ok' | 'warn' | 'info';
}

interface UiState {
  tab: Tab;
  category: CategoryId | 'all';
  search: string;
  printSheet: PrintSheetState | null;
  labelDetailId: string | null;
  voiceOpen: boolean;
  briefOpen: boolean;
  staffPickerOpen: boolean;
  managerUnlocked: boolean;
  productEditor: { productId: string | null } | null;
  staffEditor: { staffId: string | null } | null;
  toast: Toast | null;

  setTab(t: Tab): void;
  set(patch: Partial<Omit<UiState, 'setTab' | 'set' | 'showToast'>>): void;
  showToast(text: string, tone?: Toast['tone']): void;
}

export const useUi = create<UiState>()((set) => ({
  tab: 'labels',
  category: 'all',
  search: '',
  printSheet: null,
  labelDetailId: null,
  voiceOpen: false,
  briefOpen: false,
  staffPickerOpen: false,
  managerUnlocked: false,
  productEditor: null,
  staffEditor: null,
  toast: null,

  setTab(tab) {
    set({ tab });
  },
  set(patch) {
    set(patch);
  },
  showToast(text, tone = 'ok') {
    const id = Date.now();
    set({ toast: { id, text, tone } });
    setTimeout(() => set((s) => (s.toast?.id === id ? { toast: null } : s)), 2400);
  },
}));
