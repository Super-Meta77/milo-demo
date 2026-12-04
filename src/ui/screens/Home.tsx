import { motion } from 'motion/react';
import { ChevronLeft, Globe, LayoutGrid, Lock, Mic, Pencil, Plus, Search, X } from 'lucide-react';
import { useMemo, type CSSProperties } from 'react';
import { isDryStore } from '../../data/categories';
import { firstName } from '../../data/demo';
import { isManager } from '../../domain/access';
import { dayMonthLong, weekdayLong } from '../../domain/format';
import { productName } from '../../domain/labels';
import type { Department, Lang } from '../../domain/types';
import { fold } from '../../domain/voice';
import { activeStaff, useApp } from '../../state/appStore';
import { useUi } from '../../state/uiStore';
import { PrinterPill, ProductTile, WorkspaceBadge } from '../components/bits';
import { Avatar, Emblem } from '../components/primitives';
import { Rail } from '../components/Rail';
import { greetingKey, useCategory, useNow, useT, useWorkspace, useWsCategories, useWsProducts } from '../hooks';
import { requireManager } from './Categories';
import { OpenPacksCard } from './OpenPacks';
import { HelpButton } from './Support';
import { switchWorkspace } from './StaffPicker';

const EXAMPLE: Record<Department, Record<Lang, string>> = {
  kitchen: { en: 'Hummus, two', tr: 'İki humus' },
  bar: { en: 'Oat milk, opened', tr: 'Yulaf sütü açıldı' },
};

