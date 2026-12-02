import { Search, X } from 'lucide-react';
import { useMemo } from 'react';
import { CATEGORIES } from '../../data/categories';
import { productName } from '../../domain/labels';
import { fold } from '../../domain/voice';
import { activeStaff, useApp } from '../../state/appStore';
import { useUi } from '../../state/uiStore';
import { PrinterPill, ProductTile } from '../components/bits';
import { Avatar, Emblem } from '../components/primitives';
import { dayMonthLong, weekdayLong } from '../../domain/format';
import { greetingKey, useNow, useT } from '../hooks';

export function Home() {
  const { t, lang } = useT();
  const products = useApp((s) => s.products);
  const usage = useApp((s) => s.usage);
  const kitchen = useApp((s) => s.settings.kitchenName);
  const tz = useApp((s) => s.settings.timeZone);
  const me = useApp(activeStaff);
  const category = useUi((s) => s.category);
  const search = useUi((s) => s.search);
  const setUi = useUi((s) => s.set);
  const now = useNow(60_000);

  const open = (productId: string) => setUi({ printSheet: { productId } });

  const usedCats = useMemo(() => CATEGORIES.filter((c) => products.some((p) => p.categoryId === c.id)), [products]);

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

  const firstName = me?.name.replace(/^Chef\s+/i, '').split(' ')[0];

  return (
    <div className="screen">
      <div className="topbar">
        <Emblem />
        <div className="topbar-title">
          <div className="k">{kitchen}</div>
          <div className="d">
            {weekdayLong(now, lang, tz)} {dayMonthLong(now, lang, tz)}
          </div>
        </div>
        <PrinterPill onClick={() => useUi.getState().setTab('printer')} />
        {me && (
          <button className="me-btn" onClick={() => setUi({ staffPickerOpen: true })} aria-label={t('staff.switch')}>
            <Avatar initials={me.initials} color={me.color} size="sm" />
          </button>
        )}
      </div>

      <h1 className="greet">
        {t(greetingKey(now, tz))}
        {firstName ? `, ${firstName}` : ''}
      </h1>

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

      {!search && (
        <div className="chips" role="tablist">
          <button className={`chip${category === 'all' ? ' active' : ''}`} onClick={() => setUi({ category: 'all' })}>
            {t('home.all')}
          </button>
          {usedCats.map((c) => (
            <button
              key={c.id}
              className={`chip${category === c.id ? ' active' : ''}`}
              onClick={() => setUi({ category: c.id })}
            >
              <span className="e">{c.emoji}</span>
              {c.names[lang]}
            </button>
          ))}
        </div>
      )}

      {!search && category === 'all' && mostUsed.length > 0 && (
        <>
          <div className="section-h">
            <span className="t">{t('home.mostUsed')}</span>
          </div>
          <div className="rail">
            {mostUsed.map((p) => (
              <ProductTile key={p.id} product={p} lang={lang} onClick={() => open(p.id)} />
            ))}
          </div>
        </>
      )}

      <div className="section-h">
        <span className="t">
          {search
            ? `“${search}”`
            : category === 'all'
              ? t('home.all')
              : CATEGORIES.find((c) => c.id === category)?.names[lang]}
        </span>
        <span className="a">{t('kitchen.productsCount', { n: shown.length })}</span>
      </div>

      {shown.length ? (
        <div className="grid">
          {shown.map((p) => (
            <ProductTile key={p.id} product={p} lang={lang} onClick={() => open(p.id)} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <span className="big">🔎</span>
          <div style={{ color: 'var(--text)', fontWeight: 750 }}>{t('home.noResults', { q: search })}</div>
          <div>{t('home.noResultsHint')}</div>
        </div>
      )}
    </div>
  );
}
