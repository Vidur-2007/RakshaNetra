/** Recovery tracker: order, deadlines and stored state. */
import { describe, expect, it } from 'vitest';
import {
  EMPTY_RECOVERY,
  parseRecovery,
  RECOVERY_STEPS,
  recoverySteps,
  toggleStep,
} from '../src/recovery';

const LOST = '2026-12-12T10:00:00.000Z';
const at = (h: number) => new Date(Date.parse(LOST) + h * 3_600_000);

describe('recovery tracker', () => {
  it('without a loss time every step is open, 1930 first', () => {
    const v = recoverySteps(EMPTY_RECOVERY, at(0));
    expect(v[0]!.id).toBe('call_1930');
    expect(v.every((s) => s.dueAt === null)).toBe(true);
  });

  it('counts deadlines from when the money left', () => {
    const state = { ...EMPTY_RECOVERY, lostAt: LOST };
    const soon = recoverySteps(state, at(0.5));
    const call = soon.find((s) => s.id === 'call_1930')!;
    expect(call).toMatchObject({ status: 'due', dueAt: at(1).toISOString() });
    expect(soon.find((s) => s.id === 'ombudsman')!.status).toBe('later');

    const late = recoverySteps(state, at(2));
    expect(late[0]).toMatchObject({ id: 'call_1930', status: 'overdue' });
    expect(late.find((s) => s.id === 'tell_bank')!.status).toBe('due');
  });

  it('done steps go last and keep their time; ticking again undoes it', () => {
    const state = toggleStep({ ...EMPTY_RECOVERY, lostAt: LOST }, 'call_1930', at(0.2));
    const v = recoverySteps(state, at(2));
    expect(v.at(-1)).toMatchObject({
      id: 'call_1930',
      status: 'done',
      doneAt: at(0.2).toISOString(),
    });
    expect(toggleStep(state, 'call_1930', at(3)).done).toEqual({});
  });

  it('reads stored state safely', () => {
    const state = toggleStep(
      { ...EMPTY_RECOVERY, lostAt: LOST, ackNumber: '123' },
      'tell_bank',
      at(1),
    );
    expect(parseRecovery(JSON.stringify(state))).toEqual(state);
    expect(parseRecovery('not json')).toEqual(EMPTY_RECOVERY);
    expect(parseRecovery('{"lostAt":5}')).toEqual(EMPTY_RECOVERY);
    expect(parseRecovery(null)).toEqual(EMPTY_RECOVERY);
  });

  it('every step cites an official source', () => {
    for (const s of RECOVERY_STEPS)
      expect(s.source).toMatch(/^https:\/\/[^/]*(?:gov\.in|rbi\.org\.in)\//);
  });
});
