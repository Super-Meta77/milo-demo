import { motion } from 'motion/react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  History,
  Info,
  LayoutGrid,
  Lock,
  LogOut,
  Package,
  Plus,
  RotateCcw,
  Search,
  Store,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { packsFor } from '../../data/packs';
import { isManager } from '../../domain/access';
import { ALLERGEN_EMOJI, containedAllergens } from '../../domain/allergens';
import { productName } from '../../domain/labels';
import { shelfLifeShort } from '../../domain/shelfLife';
import type { LabelSizeId, Lang, Product } from '../../domain/types';
import { fold } from '../../domain/voice';
import type { StringKey } from '../../i18n/strings';
import { LABEL_SIZE_IDS, LABEL_SIZES } from '../../printing/labelSizes';
import { activeStaff, useApp } from '../../state/appStore';
import { usePrinter } from '../../state/printerStore';
import { useUi, type ManagePage } from '../../state/uiStore';
import { resetSupport } from '../../support/chat';
import { StorageIcon } from '../components/bits';
import { Avatar, Segmented, Switch, Thumb } from '../components/primitives';
import { useCategory, useNow, useT, useWorkspace, useWsCategories, useWsProducts, whenText } from '../hooks';
import { rememberPrinter } from '../printerPref';
import { requireManager } from './Categories';
import { PrinterPage } from './PrinterScreen';

const go = (managePage: ManagePage | null) => useUi.getState().set({ managePage });

const LANG_NAME: Record<Lang, string> = { en: 'English', tr: 'Türkçe' };

/**
 * Settings: a menu that fits on one screen, and a page for each part. Everyone
 * gets Switch user; the manager pages (products, team, labels…) need a manager
 * or a manager's PIN. The printer page opens from the printer button in the
 * top bar, which also has Kitchen or Bar and WhatsApp.
 */
export function Settings() {
  const page = useUi((s) => s.managePage);
  const screen = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  // Every page opens at its top.
  useLayoutEffect(() => {
    screen.current?.scrollTo(0, 0);
  }, [page]);
  // The tab itself already fades in: slide only when moving between menu and pages.
  useEffect(() => {
    moved.current = true;
  }, []);
  return (
    <div className="screen" ref={screen}>
      <motion.div
        key={page ?? 'menu'}
        initial={moved.current ? { opacity: 0, x: page ? 22 : -22 } : false}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
      >
        {page === 'printer' && <PrinterPage head={<PrinterHead />} />}
        {page === 'venue' && <VenuePage />}
        {page === 'labels' && <LabelsPage />}
        {page === 'products' && <ProductsPage />}
        {page === 'categories' && <CategoriesPage />}
        {page === 'menus' && <MenusPage />}
        {page === 'team' && <TeamPage />}
        {page === 'log' && <LogPage />}
        {page === 'about' && <AboutPage />}
        {!page && <Menu />}
      </motion.div>
    </div>
  );
}

/* ---------- The menu ---------- */

