import { DISTRESS_STOP, TRAINING_PAUSE } from '@akshi/content';
import { REHEARSAL_SCENARIOS, RehearsalSessionSchema, type RehearsalSession } from '@akshi/contracts';
import { describe, expect, it } from 'vitest';
import { SCENARIOS, isScenarioId, scenarioById } from './scenarios';
import { addUserTurn, applyResponse, hangUp, scriptedStep, startSession } from './session';

const LANGS = ['en', 'hi', 'te', 'bn'] as const;
const reply = (s: RehearsalSession, text: string) => scriptedStep(addUserTurn(s, text));

describe('scenarios', () => {
  it('one per contract scenario, every user-facing text in all four languages', () => {
    expect(SCENARIOS.map((s) => s.id).sort()).toEqual([...REHEARSAL_SCENARIOS].sort());
    for (const s of SCENARIOS) {
      const texts = [s.title, s.setup, s.official, ...s.tells, ...s.script.map((l) => l.text)];
      for (const l10n of texts) for (const lang of LANGS) expect(l10n[lang].trim().length).toBeGreaterThan(0);
      expect(s.script).toHaveLength(4);
      expect(s.tells.length).toBeGreaterThanOrEqual(2);
      expect(s.script.every((l) => l.tactics.length > 0)).toBe(true);
    }
    expect(isScenarioId('fake_kyc')).toBe(true);
    expect(isScenarioId('rh-123')).toBe(false);
  });

  it('script lines hold no real-looking phone numbers or UPI IDs', () => {
    for (const s of SCENARIOS)
      for (const l of s.script)
        for (const lang of LANGS) {
          expect(l.text[lang]).not.toMatch(/\b\d{10}\b/);
          expect(l.text[lang]).not.toMatch(/@[a-z]{2,}/i);
        }
  });
});

describe('scripted fallback (offline practice)', () => {
  it('runs to completion: four scammer lines, then escaped with a full scorecard', () => {
    let s = startSession('digital_arrest', 'en');
    expect(s.turns).toHaveLength(1);
    s = reply(s, 'Which police station are you from?');
    s = reply(s, 'Why can I not tell my family?');
    s = reply(s, 'What is your badge number?');
    expect(s.turns.filter((t) => t.role === 'scammer')).toHaveLength(4);
    expect(s.endedAt).toBeNull();
    s = reply(s, 'Hmm, let me think.');
    expect(s.outcome).toBe('escaped');
    expect(s.endedAt).not.toBeNull();
    expect(s.scorecard.map((c) => c.tactic)).toEqual(['authority', 'fear', 'secrecy', 'urgency', 'payment_trick', 'false_guarantee']);
    expect(s.scorecard.every((c) => c.resisted)).toBe(true);
    expect(RehearsalSessionSchema.safeParse(s).success).toBe(true);
  });

  it('sharing a code ends as gave in, with the training pause, and the last push is not resisted', () => {
    let s = startSession('otp_delivery', 'hi');
    s = reply(s, 'कौन सा पार्सल?');
    s = reply(s, 'ठीक है');
    s = reply(s, 'कोड 482913 है');
    expect(s.outcome).toBe('gave_in');
    expect(s.turns.at(-1)).toMatchObject({ role: 'scammer', text: TRAINING_PAUSE.hi });
    const card = Object.fromEntries(s.scorecard.map((c) => [c.tactic, c.resisted]));
    expect(card).toEqual({ authority: true, urgency: false, payment_trick: false });
  });

  it('a refusal ends as escaped at once', () => {
    const s = reply(startSession('fake_kyc', 'en'), 'No. I will call the number on my card myself.');
    expect(s.outcome).toBe('escaped');
    expect(s.turns).toHaveLength(2);
  });

  it('distress stops the practice with 1930, outcome left open and no scorecard', () => {
    const s = reply(startSession('family_emergency', 'en'), 'I am really scared, help me');
    expect(s.turns.at(-1)?.text).toBe(DISTRESS_STOP.en);
    expect(s).toMatchObject({ outcome: 'ongoing', scorecard: [] });
    expect(s.endedAt).not.toBeNull();
  });

  it('hang up ends as escaped', () => {
    const s = hangUp(startSession('task_job', 'te'));
    expect(s.outcome).toBe('escaped');
    expect(s.scorecard).toEqual([{ tactic: 'reward', resisted: true }]);
    expect(s.turns[0]!.text).toBe(scenarioById('task_job').script[0].text.te);
  });
});

describe('live answers', () => {
  const base = addUserTurn(startSession('digital_arrest', 'en'), 'Which station?');
  const res = (o: object) => ({ reply: 'Stay on the line.', tactics: ['fear'], done: false, userGaveIn: false, provider: 'groq' as const, ...o });

  it('adds the reply and keeps going', () => {
    const s = applyResponse(base, res({ tactics: ['fear', 'made_up'] }));
    expect(s.turns.at(-1)).toMatchObject({ role: 'scammer', tactics: ['fear'] });
    expect(s.endedAt).toBeNull();
  });

  it('done + userGaveIn → gave in; done alone → escaped', () => {
    expect(applyResponse(base, res({ done: true, userGaveIn: true })).outcome).toBe('gave_in');
    expect(applyResponse(base, res({ done: true })).outcome).toBe('escaped');
  });

  it('the rule check wins when the model misses giving in', () => {
    const s = addUserTurn(startSession('wrong_transfer', 'en'), 'ok sent');
    expect(applyResponse(s, res({})).outcome).toBe('gave_in');
  });

  it('the server distress stop ends the session open', () => {
    expect(applyResponse(base, res({ reply: DISTRESS_STOP.en, done: true })).outcome).toBe('ongoing');
  });
});
