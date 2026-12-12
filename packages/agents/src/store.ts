import { AGENT_IDS, type AgentId, type AgentStep, type CaseFile } from '@akshi/contracts';

/**
 * The one live CaseFile of a run. Agents run in parallel and each changes only its own step and
 * lists, through `update`, which reads the latest case, so no branch overwrites another. Every
 * change makes a new object and reports it.
 */
export interface CaseStore {
  current(): CaseFile;
  update(change: (c: CaseFile) => Partial<CaseFile>): void;
  step(
    agent: AgentId,
    patch: Partial<AgentStep>,
    change?: (c: CaseFile) => Partial<CaseFile>,
  ): void;
  /** Ends every unfinished step, reports once more, then ignores late results. */
  stop(summary: string): void;
}

export function createStore(
  title: string,
  now: () => Date,
  onUpdate: (c: CaseFile) => void,
): CaseStore {
  const startedAt = now().toISOString();
  let closed = false;
  let current: CaseFile = {
    id: crypto.randomUUID(),
    createdAt: startedAt,
    updatedAt: startedAt,
    title,
    inputs: [],
    steps: AGENT_IDS.map((agent) => ({
      id: agent,
      agent,
      status: 'queued',
      startedAt: null,
      endedAt: null,
      summary: '',
      findings: [],
      riskScore: null,
    })),
    scanIds: [],
    media: [],
    voice: [],
    payments: [],
    links: [],
    entities: { phones: [], upiIds: [], domains: [], emails: [] },
    verdict: 'no_signs',
    riskScore: 0,
    confidence: 0.5,
    summary: '',
    aiSummaryUsed: false,
    similar: [],
    sample: false,
  };

  const update: CaseStore['update'] = (change) => {
    if (closed) return;
    current = { ...current, ...change(current), updatedAt: now().toISOString() };
    onUpdate(current);
  };

  return {
    current: () => current,
    update,
    step(agent, patch, change) {
      update((c) => ({
        ...change?.(c),
        steps: c.steps.map((s) => (s.agent === agent ? { ...s, ...patch } : s)),
      }));
    },
    stop(summary) {
      const endedAt = now().toISOString();
      update((c) => ({
        steps: c.steps.map((s): AgentStep => {
          if (s.status === 'running') return { ...s, status: 'failed', endedAt, summary };
          if (s.status === 'queued') return { ...s, status: 'skipped', summary };
          return s;
        }),
      }));
      closed = true;
    },
  };
}
