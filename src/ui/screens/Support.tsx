import { AnimatePresence, motion } from 'motion/react';
import { ArrowUp, BookOpen, ChevronLeft, ChevronRight, Headset, MessageCircle, MessagesSquare, Sparkles, SquarePen, UserRound } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { firstName } from '../../data/demo';
import { activeStaff, useApp } from '../../state/appStore';
import { useSupport, type ChatMsg } from '../../state/supportStore';
import { useUi, type SupportState } from '../../state/uiStore';
import { askAi, newAiChat, openSupport, openWhatsApp, sendToTeam } from '../../support/chat';
import { supportNumber } from '../../support/context';
import { QUICK_QUESTIONS, QUICK_TOPICS } from '../../support/helpBook';
import { LIMITS } from '../../support/limits';
import { AGENT } from '../../support/teamAgent';
import { CloseButton, Emblem, Sheet } from '../components/primitives';
import { useSticky, useT } from '../hooks';

/* ---------- Entry points ---------- */

/** The headset in the Labels top bar. A dot shows a support reply nobody has read. */
export function HelpButton() {
  const { t } = useT();
  const unread = useSupport((s) => s.teamUnread);
  return (
    <button className="help-btn" onClick={() => openSupport(unread ? 'team' : 'hub')} aria-label={t('support.title')}>
      <Headset size={19} strokeWidth={2.2} />
      {unread > 0 && <span className="help-dot" aria-hidden />}
    </button>
  );
}

/** The three ways to get help, as rows (Manage and the hub). */
export function SupportRows() {
  const { t } = useT();
  const unread = useSupport((s) => s.teamUnread);
  return (
    <div className="list">
      <SupportRow
        kind="ai"
        icon={<Sparkles size={21} />}
        title={
          <>
            {t('support.ai.title')} <span className="ai-tag">{t('support.ai.tag')}</span>
          </>
        }
        sub={t('support.ai.sub')}
        onClick={() => openSupport('ai')}
      />
      <SupportRow
        kind="team"
        icon={<MessagesSquare size={21} />}
        title={t('support.team.title')}
        sub={t('support.team.sub')}
        end={unread > 0 ? <span className="count-badge">{unread}</span> : undefined}
        onClick={() => openSupport('team')}
      />
      <SupportRow
        kind="wa"
        icon={<MessageCircle size={21} />}
        title={t('support.wa.title')}
        sub={supportNumber() ? t('support.wa.sub') : `${t('support.wa.sub')} ${t('support.wa.noNumber')}`}
        onClick={() => openWhatsApp()}
      />
    </div>
  );
}

function SupportRow({
  kind,
  icon,
  title,
  sub,
  end,
  onClick,
}: {
  kind: 'ai' | 'team' | 'wa';
  icon: ReactNode;
  title: ReactNode;
  sub: string;
  end?: ReactNode;
  onClick: () => void;
}) {
  return (
    <button className={`row support-row ${kind}`} onClick={onClick}>
      <span className="support-ic">{icon}</span>
      <span className="row-main">
        <span className="row-title">{title}</span>
        <span className="row-sub">{sub}</span>
      </span>
      <span className="row-end">
        {end}
        <ChevronRight size={18} />
      </span>
    </button>
  );
}

/* ---------- The sheet ---------- */

export function SupportSheet() {
  const { t } = useT();
  const live = useUi((s) => s.support);
  // Keep the last view on screen while the sheet slides away.
  const support = useSticky(live);
  const aiCount = useSupport((s) => s.ai.length);
  const close = () => useUi.getState().set({ support: null });
  const go = (view: SupportState['view']) => openSupport(view);
  const view = support?.view ?? 'hub';

  return (
    <Sheet open={!!live} onClose={close} full label={t('support.title')}>
      <div className="sheet-head support-head">
        {view !== 'hub' && (
          <button className="icon-btn" onClick={() => go('hub')} aria-label={t('common.back')}>
            <ChevronLeft size={21} />
          </button>
        )}
        <div className="title">
          {view === 'team' ? (
            <AgentHeader />
          ) : (
            <div className="h2">{view === 'ai' ? t('support.ai.title') : t('support.title')}</div>
          )}
        </div>
        {view === 'ai' && aiCount > 0 && (
          <button className="icon-btn" onClick={newAiChat} aria-label={t('support.ai.new')} title={t('support.ai.new')}>
            <SquarePen size={18} />
          </button>
        )}
        <CloseButton onClick={close} label={t('common.close')} />
      </div>
      {view === 'hub' && <Hub />}
      {view === 'ai' && <AiChat ask={support?.ask} />}
      {view === 'team' && <TeamChat draft={support?.draft} />}
    </Sheet>
  );
}

