import { create } from 'zustand';
import type { CategoryId, StorageKind } from '../domain/types';

export type Tab = 'labels' | 'today' | 'printer' | 'manage';

/** A page inside Manage; null is its menu. */
export type ManagePage = 'venue' | 'labels' | 'products' | 'categories' | 'menus' | 'team' | 'log' | 'about';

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
  /** One button on the toast, e.g. Undo. */
  action?: ToastAction;
}

export interface ToastAction {
  label: string;
  run: () => void;
}

export interface SupportState {
  /** hub: the three ways to get help; ai: Ask Milo; team: chat with the Milo team. */
  view: 'hub' | 'ai' | 'team';
  /** A question to ask Milo as soon as the AI chat opens. */
  ask?: string;
  /** Text to start the team chat message with. */
  draft?: string;
}

export interface CategoryEditorState {
  /** null: a new category. */
  categoryId: string | null;
  /** Called with the saved category's id (the product editor selects it). */
  onSaved?: (id: string) => void;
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
  managePage: ManagePage | null;
  /** categoryId pre-selects a category for a new product. */
  productEditor: { productId: string | null; categoryId?: string } | null;
  staffEditor: { staffId: string | null } | null;
  categoryEditor: CategoryEditorState | null;
  /** Asking for a manager PIN before a manager-only step; `then` runs once it's right. */
  managerGate: { then: () => void } | null;
  /** Help & support, open on one of its views. */
  support: SupportState | null;
  /** The open packs list, optionally for one category. */
  openPacks: { categoryId?: string } | null;
  toast: Toast | null;

  setTab(t: Tab): void;
  set(patch: Partial<Omit<UiState, 'setTab' | 'set' | 'showToast' | 'resetForSession'>>): void;
  showToast(text: string, tone?: Toast['tone'], action?: ToastAction): void;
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
  managePage: null,
  productEditor: null,
  staffEditor: null,
  categoryEditor: null,
  managerGate: null,
  support: null,
  openPacks: null,
  toast: null,

  setTab(tab) {
    // Tapping Manage while on it goes back to its menu.
    set((s) => (s.tab === tab && tab === 'manage' ? { managePage: null } : { tab }));
  },
  set(patch) {
    set(patch);
  },
  showToast(text, tone = 'ok', action) {
    const id = Date.now();
    set({ toast: { id, text, tone, action } });
    // Longer when there's something to tap.
    setTimeout(() => set((s) => (s.toast?.id === id ? { toast: null } : s)), action ? 5000 : 2400);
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
      managePage: null,
      productEditor: null,
      staffEditor: null,
      categoryEditor: null,
      managerGate: null,
      support: null,
      openPacks: null,
    });
  },
}));
