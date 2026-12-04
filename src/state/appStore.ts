import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { CATEGORIES } from '../data/categories';
import { DEMO_STAFF, DEMO_USAGE, demoHistory } from '../data/demo';
import { PACK_BY_ID } from '../data/packs';
import { canUseWorkspace } from '../domain/access';
import type { AuditEntry, Category, Department, KitchenSettings, LabelRecord, Product, Staff } from '../domain/types';
import type { StringKey } from '../i18n/strings';
import { dropDefrosted, migrateV1, type V1State } from './migrate';

export const DEFAULT_SETTINGS: KitchenSettings = {
  kitchenName: '',
  lang: 'en',
  labelSize: '40x30',
  showAllergens: true,
  useByRule: 'exact',
  timeZone: 'Europe/London',
};

export interface SetupChoice {
  kitchenName: string;
  lang: KitchenSettings['lang'];
  packs: string[];
  demo: boolean;
}

interface AppState {
  onboarded: boolean;
  demo: boolean;
  settings: KitchenSettings;
  /** Kitchen and Bar categories, in the order they show. Starts as the built-in set. */
  categories: Category[];
  products: Product[];
  staff: Staff[];
  /** Who is logged in on this phone. */
  activeStaffId: string | null;
  /** Kitchen or Bar: what this phone is showing. */
  workspace: Department;
  /** Kitchen or Bar is picked once, on this phone's first log-in; after that a manager changes it in Settings. */
  workspaceChosen: boolean;
  labels: LabelRecord[];
  usage: Record<string, number>;
  audit: AuditEntry[];
  packs: string[];

  finishSetup(c: SetupChoice): void;
  logIn(staffId: string, ws: Department): void;
  logOut(): void;
  /** Only managers move between Kitchen and Bar. */
  setWorkspace(ws: Department): void;
  /** First log-in on this phone: Kitchen or Bar, remembered from then on. */
  chooseWorkspace(ws: Department): void;
  updateSettings(patch: Partial<KitchenSettings>, log?: boolean): void;
  saveProduct(p: Product): void;
  deleteProduct(id: string): void;
  saveCategory(c: Category): void;
  /** Refused while products still use it, or if it's the workspace's last category. */
  deleteCategory(id: string): boolean;
  saveStaff(s: Staff): void;
  deleteStaff(id: string): void;
  addPack(id: string): void;
  addLabel(r: LabelRecord): void;
  patchLabel(id: string, patch: Partial<LabelRecord>): void;
  addReprint(id: string, entry: LabelRecord['reprints'][number]): void;
  /** Someone checked an expired label and dealt with it: it leaves the alert list. */
  resolveLabel(id: string, by: Staff): void;
  /** Undo: back on the alert list. */
  unresolveLabel(id: string): void;
  /** An opened pack was used up or binned: it leaves the open packs. */
  finishLabel(id: string, by: Staff): void;
  /** Undo: it's open again. */
  unfinishLabel(id: string): void;
  bumpUsage(productId: string): void;
  reset(): void;
}

const uid = () => Math.random().toString(36).slice(2, 10);

function entry(key: StringKey, vars: Record<string, string> = {}): AuditEntry {
  return { id: uid(), at: Date.now(), key, vars };
}

