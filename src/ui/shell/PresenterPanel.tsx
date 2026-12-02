import { motion } from 'motion/react';
import qrcode from 'qrcode-generator';
import { useMemo } from 'react';
import type { Lang } from '../../domain/types';
import { useApp } from '../../state/appStore';
import { Segmented } from '../components/primitives';
import { useT } from '../hooks';

/** The explainer beside the phone on a laptop or a projector. */
export function PresenterPanel() {
  const { t, lang } = useT();
  const updateSettings = useApp((s) => s.updateSettings);

  const qr = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(window.location.href.split('#')[0]);
    q.make();
    return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }, []);

  const stages = [
    { cls: 'now', name: t('panel.stage1'), note: t('panel.stage1Note') },
    { cls: 'preview', name: t('panel.stage2'), note: t('panel.stage2Note') },
    { cls: 'preview', name: t('panel.stage3'), note: t('panel.stage3Note') },
  ];

  return (
    <motion.aside
      className="panel"
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.5, ease: [0.2, 0.7, 0.2, 1] }}
    >
      <div className="panel-top">
        <div className="panel-logo">
          <img src="/brand/logo.png" alt="Milo" />
        </div>
        <div className="panel-lang">
          <Segmented<Lang>
            value={lang}
            onChange={(l) => updateSettings({ lang: l })}
            options={[
              { value: 'en', label: 'English' },
              { value: 'tr', label: 'Türkçe' },
            ]}
          />
        </div>
      </div>
      <div className="panel-badge">{t('panel.badge')}</div>
      <h1 className="panel-title">{t('panel.title')}</h1>
      <div className="panel-tagline">{t('app.tagline')}</div>
      <p className="panel-body">{t('panel.body')}</p>

      <div className="panel-h">{t('panel.tryTitle')}</div>
      <ol className="panel-steps">
        {(['panel.try1', 'panel.try2', 'panel.try3', 'panel.try4'] as const).map((k, i) => (
          <li key={k}>
            <span className="num">{i + 1}</span>
            {t(k)}
          </li>
        ))}
      </ol>

      <div className="panel-h">{t('panel.stages')}</div>
      <div className="panel-roadmap">
        {stages.map((s) => (
          <div key={s.name} className={`panel-stage ${s.cls}`}>
            <span className="stage-dot" />
            {s.name}
            <span className="tag">{s.note}</span>
          </div>
        ))}
      </div>

      <div className="panel-qr">
        <div className="qr" dangerouslySetInnerHTML={{ __html: qr }} />
        <p>{t('panel.scan')}</p>
      </div>
      <p className="panel-note">{t('panel.note')}</p>
    </motion.aside>
  );
}
