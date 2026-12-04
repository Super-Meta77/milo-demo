import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Bluetooth, Check, ChefHat, Martini, MonitorSmartphone } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DEMO_PACKS, packsFor } from '../../data/packs';
import { computeUseBy } from '../../domain/shelfLife';
import { toMinute } from '../../domain/time';
import type { Lang, LabelRecord } from '../../domain/types';
import { webBluetoothAvailable } from '../../printing/drivers/zebraBle';
import { useApp } from '../../state/appStore';
import { usePrinter } from '../../state/printerStore';
import { LabelPreview } from '../components/LabelPreview';
import { Emblem, Segmented } from '../components/primitives';
import { useT } from '../hooks';
import { rememberPrinter } from '../printerPref';

type Step = 'welcome' | 'kitchen' | 'packs' | 'printer';

/** The hero is drawn at this height; on shorter screens it shrinks and its art scales with it. */
const HERO_H = 330;

/** Ref for the hero: scales its art to the height it got, so the buttons below always fit. */
function fitHero(el: HTMLDivElement | null) {
  if (!el) return;
  const fit = () => el.style.setProperty('--hs', String(Math.min(1, el.clientHeight / HERO_H)));
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(el);
  return () => ro.disconnect();
}

function sample(id: string, en: string, tr: string, emoji: string, hoursAgo: number, staff: string, contains: LabelRecord['allergens']): LabelRecord {
  const preppedAt = toMinute(Date.now() - hoursAgo * 3_600_000);
  return {
    id,
    productId: id,
    department: 'kitchen',
    productName: en,
    productNames: { en, tr },
    emoji,
    categoryId: 'meat',
    storage: 'chilled',
    dateKind: 'useBy',
    preppedAt,
    useBy: computeUseBy(preppedAt, { amount: 2, unit: 'days' }, 'exact', 'Europe/London'),
    staffId: staff,
    staffInitials: staff,
    allergens: contains,
    showAllergens: true,
    quantity: 1,
    createdAt: preppedAt,
    reprints: [],
    status: 'printed',
  };
}

const fade = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -24 },
  transition: { duration: 0.28, ease: [0.2, 0.7, 0.2, 1] as const },
};

