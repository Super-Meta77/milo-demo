import { fold } from '../domain/voice';
import type { Lang } from '../domain/types';
import { translate, type StringKey } from '../i18n/strings';
import type { ChatMsg } from '../state/supportStore';
import { matchTopic } from './helpBook';

/**
 * The prototype's stand-in for a person on the Milo support team. In the live
 * app these replies come from real people through a support inbox; here they
 * are worked out from the help guide so the chat can be tried end to end.
 */
export const AGENT = { name: 'Ece', initials: 'E', color: '#8b6cf6' };

export interface AgentView {
  /** First name of the person writing. */
  name: string;
  venue: string;
  ws: string;
  printer: string;
}

const THANKS = /\b(thank|thanks|thx|cheers|ta|tesekkur|sagol|eyvallah|super|perfect|great)\b/;
const BILLING = /\b(bill|billing|invoice|subscription|subscribe|cancel|price|pricing|refund|payment|pay|fatura|abonelik|iptal|fiyat|iade|odeme|ucret)/;

/** What the agent says to the person's latest messages (everything since its last reply). */
export function agentReply(thread: ChatMsg[], lang: Lang, v: AgentView): string {
  const t = (k: StringKey, vars?: Record<string, string>) => translate(lang, k, vars);
  let lastAgent = -1;
  thread.forEach((m, i) => m.from === 'agent' && (lastAgent = i));
  const latest = thread
    .slice(lastAgent + 1)
    .filter((m) => m.from === 'me')
    .map((m) => m.text)
    .join('\n');
  const text = fold(latest, lang);
  const first = lastAgent === -1;

  const parts: string[] = [];
  if (first) parts.push(t('support.agent.hello', { name: v.name, venue: v.venue, ws: v.ws, printer: v.printer }));

  if (!first && THANKS.test(text) && text.split(' ').length <= 6) {
    parts.push(t('support.agent.thanks', { name: v.name }));
  } else if (BILLING.test(text)) {
    parts.push(t('support.agent.billing'));
  } else {
    const topic = matchTopic(latest, lang);
    if (topic) parts.push(`${t('support.agent.try')}\n${topic.body[lang]}\n${t('support.agent.tryAfter')}`);
    else parts.push(first ? t('support.agent.ask') : t('support.agent.noted'));
  }
  return parts.join('\n\n');
}
