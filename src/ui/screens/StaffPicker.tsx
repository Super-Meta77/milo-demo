import { ChefHat, Headset, LogOut, Martini } from 'lucide-react';
import { workspacesFor } from '../../domain/access';
import type { Department } from '../../domain/types';
import { activeStaff, useApp } from '../../state/appStore';
import { useUi } from '../../state/uiStore';
import { openSupport } from '../../support/chat';
import { Avatar, CloseButton, Sheet } from '../components/primitives';
import { useT, useWorkspace } from '../hooks';

/** Switch a manager between Kitchen and Bar, without logging out. */
export function switchWorkspace(ws: Department, t: (k: 'ws.switched', v: Record<string, string>) => string, name: string) {
  if (useApp.getState().workspace === ws) return;
  useUi.getState().resetForSession();
  useApp.getState().setWorkspace(ws);
  useUi.getState().showToast(t('ws.switched', { ws: name }), 'info');
}

/** Tap your avatar: who you are, where you can work, and log out. */
export function AccountSheet() {
  const { t } = useT();
  const open = useUi((s) => s.accountOpen);
  const me = useApp(activeStaff);
  const ws = useWorkspace();
  const close = () => useUi.getState().set({ accountOpen: false });
  const logOut = () => {
    useUi.getState().resetForSession();
    useApp.getState().logOut();
  };

  return (
    <Sheet open={open && !!me} onClose={close} label={t('account.title')}>
      {me && (
        <div className="sheet-body" style={{ paddingTop: 10 }}>
          <div className="account-head">
            <Avatar initials={me.initials} color={me.color} photo={me.photo} size="xl" />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="h2">{me.name}</div>
              <div className="faint" style={{ fontWeight: 650, fontSize: 14, marginTop: 2 }}>
                {t(`role.${me.role}`)} · {me.initials}
              </div>
            </div>
            <span style={{ alignSelf: 'flex-start' }}>
              <CloseButton onClick={close} label={t('common.close')} />
            </span>
          </div>

          <div className="field">
            <span className="lbl">{t('account.workspace')}</span>
            <div className="ws-choice">
              {workspacesFor(me.role).map((w) => (
                <button
                  key={w}
                  className={`ws-pill ${w}${w === ws ? ' active' : ''}`}
                  onClick={() => {
                    switchWorkspace(w, t, t(`ws.${w}`));
                    close();
                  }}
                  aria-pressed={w === ws}
                >
                  {w === 'bar' ? <Martini size={18} /> : <ChefHat size={18} />}
                  {t(`ws.${w}`)}
                </button>
              ))}
            </div>
            <div className="hint" style={{ marginTop: 10 }}>
              {t('account.accessNote')}
            </div>
          </div>

          <button className="btn btn-secondary btn-block" style={{ marginTop: 18 }} onClick={() => openSupport('hub')}>
            <Headset size={18} />
            {t('support.title')}
          </button>
          <button className="btn btn-secondary btn-block" style={{ margin: '10px 0 6px' }} onClick={logOut}>
            <LogOut size={18} />
            {t('account.switchUser')}
          </button>
        </div>
      )}
    </Sheet>
  );
}
