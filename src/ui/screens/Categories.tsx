import { Lock } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { CATEGORY_COLORS } from '../../data/categories';
import { CATEGORY_EMOJIS } from '../../data/emojis';
import { isManager, managerForPin } from '../../domain/access';
import { labelName } from '../../domain/labels';
import type { Category, Lang, LabelRecord } from '../../domain/types';
import { fold } from '../../domain/voice';
import { translate } from '../../i18n/strings';
import { activeStaff, useApp } from '../../state/appStore';
import { useUi, type CategoryEditorState } from '../../state/uiStore';
import { PinPad } from '../components/PinPad';
import { CloseButton, Sheet } from '../components/primitives';
import { useSticky, useT, useWorkspace } from '../hooks';

/* ---------- Manager-only steps ---------- */

/**
 * Runs `then` straight away for a manager (or once Manage is unlocked);
 * anyone else is asked for a manager's PIN first.
 */
export function requireManager(then: () => void) {
  if (isManager(activeStaff(useApp.getState())) || useUi.getState().managerUnlocked) then();
  else useUi.getState().set({ managerGate: { then } });
}

export function ManagerGate() {
  const gate = useUi((s) => s.managerGate);
  const sticky = useSticky(gate);
  const close = () => useUi.getState().set({ managerGate: null });
  return (
    <Sheet open={!!gate} onClose={close} label="Manager PIN">
      {sticky && <ManagerGateBody then={sticky.then} onClose={close} />}
    </Sheet>
  );
}

function ManagerGateBody({ then, onClose }: { then: () => void; onClose: () => void }) {
  const { t } = useT();
  const staff = useApp((s) => s.staff);
  const demoPin = staff.find((s) => s.role === 'manager')?.pin ?? '';
  const enter = (pin: string) => {
    if (!managerForPin(staff, pin)) return false;
    useUi.getState().set({ managerUnlocked: true, managerGate: null });
    then();
    return true;
  };
  return (
    <>
      <div className="sheet-head">
        <div className="title" />
        <CloseButton onClick={onClose} label={t('common.close')} />
      </div>
      <div className="sheet-body">
        <div className="pin" style={{ paddingTop: 0 }}>
          <span className="lock">
            <Lock size={28} />
          </span>
          <h2 className="h2" style={{ marginTop: 16 }}>
            {t('gate.title')}
          </h2>
          <p>{t('gate.body')}</p>
          <PinPad onEnter={enter} hint={t('kitchen.demoPin', { pin: demoPin })} wrongText={t('kitchen.wrongPin')} />
        </div>
      </div>
    </>
  );
}

/* ---------- Expired labels: checked off ---------- */

/** Marks an expired label as checked by whoever is logged in, with an Undo on the toast. */
export function checkOff(label: LabelRecord, lang: Lang) {
  const me = activeStaff(useApp.getState());
  if (!me) return;
  useApp.getState().resolveLabel(label.id, me);
  useUi.getState().showToast(translate(lang, 'resolve.done', { name: labelName(label, lang) }), 'ok', {
    label: translate(lang, 'common.undo'),
    run: () => useApp.getState().unresolveLabel(label.id),
  });
}

/* ---------- Category editor ---------- */

export function CategoryEditor() {
  const ed = useUi((s) => s.categoryEditor);
  const sticky = useSticky(ed);
  const close = () => useUi.getState().set({ categoryEditor: null });
  return (
    <Sheet open={!!ed} onClose={close} full label="Category">
      {sticky && <CategoryEditorBody key={sticky.categoryId ?? 'new'} ed={sticky} onClose={close} />}
    </Sheet>
  );
}