function Menu() {
  const { t, lang } = useT();
  const settings = useApp((s) => s.settings);
  const ws = useWorkspace();
  const products = useWsProducts();
  const cats = useWsCategories();
  const staff = useApp((s) => s.staff);
  const packs = useApp((s) => s.packs);
  const last = useApp((s) => s.audit[0]);
  const me = useApp(activeStaff);
  const unlocked = useUi((s) => s.managerUnlocked);
  const manager = isManager(me) || unlocked;
  const now = useNow(60_000);
  const menus = packsFor(ws);
  const roles = (['manager', 'kitchen', 'bar'] as const)
    .map((r) => ({ r, n: staff.filter((s) => s.role === r).length }))
    .filter((x) => x.n > 0)
    .map((x) => `${x.n} ${t(`role.${x.r}`)}`)
    .join(' · ');
  const labels = [
    `${settings.labelSize.replace('x', ' × ')} mm`,
    t(settings.showAllergens ? 'manage.allergensOn' : 'manage.allergensOff'),
    t(settings.useByRule === 'exact' ? 'kitchen.useByExact' : 'kitchen.useByEnd'),
  ].join(' · ');
  const logOut = () => {
    useUi.getState().resetForSession();
    useApp.getState().logOut();
  };

  return (
    <>
      <div className="page-head">
        <h1 className="h1">{t('settings.title')}</h1>
      </div>

      {me && (
        <div className="me-card">
          <Avatar initials={me.initials} color={me.color} photo={me.photo} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="n">{me.name}</div>
            <div className="r">{t(`role.${me.role}`)}</div>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={logOut}>
            <LogOut size={16} />
            {t('account.switchUser')}
          </button>
        </div>
      )}

      {manager ? (
        <>
          <div className="group-h" style={{ display: 'flex', alignItems: 'center' }}>
            <span style={{ flex: 1 }}>{t('settings.groupManager')}</span>
            {!isManager(me) && (
              <button className="btn btn-ghost btn-sm" style={{ height: 30 }} onClick={() => useUi.getState().set({ managerUnlocked: false, managePage: null })}>
                <Lock size={14} />
                {t('kitchen.lock')}
              </button>
            )}
          </div>
          <div className="list">
            <MenuRow icon={<Package size={19} />} color="#F2A93B" title={t('kitchen.products')} sub={t('manage.productsSub')} count={products.length} onClick={() => go('products')} />
            <MenuRow
              icon={<LayoutGrid size={19} />}
              color="#9B84E8"
              title={t('kitchen.categories')}
              sub={cats.map((c) => c.names[lang]).join(', ')}
              count={cats.length}
              onClick={() => go('categories')}
            />
            <MenuRow icon={<Users size={19} />} color="#E47FC4" title={t('kitchen.team')} sub={roles} count={staff.length} onClick={() => go('team')} />
            <MenuRow icon={<Tag size={19} />} color="#5EB8E8" title={t('kitchen.labelsSection')} sub={labels} onClick={() => go('labels')} />
            <MenuRow icon={<Store size={19} />} color="#6DBF4B" title={settings.kitchenName || t('kitchen.kitchenName')} sub={`${t('manage.venue')} · ${LANG_NAME[settings.lang]}`} onClick={() => go('venue')} />
            <MenuRow
              icon={<BookOpen size={19} />}
              color="#C9935E"
              title={t('kitchen.packs')}
              sub={t('manage.menusAdded', { n: menus.filter((p) => packs.includes(p.id)).length, total: menus.length })}
              onClick={() => go('menus')}
            />
            <MenuRow
              icon={<History size={19} />}
              color="#3FBFA0"
              title={t('kitchen.changeLog')}
              sub={last ? t(last.key as StringKey, last.vars) : t('kitchen.changeLogEmpty')}
              end={last ? <span className="menu-when">{whenText(last.at, now, lang, settings.timeZone)}</span> : undefined}
              onClick={() => go('log')}
            />
            <MenuRow icon={<Info size={19} />} color="#9AA39D" title={t('kitchen.about')} sub={t('manage.aboutSub')} onClick={() => go('about')} />
          </div>
        </>
      ) : (
        <div className="list" style={{ marginTop: 18 }}>
          {/* The PIN unlocks the manager rows right here. */}
          <MenuRow icon={<Lock size={19} />} color="#9AA39D" title={t('settings.managerRow')} sub={t('settings.managerRowSub')} onClick={() => requireManager(() => undefined)} />
        </div>
      )}
    </>
  );
}

function PrinterHead() {
  const { t } = useT();
  return <PageHead title={t('printer.title')} />;
}

function MenuRow({
  icon,
  color,
  title,
  sub,
  count,
  end,
  onClick,
}: {
  icon: ReactNode;
  color: string;
  title: string;
  sub: string;
  count?: number;
  end?: ReactNode;
  onClick: () => void;
}) {
  return (
    <button className="row menu-row" onClick={onClick}>
      <span className="row-emoji menu-ic" style={{ '--c': color } as CSSProperties}>
        {icon}
      </span>
      <span className="row-main">
        <span className="row-title" style={{ display: 'block' }}>
          {title}
        </span>
        <span className="row-sub" style={{ display: 'block' }}>
          {sub}
        </span>
      </span>
      <span className="row-end">
        {end}
        {count != null && <span className="menu-n">{count}</span>}
        <ChevronRight size={18} />
      </span>
    </button>
  );
}

/* ---------- Pages ---------- */