function AgentHeader() {
  const { t } = useT();
  return (
    <div className="agent-head">
      <span className="agent-av" style={{ '--c': AGENT.color } as CSSProperties}>
        {AGENT.initials}
        <span className="online" />
      </span>
      <span style={{ minWidth: 0 }}>
        <span className="agent-name">{t('support.team.agent')}</span>
        <span className="agent-sub">{t('support.team.online')}</span>
      </span>
    </div>
  );
}

function Hub() {
  const { t, lang } = useT();
  return (
    <div className="sheet-body support-hub">
      <p className="support-lead">{t('support.lead')}</p>
      <SupportRows />
      <div className="group-h" style={{ padding: '22px 4px 10px' }}>
        <BookOpen size={14} />
        {t('support.common')}
      </div>
      <div className="quick-qs">
        {QUICK_TOPICS.map((id) => (
          <button key={id} className="quick-q" onClick={() => openSupport('ai', { ask: QUICK_QUESTIONS[id][lang] })}>
            {QUICK_QUESTIONS[id][lang]}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- Ask Milo ---------- */

function AiChat({ ask }: { ask?: string }) {
  const { t, lang } = useT();
  const msgs = useSupport((s) => s.ai);
  const mode = useSupport((s) => s.aiMode);
  const me = useApp(activeStaff);
  const busy = msgs.some((m) => m.state === 'streaming');
  const asked = useRef(false);

  // A question picked in the hub is asked straight away.
  useEffect(() => {
    if (!ask || asked.current) return;
    asked.current = true;
    useUi.getState().set({ support: { view: 'ai' } });
    void askAi(ask);
  }, [ask]);

  const lastQuestion = [...msgs].reverse().find((m) => m.from === 'me')?.text ?? '';
  const lastMilo = [...msgs].reverse().find((m) => m.from === 'milo');

  return (
    <>
      <ChatScroll deps={[msgs]}>
        {msgs.length === 0 ? (
          <div className="chat-empty">
            <Emblem className="emblem chat-emblem" />
            <div className="h2" style={{ fontSize: 19 }}>
              {t('support.ai.hello', { name: me ? firstName(me.name) : '' })}
            </div>
            <p>{t('support.ai.helloBody')}</p>
            <div className="quick-qs center">
              {QUICK_TOPICS.slice(0, 4).map((id) => (
                <button key={id} className="quick-q" onClick={() => void askAi(QUICK_QUESTIONS[id][lang])}>
                  {QUICK_QUESTIONS[id][lang]}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {mode === 'guide' && <div className="chat-note">{t('support.ai.guideMode')}</div>}
            {msgs.map((m) => (
              <Bubble key={m.id} m={m} />
            ))}
            {lastMilo && lastMilo.state !== 'streaming' && (
              <div className="chat-actions">
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => openSupport('team', { draft: t('support.ai.handoff', { q: lastQuestion.slice(0, 300) }) + '\n' })}
                >
                  <UserRound size={16} />
                  {t('support.ai.human')}
                </button>
              </div>
            )}
          </>
        )}
      </ChatScroll>
      <Composer placeholder={t('support.ai.placeholder')} busy={busy} onSend={(q) => void askAi(q)} note={t('support.ai.disclaimer')} />
    </>
  );
}

/* ---------- Chat with the Milo team ---------- */

function TeamChat({ draft }: { draft?: string }) {
  const { t } = useT();
  const msgs = useSupport((s) => s.team);
  const typing = useSupport((s) => s.agentTyping);
  const seenUpTo = useSupport((s) => s.seenUpTo);
  const lastMine = [...msgs].reverse().find((m) => m.from === 'me');
  const lastIsMine = msgs[msgs.length - 1]?.from === 'me';

  // Reading the chat clears the unread count.
  useEffect(() => {
    if (msgs.length) useSupport.getState().set({ teamUnread: 0 });
  }, [msgs.length]);

  return (
    <>
      <ChatScroll deps={[msgs, typing]}>
        <div className="chat-note demo">{t('support.team.demo')}</div>
        {msgs.length === 0 && <div className="chat-empty small">{t('support.team.empty')}</div>}
        <div className="chat-note shared">{t('support.team.shared')}</div>
        {msgs.map((m) => (
          <Bubble key={m.id} m={m} />
        ))}
        {lastIsMine && lastMine && seenUpTo >= lastMine.at && !typing && <div className="seen">{t('support.team.seen')}</div>}
        <AnimatePresence>
          {typing && (
            <motion.div key="typing" className="bubble-row them" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <span className="agent-av sm" style={{ '--c': AGENT.color } as CSSProperties}>
                {AGENT.initials}
              </span>
              <span className="bubble typing" aria-label={t('support.team.typing', { name: AGENT.name })}>
                <Dots />
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </ChatScroll>
      <Composer
        key={draft ?? ''}
        initial={draft}
        placeholder={t('support.team.placeholder')}
        onSend={sendToTeam}
        extra={(typed) => (
          <button className="wa-link" onClick={() => openWhatsApp(typed)}>
            <MessageCircle size={15} />
            {t('support.team.preferWa')} {t('support.wa.title')}
          </button>
        )}
      />
    </>
  );
}

/* ---------- Pieces ---------- */

/** Scrolls to the newest message whenever the chat changes. */
function ChatScroll({ deps, children }: { deps: unknown[]; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, deps);
  return (
    <div className="sheet-body chat" ref={ref} aria-live="polite">
      {children}
    </div>
  );
}

function Bubble({ m }: { m: ChatMsg }) {
  const { t } = useT();
  const mine = m.from === 'me';
  return (
    <motion.div
      className={`bubble-row ${mine ? 'mine' : 'them'}`}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
    >
      {m.from === 'milo' && <Emblem className="emblem bubble-av" />}
      {m.from === 'agent' && (
        <span className="agent-av sm" style={{ '--c': AGENT.color } as CSSProperties}>
          {AGENT.initials}
        </span>
      )}
      <div className={`bubble${mine ? ' mine' : ''}${m.state === 'refusal' ? ' refusal' : ''}`}>
        {m.state === 'streaming' && !m.text ? (
          <span aria-label={t('support.ai.thinking')}>
            <Dots />
          </span>
        ) : (
          <RichText text={m.text} />
        )}
        {m.source === 'guide' && (
          <span className="bubble-tag">
            <BookOpen size={12} />
            {t('support.ai.guide')}
          </span>
        )}
        {mine && m.by && <span className="bubble-by">{m.by}</span>}
      </div>
    </motion.div>
  );
}

function Dots() {
  return (
    <span className="dots" aria-hidden>
      <i />
      <i />
      <i />
    </span>
  );
}

function Composer({
  placeholder,
  onSend,
  busy,
  note,
  extra,
  initial,
}: {
  placeholder: string;
  onSend: (text: string) => void;
  busy?: boolean;
  note?: string;
  /** Under the box; gets what's typed so far. */
  extra?: (typed: string) => ReactNode;
  initial?: string;
}) {
  const { t } = useT();
  const [text, setText] = useState(initial ?? '');
  const ref = useRef<HTMLTextAreaElement>(null);
  const canSend = !!text.trim() && !busy;
  const send = () => {
    if (!canSend) return;
    onSend(text);
    setText('');
  };
  // Grows with the message, up to about four lines.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [text]);
  useEffect(() => {
    if (initial && ref.current) {
      const el = ref.current;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [initial]);

  return (
    <div className="sheet-footer composer-wrap">
      <div className="composer">
        <textarea
          ref={ref}
          rows={1}
          value={text}
          maxLength={LIMITS.chars}
          placeholder={placeholder}
          enterKeyHint="send"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
        />
        <button className="send-btn" onClick={send} disabled={!canSend} aria-label={t('support.send')}>
          <ArrowUp size={20} strokeWidth={2.6} />
        </button>
      </div>
      {note && <div className="composer-note">{note}</div>}
      {extra?.(text)}
    </div>
  );
}

/** **bold**, "- " bullets and "1. " steps, as React elements (never raw HTML). */
export function RichText({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const items = list.items.map((it, i) => <li key={i}>{inline(it)}</li>);
    blocks.push(list.ordered ? <ol key={blocks.length}>{items}</ol> : <ul key={blocks.length}>{items}</ul>);
    list = null;
  };
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd();
    const bullet = /^\s*[-•*]\s+(.*)$/.exec(line);
    const step = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || step) {
      const ordered = !!step;
      if (list && list.ordered !== ordered) flush();
      list ??= { ordered, items: [] };
      list.items.push((bullet ?? step)![1]);
      continue;
    }
    flush();
    if (line.trim()) blocks.push(<p key={blocks.length}>{inline(line.replace(/^#+\s*/, ''))}</p>);
  }
  flush();
  return <div className="rich">{blocks}</div>;
}

function inline(s: string): ReactNode[] {
  return s.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));
}