function CategoryEditorBody({ ed, onClose }: { ed: CategoryEditorState; onClose: () => void }) {
  const { t, tp, lang } = useT();
  const ws = useWorkspace();
  const existing = useApp((s) => s.categories.find((c) => c.id === ed.categoryId));
  const department = existing?.department ?? ws;
  const siblings = useApp((s) => s.categories).filter((c) => c.department === department && c.id !== existing?.id);
  const inUse = useApp((s) => (existing ? s.products.filter((p) => p.categoryId === existing.id).length : 0));
  const taken = useApp((s) => s.categories.length);

  const [name, setName] = useState(existing?.names.en ?? '');
  const [trName, setTrName] = useState(existing && existing.names.tr !== existing.names.en ? existing.names.tr : '');
  const [emoji, setEmoji] = useState(existing?.emoji ?? '🥡');
  const [emojis] = useState(() => (CATEGORY_EMOJIS.includes(emoji) ? CATEGORY_EMOJIS : [emoji, ...CATEGORY_EMOJIS]));
  const [color, setColor] = useState(existing?.color ?? CATEGORY_COLORS[taken % CATEGORY_COLORS.length]);
  const [tried, setTried] = useState(false);

  const en = name.trim();
  const tr = trName.trim();
  const clash = siblings.find((c) => [c.names.en, c.names.tr].some((n) => [en, tr].some((m) => m && fold(n, lang) === fold(m, lang))));
  const error = !en ? t('catEditor.errName') : clash ? t('catEditor.errDuplicate', { name: clash.names[lang] }) : null;
  const lastOne = !!existing && siblings.length === 0;

  const save = () => {
    setTried(true);
    if (error) return;
    const c: Category = {
      id: existing?.id ?? `c-${Date.now().toString(36)}`,
      department,
      emoji,
      color,
      names: { en, tr: tr || en },
    };
    useApp.getState().saveCategory(c);
    useUi.getState().showToast(`${emoji} ${c.names[lang]}`, 'ok');
    ed.onSaved?.(c.id);
    onClose();
  };

  const remove = () => {
    if (!existing || inUse || lastOne) return;
    if (!window.confirm(t('catEditor.deleteConfirm', { name: existing.names[lang] }))) return;
    if (!useApp.getState().deleteCategory(existing.id)) return;
    if (useUi.getState().category === existing.id) useUi.getState().set({ category: null });
    onClose();
  };

  const shown = (lang === 'tr' && tr) || en || t('catEditor.namePlaceholder');

  return (
    <>
      <div className="sheet-head">
        <div className="title">
          <h2 className="h2">{existing ? t('catEditor.edit') : t('catEditor.new')}</h2>
          <div className="faint" style={{ fontSize: 13, fontWeight: 650 }}>
            {t(`ws.${department}`)}
          </div>
        </div>
        <CloseButton onClick={onClose} label={t('common.close')} />
      </div>
      <div className="sheet-body">
        <div className="cat-preview-wrap" aria-hidden>
          <div className={`cat-tile cat-preview${en ? '' : ' blank'}`} style={{ '--c': color } as CSSProperties}>
            <span className="cat-e">{emoji}</span>
            <span className="cat-n">{shown}</span>
            <span className="cat-c">{inUse}</span>
          </div>
        </div>

        <div className="field">
          <label htmlFor="c-name">{t('catEditor.name')}</label>
          <input
            id="c-name"
            className="input"
            value={name}
            placeholder={t('catEditor.namePlaceholder')}
            onChange={(e) => setName(e.target.value)}
            autoComplete="off"
            style={{ borderColor: tried && error ? 'var(--red)' : undefined }}
          />
        </div>
        <div className="field">
          <label htmlFor="c-tr">{t('catEditor.trName')}</label>
          <input id="c-tr" className="input" value={trName} onChange={(e) => setTrName(e.target.value)} autoComplete="off" lang="tr" />
          <div className="hint" style={{ marginTop: 6 }}>
            {t('catEditor.trNameHint')}
          </div>
        </div>

        <div className="field">
          <span className="lbl">{t('editor.icon')}</span>
          <div className="emoji-grid">
            {emojis.map((e) => (
              <button key={e} className={emoji === e ? 'active' : ''} onClick={() => setEmoji(e)}>
                {e}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="lbl">{t('catEditor.color')}</span>
          <div className="swatches">
            {CATEGORY_COLORS.map((c) => (
              <button
                key={c}
                className={`swatch${c === color ? ' active' : ''}`}
                style={{ '--c': c } as CSSProperties}
                onClick={() => setColor(c)}
                aria-label={c}
                aria-pressed={c === color}
              />
            ))}
          </div>
        </div>

        {existing && (inUse > 0 || lastOne) && (
          <div className="hint" style={{ marginTop: 18 }}>
            {lastOne ? t('catEditor.lastOne') : tp('catEditor.inUse', inUse)}
          </div>
        )}
      </div>
      <div className="sheet-footer">
        {tried && error && <div className="form-error">{error}</div>}
        <div style={{ display: 'flex', gap: 8 }}>
          {existing && !inUse && !lastOne && (
            <button className="btn btn-danger" onClick={remove}>
              {t('common.delete')}
            </button>
          )}
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={save}>
            {t('common.save')}
          </button>
        </div>
      </div>
    </>
  );
}
