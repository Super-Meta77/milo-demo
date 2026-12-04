/** What the app and the /api/assist route say to each other. Shared by both sides. */

export interface AssistTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AssistRequest {
  /** The conversation so far, oldest first, ending with the person's question. */
  messages: AssistTurn[];
  /** A plain-text snapshot of this venue: products, settings, printer, today's labels. */
  context: string;
}

/** One line of the streamed answer. */
export type AssistEvent =
  | { type: 'text'; text: string }
  /** Start the answer again: a fallback model took over. */
  | { type: 'reset' }
  | { type: 'done'; truncated?: boolean }
  | { type: 'refusal' }
  | { type: 'error'; code: 'no-ai' | 'busy' | 'offline' | 'failed' | 'bad-request' };
