import type { Department, Role, Staff } from './types';

/**
 * Who can work where. Access belongs to the person's account, so any phone
 * shows a cook the kitchen and a bartender the bar; managers get both.
 */
export function canUseWorkspace(role: Role, ws: Department): boolean {
  return role === 'manager' || role === ws;
}

export function workspacesFor(role: Role): Department[] {
  return role === 'manager' ? ['kitchen', 'bar'] : [role];
}

export function staffFor(staff: Staff[], ws: Department): Staff[] {
  return staff.filter((s) => canUseWorkspace(s.role, ws));
}

export function isManager(s: Pick<Staff, 'role'> | undefined | null): boolean {
  return s?.role === 'manager';
}

export function checkPin(s: Pick<Staff, 'pin'>, entry: string): boolean {
  return /^\d{4}$/.test(entry) && s.pin === entry;
}

/** Any manager's PIN opens the manager area on a shared phone. */
export function managerForPin(staff: Staff[], entry: string): Staff | undefined {
  return staff.find((s) => s.role === 'manager' && checkPin(s, entry));
}
