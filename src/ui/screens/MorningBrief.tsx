import { motion } from 'motion/react';
import { Sparkles, Square, TriangleExclamationPoint, Volume2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { firstName } from '../../data/demo';
import { productName } from '../../domain/labels';
import { calendarDayDiff } from '../../domain/time';
import { activeStaff, useApp } from '../../state/appStore';
import { useUi } from '../../state/uiStore';
import { CloseButton, Emblem } from '../components/primitives';
import { greetingKey, useNow, useT, useWsLabels } from '../hooks';
import { copies, expiringGroups, printedOn } from '../labelGroups';
import { CheckOffButton, LabelRow } from './Today';

/**
 * Stage 4 preview: "Good morning, Chef". Built only from the label log,
 * so it says what was printed and when, never what is left in the fridge.
 */
export function MorningBrief() {
  const { t, lang } = useT();
  const labels = useWsLabels();
  const me = useApp(activeStaff);
  const products = useApp((s) => s.products);
  const tz = useApp((s) => s.settings.timeZone);
  const now = useNow(60_000);
  const [speaking, setSpeaking] = useState(false);
  const close = () => useUi.getState().set({ briefOpen: false });
  const g = useMemo(() => expiringGroups(labels, now, tz), [labels, now, tz]);
  const yesterday = useMemo(() => printedOn(labels, now, tz, -1), [labels, now, tz]);

  const top = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of labels) {
      if (calendarDayDiff(l.createdAt, now, tz) <= 7) counts.set(l.productId, (counts.get(l.productId) ?? 0) + l.quantity);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([id, n]) => {
        const p = products.find((x) => x.id === id);
        const l = labels.find((x) => x.productId === id);
        return { id, n, emoji: p?.emoji ?? l?.emoji ?? '🏷️', name: p ? productName(p, lang) : (l?.productName ?? id) };
      });
  }, [labels, products, now, tz, lang]);

  const lines = [
    g.expired.length ? t('brief.sumExpired', { n: copies(g.expired) }) : null,
    g.today.length ? t('brief.sumToday', { n: copies(g.today) }) : t('brief.sumNone'),
    g.tomorrow.length ? t('brief.sumTomorrow', { n: copies(g.tomorrow) }) : null,
    yesterday.length ? t('brief.sumYesterday', { n: copies(yesterday) }) : null,
  ].filter((x): x is string => !!x);

  const title = t('brief.title', { greeting: t(greetingKey(now, tz)), name: me ? firstName(me.name) : 'Chef' });
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  const speak = () => {
    if (!canSpeak) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(`${title}. ${lines.join(' ')}`);
    u.lang = lang === 'tr' ? 'tr-TR' : 'en-GB';
    u.rate = 1;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    setSpeaking(true);
  };

  const open = (id: string) => useUi.getState().set({ briefOpen: false, labelDetailId: id });
  const max = top[0]?.n ?? 1;

  return (
    <motion.div
      className="overlay brief"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 30 }}
      transition={{ type: 'spring', damping: 30, stiffness: 320 }}
    >
      <div className="screen" style={{ paddingBottom: 'calc(var(--sab) + 28px)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 18px 0 22px' }}>
          <div style={{ flex: 1 }}>
            <span className="preview-badge">
              <Sparkles size={11} />
              {t('brief.badge')}
            </span>
            <h1 className="h1">{title}</h1>
          </div>
          <CloseButton onClick={close} label={t('common.close')} />
        </div>

        <div className="bubble-row" style={{ marginTop: 18 }}>
          <Emblem />
          <motion.div className="bubble" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
            {lines.map((l) => (
              <p key={l}>{l}</p>
            ))}
            {canSpeak && (
              <button className="btn btn-secondary btn-sm" style={{ marginTop: 10 }} onClick={speak}>
                {speaking ? <Square size={14} /> : <Volume2 size={16} />}
                {speaking ? t('brief.stop') : t('brief.read')}
              </button>
            )}
          </motion.div>
        </div>

        {g.expired.length > 0 && (
          <>
            <div className="group-h expired">
              <TriangleExclamationPoint size={14} />
              {t('brief.binNow')}
              <span className="count">{copies(g.expired)}</span>
            </div>
            <div className="list">
              {g.expired.map((l) => (
                <LabelRow key={l.id} label={l} now={now} onClick={() => open(l.id)} action={<CheckOffButton label={l} />} />
              ))}
            </div>
          </>
        )}
        {g.today.length > 0 && (
          <>
            <div className="group-h today">
              {t('brief.today')}
              <span className="count">{copies(g.today)}</span>
            </div>
            <div className="list">
              {g.today.map((l) => (
                <LabelRow key={l.id} label={l} now={now} onClick={() => open(l.id)} />
              ))}
            </div>
          </>
        )}
        {g.tomorrow.length > 0 && (
          <>
            <div className="group-h tomorrow">
              {t('brief.tomorrow')}
              <span className="count">{copies(g.tomorrow)}</span>
            </div>
            <div className="list">
              {g.tomorrow.map((l) => (
                <LabelRow key={l.id} label={l} now={now} onClick={() => open(l.id)} />
              ))}
            </div>
          </>
        )}

        {top.length > 0 && (
          <>
            <div className="group-h">{t('brief.top')}</div>
            <div className="list bars">
              {top.map((x, i) => (
                <div key={x.id} style={{ display: 'contents' }}>
                  <div className="bar-row">
                    <span style={{ fontSize: 18 }}>{x.emoji}</span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.name}</span>
                    <span className="faint tabular">{x.n}</span>
                    <span className="bar-track">
                      <motion.i
                        initial={{ width: 0 }}
                        animate={{ width: `${(x.n / max) * 100}%` }}
                        transition={{ delay: 0.25 + i * 0.07, duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }}
                      />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <p className="footnote">{t('brief.footer')}</p>
      </div>
    </motion.div>
  );
}
