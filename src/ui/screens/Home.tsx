import { motion } from 'motion/react';
import { ChevronLeft, Pencil, Plus, Search, X } from 'lucide-react';
import { useMemo, type CSSProperties } from 'react';
import { isDryStore } from '../../data/categories';
import { isManager } from '../../domain/access';
import { productName } from '../../domain/labels';
import type { Lang } from '../../domain/types';
import { fold } from '../../domain/voice';
import { activeStaff, useApp } from '../../state/appStore';
import { useUi } from '../../state/uiStore';
import { ProductTile } from '../components/bits';
import { useCategory, useT, useWsCategories, useWsProducts } from '../hooks';
import { OpenPacksCard } from './OpenPacks';

/**
 * Home: search, then the categories (managers also get Add category). A
 * category shows its products; tapping one opens the print sheet.
 */
export function Home() {
  const { t, lang } = useT();
  const products = useWsProducts();
  const me = useApp(activeStaff);
  const category = useUi((s) => s.category);
  const search = useUi((s) => s.search);
  const setUi = useUi((s) => s.set);
  const manager = useUi((s) => isManager(me) || s.managerUnlocked);
  const wsCats = useWsCategories();

  const open = (productId: string) => setUi({ printSheet: { productId } });

  const cats = useMemo(
    () => wsCats.map((c) => ({ ...c, count: products.filter((p) => p.categoryId === c.id).length })),
    [wsCats, products],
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
  const title = cat ? cat.names[lang] : t('home.allProducts');

  return (
    <div className="screen">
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
        <div className="cat-grid">
          {cats.map((c, i) => (
            <motion.button
              key={c.id}
              className={`cat-tile${c.count ? '' : ' empty'}`}
              style={{ '--c': c.color } as CSSProperties}
              onClick={() => setUi({ category: c.id })}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.02 * i }}
              whileTap={{ scale: 0.96 }}
            >
              <span className="cat-e" aria-hidden>
                {c.emoji}
              </span>
              <span className="cat-n">{c.names[lang]}</span>
            </motion.button>
          ))}
          {/* Staff can't add categories, so they don't see it. */}
          {manager && (
            <motion.button
              className="cat-tile add"
              onClick={() => setUi({ categoryEditor: { categoryId: null } })}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.02 * cats.length }}
              whileTap={{ scale: 0.96 }}
            >
              <span className="cat-e" aria-hidden>
                <Plus size={19} strokeWidth={2.6} />
              </span>
              <span className="cat-n">{t('home.addCategory')}</span>
            </motion.button>
          )}
        </div>
      ) : (
        <>
          <div className="cat-head">
            <button className="icon-btn" onClick={() => setUi({ category: null })} aria-label={t('home.categories')}>
              <ChevronLeft size={22} />
            </button>
            <span className="cat-head-t">{title}</span>
            <span className="a">{t('kitchen.productsCount', { n: shown.length })}</span>
            {cat && manager && (
              <button
                className="icon-btn"
                onClick={() => setUi({ categoryEditor: { categoryId: cat.id } })}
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
              {manager && (
                <button className="btn btn-secondary" style={{ marginTop: 14 }} onClick={() => setUi({ productEditor: { productId: null, categoryId: cat.id } })}>
                  <Plus size={17} />
                  {t('kitchen.addProduct')}
                </button>
              )}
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
