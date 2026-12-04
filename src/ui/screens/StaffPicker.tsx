import type { Department } from '../../domain/types';
import { useApp } from '../../state/appStore';
import { useUi } from '../../state/uiStore';

/**
 * Switch this phone between Kitchen and Bar (managers only), without logging
 * out. Milo remembers the choice on this phone.
 */
export function switchWorkspace(ws: Department, t: (k: 'ws.switched', v: Record<string, string>) => string, name: string) {
  if (useApp.getState().workspace === ws) return;
  // What was open belonged to the other workspace.
  useUi.getState().set({ category: null, search: '', printSheet: null, labelDetailId: null, openPacks: null });
  useApp.getState().setWorkspace(ws);
  useUi.getState().showToast(t('ws.switched', { ws: name }), 'info');
}