export function Onboarding() {
  const { t, lang } = useT();
  const finishSetup = useApp((s) => s.finishSetup);
  const updateSettings = useApp((s) => s.updateSettings);
  const [step, setStep] = useState<Step>('welcome');
  const [name, setName] = useState('');
  const [packs, setPacks] = useState<string[]>(['turkish', 'drystore', 'bar']);
  const conn = usePrinter((s) => s.conn);
  const driverKind = usePrinter((s) => s.driverKind);
  const printerError = usePrinter((s) => s.error);

  const samples = useMemo(
    () => [
      sample('K7TA', 'Lamb shish', 'Kuzu şiş', '🍢', 1, 'SG', ['milk']),
      sample('H3MU', 'Hummus', 'Humus', '🫘', 3, 'AK', ['sesame']),
    ],
    [],
  );

  const setLang = (l: Lang) => updateSettings({ lang: l });

  const openDemo = async () => {
    finishSetup({ kitchenName: 'Anatolia Grill', lang, packs: DEMO_PACKS, demo: true });
    rememberPrinter('demo');
    await usePrinter.getState().useDemo();
  };

  const finish = () => {
    finishSetup({ kitchenName: name.trim() || (lang === 'tr' ? 'Mutfağım' : 'My kitchen'), lang, packs, demo: false });
  };

  const stepIndex = step === 'kitchen' ? 1 : step === 'packs' ? 2 : 3;
  const back = () => setStep(step === 'printer' ? 'packs' : step === 'packs' ? 'kitchen' : 'welcome');

  return (
    <div className="onb">
      <AnimatePresence mode="wait">
        {step === 'welcome' ? (
          <motion.div key="welcome" {...fade} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Segmented<Lang>
                value={lang}
                onChange={setLang}
                style={{ width: 118 }}
                options={[
                  { value: 'en', label: 'EN' },
                  { value: 'tr', label: 'TR' },
                ]}
              />
            </div>
            <div className="hero" ref={fitHero}>
              <div className="hero-in">
                <div className="glow" />
                <motion.div
                  className="float-label a"
                initial={{ opacity: 0, y: 30, rotate: -2 }}
                animate={{ opacity: 1, y: 0, rotate: -9 }}
                transition={{ delay: 0.15, type: 'spring', damping: 16 }}
              >
                  <LabelPreview record={samples[0]} width={170} sizeId="40x30" />
                </motion.div>
                <motion.div
                  className="float-label b"
                  initial={{ opacity: 0, y: 30, rotate: 2 }}
                  animate={{ opacity: 1, y: 0, rotate: 7 }}
                  transition={{ delay: 0.28, type: 'spring', damping: 16 }}
                >
                  <LabelPreview record={samples[1]} width={170} sizeId="40x30" />
                </motion.div>
                <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 14 }}>
                  <Emblem className="emblem-big" />
                </motion.div>
              </div>
            </div>
            <h1 className="onb-title">
              {lang === 'tr' ? (
                <>
                  Elveda,
                  <br />
                  <span className="strike">keçeli kalem.</span>
                </>
              ) : (
                <>
                  Goodbye,
                  <br />
                  <span className="strike">marker pen.</span>
                </>
              )}
            </h1>
            <p className="onb-body">{t('welcome.body')}</p>
            <div className="onb-actions" style={{ marginTop: 26 }}>
              <button className="btn btn-primary btn-lg btn-block" onClick={openDemo}>
                {t('welcome.demo')}
              </button>
              <button className="btn btn-secondary btn-block" onClick={() => setStep('kitchen')}>
                {t('welcome.setup')}
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div key={step} {...fade} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <button className="icon-btn" onClick={back} aria-label={t('common.back')}>
                <ArrowLeft size={20} />
              </button>
              <span className="eyebrow">{t('setup.step', { n: stepIndex })}</span>
            </div>
            <div className="progress">
              {[1, 2, 3].map((i) => (
                <i key={i} className={i <= stepIndex ? 'on' : ''} />
              ))}
            </div>

            {step === 'kitchen' && (
              <>
                <h1 className="h1">{t('setup.kitchenTitle')}</h1>
                <p className="onb-body" style={{ marginTop: 6 }}>
                  {t('setup.kitchenBody')}
                </p>
                <div className="field" style={{ marginTop: 22 }}>
                  <label htmlFor="kname">{t('setup.kitchenName')}</label>
                  <input
                    id="kname"
                    className="input"
                    value={name}
                    placeholder={t('setup.kitchenPlaceholder')}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="off"
                  />
                </div>
                <div className="field">
                  <span className="lbl">{t('setup.language')}</span>
                  <Segmented<Lang>
                    value={lang}
                    onChange={setLang}
                    options={[
                      { value: 'en', label: 'English' },
                      { value: 'tr', label: 'Türkçe' },
                    ]}
                  />
                </div>
                <div className="onb-actions">
                  <button className="btn btn-primary btn-lg btn-block" onClick={() => setStep('packs')}>
                    {t('common.continue')}
                  </button>
                </div>
              </>
            )}

            {step === 'packs' && (
              <>
                <h1 className="h1">{t('setup.packsTitle')}</h1>
                <p className="onb-body" style={{ marginTop: 6 }}>
                  {t('setup.packsBody')}
                </p>
                {(['kitchen', 'bar'] as const).map((ws) => (
                  <div key={ws}>
                    <div className="pack-group">
                      {ws === 'bar' ? <Martini size={15} /> : <ChefHat size={15} />}
                      {t(`ws.${ws}`)}
                    </div>
                    <div className="pack-grid">
                      {packsFor(ws).map((p) => {
                        const on = packs.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            className={`pack${on ? ' active' : ''}`}
                            onClick={() => setPacks(on ? packs.filter((x) => x !== p.id) : [...packs, p.id])}
                            aria-pressed={on}
                          >
                            <span className="e">{p.emoji}</span>
                            <span className="t">{p.names[lang]}</span>
                            <span className="s">{p.blurb[lang]}</span>
                            <span className="s">{t('setup.items', { n: p.products.length })}</span>
                            <span className="tick">{on && <Check size={14} strokeWidth={3.2} />}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                <div className="onb-actions">
                  <button className="btn btn-primary btn-lg btn-block" disabled={!packs.length} onClick={() => setStep('printer')}>
                    {t('common.continue')}
                  </button>
                </div>
              </>
            )}

            {step === 'printer' && (
              <>
                <h1 className="h1">{t('setup.printerTitle')}</h1>
                <p className="onb-body" style={{ marginTop: 6 }}>
                  {t('setup.printerBody')}
                </p>
                <div style={{ display: 'grid', gap: 10, marginTop: 22 }}>
                  <button
                    className="option-card"
                    disabled={!webBluetoothAvailable()}
                    onClick={async () => {
                      await usePrinter.getState().connectZebra();
                      if (usePrinter.getState().driverKind === 'zebra') rememberPrinter('zebra');
                    }}
                    style={driverKind === 'zebra' ? { borderColor: 'var(--green)' } : undefined}
                  >
                    <span className="ic" style={{ background: 'color-mix(in srgb, var(--blue) 14%, transparent)', color: 'var(--blue)' }}>
                      <Bluetooth size={22} />
                    </span>
                    <span style={{ flex: 1 }}>
                      <div className="t">{t('printer.connectZebra')}</div>
                      <div className="s">{webBluetoothAvailable() ? t('printer.connectZebraHint') : t('printer.noBluetooth')}</div>
                    </span>
                    {driverKind === 'zebra' && conn === 'connected' && <Check color="var(--green)" />}
                  </button>
                  <button
                    className="option-card"
                    onClick={async () => {
                      rememberPrinter('demo');
                      await usePrinter.getState().useDemo();
                    }}
                    style={driverKind === 'demo' ? { borderColor: 'var(--green)' } : undefined}
                  >
                    <span className="ic" style={{ background: 'color-mix(in srgb, var(--green) 14%, transparent)', color: 'var(--green)' }}>
                      <MonitorSmartphone size={22} />
                    </span>
                    <span style={{ flex: 1 }}>
                      <div className="t">{t('printer.useDemo')}</div>
                      <div className="s">Zebra ZD411d · {t('printer.simulated')}</div>
                    </span>
                    {driverKind === 'demo' && (conn === 'connected' ? <Check color="var(--green)" /> : <span className="faint">…</span>)}
                  </button>
                  {printerError && <div className="notice bad">{t('printer.zebraFailed', { error: printerError })}</div>}
                </div>
                <div className="onb-actions">
                  <button className="btn btn-primary btn-lg btn-block" onClick={finish}>
                    {t('setup.finish')}
                  </button>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
