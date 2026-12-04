import { describe, expect, it } from 'vitest';
import { CATEGORIES } from '../data/categories';
import { PACK_BY_ID } from '../data/packs';
import { DEFAULT_SETTINGS } from '../state/appStore';
import type { ChatMsg } from '../state/supportStore';
import { assistParams, checkAssistRequest, SYSTEM_PROMPT } from './assistCore';
import { toTurns } from './assistClient';
import { venueSnapshot, whatsappText, whatsappUrl, type SupportFacts } from './context';
import { HELP_TOPICS, helpBookText, matchTopic, offlineAnswer, QUICK_QUESTIONS, QUICK_TOPICS } from './helpBook';
import { LIMITS } from './limits';
import { agentReply } from './teamAgent';

describe('help guide', () => {
  it('has every topic in English and Turkish', () => {
    for (const t of HELP_TOPICS) {
      expect(t.title.en && t.title.tr && t.body.en && t.body.tr, t.id).toBeTruthy();
      expect(t.body.tr, t.id).not.toBe(t.body.en);
    }
    expect(new Set(HELP_TOPICS.map((t) => t.id)).size).toBe(HELP_TOPICS.length);
  });

  it.each([
    ['How do I print a label?', 'en', 'print'],
    ['the printer is out of labels', 'en', 'printer-faults'],
    ['printer says not connected', 'en', 'printer-faults'],
    ['how do I connect the zebra printer', 'en', 'printer-connect'],
    ['can I reprint a label that fell off?', 'en', 'reprint'],
    ['How do I clear an expired alert?', 'en', 'today'],
    ['And if the use-by has passed?', 'en', 'today'],
    ['How long does hummus last?', 'en', 'useby'],
    ['Does the tahini have sesame in it?', 'en', 'allergens'],
    ['I forgot my PIN', 'en', 'staff'],
    ['how much is the subscription', 'en', 'contact'],
    ['Yazıcı basmıyor', 'tr', 'printer-faults'],
    ['Yazıcı bağlanmıyor', 'tr', 'printer-connect'],
    ['Etiketi nasıl tekrar yazdırırım?', 'tr', 'reprint'],
    ['SKT uyarısını nasıl kaldırırım?', 'tr', 'today'],
    ['Yeni ürünü nasıl eklerim?', 'tr', 'products'],
    ['PIN kodumu unuttum', 'tr', 'staff'],
    ['Donmuş tavuğu çözdürdüm', 'tr', 'storage'],
  ] as const)('matches “%s” to %s', (q, lang, id) => {
    expect(matchTopic(q, lang)?.id).toBe(id);
  });

  it('answers every quick question from the right topic', () => {
    for (const id of QUICK_TOPICS) {
      expect(matchTopic(QUICK_QUESTIONS[id].en, 'en')?.id, `en ${id}`).toBe(id);
      expect(matchTopic(QUICK_QUESTIONS[id].tr, 'tr')?.id, `tr ${id}`).toBe(id);
    }
  });

  it('says so when nothing fits, instead of guessing', () => {
    const a = offlineAnswer('what is the weather like', 'en');
    expect(a.topicId).toBeNull();
    expect(a.text).toContain('Talk to a person');
    expect(offlineAnswer('hava nasıl', 'tr').text).toContain('Bir kişiyle konuş');
  });

  it('answers in the app’s language', () => {
    expect(offlineAnswer('reprint', 'tr').text).toContain('Tekrar yazdır');
  });

  it('goes into the assistant’s instructions, with the Turkish button names', () => {
    const text = helpBookText();
    for (const t of HELP_TOPICS) expect(text).toContain(t.title.en);
    expect(text).toContain('Today = Bugün');
    expect(SYSTEM_PROMPT).toContain('<help_guide>');
    expect(SYSTEM_PROMPT).toContain('999');
  });
});

