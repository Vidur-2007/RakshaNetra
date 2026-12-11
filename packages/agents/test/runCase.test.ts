import { AGENT_IDS, CaseFileSchema } from '@akshi/contracts';
import { describe, expect, it, vi } from 'vitest';
import { runCase, type Toolbox } from '../src/index';

describe('runCase placeholder', () => {
  it('returns a valid case with every step skipped', async () => {
    const tools = { now: () => new Date('2026-12-12T00:00:00Z') } as Toolbox;
    const onUpdate = vi.fn();
    const c = CaseFileSchema.parse(await runCase({ files: [], lang: 'en' }, tools, onUpdate));
    expect(c.steps.map((s) => s.agent)).toEqual([...AGENT_IDS]);
    expect(c.steps.every((s) => s.status === 'skipped')).toBe(true);
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });
});
