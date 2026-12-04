import { firstName } from '../data/demo';
import { translate } from '../i18n/strings';
import { activeStaff, useApp } from '../state/appStore';
import { usePrinter } from '../state/printerStore';
import { useSupport } from '../state/supportStore';
import { useUi } from '../state/uiStore';
import { checkedToday, copies, expiringGroups, printedToday } from '../ui/labelGroups';
import { askMilo, toTurns, type AskOutcome } from './assistClient';
import { venueSnapshot, whatsappText, whatsappUrl, type SupportFacts } from './context';
import { offlineAnswer } from './helpBook';
import { AGENT, agentReply } from './teamAgent';

/** This venue and phone right now, from the app's stores. */
export function supportFacts(): SupportFacts {
  const app = useApp.getState();
  const pr = usePrinter.getState();
  const now = Date.now();
  const tz = app.settings.timeZone;
  const labels = app.labels.filter((l) => (l.department ?? 'kitchen') === app.workspace);
  const g = expiringGroups(labels, now, tz);
  return {
    settings: app.settings,
    workspace: app.workspace,
    me: activeStaff(app),
    categories: app.categories.filter((c) => c.department === app.workspace),
    products: app.products.filter((p) => p.department === app.workspace),
    labels,
    printer: {
      kind: pr.driverKind,
      model: pr.driverModel,
      conn: pr.conn,
      condition: pr.condition,
      waiting: pr.jobs.filter((j) => j.state === 'waiting' || j.state === 'pending').length,
      failed: pr.jobs.filter((j) => j.state === 'failed' || j.state === 'uncertain').length,
    },
    counts: {
      expired: copies(g.expired),
      today: copies(g.today),
      tomorrow: copies(g.tomorrow),
      printedToday: copies(printedToday(labels, now, tz)),
      checkedToday: copies(checkedToday(labels, now, tz)),
    },
    demo: app.demo,
    now,
  };
}

const lang = () => useApp.getState().settings.lang;

/* ---------- Ask Milo (AI) ---------- */

let aiAbort: AbortController | null = null;
/** The server has no AI set up (no key, or a static host without the route): the guide answers from now on. */
let noAiHere = false;

export function aiBusy(): boolean {
  return useSupport.getState().ai.some((m) => m.state === 'streaming');
}

/** Ask the AI assistant. Without it (no key, offline, a static host) the help guide answers. */
export async function askAi(question: string): Promise<void> {
  const q = question.trim();
  if (!q || aiBusy()) return;
  const s = useSupport.getState();
  const history = s.ai
    .filter((m) => m.state !== 'refusal' && m.text.trim())
    .map((m) => ({ role: m.from === 'me' ? ('user' as const) : ('assistant' as const), text: m.text }));
  s.push('ai', { from: 'me', text: q });
  const id = s.push('ai', { from: 'milo', text: '', state: 'streaming' });
  const facts = supportFacts();

  aiAbort = new AbortController();
  const outcome = noAiHere
    ? await new Promise<AskOutcome>((r) => setTimeout(() => r({ kind: 'unavailable', code: 'no-ai' }), 450))
    : await askMilo(
        { messages: toTurns(history, q), context: venueSnapshot(facts) },
        (text) => useSupport.getState().patch('ai', id, { text }),
        aiAbort.signal,
      );
  aiAbort = null;
  if (outcome.kind === 'unavailable' && ['no-ai', 'http-404', 'http-405'].includes(outcome.code)) noAiHere = true;
  // "New chat" was tapped while it was answering.
  if (!useSupport.getState().ai.some((m) => m.id === id)) return;

  const { patch, set } = useSupport.getState();
  if (outcome.kind === 'answered') {
    set({ aiMode: 'live' });
    const text = useSupport.getState().ai.find((m) => m.id === id)?.text ?? '';
    patch('ai', id, { state: 'done', source: 'ai', text: outcome.truncated ? `${text}…` : text });
  } else if (outcome.kind === 'refusal') {
    set({ aiMode: 'live' });
    patch('ai', id, { state: 'refusal', source: 'ai', text: translate(lang(), 'support.ai.refused') });
  } else {
    set({ aiMode: 'guide' });
    patch('ai', id, { state: 'done', source: 'guide', text: offlineAnswer(q, lang()).text });
  }
}

export function newAiChat(): void {
  aiAbort?.abort();
  aiAbort = null;
  useSupport.getState().clearAi();
}

/* ---------- Chat with the Milo team (simulated in the prototype) ---------- */

let timers: ReturnType<typeof setTimeout>[] = [];

function printerState(f: SupportFacts): string {
  const l = f.settings.lang;
  if (!f.printer.kind || f.printer.conn !== 'connected') return translate(l, 'printer.disconnected').toLowerCase();
  if (f.printer.condition === 'paperOut') return translate(l, 'printer.paperOut').toLowerCase();
  if (f.printer.condition === 'headOpen') return translate(l, 'printer.headOpen').toLowerCase();
  return translate(l, 'printer.ready').toLowerCase();
}

export function sendToTeam(text: string): void {
  const msg = text.trim();
  if (!msg) return;
  const facts = supportFacts();
  const s = useSupport.getState();
  s.push('team', { from: 'me', text: msg, by: facts.me?.initials });

  // A person reads it, types, and answers. Another message restarts the wait.
  timers.forEach(clearTimeout);
  timers = [];
  timers.push(setTimeout(() => useSupport.getState().set({ seenUpTo: Date.now() }), 1100));
  timers.push(setTimeout(() => useSupport.getState().set({ agentTyping: true }), 1900));
  timers.push(
    setTimeout(() => {
      const st = useSupport.getState();
      const f = supportFacts();
      const reply = agentReply(st.team, f.settings.lang, {
        name: f.me ? firstName(f.me.name) : '',
        venue: f.settings.kitchenName || 'Milo',
        ws: translate(f.settings.lang, `ws.${f.workspace}`),
        printer: printerState(f),
      });
      st.set({ agentTyping: false });
      st.push('team', { from: 'agent', text: reply, by: AGENT.initials });
      const ui = useUi.getState();
      if (ui.support?.view !== 'team') {
        st.set({ teamUnread: useSupport.getState().teamUnread + 1 });
        ui.showToast(translate(f.settings.lang, 'support.team.newMsg'), 'info', {
          label: translate(f.settings.lang, 'support.open'),
          run: () => openSupport('team'),
        });
      }
    }, 1900 + Math.min(3200, 1200 + msg.length * 12)),
  );
}

/** Stop pending support replies and forget both chats (demo reset). */
export function resetSupport(): void {
  timers.forEach(clearTimeout);
  timers = [];
  newAiChat();
  useSupport.getState().reset();
}

/* ---------- Opening support ---------- */

export function openSupport(view: 'hub' | 'ai' | 'team' = 'hub', opts: { ask?: string; draft?: string } = {}): void {
  if (view === 'team') useSupport.getState().set({ teamUnread: 0 });
  useUi.getState().set({ support: { view, ...opts }, accountOpen: false });
}

export function openWhatsApp(question = ''): void {
  const url = whatsappUrl(whatsappText(supportFacts(), question));
  window.open(url, '_blank', 'noopener,noreferrer');
}
