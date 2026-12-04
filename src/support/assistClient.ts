import { LIMITS } from './limits';
import type { AssistEvent, AssistRequest, AssistTurn } from './protocol';

export type AskOutcome =
  | { kind: 'answered'; truncated: boolean }
  | { kind: 'refusal' }
  /** The AI couldn't be reached or isn't set up: answer from the help guide instead. */
  | { kind: 'unavailable'; code: string };

/**
 * A conversation the server accepts: turns alternate, start and end with the
 * person, and stay within the size limits. Newest turns are kept.
 */
export function toTurns(history: AssistTurn[], question: string): AssistTurn[] {
  const turns: AssistTurn[] = [];
  for (const t of [...history, { role: 'user' as const, text: question }]) {
    const text = t.text.trim().slice(0, LIMITS.chars);
    if (!text) continue;
    const last = turns[turns.length - 1];
    if (last?.role === t.role) last.text = `${last.text}\n\n${text}`.slice(-LIMITS.chars);
    else turns.push({ role: t.role, text });
  }
  while (turns.length && turns[0].role !== 'user') turns.shift();
  let kept = turns.slice(-LIMITS.messages);
  if (kept[0]?.role !== 'user') kept = kept.slice(1);
  return kept;
}

/** Asks the /api/assist route and calls onText with the answer so far as it streams in. */
export async function askMilo(req: AssistRequest, onText: (text: string) => void, signal?: AbortSignal): Promise<AskOutcome> {
  let res: Response;
  try {
    res = await fetch('/api/assist', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(req),
      signal,
    });
  } catch {
    return { kind: 'unavailable', code: 'offline' };
  }
  const isStream = (res.headers.get('content-type') ?? '').includes('ndjson');
  if (!res.ok || !res.body || !isStream) {
    let code = `http-${res.status}`;
    if (isStream) {
      try {
        const e = JSON.parse((await res.text()).split('\n')[0]) as AssistEvent;
        if (e.type === 'error') code = e.code;
      } catch {
        // keep the status code
      }
    }
    return { kind: 'unavailable', code };
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  let text = '';
  let outcome: AskOutcome | null = null;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const l of lines) {
        if (!l.trim()) continue;
        const e = JSON.parse(l) as AssistEvent;
        if (e.type === 'text') {
          text += e.text;
          onText(text);
        } else if (e.type === 'reset') {
          text = '';
          onText(text);
        } else if (e.type === 'done') outcome = { kind: 'answered', truncated: !!e.truncated };
        else if (e.type === 'refusal') outcome = { kind: 'refusal' };
        else if (e.type === 'error') outcome = { kind: 'unavailable', code: e.code };
      }
    }
  } catch {
    if (signal?.aborted) return { kind: 'answered', truncated: true };
    outcome = { kind: 'unavailable', code: 'offline' };
  }
  // A stream that broke off after some text still gave an answer.
  if ((!outcome || outcome.kind === 'unavailable') && text.trim()) return { kind: 'answered', truncated: true };
  return outcome ?? { kind: 'unavailable', code: 'offline' };
}