export function Home() {
  const { t, lang } = useT();
  const ws = useWorkspace();
  const products = useWsProducts();
  const usage = useApp((s) => s.usage);
  const tz = useApp((s) => s.settings.timeZone);
  const me = useApp(activeStaff);
  const category = useUi((s) => s.category);
  const search = useUi((s) => s.search);
  const setUi = useUi((s) => s.set);
  const now = useNow(60_000);

  const open = (productId: string) => setUi({ printSheet: { productId } });
  const other: Department = ws === 'kitchen' ? 'bar' : 'kitchen';
  // Managers, or anyone who has just entered a manager PIN, skip the lock.
  const manager = useUi((s) => isManager(me) || s.managerUnlocked);
  const wsCats = useWsCategories();

  const cats = useMemo(
    () => wsCats.map((c) => ({ ...c, count: products.filter((p) => p.categoryId === c.id).length })),
    [wsCats, products],
  );
  // "All products" fills the rest of the last row, whatever the number of categories.
  const allSpan = 3 - (cats.length % 3);

  const mostUsed = useMemo(
    () =>
      products
        .filter((p) => (usage[p.id] ?? 0) > 0)
        .sort((a, b) => (usage[b.id] ?? 0) - (usage[a.id] ?? 0))
        .slice(0, 8),
    [products, usage],
  );

  const shown = useMemo(() => {
    const q = fold(search, lang);
    const list = products.filter((p) => {
      if (q) {
        const hay = [p.name, ...Object.values(p.names ?? {}), ...p.aliases].map((n) => fold(n, lang)).join(' ');
        return q.split(' ').every((w) => hay.includes(w));
      }
      return category === 'all' || p.categoryId === category;
    });
    return list.sort((a, b) => productName(a, lang).localeCompare(productName(b, lang), lang));
  }, [products, search, category, lang]);

  const cat = useCategory(category && category !== 'all' ? category : null);

  return (
    <div className="screen">
      <div className="topbar">
        <Emblem />
        <WorkspaceBadge ws={ws} canSwitch={isManager(me)} onSwitch={() => switchWorkspace(other, t, t(`ws.${other}`))} />
        <span style={{ flex: 1 }} />
        <PrinterPill onClick={() => useUi.getState().setTab('printer')} />
        <HelpButton />
        {me && (
          <button className="me-btn" onClick={() => setUi({ accountOpen: true })} aria-label={t('account.title')}>
            <Avatar initials={me.initials} color={me.color} photo={me.photo} size="sm" />
          </button>
        )}
      </div>

      <div className="greet-wrap">
        <h1 className="greet">
          {me ? t('login.hi', { name: firstName(me.name) }) : t(greetingKey(now, tz))}
          <motion.span
            className="wave"
            aria-hidden
            initial={{ rotate: 0 }}
            animate={{ rotate: [0, 16, -8, 14, 0] }}
            transition={{ delay: 0.4, duration: 1.1 }}
          >
            👋
          </motion.span>
        </h1>
        <div className="greet-sub">
          {t(greetingKey(now, tz))} · {weekdayLong(now, lang, tz)} {dayMonthLong(now, lang, tz)}
        </div>
      </div>

      <div className="search-row">
        <label className="search">
          <Search size={19} />
          <input
            value={search}
            onChange={(e) => setUi({ search: e.target.value })}
            placeholder={t('home.search', { n: products.length })}
            enterKeyHint="search"
            autoComplete="off"
          />
          {search && (
            <button onClick={() => setUi({ search: '' })} aria-label={t('common.close')} style={{ display: 'grid' }}>
              <X size={18} />
            </button>
          )}
        </label>
        <button className="search-mic" onClick={() => setUi({ voiceOpen: true })} aria-label={t('home.voiceSearch')}>
          <Mic size={21} strokeWidth={2.4} />
        </button>
      </div>

      {search ? (
        <>
          <div className="section-h">
            <span className="t">“{search}”</span>
            <span className="a">{t('kitchen.productsCount', { n: shown.length })}</span>
          </div>
          <ProductGrid list={shown} lang={lang} open={open} search={search} />
        </>
      ) : category === null ? (
        <>
          <div className="section-h">
            <span className="t">{t('home.categories')}</span>
          </div>
          <div className="cat-grid">
            {cats.map((c, i) => (
              <motion.button
                key={c.id}
                className={`cat-tile${c.count ? '' : ' empty'}`}
                style={{ '--c': c.color } as CSSProperties}
                onClick={() => setUi({ category: c.id })}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.02 * i }}
                whileTap={{ scale: 0.94 }}
              >
                <span className="cat-e" aria-hidden>
                  {c.emoji}
                </span>
                <span className="cat-n">{c.names[lang]}</span>
                <span className="cat-c">{c.count}</span>
              </motion.button>
            ))}
            <motion.button
              className={`cat-tile all${allSpan === 1 ? ' narrow' : ''}`}
              style={{ gridColumn: `span ${allSpan}` }}
              onClick={() => setUi({ category: 'all' })}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.16 }}
              whileTap={{ scale: 0.94 }}
            >
              <span className="cat-e" aria-hidden>
                <LayoutGrid size={24} />
              </span>
              <span className="cat-n">{t('home.allProducts')}</span>
              <span className="cat-c">{products.length}</span>
            </motion.button>
          </div>
          <button className="add-cat" onClick={() => requireManager(() => setUi({ categoryEditor: { categoryId: null } }))}>
            <Plus size={17} strokeWidth={2.6} />
            {t('home.addCategory')}
            {!manager && <Lock size={13} className="add-cat-lock" aria-label={t('gate.managerOnly')} />}
          </button>

          {mostUsed.length > 0 && (
            <>
              <Rail title={t('home.mostUsed')} backLabel={t('common.back')} nextLabel={t('common.more')}>
                {mostUsed.map((p) => (
                  <ProductTile key={p.id} product={p} lang={lang} onClick={() => open(p.id)} />
                ))}
              </Rail>
            </>
          )}

          <button className="ask-milo" onClick={() => setUi({ voiceOpen: true })}>
            <span className="ask-mic">
              <Mic size={30} strokeWidth={2.4} />
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="ask-t">{t('home.askMilo')}</span>
              <span className="ask-s">{t('home.askMiloHint', { example: EXAMPLE[ws][lang] })}</span>
              <span className="ask-lang">
                <Globe size={13} />
                {t('home.anyLanguage')}
              </span>
            </span>
          </button>
        </>
      ) : (
        <>
          <div className="cat-head">
            <button className="icon-btn" onClick={() => setUi({ category: null })} aria-label={t('home.categories')}>
              <ChevronLeft size={22} />
            </button>
            {cat && (
              <span className="cat-head-e" style={{ '--c': cat.color } as CSSProperties}>
                {cat.emoji}
              </span>
            )}
            <span className="cat-head-t">{cat ? cat.names[lang] : t('home.allProducts')}</span>
            <span className="a">{t('kitchen.productsCount', { n: shown.length })}</span>
            {cat && (
              <button
                className="icon-btn"
                onClick={() => requireManager(() => setUi({ categoryEditor: { categoryId: cat.id } }))}
                aria-label={t('catEditor.edit')}
                title={t('catEditor.edit')}
              >
                <Pencil size={17} />
              </button>
            )}
          </div>
          {/* The dry store, or any category with opened packs: what's open, and what runs out next. */}
          {cat && <OpenPacksCard categoryId={cat.id} always={isDryStore(cat.id)} />}
          {cat && !shown.length ? (
            <div className="empty">
              <span className="big">{cat.emoji}</span>
              <div style={{ color: 'var(--text)', fontWeight: 750 }}>{t('home.catEmpty', { name: cat.names[lang] })}</div>
              <div>{t('home.catEmptyHint')}</div>
              <button
                className="btn btn-secondary"
                style={{ marginTop: 14 }}
                onClick={() => requireManager(() => setUi({ productEditor: { productId: null, categoryId: cat.id } }))}
              >
                <Plus size={17} />
                {t('kitchen.addProduct')}
                {!manager && <Lock size={13} style={{ opacity: 0.6 }} />}
              </button>
            </div>
          ) : (
            <ProductGrid list={shown} lang={lang} open={open} search="" />
          )}
        </>
      )}
    </div>
  );
}

function ProductGrid({
  list,
  lang,
  open,
  search,
}: {
  list: ReturnType<typeof useWsProducts>;
  lang: Lang;
  open: (id: string) => void;
  search: string;
}) {
  const { t } = useT();
  if (!list.length) {
    return (
      <div className="empty">
        <span className="big">🔎</span>
        {search && <div style={{ color: 'var(--text)', fontWeight: 750 }}>{t('home.noResults', { q: search })}</div>}
        <div>{t('home.noResultsHint')}</div>
      </div>
    );
  }
  return (
    <div className="grid">
      {list.map((p) => (
        <ProductTile key={p.id} product={p} lang={lang} onClick={() => open(p.id)} />
      ))}
    </div>
  );
}
