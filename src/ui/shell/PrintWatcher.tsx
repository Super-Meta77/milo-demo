import { useEffect } from 'react';
import { labelName } from '../../domain/labels';
import { translate, translatePlural } from '../../i18n/strings';
import { useApp } from '../../state/appStore';
import { usePrinter, type PrintJob } from '../../state/printerStore';
import { useUi } from '../../state/uiStore';

const key = (j: PrintJob) => `${j.state}:${j.reason ?? ''}`;

/**
 * Printing happens in the background: the print sheet closes at once and the
 * cook carries on. This tells them how each label got on, in a toast. When a
 * label needs a hand (no roll, lid open, no printer, didn't print) the toast
 * has a Printer button that opens Settings → Printer, where it can be retried.
 */
export function PrintWatcher() {
  useEffect(() => {
    const seen = new Map(usePrinter.getState().jobs.map((j) => [j.id, key(j)]));
    return usePrinter.subscribe((s) => {
      for (const j of s.jobs) {
        if (j.kind === 'test') continue;
        const now = key(j);
        const before = seen.get(j.id);
        if (before === now) continue;
        seen.set(j.id, now);
        announce(j, before);
      }
      for (const id of seen.keys()) if (!s.jobs.some((j) => j.id === id)) seen.delete(id);
    });
  }, []);
  return null;
}

function announce(j: PrintJob, before: string | undefined) {
  const app = useApp.getState();
  const lang = app.settings.lang;
  const label = app.labels.find((l) => l.id === j.labelId);
  const name = label ? labelName(label, lang) : `#${j.labelId}`;
  const ui = useUi.getState();
  const printer = { label: translate(lang, 'printer.title'), run: () => useUi.getState().openPrinter() };

  switch (j.state) {
    case 'pending':
    case 'printing':
      // Once per try: a new label, or one going again after a wait or a retry.
      if (!before || !before.startsWith('pending') && !before.startsWith('printing')) {
        ui.showToast(translate(lang, 'print.toast.sending', { name }), 'busy');
      }
      return;
    case 'done':
      ui.showToast(translatePlural(lang, 'print.toast.done', j.copies, { name }), 'ok');
      return;
    case 'waiting':
      ui.showToast(translate(lang, `print.toast.${j.reason ?? 'noPrinter'}`, { name }), 'warn', j.reason === 'reconnecting' ? undefined : printer);
      return;
    case 'failed':
    case 'uncertain':
      ui.showToast(translate(lang, `print.toast.${j.state}`, { name }), 'warn', printer);
      return;
  }
}