/** A page's header: back to the menu, its title, and its Add button. It stays put while the list scrolls. */
function PageHead({ title, sub, add }: { title: string; sub?: string; add?: { label: string; run: () => void } }) {
  const { t } = useT();
  return (
    <div className="manage-head">
      <button className="icon-btn" onClick={() => go(null)} aria-label={t('common.back')}>
        <ChevronLeft size={21} />
      </button>
      <div className="manage-head-t">
        <div className="t">{title}</div>
        {sub && <div className="s">{sub}</div>}
      </div>
      {add && (
        <button className="btn btn-primary btn-sm manage-add" onClick={add.run} aria-label={add.label}>
          <Plus size={17} strokeWidth={2.6} />
          {t('common.add')}
        </button>
      )}
    </div>
  );
}

function VenuePage() {
  const { t } = useT();
  const settings = useApp((s) => s.settings);
  const updateSettings = useApp((s) => s.updateSettings);
  const [name, setName] = useState(settings.kitchenName);
  const save = () => name.trim() && name.trim() !== settings.kitchenName && updateSettings({ kitchenName: name.trim() }, true);
  return (
    <>
      <PageHead title={t('manage.venue')} />
      <div className="card" style={{ paddingTop: 2 }}>
        <div className="field">
          <label htmlFor="k-name">{t('kitchen.kitchenName')}</label>
          <input
            id="k-name"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={save}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
        </div>
        <div className="field">
          <span className="lbl">{t('kitchen.language')}</span>
          <Segmented<Lang>
            value={settings.lang}
            onChange={(l) => updateSettings({ lang: l })}
            options={[
              { value: 'en', label: LANG_NAME.en },
              { value: 'tr', label: LANG_NAME.tr },
            ]}
          />
        </div>
      </div>
    </>
  );
}

/** Label settings: chosen once here, never during everyday labelling. */
function LabelsPage() {
  const { t } = useT();
  const settings = useApp((s) => s.settings);
  const updateSettings = useApp((s) => s.updateSettings);
  const pickSize = (id: LabelSizeId) => {
    if (id === settings.labelSize) return;
    updateSettings({ labelSize: id }, true);
    useUi.getState().showToast(t('kitchen.labelSizeSaved', { size: id.replace('x', ' × ') }), 'ok');
  };
  return (
    <>
      <PageHead title={t('kitchen.labelsSection')} />
      <div className="card" style={{ paddingTop: 2 }}>
        <div className="field">
          <span className="lbl">{t('kitchen.labelSize')} · mm</span>
          <div className="hint">{t('kitchen.labelSizeHint')}</div>
          <div className="sizes">
            {LABEL_SIZE_IDS.map((id) => (
              <SizeCard key={id} id={id} active={id === settings.labelSize} onPick={() => pickSize(id)} />
            ))}
          </div>
        </div>
        <div className="field" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 750 }}>{t('kitchen.showAllergens')}</div>
            <div className="faint" style={{ fontSize: 13, fontWeight: 600 }}>
              {t('kitchen.showAllergensHint')}
            </div>
          </div>
          <Switch on={settings.showAllergens} onChange={(v) => updateSettings({ showAllergens: v }, true)} label={t('kitchen.showAllergens')} />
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
    </>
  );
}

function SizeCard({ id, active, onPick }: { id: LabelSizeId; active: boolean; onPick: () => void }) {
  const { t } = useT();
  const s = LABEL_SIZES[id];
  const k = 0.9;
  return (
    <button className={`size-card${active ? ' active' : ''}`} onClick={onPick} aria-pressed={active}>
      <span className="size-box">
        <i style={{ width: s.widthMm * k, height: s.heightMm * k }} />
      </span>
      <span className="t">
        {s.widthMm} × {s.heightMm}
      </span>
      <span className="s">{t(`printer.size.${id}`)}</span>
    </button>
  );
}

