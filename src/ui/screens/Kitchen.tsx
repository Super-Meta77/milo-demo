import { motion, useAnimationControls } from 'motion/react';
import { Check, ChevronRight, Delete, Lock, Plus, RotateCcw, Search, X } from 'lucide-react';
import { useMemo, useState, type CSSProperties } from 'react';
import { CATEGORIES, CATEGORY_BY_ID } from '../../data/categories';
import { initialsFor, STAFF_COLORS } from '../../data/demo';
import { PACKS } from '../../data/packs';
import { ALLERGEN_EMOJI, ALLERGENS, allergenName, containedAllergens } from '../../domain/allergens';
import { productName } from '../../domain/labels';
import { shelfLifeShort, STORAGE_ORDER } from '../../domain/shelfLife';
import type { AllergenId, AllergenState, CategoryId, Lang, Product, ShelfLife, Staff, StorageKind } from '../../domain/types';
import { fold } from '../../domain/voice';
import type { StringKey } from '../../i18n/strings';
import { LABEL_SIZE_IDS } from '../../printing/labelSizes';
import { useApp } from '../../state/appStore';
import { usePrinter } from '../../state/printerStore';
import { useUi } from '../../state/uiStore';
import { StorageIcon } from '../components/bits';
import { Avatar, CloseButton, Segmented, Sheet, Stepper, Switch } from '../components/primitives';
import { useNow, useSticky, useT, whenText } from '../hooks';
import { rememberPrinter } from '../printerPref';

export function Kitchen() {
  const unlocked = useUi((s) => s.managerUnlocked);
  return unlocked ? <KitchenSettings /> : <PinPad />;
}

/* ---------- PIN ---------- */

function PinPad() {
  const { t } = useT();
  const pin = useApp((s) => s.settings.managerPin);
  const [entry, setEntry] = useState('');
  const [wrong, setWrong] = useState(false);
  const shake = useAnimationControls();

  const press = (d: string) => {
    if (entry.length >= 4) return;
    const next = entry + d;
    setWrong(false);
    setEntry(next);
    if (next.length === 4) {
      if (next === pin) {
        setTimeout(() => useUi.getState().set({ managerUnlocked: true }), 120);
      } else {
        setWrong(true);
        void shake.start({ x: [0, -14, 12, -8, 6, 0], transition: { duration: 0.42 } });
        setTimeout(() => setEntry(''), 420);
      }
    }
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
        <motion.div className="pin-dots" animate={shake}>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`pin-dot${i < entry.length ? ' on' : ''}`} style={wrong ? { borderColor: 'var(--red)' } : undefined} />
          ))}
        </motion.div>
        <div className={`pin-msg${wrong ? ' bad' : ''}`}>{wrong ? t('kitchen.wrongPin') : t('kitchen.demoPin')}</div>
        <div className="keypad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button key={d} className="key" onClick={() => press(d)}>
              {d}
            </button>
          ))}
          <span className="key blank" />
          <button className="key" onClick={() => press('0')}>
            0
          </button>
          <button className="key fn" onClick={() => setEntry(entry.slice(0, -1))} aria-label={t('common.delete')}>
            <Delete size={26} />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Settings ---------- */

