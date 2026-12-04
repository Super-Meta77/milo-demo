import { Check, Lock, Plus, X } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { initialsFor, STAFF_COLORS } from '../../data/demo';
import { isDryStore } from '../../data/categories';
import { EMOJIS } from '../../data/emojis';
import { isManager, managerForPin } from '../../domain/access';
import { ALLERGEN_EMOJI, ALLERGENS, allergenName } from '../../domain/allergens';
import { productName } from '../../domain/labels';
import { convertShelfLife, DURATION_UNITS, STORAGE_ORDER, UNIT_MAX, type KeptIn } from '../../domain/shelfLife';
import type { AllergenId, AllergenState, CategoryId, DateKind, OpenedKeep, Product, Role, ShelfLife, Staff, StorageKind } from '../../domain/types';
import { activeStaff, useApp } from '../../state/appStore';
import { useUi } from '../../state/uiStore';
import { PhotoField, StorageIcon } from '../components/bits';
import { PinPad } from '../components/PinPad';
import { Avatar, CloseButton, Segmented, Sheet, Stepper, Switch, Thumb } from '../components/primitives';
import { useCategory, useSticky, useT, useWorkspace, useWsCategories } from '../hooks';
import { Manage } from './Manage';

export function Kitchen() {
  const unlocked = useUi((s) => s.managerUnlocked);
  const me = useApp(activeStaff);
  // A manager is already signed in with their own PIN.
  return unlocked || isManager(me) ? <Manage /> : <ManagerLock />;
}

/* ---------- Manager lock ---------- */

function ManagerLock() {
  const { t } = useT();
  const staff = useApp((s) => s.staff);
  const demoPin = staff.find((s) => s.role === 'manager')?.pin ?? '';
  const enter = (pin: string) => {
    if (!managerForPin(staff, pin)) return false;
    useUi.getState().set({ managerUnlocked: true });
    return true;
  };
  return (
    <div className="screen">
      <div className="page-head">
        <h1 className="h1">{t('kitchen.title')}</h1>
      </div>
      <div className="pin">
        <span className="lock">
          <Lock size={28} />
        </span>
        <h2 className="h2" style={{ marginTop: 16 }}>
          {t('kitchen.locked')}
        </h2>
        <p>{t('kitchen.enterPin')}</p>
        <PinPad onEnter={enter} hint={t('kitchen.demoPin', { pin: demoPin })} wrongText={t('kitchen.wrongPin')} />
      </div>
    </div>
  );
}

/* ---------- Product editor ---------- */

interface Draft {
  name: string;
  trName: string;
  categoryId: CategoryId;
  emoji: string;
  photo?: string;
  shelfLife: Partial<Record<StorageKind, ShelfLife>>;
  defaultStorage: StorageKind;
  dateKind: DateKind;
  openedKeep: OpenedKeep;
  allergens: Partial<Record<AllergenId, AllergenState>>;
  aliases: string[];
}

const DEFAULT_SHELF: Record<KeptIn, ShelfLife> = {
  chilled: { amount: 2, unit: 'days' },
  frozen: { amount: 29, unit: 'days' },
  opened: { amount: 3, unit: 'months' },
};

const NEW_PRODUCT: Draft = {
  name: '',
  trName: '',
  categoryId: '',
  emoji: '🥗',
  shelfLife: { chilled: DEFAULT_SHELF.chilled },
  defaultStorage: 'chilled',
  dateKind: 'useBy',
  openedKeep: 'chilled',
  allergens: {},
  aliases: [],
};

/** A new Dry Store product: a pack with a shelf life once opened, kept ambient, best before. */
const DRY_STORE: Pick<Draft, 'shelfLife' | 'defaultStorage' | 'dateKind' | 'openedKeep'> = {
  shelfLife: { opened: DEFAULT_SHELF.opened },
  defaultStorage: 'opened',
  dateKind: 'bestBefore',
  openedKeep: 'ambient',
};

export function ProductEditor() {
  const ed = useUi((s) => s.productEditor);
  const sticky = useSticky(ed);
  const close = () => useUi.getState().set({ productEditor: null });
  return (
    <Sheet open={!!ed} onClose={close} full label="Product">
      {sticky && (
        <ProductEditorBody key={sticky.productId ?? `new-${sticky.categoryId ?? ''}`} productId={sticky.productId} categoryId={sticky.categoryId} onClose={close} />
      )}
    </Sheet>
  );
}