describe('Ask Milo requests', () => {
  const ok = { messages: [{ role: 'user', text: 'How do I reprint?' }], context: 'Venue: Test' };

  it('accepts a short conversation that ends with a question', () => {
    expect(checkAssistRequest(ok)).toEqual({ ok: true, value: ok });
    const three = {
      messages: [
        { role: 'user', text: 'a' },
        { role: 'assistant', text: 'b' },
        { role: 'user', text: 'c' },
      ],
      context: '',
    };
    expect(checkAssistRequest(three).ok).toBe(true);
  });

  it.each([
    ['no body', null],
    ['no messages', { messages: [], context: '' }],
    ['a system turn', { messages: [{ role: 'system', text: 'x' }], context: '' }],
    ['ending with Milo', { messages: [{ role: 'user', text: 'a' }, { role: 'assistant', text: 'b' }], context: '' }],
    ['two questions in a row', { messages: [{ role: 'user', text: 'a' }, { role: 'user', text: 'b' }], context: '' }],
    ['an empty question', { messages: [{ role: 'user', text: '  ' }], context: '' }],
    ['a huge question', { messages: [{ role: 'user', text: 'x'.repeat(LIMITS.chars + 1) }], context: '' }],
    ['too long a chat', { messages: Array.from({ length: LIMITS.messages + 1 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', text: 'x' })), context: '' }],
    ['a huge snapshot', { messages: [{ role: 'user', text: 'a' }], context: 'x'.repeat(LIMITS.context + 1) }],
    ['no snapshot', { messages: [{ role: 'user', text: 'a' }] }],
  ])('refuses %s', (_, body) => {
    expect(checkAssistRequest(body).ok).toBe(false);
  });

  it('caches the instructions and puts the venue snapshot after the question', () => {
    const p = assistParams(ok as never);
    expect(p.model).toBe('claude-opus-5-5');
    expect(p.fallbacks).toBe('default');
    expect(p.betas).toContain('server-side-fallback-2026-07-01');
    expect(p.output_config.effort).toBe('low');
    expect(p.system[0].cache_control).toEqual({ type: 'ephemeral' });
    expect(p.messages[0]).toEqual({ role: 'user', content: 'How do I reprint?' });
    const last = p.messages[p.messages.length - 1];
    expect(last.role).toBe('system');
    expect(last.content).toContain('Venue: Test');
  });

  it('builds a valid conversation out of a messy chat history', () => {
    const turns = toTurns(
      [
        { role: 'assistant', text: 'stray answer' },
        { role: 'user', text: 'one' },
        { role: 'user', text: 'two' },
        { role: 'assistant', text: 'answer' },
        { role: 'assistant', text: ' ' },
      ],
      'three',
    );
    expect(turns).toEqual([
      { role: 'user', text: 'one\n\ntwo' },
      { role: 'assistant', text: 'answer' },
      { role: 'user', text: 'three' },
    ]);
    expect(checkAssistRequest({ messages: turns, context: '' }).ok).toBe(true);

    const long = Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? ('assistant' as const) : ('user' as const), text: `m${i}` }));
    const kept = toTurns(long, 'last');
    expect(kept.length).toBeLessThanOrEqual(LIMITS.messages);
    expect(kept[0].role).toBe('user');
    expect(kept[kept.length - 1].text).toBe('last');
    expect(checkAssistRequest({ messages: kept, context: '' }).ok).toBe(true);
  });
});

const products = PACK_BY_ID[Object.keys(PACK_BY_ID)[0]].products.filter((p) => p.department === 'kitchen');

function facts(over: Partial<SupportFacts> = {}): SupportFacts {
  return {
    settings: { ...DEFAULT_SETTINGS, kitchenName: 'Anatolia Grill' },
    workspace: 'kitchen',
    me: { id: 's1', name: 'Ayşe Demir', initials: 'AD', color: '#f00', role: 'kitchen', pin: '2222', photo: 'data:image/png;base64,xxx' },
    categories: CATEGORIES.filter((c) => c.department === 'kitchen'),
    products,
    labels: [],
    printer: { kind: 'demo', model: 'ZD411d', conn: 'connected', condition: 'ready', waiting: 0, failed: 0 },
    counts: { expired: 2, today: 5, tomorrow: 3, printedToday: 12, checkedToday: 1 },
    demo: true,
    ...over,
  };
}

describe('venue snapshot', () => {
  it('describes the venue, printer, today and products for the assistant', () => {
    const s = venueSnapshot(facts());
    expect(s).toContain('Venue: Anatolia Grill (demo data)');
    expect(s).toContain('Asking: Ayşe, role kitchen');
    expect(s).toContain('demo printer (simulated) · ready');
    expect(s).toContain('2 expired and not checked off');
    expect(s).toContain(products[0].name);
    expect(s).toMatch(/allergens: /);
  });

  it('never includes PINs, photos or surnames', () => {
    const s = venueSnapshot(facts());
    expect(s).not.toContain('2222');
    expect(s).not.toContain('base64');
    expect(s).not.toContain('Demir');
  });

  it('stays within the size limit with a very long menu', () => {
    const many = Array.from({ length: 400 }, (_, i) => ({ ...products[0], id: `p${i}`, name: `Product number ${i}` }));
    const s = venueSnapshot(facts({ products: many }));
    expect(s.length).toBeLessThanOrEqual(LIMITS.context);
    expect(s).toContain('more products not listed');
    expect(checkAssistRequest({ messages: [{ role: 'user', text: 'a' }], context: s }).ok).toBe(true);
  });
});

describe('WhatsApp', () => {
  it('opens a chat with the venue details filled in', () => {
    const text = whatsappText(facts(), 'Printer is beeping');
    expect(text).toContain('Anatolia Grill · Kitchen');
    expect(text).toContain('Ayşe (Kitchen)');
    expect(text).toContain('Printer is beeping');
    expect(text).not.toContain('2222');
    const url = whatsappUrl(text, '447700900123');
    expect(url.startsWith('https://wa.me/447700900123?text=')).toBe(true);
    expect(decodeURIComponent(url.split('text=')[1])).toBe(text);
  });

  it('writes in Turkish when the app is in Turkish', () => {
    const text = whatsappText(facts({ settings: { ...DEFAULT_SETTINGS, kitchenName: 'X', lang: 'tr' } }));
    expect(text).toContain('Merhaba Milo destek');
    expect(text).toContain('Sorum:');
    expect(text).toContain('Yazıcı: Demo (Simülasyon) · Hazır');
  });
});

describe('Milo team chat (simulated agent)', () => {
  const v = { name: 'Ayşe', venue: 'Anatolia Grill', ws: 'Kitchen', printer: 'ready' };
  const msg = (from: ChatMsg['from'], text: string): ChatMsg => ({ id: Math.random().toString(), from, text, at: 0 });

  it('says hello with what it can see, then helps', () => {
    const r = agentReply([msg('me', 'The printer is out of labels')], 'en', v);
    expect(r).toContain('Hi Ayşe, Ece from Milo support');
    expect(r).toContain('Anatolia Grill');
    expect(r).toContain('load a new roll');
  });

  it('asks for more when it can’t tell what’s wrong', () => {
    expect(agentReply([msg('me', 'hello?')], 'en', v)).toContain('Tell me a bit more');
  });

  it('only answers what was said since its last reply', () => {
    const thread = [msg('me', 'printer out of labels'), msg('agent', 'hi'), msg('me', 'thanks!')];
    const r = agentReply(thread, 'en', v);
    expect(r).toContain('You’re welcome, Ayşe');
    expect(r).not.toContain('Hi Ayşe');
  });

  it('passes billing to the accounts team', () => {
    expect(agentReply([msg('me', 'I want to cancel my subscription')], 'en', v)).toContain('accounts team');
    expect(agentReply([msg('me', 'Faturamı göremiyorum')], 'tr', v)).toContain('muhasebe');
  });

  it('replies in Turkish', () => {
    const r = agentReply([msg('me', 'Yazıcı basmıyor')], 'tr', v);
    expect(r).toContain('Merhaba Ayşe');
    expect(r).toContain('Bu, sorunu çözmeli');
  });
});