/** Every product in this workspace: search, a chip per category, grouped under category headings. */
function ProductsPage() {
  const { t, lang } = useT();
  const ws = useWorkspace();
  const products = useWsProducts();
  const cats = useWsCategories();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string | null>(null);

  const shown = useMemo(() => {
    const f = fold(q, lang);
    return products
      .filter((p) => (!cat || p.categoryId === cat) && (!f || fold([p.name, ...Object.values(p.names ?? {}), ...p.aliases].join(' '), lang).includes(f)))
      .sort((a, b) => productName(a, lang).localeCompare(productName(b, lang), lang));
  }, [products, q, lang, cat]);

  const known = new Set(cats.map((c) => c.id));
  const groups = [
    ...cats.map((c) => ({ id: c.id, title: `${c.emoji} ${c.names[lang]}`, list: shown.filter((p) => p.categoryId === c.id) })),
    // Never hide a product whose category isn't in this workspace's list.
    { id: '', title: t('manage.noCategory'), list: shown.filter((p) => !known.has(p.categoryId)) },
  ].filter((g) => g.list.length);
  const catName = cats.find((c) => c.id === cat)?.names[lang] ?? '';

  return (
    <>
      <PageHead
        title={t('kitchen.products')}
        sub={`${t(`ws.${ws}`)} · ${t('kitchen.productsCount', { n: products.length })}`}
        // A category chip is on: the new product starts in it.
        add={{ label: t('kitchen.addProduct'), run: () => useUi.getState().set({ productEditor: { productId: null, categoryId: cat ?? undefined } }) }}
      />
      <div style={{ padding: '6px 18px 0' }}>
        <label className="search" style={{ margin: 0 }}>
          <Search size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('home.search', { n: products.length })} />
          {q && (
            <button onClick={() => setQ('')} style={{ display: 'grid' }} aria-label={t('common.clear')}>
              <X size={17} />
            </button>
          )}
        </label>
      </div>
      <div className="chips">
        <button className={`chip${!cat ? ' active' : ''}`} onClick={() => setCat(null)}>
          {t('manage.all')}
          <span className="chip-n">{products.length}</span>
        </button>
        {cats.map((c) => (
          <button key={c.id} className={`chip${cat === c.id ? ' active' : ''}`} onClick={() => setCat(cat === c.id ? null : c.id)}>
            <span className="e">{c.emoji}</span>
            {c.names[lang]}
            <span className="chip-n">{products.filter((p) => p.categoryId === c.id).length}</span>
          </button>
        ))}
      </div>
      {groups.length ? (
        groups.map((g) => (
          <section key={g.id || 'none'}>
            <div className="group-h">
              {g.title}
              <span className="count">{g.list.length}</span>
            </div>
            <div className="list">
              {g.list.map((p) => (
                <ProductRow key={p.id} product={p} onClick={() => useUi.getState().set({ productEditor: { productId: p.id } })} />
              ))}
            </div>
          </section>
        ))
      ) : (
        <div className="empty">{q ? t('home.noResults', { q }) : t('home.catEmpty', { name: catName })}</div>
      )}
    </>
  );
}

