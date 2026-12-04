import { create } from 'zustand';
import type { CategoryId, StorageKind } from '../domain/types';

/** Home and History sit in the bottom bar; Settings opens from the gear in the top bar. */
export type Tab = 'home' | 'history' | 'settings';

/** A page inside Settings; null is its menu. */
export type ManagePage = 'printer' | 'venue' | 'labels' | 'products' | 'categories' | 'menus' | 'team' | 'log' | 'about';

/** The colour tiles on History filter its list. */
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
  tone: 'ok' | 'warn' | 'info' | 'busy';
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
  /** Goes up on every tap of Home, so Home starts again from its top. */
  homeTick: number;
  /** null: the category tiles; otherwise that category's products. */
  category: CategoryId | 'all' | null;
  search: string;
  todayFilter: TodayFilter;
  printSheet: PrintSheetState | null;
  labelDetailId: string | null;
  voiceOpen: boolean;
  /** The morning brief, opened from its card at the bottom of History. */
  briefOpen: boolean;
  managerUnlocked: boolean;
  managePage: ManagePage | null;
  /** categoryId pre-selects a category for a new product. */
  productEditor: { productId: string | null; categoryId?: string } | null;
  staffEditor: { staffId: string | null } | null;
  categoryEditor: CategoryEditorState | null;
  /** Asking for a manager PIN before a manager-only step; `then` runs once it's right. */
  managerGate: { then: () => void } | null;
  /** Parked: in-app Help & support (support is WhatsApp only for now). */
  support: SupportState | null;
  /** The open packs list, optionally for one category. */
  openPacks: { categoryId?: string } | null;
  toast: Toast | null;

  setTab(t: Tab): void;
  /** Home, from anywhere: every sheet closes and the category tiles show, from the top. */
  goHome(): void;
  /** Settings → Printer, from the printer dot or a print that needs a hand. */
  openPrinter(): void;
  set(patch: Partial<Omit<UiState, 'setTab' | 'goHome' | 'openPrinter' | 'set' | 'showToast' | 'resetForSession'>>): void;
  showToast(text: string, tone?: Toast['tone'], action?: ToastAction): void;
  /** Back to a clean home screen, after a log-in. */
  resetForSession(): void;
}

/** Every sheet and overlay closed. */
const CLOSED = {
  printSheet: null,
  labelDetailId: null,
  voiceOpen: false,
  briefOpen: false,
  productEditor: null,
  staffEditor: null,
  categoryEditor: null,
  managerGate: null,
  support: null,
  openPacks: null,
} as const;

export const useUi = create<UiState>()((set) => ({
  tab: 'home',
  homeTick: 0,
  category: null,
  search: '',
  todayFilter: 'all',
  ...CLOSED,
  managerUnlocked: false,
  managePage: null,
  toast: null,

  setTab(tab) {
    if (tab === 'home') return useUi.getState().goHome();
    // The gear always opens the Settings menu.
    set(tab === 'settings' ? { tab, managePage: null } : { tab });
  },
  goHome() {
    set((s) => ({ ...CLOSED, tab: 'home', category: null, search: '', homeTick: s.homeTick + 1 }));
  },
  openPrinter() {
    set({ ...CLOSED, tab: 'settings', managePage: 'printer' });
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
    set((s) => ({
      ...CLOSED,
      tab: 'home',
      homeTick: s.homeTick + 1,
      category: null,
      search: '',
      todayFilter: 'all',
      managerUnlocked: false,
      managePage: null,
    }));
  },
}));
