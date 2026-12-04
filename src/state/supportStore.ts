import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type Thread = 'ai' | 'team';

export interface ChatMsg {
  id: string;
  /** me: someone at this venue; milo: the AI assistant; agent: the Milo support team. */
  from: 'me' | 'milo' | 'agent';
  text: string;
  at: number;
  /** Initials of who wrote it, on the venue's shared team chat. */
  by?: string;
  /** For Milo's answers: from the AI, or from the help guide when the AI can't be reached. */
  source?: 'ai' | 'guide';
  state?: 'streaming' | 'done' | 'refusal';
}

interface SupportState {
  ai: ChatMsg[];
  team: ChatMsg[];
  /** Support replies nobody has opened yet. */
  teamUnread: number;
  /** The support agent has read everything up to this time. */
  seenUpTo: number;
  agentTyping: boolean;
  /** live: the AI answered; guide: it couldn't be reached, the help guide answers. */
  aiMode: 'unknown' | 'live' | 'guide';

  push(thread: Thread, msg: Omit<ChatMsg, 'id' | 'at'>): string;
  patch(thread: Thread, id: string, patch: Partial<ChatMsg>): void;
  set(patch: Partial<Pick<SupportState, 'teamUnread' | 'seenUpTo' | 'agentTyping' | 'aiMode'>>): void;
  clearAi(): void;
  reset(): void;
}

const uid = () => Math.random().toString(36).slice(2, 10);

export const useSupport = create<SupportState>()(
  persist(
    (set) => ({
      ai: [],
      team: [],
      teamUnread: 0,
      seenUpTo: 0,
      agentTyping: false,
      aiMode: 'unknown',

      push(thread, msg) {
        const id = uid();
        set((s) => ({ [thread]: [...s[thread], { ...msg, id, at: Date.now() }] }) as Partial<SupportState>);
        return id;
      },
      patch(thread, id, patch) {
        set((s) => ({ [thread]: s[thread].map((m) => (m.id === id ? { ...m, ...patch } : m)) }) as Partial<SupportState>);
      },
      set(patch) {
        set(patch);
      },
      clearAi() {
        set({ ai: [] });
      },
      reset() {
        set({ ai: [], team: [], teamUnread: 0, seenUpTo: 0, agentTyping: false });
      },
    }),
    {
      name: 'milo-support',
      storage: createJSONStorage(() => localStorage),
      // An answer still streaming when the app closed never finished: don't keep it.
      partialize: (s) => ({
        ai: s.ai.filter((m) => m.state !== 'streaming'),
        team: s.team,
        teamUnread: s.teamUnread,
        seenUpTo: s.seenUpTo,
      }),
    },
  ),
);
