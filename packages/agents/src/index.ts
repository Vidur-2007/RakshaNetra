/**
 * @akshi/agents — public API (docs/SPEC_A_AGENTS.md §3.2). Bootstrap placeholder: `runCase`
 * returns an empty case with every step skipped until Phase 1 builds the agents.
 */
import { AGENT_IDS, type CaseFile, type Lang } from '@akshi/contracts';
import type { Toolbox } from './toolbox';

export type { Toolbox } from './toolbox';

export interface CaseInput {
  text?: string;
  files: File[];
  lang: Lang;
  title?: string;
}

export function runCase(
  input: CaseInput,
  tools: Toolbox,
  onUpdate: (c: CaseFile) => void,
  _signal?: AbortSignal,
): Promise<CaseFile> {
  const now = tools.now().toISOString();
  const result: CaseFile = {
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    title: input.title ?? 'New case',
    inputs: [],
    steps: AGENT_IDS.map((agent) => ({
      id: agent,
      agent,
      status: 'skipped',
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
  onUpdate(result);
  return Promise.resolve(result);
}
