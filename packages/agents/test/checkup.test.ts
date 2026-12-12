import { describe, expect, it } from 'vitest';
import { answerCheckup, CHECKUP_ITEMS, checkupResult, EMPTY_CHECKUP, parseCheckup } from '../src';

describe('security checkup', () => {
  it('weights add up to 100, heaviest first, and every item but one cites a source or a tool', () => {
    expect(CHECKUP_ITEMS.reduce((s, i) => s + i.weight, 0)).toBe(100);
    const w = CHECKUP_ITEMS.map((i) => i.weight);
    expect([...w].sort((a, b) => b - a)).toEqual(w);
    for (const i of CHECKUP_ITEMS) if (i.source) expect(i.source).toMatch(/^https:\/\//);
    expect(CHECKUP_ITEMS.filter((i) => !i.source && !i.tool).map((i) => i.id)).toEqual([
      'family_word',
    ]);
  });

  it('counts only "yes" and lists the rest heaviest first', () => {
    let s = answerCheckup(EMPTY_CHECKUP, 'whatsapp_2sv', 'yes', new Date('2026-12-12T10:00:00Z'));
    s = answerCheckup(s, 'email_2sv', 'unsure', new Date('2026-12-12T10:01:00Z'));
    const r = checkupResult(s.answers);
    expect(r).toMatchObject({ score: 15, on: 1, total: 8, answered: 2 });
    expect(r.todo[0]?.id).toBe('email_2sv');
    expect(r.todo.map((i) => i.id)).not.toContain('whatsapp_2sv');
    expect(s.updatedAt).toBe('2026-12-12T10:01:00.000Z');
  });

  it('reads back what it stored and drops anything else', () => {
    const s = answerCheckup(EMPTY_CHECKUP, 'bank_alerts', 'no', new Date(0));
    expect(parseCheckup(JSON.stringify(s))).toEqual(s);
    expect(parseCheckup('{"answers":{"bank_alerts":"maybe"},"updatedAt":null}')).toEqual(
      EMPTY_CHECKUP,
    );
    expect(parseCheckup('{"answers":{"other":"yes"},"updatedAt":null}')).toEqual(EMPTY_CHECKUP);
    expect(parseCheckup('not json')).toEqual(EMPTY_CHECKUP);
  });
});