const initial = {
  onboarded: false,
  demo: false,
  settings: DEFAULT_SETTINGS,
  // Saved data from before categories were editable has none: the persist merge
  // keeps this default, so no migration is needed.
  categories: CATEGORIES,
  products: [] as Product[],
  staff: [] as Staff[],
  activeStaffId: null as string | null,
  workspace: 'kitchen' as Department,
  workspaceChosen: false,
  labels: [] as LabelRecord[],
  usage: {} as Record<string, number>,
  audit: [] as AuditEntry[],
  packs: [] as string[],
};

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      ...initial,

      finishSetup(c) {
        const products = c.packs.flatMap((id) => PACK_BY_ID[id]?.products ?? []);
        const settings = { ...DEFAULT_SETTINGS, kitchenName: c.kitchenName, lang: c.lang };
        set({
          onboarded: true,
          demo: c.demo,
          settings,
          categories: CATEGORIES,
          products,
          packs: c.packs,
          staff: DEMO_STAFF,
          activeStaffId: null,
          workspace: 'kitchen',
          workspaceChosen: false,
          labels: c.demo ? demoHistory(products, DEMO_STAFF, settings) : [],
          usage: c.demo ? DEMO_USAGE : {},
          audit: [],
        });
      },

      logIn(staffId, ws) {
        const who = get().staff.find((s) => s.id === staffId);
        if (!who || !canUseWorkspace(who.role, ws)) return;
        set({ activeStaffId: staffId, workspace: ws });
      },

      logOut() {
        set({ activeStaffId: null });
      },

      setWorkspace(ws) {
        // Logged out, it only changes the look of the login screens.
        const who = get().staff.find((s) => s.id === get().activeStaffId);
        if (!who || canUseWorkspace(who.role, ws)) set({ workspace: ws });
      },

      chooseWorkspace(ws) {
        set({ workspace: ws, workspaceChosen: true });
      },

      updateSettings(patch, log = false) {
        set((s) => ({
          settings: { ...s.settings, ...patch },
          audit: log ? [entry('audit.settings'), ...s.audit] : s.audit,
        }));
      },

      saveProduct(p) {
        set((s) => {
          const exists = s.products.some((x) => x.id === p.id);
          return {
            products: exists ? s.products.map((x) => (x.id === p.id ? p : x)) : [...s.products, p],
            audit: [entry(exists ? 'audit.changed' : 'audit.added', { name: p.name }), ...s.audit],
          };
        });
      },

      deleteProduct(id) {
        const p = get().products.find((x) => x.id === id);
        set((s) => ({
          products: s.products.filter((x) => x.id !== id),
          audit: p ? [entry('audit.removed', { name: p.name }), ...s.audit] : s.audit,
        }));
      },

      saveCategory(c) {
        set((s) => {
          const exists = s.categories.some((x) => x.id === c.id);
          return {
            categories: exists ? s.categories.map((x) => (x.id === c.id ? c : x)) : [...s.categories, c],
            audit: [entry(exists ? 'audit.catChanged' : 'audit.catAdded', { name: c.names.en }), ...s.audit],
          };
        });
      },

      deleteCategory(id) {
        const s = get();
        const c = s.categories.find((x) => x.id === id);
        if (!c || s.products.some((p) => p.categoryId === id)) return false;
        if (s.categories.filter((x) => x.department === c.department).length <= 1) return false;
        set({
          categories: s.categories.filter((x) => x.id !== id),
          audit: [entry('audit.catRemoved', { name: c.names.en }), ...s.audit],
        });
        return true;
      },

      saveStaff(st) {
        set((s) => {
          const exists = s.staff.some((x) => x.id === st.id);
          const otherManagers = s.staff.some((x) => x.id !== st.id && x.role === 'manager');
          if (!otherManagers && st.role !== 'manager' && s.staff.find((x) => x.id === st.id)?.role === 'manager') st = { ...st, role: 'manager' };
          return {
            staff: exists ? s.staff.map((x) => (x.id === st.id ? st : x)) : [...s.staff, st],
            audit: exists ? s.audit : [entry('audit.staffAdded', { name: st.name }), ...s.audit],
          };
        });
      },

      deleteStaff(id) {
        const st = get().staff.find((x) => x.id === id);
        // Never remove the last manager: nobody could open Manage again.
        if (st?.role === 'manager' && get().staff.filter((x) => x.role === 'manager').length <= 1) return;
        set((s) => ({
          staff: s.staff.filter((x) => x.id !== id),
          activeStaffId: s.activeStaffId === id ? null : s.activeStaffId,
          audit: st ? [entry('audit.staffRemoved', { name: st.name }), ...s.audit] : s.audit,
        }));
      },

      addPack(id) {
        const pack = PACK_BY_ID[id];
        if (!pack || get().packs.includes(id)) return;
        set((s) => {
          const have = new Set(s.products.map((p) => p.id));
          return {
            packs: [...s.packs, id],
            products: [...s.products, ...pack.products.filter((p) => !have.has(p.id))],
            audit: [entry('audit.pack', { name: pack.names.en }), ...s.audit],
          };
        });
      },

      addLabel(r) {
        set((s) => ({ labels: [r, ...s.labels].slice(0, 500) }));
      },

      patchLabel(id, patch) {
        set((s) => ({ labels: s.labels.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
      },

      addReprint(id, e) {
        set((s) => ({ labels: s.labels.map((l) => (l.id === id ? { ...l, reprints: [...l.reprints, e] } : l)) }));
      },

      resolveLabel(id, by) {
        const l = get().labels.find((x) => x.id === id);
        if (!l || l.resolved) return;
        set((s) => ({
          labels: s.labels.map((x) => (x.id === id ? { ...x, resolved: { at: Date.now(), staffId: by.id, staffInitials: by.initials } } : x)),
          audit: [entry('audit.resolved', { name: l.productName, id: l.id, who: by.name }), ...s.audit],
        }));
      },

      unresolveLabel(id) {
        const l = get().labels.find((x) => x.id === id);
        if (!l?.resolved) return;
        set((s) => ({
          labels: s.labels.map((x) => {
            if (x.id !== id) return x;
            const back = { ...x };
            delete back.resolved;
            return back;
          }),
          audit: [entry('audit.unresolved', { name: l.productName, id: l.id }), ...s.audit],
        }));
      },

      finishLabel(id, by) {
        const l = get().labels.find((x) => x.id === id);
        if (!l || l.finished) return;
        set((s) => ({
          labels: s.labels.map((x) => (x.id === id ? { ...x, finished: { at: Date.now(), staffId: by.id, staffInitials: by.initials } } : x)),
          audit: [entry('audit.finished', { name: l.productName, id: l.id, who: by.name }), ...s.audit],
        }));
      },

      unfinishLabel(id) {
        const l = get().labels.find((x) => x.id === id);
        if (!l?.finished) return;
        set((s) => ({
          labels: s.labels.map((x) => {
            if (x.id !== id) return x;
            const back = { ...x };
            delete back.finished;
            return back;
          }),
          audit: [entry('audit.unfinished', { name: l.productName, id: l.id }), ...s.audit],
        }));
      },

      bumpUsage(productId) {
        set((s) => ({ usage: { ...s.usage, [productId]: (s.usage[productId] ?? 0) + 1 } }));
      },

      reset() {
        set({ ...initial });
      },
    }),
    {
      name: 'milo-demo',
      version: 3,
      storage: createJSONStorage(() => localStorage),
      migrate: (persisted, version) => {
        const v2 = (version < 2 ? migrateV1(persisted as V1State) : persisted) as AppState;
        return version < 3 ? dropDefrosted(v2) : v2;
      },
    },
  ),
);

export function activeStaff(s: Pick<AppState, 'staff' | 'activeStaffId'>): Staff | undefined {
  return s.staff.find((x) => x.id === s.activeStaffId);
}