function ProductEditorBody({ productId, categoryId, onClose }: { productId: string | null; categoryId?: string; onClose: () => void }) {
  const { t, lang } = useT();
  const ws = useWorkspace();
  const existing = useApp((s) => s.products.find((p) => p.id === productId));
  const department = existing?.department ?? ws;
  const cats = useWsCategories(department);
  const [d, setD] = useState<Draft>(() =>
    existing
      ? {
          name: existing.names?.en ?? existing.name,
          trName: existing.names?.tr ?? '',
          categoryId: existing.categoryId,
          emoji: existing.emoji,
          photo: existing.photo,
          shelfLife: { ...existing.shelfLife },
          defaultStorage: existing.defaultStorage,
          dateKind: existing.dateKind ?? 'useBy',
          openedKeep: existing.openedKeep ?? 'chilled',
          allergens: { ...existing.allergens },
          aliases: [...existing.aliases],
        }
      : isDryStore(categoryId)
        ? { ...NEW_PRODUCT, ...DRY_STORE, categoryId: categoryId!, emoji: '🫙' }
        : { ...NEW_PRODUCT, categoryId: categoryId ?? cats[0]?.id ?? '', emoji: department === 'bar' ? '🍸' : '🥗' },
  );
  const [nick, setNick] = useState('');
  const [tried, setTried] = useState(false);
  const patch = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  // A new product put in the Dry Store before its storage was touched starts as a Dry Store pack.
  const pickCategory = (id: string) =>
    patch(!existing && isDryStore(id) && d.shelfLife === NEW_PRODUCT.shelfLife ? { categoryId: id, ...DRY_STORE } : { categoryId: id });

  const unanswered = ALLERGENS.filter((a) => !d.allergens[a]).length;
  const storages = STORAGE_ORDER.filter((k) => d.shelfLife[k]);
  const error = !d.name.trim()
    ? t('editor.errName')
    : !storages.length
      ? t('editor.errStorage')
      : unanswered
        ? t('editor.errAllergens', { n: unanswered })
        : null;

  const setShelf = (k: StorageKind, s: ShelfLife | undefined) => {
    const shelfLife = { ...d.shelfLife };
    if (s) shelfLife[k] = s;
    else delete shelfLife[k];
    const on = STORAGE_ORDER.filter((x) => shelfLife[x]);
    // Dry Store just switched on: ambient until someone says it needs chilling once opened.
    const openedKeep = k === 'opened' && s && !d.shelfLife.opened ? 'ambient' : d.openedKeep;
    patch({ shelfLife, openedKeep, defaultStorage: shelfLife[d.defaultStorage] ? d.defaultStorage : (on[0] ?? 'chilled') });
  };

  const addNick = () => {
    const v = nick.trim();
    if (v && !d.aliases.includes(v)) patch({ aliases: [...d.aliases, v] });
    setNick('');
  };

  const save = () => {
    setTried(true);
    if (error) return;
    const name = d.name.trim();
    const tr = d.trName.trim();
    const product: Product = {
      ...(existing ?? { id: `p-${Date.now().toString(36)}` }),
      department,
      name,
      names: { en: name, ...(tr ? { tr } : {}) },
      categoryId: d.categoryId,
      emoji: d.emoji,
      photo: d.photo,
      shelfLife: d.shelfLife,
      defaultStorage: d.defaultStorage,
      dateKind: d.dateKind,
      openedKeep: d.shelfLife.opened ? d.openedKeep : undefined,
      allergens: d.allergens,
      aliases: d.aliases,
    };
    useApp.getState().saveProduct(product);
    useUi.getState().showToast(`${d.emoji} ${productName(product, lang)}`, 'ok');
    onClose();
  };

  const remove = () => {
    if (!existing || !window.confirm(t('editor.deleteConfirm', { name: productName(existing, lang) }))) return;
    useApp.getState().deleteProduct(existing.id);
    onClose();
  };

  const color = useCategory(d.categoryId)?.color;
  const newCategory = () => useUi.getState().set({ categoryEditor: { categoryId: null, onSaved: (id) => patch({ categoryId: id }) } });

  return (
    <>
      <div className="sheet-head">
        <div className="title">
          <h2 className="h2">{existing ? t('editor.edit') : t('editor.new')}</h2>
        </div>
        <CloseButton onClick={onClose} label={t('common.close')} />
      </div>
      <div className="sheet-body">
        <div className="field" style={{ marginTop: 4 }}>
          <span className="lbl">{t('editor.photo')}</span>
          <PhotoField
            photo={d.photo}
            onChange={(photo) => patch({ photo })}
            hint={t('editor.photoHint')}
            preview={<Thumb className="ps-emoji" emoji={d.emoji} photo={d.photo} color={color} style={{ width: 64, height: 64, fontSize: 34 }} />}
          />
        </div>

        <div className="field">
          <label htmlFor="p-name">{t('editor.labelName')}</label>
          <input
            id="p-name"
            className="input"
            value={d.name}
            placeholder={t('editor.namePlaceholder')}
            onChange={(e) => patch({ name: e.target.value })}
            autoComplete="off"
          />
        </div>
        <div className="field">
          <label htmlFor="p-tr">{t('editor.trName')}</label>
          <input id="p-tr" className="input" value={d.trName} onChange={(e) => patch({ trName: e.target.value })} autoComplete="off" lang="tr" />
          <div className="hint" style={{ marginTop: 6 }}>
            {t('editor.trNameHint')}
          </div>
        </div>

        <div className="field">
          <span className="lbl">{t('editor.category')}</span>
          <div className="chips" style={{ padding: 0, flexWrap: 'wrap' }}>
            {cats.map((c) => (
              <button key={c.id} className={`chip${d.categoryId === c.id ? ' active' : ''}`} onClick={() => pickCategory(c.id)}>
                <span className="e">{c.emoji}</span>
                {c.names[lang]}
              </button>
            ))}
            <button className="chip chip-add" onClick={newCategory}>
              <Plus size={15} strokeWidth={2.6} />
              {t('editor.newCategory')}
            </button>
          </div>
        </div>

        <div className="field">
          <span className="lbl">{t('editor.icon')}</span>
          <div className="emoji-grid">
            {EMOJIS.map((e) => (
              <button key={e} className={d.emoji === e ? 'active' : ''} onClick={() => patch({ emoji: e })}>
                {e}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="lbl">{t('editor.dateKind')}</span>
          <Segmented<DateKind>
            value={d.dateKind}
            onChange={(dateKind) => patch({ dateKind })}
            options={[
              { value: 'useBy', label: t('editor.useBy') },
              { value: 'bestBefore', label: t('editor.bestBefore') },
            ]}
          />
          <div className="hint" style={{ marginTop: 6 }}>
            {t('editor.dateKindHint')}
          </div>
        </div>

        <div className="field">
          <span className="lbl">{t('editor.shelfLife')}</span>
          <div className="hint">{t('editor.shelfLifeHint')}</div>
          <div className="list" style={{ margin: 0 }}>
            {STORAGE_ORDER.map((k) => {
              const s = d.shelfLife[k];
              return (
                <div key={k} className={`shelf-row${s ? '' : ' off'}`}>
                  <Switch on={!!s} onChange={(on) => setShelf(k, on ? DEFAULT_SHELF[k] : undefined)} label={t(`editor.store.${k}`)} />
                  <span className="name">
                    <StorageIcon kind={k} />
                    <span className="name-t">
                      {t(`editor.store.${k}`)}
                      <small>{t(`editor.storeHint.${k}`)}</small>
                    </span>
                  </span>
                  {s && (
                    <button
                      className={`def-chip${d.defaultStorage === k ? ' on' : ''}`}
                      onClick={() => patch({ defaultStorage: k })}
                      aria-pressed={d.defaultStorage === k}
                    >
                      {d.defaultStorage === k && <Check size={13} strokeWidth={3} />}
                      {t('editor.default')}
                    </button>
                  )}
                  {s && (
                    <div className="shelf-ctrl">
                      <Stepper small value={s.amount} min={1} max={UNIT_MAX[s.unit]} onChange={(v) => setShelf(k, { ...s, amount: v })} />
                      <Segmented
                        value={s.unit}
                        onChange={(u) => u !== s.unit && setShelf(k, convertShelfLife(s, u))}
                        options={DURATION_UNITS.map((u) => ({ value: u, label: t(`unit.${u}`) }))}
                        style={{ flex: 1 }}
                      />
                    </div>
                  )}
                  {s && k === 'opened' && (
                    <div className="shelf-ctrl">
                      <span className="faint" style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {t('editor.keep')}
                      </span>
                      <Segmented<OpenedKeep>
                        value={d.openedKeep}
                        onChange={(openedKeep) => patch({ openedKeep })}
                        options={[
                          { value: 'chilled', label: t('keep.chilled') },
                          { value: 'ambient', label: t('keep.ambient') },
                        ]}
                        style={{ flex: 1 }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="field">
          <span className="lbl" style={{ display: 'flex', justifyContent: 'space-between' }}>
            {t('editor.allergens')}
            {unanswered > 0 && <span style={{ color: 'var(--amber)' }}>{t('editor.left', { n: unanswered })}</span>}
          </span>
          <div className="hint">{t('editor.allergensHint')}</div>
          <button
            className="btn btn-secondary btn-sm"
            style={{ marginBottom: 10 }}
            onClick={() =>
              patch({ allergens: Object.fromEntries(ALLERGENS.map((a) => [a, d.allergens[a] === 'contains' ? 'contains' : 'free'])) })
            }
          >
            {t('editor.noneOf14')}
          </button>
          <div className="list" style={{ margin: 0 }}>
            {ALLERGENS.map((a) => {
              const v = d.allergens[a];
              const set = (s: AllergenState) => patch({ allergens: { ...d.allergens, [a]: s } });
              return (
                <div key={a} className={`allergen-row${v ? '' : ' unset'}`}>
                  <span className="e">{ALLERGEN_EMOJI[a]}</span>
                  <span className="name">{allergenName(a, lang)}</span>
                  <div className="yn">
                    <button className={`free${v === 'free' ? ' active' : ''}`} onClick={() => set('free')}>
                      {t('editor.free')}
                    </button>
                    <button className={`contains${v === 'contains' ? ' active' : ''}`} onClick={() => set('contains')}>
                      {t('editor.contains')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="field">
          <span className="lbl">{t('editor.nicknames')}</span>
          <div className="hint">{t('editor.nicknamesHint')}</div>
          {d.aliases.length > 0 && (
            <div className="tags-input">
              {d.aliases.map((a) => (
                <span key={a} className="t">
                  {a}
                  <button onClick={() => patch({ aliases: d.aliases.filter((x) => x !== a) })} aria-label={t('common.delete')}>
                    <X size={14} />
                  </button>
                </span>
              ))}
            </div>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input"
              value={nick}
              onChange={(e) => setNick(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addNick()}
              placeholder="chix salad"
              autoComplete="off"
            />
            <button className="btn btn-secondary" onClick={addNick} disabled={!nick.trim()}>
              {t('editor.addNickname')}
            </button>
          </div>
        </div>
      </div>
      <div className="sheet-footer">
        {tried && error && <div className="form-error">{error}</div>}
        <div style={{ display: 'flex', gap: 8 }}>
          {existing && (
            <button className="btn btn-danger" onClick={remove} aria-label={t('common.delete')}>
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

/* ---------- Staff editor ---------- */

export function StaffEditor() {
  const ed = useUi((s) => s.staffEditor);
  const sticky = useSticky(ed);
  const close = () => useUi.getState().set({ staffEditor: null });
  return (
    <Sheet open={!!ed} onClose={close} full label="Team member">
      {sticky && <StaffEditorBody key={sticky.staffId ?? 'new'} staffId={sticky.staffId} onClose={close} />}
    </Sheet>
  );
}

function StaffEditorBody({ staffId, onClose }: { staffId: string | null; onClose: () => void }) {
  const { t } = useT();
  const ws = useWorkspace();
  const existing = useApp((s) => s.staff.find((x) => x.id === staffId));
  const count = useApp((s) => s.staff.length);
  const managers = useApp((s) => s.staff.filter((x) => x.role === 'manager').length);
  const meId = useApp((s) => s.activeStaffId);
  const [name, setName] = useState(existing?.name ?? '');
  const [initials, setInitials] = useState(existing?.initials ?? '');
  const [auto, setAuto] = useState(!existing);
  const [color, setColor] = useState(existing?.color ?? STAFF_COLORS[count % STAFF_COLORS.length]);
  const [role, setRole] = useState<Role>(existing?.role ?? ws);
  const [pin, setPin] = useState(existing?.pin ?? '');
  // A saved PIN stays hidden: a manager can set a new one, not read the old one.
  const [newPin, setNewPin] = useState(!existing);
  const [photo, setPhoto] = useState(existing?.photo);
  const [tried, setTried] = useState(false);
  const ini = auto ? initialsFor(name) : initials;
  const pinOk = /^\d{4}$/.test(pin);
  const ok = name.trim().length > 0 && ini.trim().length > 0 && pinOk;
  const isMe = existing?.id === meId;
  // Someone must always be able to open Manage: the last manager stays a manager.
  const lastManager = existing?.role === 'manager' && managers <= 1;
  const keepManager = lastManager || (isMe && existing?.role === 'manager');

  const save = () => {
    setTried(true);
    if (!ok) return;
    const s: Staff = {
      id: existing?.id ?? `st-${Date.now().toString(36)}`,
      name: name.trim(),
      initials: ini.trim().toLocaleUpperCase('tr-TR').slice(0, 3),
      color,
      role: keepManager ? 'manager' : role,
      pin,
      photo,
    };
    useApp.getState().saveStaff(s);
    onClose();
  };

  const remove = () => {
    if (!existing || isMe || lastManager || !window.confirm(t('staffEditor.deleteConfirm', { name: existing.name }))) return;
    useApp.getState().deleteStaff(existing.id);
    onClose();
  };

  return (
    <>
      <div className="sheet-head">
        <Avatar initials={ini || '?'} color={color} photo={photo} size="lg" />
        <div className="title">
          <h2 className="h2">{existing ? t('staffEditor.edit') : t('staffEditor.new')}</h2>
        </div>
        <CloseButton onClick={onClose} label={t('common.close')} />
      </div>
      <div className="sheet-body">
        <div className="field" style={{ marginTop: 4 }}>
          <label htmlFor="s-name">{t('staffEditor.name')}</label>
          <input id="s-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </div>
        <div className="field" style={{ display: 'flex', gap: 12 }}>
          <div>
            <label htmlFor="s-ini" className="lbl-inline">
              {t('staffEditor.initials')}
            </label>
            <input
              id="s-ini"
              className="input"
              value={ini}
              maxLength={3}
              onChange={(e) => {
                setAuto(false);
                setInitials(e.target.value);
              }}
              style={{ width: 110, textTransform: 'uppercase', fontWeight: 800, letterSpacing: '0.06em' }}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label htmlFor="s-pin" className="lbl-inline">
              {t('staffEditor.pin')}
            </label>
            {newPin ? (
              <input
                id="s-pin"
                className="input"
                value={pin}
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                autoComplete="off"
                autoFocus={!!existing}
                placeholder={existing ? t('staffEditor.newPin') : undefined}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                style={{ fontWeight: 800, letterSpacing: '0.3em', borderColor: tried && !pinOk ? 'var(--red)' : undefined }}
              />
            ) : (
              <div className="input pin-mask">
                <span aria-label={t('staffEditor.pinHidden')}>••••</span>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setPin('');
                    setNewPin(true);
                  }}
                >
                  {t('staffEditor.changePin')}
                </button>
              </div>
            )}
          </div>
        </div>
        {tried && !pinOk && <div className="form-error" style={{ textAlign: 'left', marginTop: 6 }}>{t('staffEditor.pinError')}</div>}
        <div className="field">
          <span className="lbl">{t('staffEditor.role')}</span>
          <Segmented<Role>
            value={keepManager ? 'manager' : role}
            onChange={(r) => !keepManager && setRole(r)}
            options={(['kitchen', 'bar', 'manager'] as const).map((r) => ({ value: r, label: t(`role.${r}`) }))}
          />
          <div className="hint" style={{ marginTop: 6 }}>
            {keepManager
              ? t('staffEditor.keepManager')
              : `${role === 'manager' ? t('login.bothWs') : t(`ws.${role}`)} · ${t('account.accessNote')}`}
          </div>
        </div>
        <div className="field">
          <span className="lbl">{t('editor.photo')}</span>
          <PhotoField
            photo={photo}
            onChange={setPhoto}
            hint={t('staffEditor.photoHint')}
            preview={<Avatar initials={ini || '?'} color={color} photo={photo} size="lg" />}
          />
        </div>
        <div className="field">
          <div className="swatches">
            {STAFF_COLORS.map((c) => (
              <button
                key={c}
                className={`swatch${c === color ? ' active' : ''}`}
                style={{ '--c': c } as CSSProperties}
                onClick={() => setColor(c)}
                aria-label={c}
              />
            ))}
          </div>
        </div>
      </div>
      <div className="sheet-footer">
        <div style={{ display: 'flex', gap: 8 }}>
          {existing && !isMe && !lastManager && (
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
