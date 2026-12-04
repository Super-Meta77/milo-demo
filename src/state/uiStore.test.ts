import { beforeEach, describe, expect, it } from 'vitest';
import { useUi } from './uiStore';

describe('Manage pages and the tab bar', () => {
  beforeEach(() => useUi.getState().resetForSession());

  it('keeps the open page when you leave Manage and come back', () => {
    useUi.getState().setTab('manage');
    useUi.getState().set({ managePage: 'products' });
    useUi.getState().setTab('labels');
    useUi.getState().setTab('manage');
    expect(useUi.getState().managePage).toBe('products');
  });

  it('goes back to the menu when you tap Manage while on it', () => {
    useUi.getState().setTab('manage');
    useUi.getState().set({ managePage: 'team' });
    useUi.getState().setTab('manage');
    expect(useUi.getState()).toMatchObject({ tab: 'manage', managePage: null });
  });

  it('starts every session on the menu', () => {
    useUi.getState().set({ tab: 'manage', managePage: 'log' });
    useUi.getState().resetForSession();
    expect(useUi.getState().managePage).toBeNull();
  });
});