function ProductRow({ product, onClick }: { product: Product; onClick: () => void }) {
  const { lang } = useT();
  const cat = useCategory(product.categoryId);
  const shelf = product.shelfLife[product.defaultStorage];
  const contains = containedAllergens(product);
  return (
    <button className="row" onClick={onClick}>
      <Thumb emoji={product.emoji} photo={product.photo} color={cat?.color} />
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

function CategoriesPage() {
  const { t, lang } = useT();
  const ws = useWorkspace();
  const cats = useWsCategories();
  const products = useWsProducts();
  return (
    <>
      <PageHead
        title={t('kitchen.categories')}
        sub={`${t(`ws.${ws}`)} · ${t('kitchen.categoriesCount', { n: cats.length })}`}
        add={{ label: t('kitchen.addCategory'), run: () => useUi.getState().set({ categoryEditor: { categoryId: null } }) }}
      />
      <div className="list" style={{ marginTop: 6 }}>
        {cats.map((c) => (
          <button key={c.id} className="row" onClick={() => useUi.getState().set({ categoryEditor: { categoryId: c.id } })}>
            <span className="row-emoji" style={{ '--c': c.color } as CSSProperties}>
              {c.emoji}
            </span>
            <span className="row-main">
              <span className="row-title" style={{ display: 'block' }}>
                {c.names[lang]}
              </span>
              <span className="row-sub" style={{ display: 'block' }}>
                {t('kitchen.productsCount', { n: products.filter((p) => p.categoryId === c.id).length })}
              </span>
            </span>
            <ChevronRight size={18} color="var(--text-3)" />
          </button>
        ))}
      </div>
    </>
  );
}

function MenusPage() {
  const { t, lang } = useT();
  const ws = useWorkspace();
  const packs = useApp((s) => s.packs);
  return (
    <>
      <PageHead title={t('kitchen.packs')} sub={t('manage.menusSub')} />
      <div className="list" style={{ marginTop: 6 }}>
        {packsFor(ws).map((pk) => (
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
            {packs.includes(pk.id) ? (
              <span className="tag ok">{t('kitchen.added')}</span>
            ) : (
              <button className="btn btn-secondary btn-sm" onClick={() => useApp.getState().addPack(pk.id)}>
                <Plus size={15} />
                {t('kitchen.addPack')}
              </button>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

function TeamPage() {
  const { t } = useT();
  const staff = useApp((s) => s.staff);
  const staffPin = useApp((s) => !!s.settings.staffPin);
  const updateSettings = useApp((s) => s.updateSettings);
  return (
    <>
      <PageHead
        title={t('kitchen.team')}
        sub={t('kitchen.staffCount', { n: staff.length })}
        add={{ label: t('kitchen.addStaff'), run: () => useUi.getState().set({ staffEditor: { staffId: null } }) }}
      />
      <div className="card" style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 750 }}>{t('team.staffPin')}</div>
          <div className="faint" style={{ fontSize: 13, fontWeight: 600 }}>
            {t('team.staffPinHint')}
          </div>
        </div>
        <Switch on={staffPin} onChange={(v) => updateSettings({ staffPin: v }, true)} label={t('team.staffPin')} />
      </div>
      <div className="list" style={{ marginTop: 12 }}>
        {staff.map((s) => (
          <button key={s.id} className="row" onClick={() => useUi.getState().set({ staffEditor: { staffId: s.id } })}>
            <Avatar initials={s.initials} color={s.color} photo={s.photo} />
            <span className="row-main">
              <span className="row-title" style={{ display: 'block' }}>
                {s.name}
              </span>
              <span className="row-sub" style={{ display: 'block' }}>
                {s.role === 'manager' ? t('login.bothWs') : t(`role.${s.role}`)} · {s.initials}
              </span>
            </span>
            <span className="row-end">
              <span className={`tag role-${s.role}`}>{t(`role.${s.role}`)}</span>
              <ChevronRight size={18} />
            </span>
          </button>
        ))}
      </div>
    </>
  );
}

function LogPage() {
  const { t, lang } = useT();
  const audit = useApp((s) => s.audit);
  const tz = useApp((s) => s.settings.timeZone);
  const now = useNow(60_000);
  return (
    <>
      <PageHead title={t('kitchen.changeLog')} />
      <div className="list" style={{ marginTop: 6 }}>
        {audit.length ? (
          audit.slice(0, 100).map((a) => (
            <div key={a.id} className="row" style={{ minHeight: 48 }}>
              <span className="row-main">
                <span className="row-title" style={{ display: 'block', fontSize: 14, whiteSpace: 'normal', lineHeight: 1.3 }}>
                  {t(a.key as StringKey, a.vars)}
                </span>
              </span>
              <span className="row-end" style={{ fontSize: 12.5, fontWeight: 650 }}>
                {whenText(a.at, now, lang, tz)}
              </span>
            </div>
          ))
        ) : (
          <div className="row faint" style={{ minHeight: 48, fontWeight: 600 }}>
            {t('kitchen.changeLogEmpty')}
          </div>
        )}
      </div>
    </>
  );
}

function AboutPage() {
  const { t } = useT();
  const reset = async () => {
    if (!window.confirm(t('kitchen.resetConfirm'))) return;
    rememberPrinter(null);
    await usePrinter.getState().disconnect();
    useUi.getState().resetForSession();
    resetSupport();
    useApp.getState().reset();
  };
  return (
    <>
      <PageHead title={t('kitchen.about')} />
      <div className="card" style={{ marginTop: 6 }}>
        <div className="muted" style={{ fontSize: 14, fontWeight: 550, lineHeight: 1.5 }}>
          {t('kitchen.aboutBody')}
        </div>
        <button className="btn btn-danger btn-block" style={{ marginTop: 14 }} onClick={() => void reset()}>
          <RotateCcw size={17} />
          {t('kitchen.reset')}
        </button>
      </div>
    </>
  );
}
