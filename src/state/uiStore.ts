import { create } from 'zustand';
import type { CategoryId, StorageKind } from '../domain/types';

export type Tab = 'labels' | 'today' | 'printer' | 'manage';

export type TodayFilter = 'all' | 'expired' | 'today' | 'tomorrow' | 'printed';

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
  /** null: the category tiles; otherwise that category's products. */
  category: CategoryId | 'all' | null;
  search: string;
  todayFilter: TodayFilter;
  printSheet: PrintSheetState | null;
  labelDetailId: string | null;
  voiceOpen: boolean;
  briefOpen: boolean;
  accountOpen: boolean;
  managerUnlocked: boolean;
  productEditor: { productId: string | null } | null;
  staffEditor: { staffId: string | null } | null;
  toast: Toast | null;

  setTab(t: Tab): void;
  set(patch: Partial<Omit<UiState, 'setTab' | 'set' | 'showToast' | 'resetForSession'>>): void;
  showToast(text: string, tone?: Toast['tone']): void;
  /** Back to a clean home screen, after a log-in or a Kitchen⇄Bar switch. */
  resetForSession(): void;
}

export const useUi = create<UiState>()((set) => ({
  tab: 'labels',
  category: null,
  search: '',
  todayFilter: 'all',
  printSheet: null,
  labelDetailId: null,
  voiceOpen: false,
  briefOpen: false,
  accountOpen: false,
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
  resetForSession() {
    set({
      tab: 'labels',
      category: null,
      search: '',
      todayFilter: 'all',
      printSheet: null,
      labelDetailId: null,
      voiceOpen: false,
      briefOpen: false,
      accountOpen: false,
      managerUnlocked: false,
      productEditor: null,
      staffEditor: null,
    });
  },
}));
