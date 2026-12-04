import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Globe, Mic, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { englishName, productName } from '../../domain/labels';
import { parseVoiceCommand, type VoiceProduct, type VoiceResult } from '../../domain/voice';
import type { Department, Lang } from '../../domain/types';
import { useUi } from '../../state/uiStore';
import { StorageIcon } from '../components/bits';
import { CloseButton, Segmented, Thumb } from '../components/primitives';
import { useCategory, useT, useWorkspace, useWsProducts } from '../hooks';

/* Minimal Web Speech API types: not every TypeScript DOM lib ships them. */
interface SpeechAlt {
  transcript: string;
}
interface SpeechResultLike {
  isFinal: boolean;
  length: number;
  [i: number]: SpeechAlt;
}
interface SpeechEventLike {
  results: { length: number; [i: number]: SpeechResultLike };
}
interface Recognizer {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognizerCtor = new () => Recognizer;

function recognizerCtor(): RecognizerCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognizerCtor; webkitSpeechRecognition?: RecognizerCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Try-it phrases, per workspace and spoken language. Only those that match a product here are shown. */
const PHRASES: Record<Department, Record<Lang, string[]>> = {
  kitchen: {
    en: ['Bolognese, two', 'Chicken shish, three, frozen', 'Hummus', 'Chix salad for me', 'Lentil soup times four', 'Flour opened'],
    tr: ['İki bolonez sos', 'Üç tavuk şiş dondurulmuş', 'Kuzu şiş iki', 'Mercimek çorbası dört tane', 'Cacık iki', 'Un açıldı'],
  },
  bar: {
    en: ['Oat milk opened', 'Lime juice, two', 'Sugar syrup', 'Espresso martini batch', 'Mint, three'],
    tr: ['Yulaf sütü açıldı', 'İki lime suyu', 'Şeker şurubu', 'Espresso martini bazı', 'Üç nane'],
  },
};

export function Voice() {
  const { t, lang } = useT();
  const ws = useWorkspace();
  const products = useWsProducts();
  // What you speak is separate from the app language; the label is English either way.
  const [spoken, setSpoken] = useState<Lang>(lang);
  const close = () => useUi.getState().set({ voiceOpen: false });
  const Ctor = useMemo(recognizerCtor, []);
  const recRef = useRef<Recognizer | null>(null);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [result, setResult] = useState<VoiceResult | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [typing, setTyping] = useState(false);

  const vocab: VoiceProduct[] = useMemo(
    () => products.map((p) => ({ id: p.id, names: [p.name, ...Object.values(p.names ?? {}), ...p.aliases].filter(Boolean) as string[] })),
    [products],
  );
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const phrases = useMemo(
    () => PHRASES[ws][spoken].filter((ph) => parseVoiceCommand(ph, spoken, vocab).productId),
    [ws, spoken, vocab],
  );

  useEffect(() => () => recRef.current?.abort(), []);

  const best = (candidates: string[]): VoiceResult => {
    const parsed = candidates.filter(Boolean).map((c) => parseVoiceCommand(c, spoken, vocab));
    parsed.sort((a, b) => Number(!!b.productId) - Number(!!a.productId) || b.confidence - a.confidence);
    return parsed[0] ?? parseVoiceCommand('', spoken, vocab);
  };

  const start = () => {
    if (!Ctor || listening) return;
    setResult(null);
    setInterim('');
    setBlocked(false);
    const rec = new Ctor();
    rec.lang = spoken === 'tr' ? 'tr-TR' : 'en-GB';
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 3;
    let candidates: string[] = [];
    rec.onresult = (e) => {
      const rs = Array.from({ length: e.results.length }, (_, i) => e.results[i]);
      setInterim(rs.map((r) => r[0]?.transcript ?? '').join(' ').trim());
      const maxAlt = Math.max(1, ...rs.map((r) => r.length));
      candidates = Array.from({ length: maxAlt }, (_, a) =>
        rs.map((r) => r[Math.min(a, r.length - 1)]?.transcript ?? '').join(' ').trim(),
      );
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') setBlocked(true);
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
      if (candidates.length) {
        const r = best(candidates);
        setInterim(r.transcript);
        setResult(r);
      }
    };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  const stop = () => recRef.current?.stop();

  /** Without a microphone: type the phrase out as if heard, then parse it. */
  const simulate = (phrase: string) => {
    if (typing || listening) return;
    setResult(null);
    setTyping(true);
    const words = phrase.split(' ');
    words.forEach((_, i) =>
      setTimeout(() => {
        setInterim(words.slice(0, i + 1).join(' '));
        if (i === words.length - 1) {
          setTyping(false);
          setResult(best([phrase]));
        }
      }, 160 + i * 190),
    );
  };

  const go = (r: VoiceResult, productId = r.productId) => {
    if (!productId) return;
    useUi.getState().set({
      voiceOpen: false,
      printSheet: { productId, quantity: r.quantity, storage: r.storage ?? undefined, heard: r.transcript },
    });
  };

  const product = result?.productId ? byId.get(result.productId) : undefined;
  // Heard "defrosted" or "frozen" for a product that isn't kept that way: the print sheet uses its default.
  const heardStorage = product && result?.storage && product.shelfLife[result.storage] ? result.storage : product?.defaultStorage ?? 'chilled';
  const cat = useCategory(product?.categoryId);

  return (
    <motion.div
      className="overlay voice"
      initial={{ opacity: 0, scale: 1.04 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.22 }}
      style={{ paddingTop: 'var(--sat)', paddingBottom: 'calc(var(--sab) + 16px)' }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 18px 0 22px' }}>
        <div style={{ flex: 1 }}>
          <span className="preview-badge">
            <Sparkles size={11} />
            {t('voice.badge')}
          </span>
          <h1 className="h1">{t('voice.title')}</h1>
        </div>
        <CloseButton onClick={close} label={t('common.close')} />
      </div>

      <div className="voice-lang">
        <span className="voice-lang-l">{t('voice.speak')}</span>
        <Segmented<Lang>
          value={spoken}
          onChange={(l) => {
            recRef.current?.abort();
            setResult(null);
            setInterim('');
            setSpoken(l);
          }}
          style={{ width: 170 }}
          options={[
            { value: 'en', label: 'English' },
            { value: 'tr', label: 'Türkçe' },
          ]}
        />
      </div>
      <div className="any-lang">
        <Globe size={14} />
        {t('voice.anyLanguage')}
      </div>

      <div className="voice-center">
        <div className="transcript" aria-live="polite">
          {interim ? (
            <>“{interim}”</>
          ) : (
            <span className="q">{Ctor ? t('voice.typeHint') : t('voice.try')}</span>
          )}
        </div>

        <motion.button
          className={`mic-btn${listening ? ' on' : ''}`}
          disabled={!Ctor}
          style={!Ctor ? { opacity: 0.45 } : undefined}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            start();
          }}
          onPointerUp={stop}
          onPointerCancel={stop}
          onContextMenu={(e) => e.preventDefault()}
          whileTap={{ scale: 0.94 }}
          aria-label={t('voice.hold')}
        >
          {listening && (
            <>
              <span className="ring" />
              <span className="ring r2" />
              <span className="ring r3" />
            </>
          )}
          <Mic size={54} strokeWidth={2.2} />
        </motion.button>

        <div className="voice-state">
          {listening ? t('voice.listening') : Ctor ? t('voice.hold') : ''}
          {listening && (
            <div className="faint" style={{ fontSize: 13, fontWeight: 650, textAlign: 'center' }}>
              {t('voice.release')}
            </div>
          )}
        </div>

        <AnimatePresence mode="wait">
          {result && (
            <motion.div
              key={result.transcript}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              style={{ width: '100%' }}
            >
              {product ? (
                <button className="result-card" onClick={() => go(result)}>
                  <Thumb className="ps-emoji" emoji={product.emoji} photo={product.photo} color={cat?.color} />
                  <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                    <span className="ps-name" style={{ display: 'block', fontSize: 18 }}>
                      {productName(product, lang)}
                    </span>
                    <span className="ps-sub" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <StorageIcon kind={heardStorage} size={13} />
                      {t(`storage.${heardStorage}`)}
                    </span>
                    <span className="label-says">
                      {t('voice.labelSays')}: <b>{englishName(product).toUpperCase()}</b>
                    </span>
                  </span>
                  <span className="qty-badge">×{result.quantity}</span>
                  <ArrowRight size={22} color="var(--green)" />
                </button>
              ) : (
                <div className="notice warn">{t('voice.noMatch')}</div>
              )}
              {result.alternatives.length > 0 && (
                <div style={{ marginTop: 12, textAlign: 'center' }}>
                  <div className="eyebrow" style={{ marginBottom: 8 }}>
                    {t('voice.didYouMean')}
                  </div>
                  <div className="phrases">
                    {result.alternatives
                      .filter((id) => id !== result.productId)
                      .slice(0, 3)
                      .map((id) => {
                        const p = byId.get(id);
                        return p ? (
                          <button key={id} className="phrase" onClick={() => go(result, id)}>
                            {p.emoji} {productName(p, lang)}
                          </button>
                        ) : null;
                      })}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div style={{ padding: '0 20px' }}>
        {(!Ctor || blocked) && (
          <div className="notice info" style={{ marginBottom: 12 }}>
            {blocked ? t('voice.micBlocked') : t('voice.unsupported')}
          </div>
        )}
        <div className="eyebrow" style={{ textAlign: 'center', marginBottom: 10 }}>
          {t('voice.try')}
        </div>
        <div className="phrases">
          {phrases.map((ph) => (
            <button key={ph} className="phrase" onClick={() => simulate(ph)}>
              “{ph}”
            </button>
          ))}
        </div>
        <div className="footnote" style={{ textAlign: 'center', margin: '14px 0 0' }}>
          {t('voice.confirmNote')}
        </div>
      </div>
    </motion.div>
  );
}