function KitchenSettings() {
  const { t, lang } = useT();
  const settings = useApp((s) => s.settings);
  const products = useApp((s) => s.products);
  const staff = useApp((s) => s.staff);
  const packs = useApp((s) => s.packs);
  const audit = useApp((s) => s.audit);
  const updateSettings = useApp((s) => s.updateSettings);
  const setUi = useUi((s) => s.set);
  const now = useNow(60_000);
  const [name, setName] = useState(settings.kitchenName);
  const [q, setQ] = useState('');

  const shown = useMemo(() => {
    const f = fold(q, lang);
    return products
      .filter((p) => !f || fold([p.name, ...Object.values(p.names ?? {}), ...p.aliases].join(' '), lang).includes(f))
      .sort((a, b) => productName(a, lang).localeCompare(productName(b, lang), lang));
  }, [products, q, lang]);

  const reset = async () => {
    if (!window.confirm(t('kitchen.resetConfirm'))) return;
    rememberPrinter(null);
    await usePrinter.getState().disconnect();
    useApp.getState().reset();
    useUi.getState().set({ managerUnlocked: false, tab: 'labels', category: 'all', search: '' });
  };

  return (
    <div className="screen">
      <div className="page-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1 className="h1">{t('kitchen.title')}</h1>
        <button className="btn btn-secondary btn-sm" onClick={() => setUi({ managerUnlocked: false })}>
          <Lock size={15} />
          {t('kitchen.lock')}
        </button>
      </div>

      {/* Kitchen */}
      <div className="group-h">{t('kitchen.general')}</div>
      <div className="card" style={{ paddingTop: 2 }}>
        <div className="field">
          <label htmlFor="k-name">{t('kitchen.kitchenName')}</label>
          <input
            id="k-name"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() && name.trim() !== settings.kitchenName && updateSettings({ kitchenName: name.trim() }, true)}
          />
        </div>
        <div className="field">
          <span className="lbl">{t('kitchen.language')}</span>
          <Segmented<Lang>
            value={settings.lang}
            onChange={(l) => updateSettings({ lang: l })}
            options={[
              { value: 'en', label: 'English' },
              { value: 'tr', label: 'Türkçe' },
            ]}
          />
        </div>
      </div>

      {/* Labels */}
      <div className="group-h">{t('kitchen.labelsSection')}</div>
      <div className="card" style={{ paddingTop: 2 }}>
        <div className="field">
          <span className="lbl">{t('kitchen.labelSize')} · mm</span>
          <Segmented
            value={settings.labelSize}
            onChange={(v) => updateSettings({ labelSize: v }, true)}
            options={LABEL_SIZE_IDS.map((id) => ({ value: id, label: id.replace('x', ' × ') }))}
          />
        </div>
        <div className="field" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 750 }}>{t('kitchen.showAllergens')}</div>
            <div className="faint" style={{ fontSize: 13, fontWeight: 600 }}>
              {t('kitchen.showAllergensHint')}
            </div>
          </div>
          <Switch
            on={settings.showAllergens}
            onChange={(v) => updateSettings({ showAllergens: v }, true)}
            label={t('kitchen.showAllergens')}
          />
        </div>
        <div className="field">
          <span className="lbl">{t('kitchen.useByRule')}</span>
          <Segmented
            value={settings.useByRule}
            onChange={(v) => updateSettings({ useByRule: v }, true)}
            options={[
              { value: 'exact', label: t('kitchen.useByExact') },
              { value: 'endOfDay', label: t('kitchen.useByEnd') },
            ]}
          />
        </div>
      </div>

      {/* Products */}
      <div className="group-h">
        {t('kitchen.products')}
        <span className="count">{t('kitchen.productsCount', { n: products.length })}</span>
      </div>
      <div style={{ display: 'grid', gap: 10, padding: '0 18px 10px' }}>
        <label className="search" style={{ margin: 0 }}>
          <Search size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('home.search', { n: products.length })} />
          {q && (
            <button onClick={() => setQ('')} style={{ display: 'grid' }} aria-label={t('common.close')}>
              <X size={17} />
            </button>
          )}
        </label>
        <button className="btn btn-secondary btn-block" onClick={() => setUi({ productEditor: { productId: null } })}>
          <Plus size={18} />
          {t('kitchen.addProduct')}
        </button>
      </div>
      <div className="list">
        {shown.map((p) => (
          <ProductRow key={p.id} product={p} onClick={() => setUi({ productEditor: { productId: p.id } })} />
        ))}
      </div>

      {/* Starter menus */}
      <div className="group-h">{t('kitchen.packs')}</div>
      <div className="list">
        {PACKS.map((pk) => {
          const have = packs.includes(pk.id);
          return (
            <div key={pk.id} className="row">
              <span className="row-emoji">{pk.emoji}</span>
              <span className="row-main">
                <span className="row-title" style={{ display: 'block' }}>
                  {pk.names[lang]}
                </span>
                <span className="row-sub" style={{ display: 'block' }}>
                  {pk.blurb[lang]} · {t('setup.items', { n: pk.products.length })}
                </span>
              </span>
              {have ? (
                <span className="tag ok">{t('kitchen.added')}</span>
              ) : (
                <button className="btn btn-secondary btn-sm" onClick={() => useApp.getState().addPack(pk.id)}>
                  <Plus size={15} />
                  {t('kitchen.addPack')}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Team */}
      <div className="group-h">
        {t('kitchen.team')}
        <span className="count">{t('kitchen.staffCount', { n: staff.length })}</span>
      </div>
      <div className="list">
        {staff.map((s) => (
          <button key={s.id} className="row" onClick={() => setUi({ staffEditor: { staffId: s.id } })}>
            <Avatar initials={s.initials} color={s.color} />
            <span className="row-main">
              <span className="row-title" style={{ display: 'block' }}>
                {s.name}
              </span>
            </span>
            <span className="row-end">
              <span className="tag info">{s.initials}</span>
              <ChevronRight size={18} />
            </span>
          </button>
        ))}
        <button className="row" onClick={() => setUi({ staffEditor: { staffId: null } })} style={{ color: 'var(--green)' }}>
          <span className="row-emoji" style={{ '--c': '#86d65c' } as CSSProperties}>
            <Plus size={20} />
          </span>
          <span className="row-main" style={{ fontWeight: 750 }}>
            {t('kitchen.addStaff')}
          </span>
        </button>
      </div>

      {/* Change log */}
      <div className="group-h">{t('kitchen.changeLog')}</div>
      <div className="list">
        {audit.length ? (
          audit.slice(0, 10).map((a) => (
            <div key={a.id} className="row" style={{ minHeight: 48 }}>
              <span className="row-main">
                <span className="row-title" style={{ display: 'block', fontSize: 14 }}>
                  {t(a.key as StringKey, a.vars)}
                </span>
              </span>
              <span className="row-end" style={{ fontSize: 12.5, fontWeight: 650 }}>
                {whenText(a.at, now, lang, settings.timeZone)}
              </span>
            </div>
          ))
        ) : (
          <div className="row faint" style={{ minHeight: 48, fontWeight: 600 }}>
            {t('kitchen.changeLogEmpty')}
          </div>
        )}
      </div>

      {/* About */}
      <div className="group-h">{t('kitchen.about')}</div>
      <div className="card">
        <div className="muted" style={{ fontSize: 14, fontWeight: 550, lineHeight: 1.5 }}>
          {t('kitchen.aboutBody')}
        </div>
        <button className="btn btn-danger btn-block" style={{ marginTop: 14 }} onClick={() => void reset()}>
          <RotateCcw size={17} />
          {t('kitchen.reset')}
        </button>
      </div>
    </div>
  );
}

function ProductRow({ product, onClick }: { product: Product; onClick: () => void }) {
  const { lang } = useT();
  const cat = CATEGORY_BY_ID[product.categoryId];
  const shelf = product.shelfLife[product.defaultStorage];
  const contains = containedAllergens(product);
  return (
    <button className="row" onClick={onClick}>
      <span className="row-emoji" style={{ '--c': cat?.color } as CSSProperties}>
        {product.emoji}
      </span>
      <span className="row-main">
        <span className="row-title" style={{ display: 'block' }}>
          {productName(product, lang)}
        </span>
        <span className="row-sub" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          {shelf && (
            <>
              <StorageIcon kind={product.defaultStorage} size={12} />
              {shelfLifeShort(shelf, lang)}
              <span style={{ opacity: 0.5 }}>·</span>
            </>
          )}
          {contains.length ? contains.map((a) => ALLERGEN_EMOJI[a]).join(' ') : '—'}
        </span>
      </span>
      <ChevronRight size={18} color="var(--text-3)" />
    </button>
  );
}

/* ---------- Product editor ---------- */

const EMOJIS = [
  '🍢', '🍗', '🥩', '🍖', '🥓', '🌭', '🍔', '🥙', '🌯', '🌮', '🫓', '🍕', '🍝', '🍜', '🍲', '🥘',
  '🍛', '🍚', '🥗', '🥒', '🍅', '🧅', '🧄', '🌶️', '🫑', '🥕', '🥔', '🍆', '🥦', '🍄', '🫘', '🥜',
  '🐟', '🦐', '🦑', '🦪', '🍣', '🥚', '🧀', '🥛', '🧈', '🍳', '🥞', '🍞', '🥖', '🥐', '🫕', '🥣',
  '🍰', '🎂', '🍮', '🍨', '🍪', '🍫', '🍯', '🍋', '🍓', '🍏', '🫒', '🌿', '🧆', '🥟', '🥫', '🧂',
];

interface Draft {
  name: string;
  categoryId: CategoryId;
  emoji: string;
  shelfLife: Partial<Record<StorageKind, ShelfLife>>;
  defaultStorage: StorageKind;
  allergens: Partial<Record<AllergenId, AllergenState>>;
  aliases: string[];
}

const DEFAULT_SHELF: Record<StorageKind, ShelfLife> = {
  chilled: { amount: 2, unit: 'days' },
  frozen: { amount: 29, unit: 'days' },
  defrosted: { amount: 24, unit: 'hours' },
};

export function ProductEditor() {
  const ed = useUi((s) => s.productEditor);
  const sticky = useSticky(ed);
  const close = () => useUi.getState().set({ productEditor: null });
  return (
    <Sheet open={!!ed} onClose={close} full label="Product">
      {sticky && <ProductEditorBody key={sticky.productId ?? 'new'} productId={sticky.productId} onClose={close} />}
    </Sheet>
  );
}

function ProductEditorBody({ productId, onClose }: { productId: string | null; onClose: () => void }) {
  const { t, lang } = useT();
  const existing = useApp((s) => s.products.find((p) => p.id === productId));
  const [d, setD] = useState<Draft>(() =>
    existing
      ? {
          name: productName(existing, lang),
          categoryId: existing.categoryId,
          emoji: existing.emoji,
          shelfLife: { ...existing.shelfLife },
          defaultStorage: existing.defaultStorage,
          allergens: { ...existing.allergens },
          aliases: [...existing.aliases],
        }
      : {
          name: '',
          categoryId: 'prep',
          emoji: '🥗',
          shelfLife: { chilled: DEFAULT_SHELF.chilled },
          defaultStorage: 'chilled',
          allergens: {},
          aliases: [],
        },
  );
  const [nick, setNick] = useState('');
  const [tried, setTried] = useState(false);
  const patch = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));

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
    patch({ shelfLife, defaultStorage: shelfLife[d.defaultStorage] ? d.defaultStorage : (on[0] ?? 'chilled') });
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
    const product: Product = {
      ...(existing ?? { id: `p-${Date.now().toString(36)}` }),
      name: !existing || lang === 'en' ? name : existing.name,
      names: { ...(existing?.names ?? {}), [lang]: name },
      categoryId: d.categoryId,
      emoji: d.emoji,
      shelfLife: d.shelfLife,
      defaultStorage: d.defaultStorage,
      allergens: d.allergens,
      aliases: d.aliases,
    };
    useApp.getState().saveProduct(product);
    useUi.getState().showToast(`${d.emoji} ${name}`, 'ok');
    onClose();
  };

  const remove = () => {
    if (!existing || !window.confirm(t('editor.deleteConfirm', { name: productName(existing, lang) }))) return;
    useApp.getState().deleteProduct(existing.id);
    onClose();
  };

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
          <label htmlFor="p-name">{t('editor.name')}</label>
          <div style={{ display: 'flex', gap: 10 }}>
            <span className="row-emoji" style={{ width: 52, height: 52, fontSize: 28, '--c': CATEGORY_BY_ID[d.categoryId].color } as CSSProperties}>
              {d.emoji}
            </span>
            <input
              id="p-name"
              className="input"
              value={d.name}
              placeholder={t('editor.namePlaceholder')}
              onChange={(e) => patch({ name: e.target.value })}
              autoComplete="off"
            />
          </div>
        </div>

        <div className="field">
          <span className="lbl">{t('editor.category')}</span>
          <div className="chips" style={{ padding: 0, flexWrap: 'wrap' }}>
            {CATEGORIES.map((c) => (
              <button key={c.id} className={`chip${d.categoryId === c.id ? ' active' : ''}`} onClick={() => patch({ categoryId: c.id })}>
                <span className="e">{c.emoji}</span>
                {c.names[lang]}
              </button>
            ))}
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
          <span className="lbl">{t('editor.shelfLife')}</span>
          <div className="hint">{t('editor.shelfLifeHint')}</div>
          <div className="list" style={{ margin: 0 }}>
            {STORAGE_ORDER.map((k) => {
              const s = d.shelfLife[k];
              return (
                <div key={k} className={`shelf-row${s ? '' : ' off'}`}>
                  <Switch on={!!s} onChange={(on) => setShelf(k, on ? DEFAULT_SHELF[k] : undefined)} label={t(`storage.${k}`)} />
                  <span className="name">
                    <StorageIcon kind={k} />
                    {t(`storage.${k}`)}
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
                      <Stepper small value={s.amount} min={1} max={s.unit === 'days' ? 90 : 72} onChange={(v) => setShelf(k, { ...s, amount: v })} />
                      <Segmented
                        value={s.unit}
                        onChange={(u) =>
                          u !== s.unit &&
                          setShelf(k, { amount: u === 'hours' ? Math.min(72, s.amount * 24) : Math.max(1, Math.round(s.amount / 24)), unit: u })
                        }
                        options={[
                          { value: 'days', label: t('common.days') },
                          { value: 'hours', label: t('common.hours') },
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
    <Sheet open={!!ed} onClose={close} label="Team member">
      {sticky && <StaffEditorBody key={sticky.staffId ?? 'new'} staffId={sticky.staffId} onClose={close} />}
    </Sheet>
  );
}

function StaffEditorBody({ staffId, onClose }: { staffId: string | null; onClose: () => void }) {
  const { t } = useT();
  const existing = useApp((s) => s.staff.find((x) => x.id === staffId));
  const count = useApp((s) => s.staff.length);
  const [name, setName] = useState(existing?.name ?? '');
  const [initials, setInitials] = useState(existing?.initials ?? '');
  const [auto, setAuto] = useState(!existing);
  const [color, setColor] = useState(existing?.color ?? STAFF_COLORS[count % STAFF_COLORS.length]);
  const ini = auto ? initialsFor(name) : initials;
  const ok = name.trim().length > 0 && ini.trim().length > 0;

  const save = () => {
    if (!ok) return;
    const s: Staff = {
      id: existing?.id ?? `st-${Date.now().toString(36)}`,
      name: name.trim(),
      initials: ini.trim().toLocaleUpperCase('tr-TR').slice(0, 3),
      color,
    };
    useApp.getState().saveStaff(s);
    onClose();
  };

  const remove = () => {
    if (!existing || !window.confirm(t('staffEditor.deleteConfirm', { name: existing.name }))) return;
    useApp.getState().deleteStaff(existing.id);
    onClose();
  };

  return (
    <>
      <div className="sheet-head">
        <Avatar initials={ini || '?'} color={color} size="lg" />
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
        <div className="field">
          <label htmlFor="s-ini">{t('staffEditor.initials')}</label>
          <input
            id="s-ini"
            className="input"
            value={ini}
            maxLength={3}
            onChange={(e) => {
              setAuto(false);
              setInitials(e.target.value);
            }}
            style={{ width: 120, textTransform: 'uppercase', fontWeight: 800, letterSpacing: '0.06em' }}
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
          {existing && (
            <button className="btn btn-danger" onClick={remove}>
              {t('common.delete')}
            </button>
          )}
          <button className="btn btn-primary" style={{ flex: 1 }} disabled={!ok} onClick={save}>
            {t('common.save')}
          </button>
        </div>
      </div>
    </>
  );
}
