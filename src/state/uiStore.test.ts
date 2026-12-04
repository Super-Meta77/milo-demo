import { beforeEach, describe, expect, it } from 'vitest';
import { useUi } from './uiStore';

describe('Home, History and Settings', () => {
  beforeEach(() => useUi.getState().resetForSession());

  it('Home closes every sheet and goes back to the category tiles', () => {
    useUi.getState().set({ category: 'sauces', search: 'chick', printSheet: { productId: 'p1' }, voiceOpen: true, labelDetailId: 'A1' });
    const tick = useUi.getState().homeTick;
    useUi.getState().setTab('home');
    expect(useUi.getState()).toMatchObject({ tab: 'home', category: null, search: '', printSheet: null, voiceOpen: false, labelDetailId: null });
    expect(useUi.getState().homeTick).toBe(tick + 1);
  });

  it('the gear always opens the Settings menu', () => {
    useUi.getState().setTab('settings');
    useUi.getState().set({ managePage: 'team' });
    useUi.getState().setTab('history');
    useUi.getState().setTab('settings');
    expect(useUi.getState()).toMatchObject({ tab: 'settings', managePage: null });
  });

  it('the printer dot opens Settings → Printer and closes the print sheet', () => {
    useUi.getState().set({ printSheet: { productId: 'p1' } });
    useUi.getState().openPrinter();
    expect(useUi.getState()).toMatchObject({ tab: 'settings', managePage: 'printer', printSheet: null });
  });

  it('starts every session on Home, locked', () => {
    useUi.getState().set({ tab: 'settings', managePage: 'log', managerUnlocked: true });
    useUi.getState().resetForSession();
    expect(useUi.getState()).toMatchObject({ tab: 'home', managePage: null, managerUnlocked: false });
  });
});
