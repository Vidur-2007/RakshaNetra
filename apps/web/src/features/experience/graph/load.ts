/**
 * Everything /graph draws from: the user's scans and cases on this device, the kit's sample
 * indicators and campaign samples (Sample data). Until A's cases exist on this branch, the two case
 * fixtures stand in when db.cases is empty. Storage errors never throw: the sample network still shows.
 */
import { INDICATORS } from '@akshi/content';
import type { CaseFile } from '@akshi/contracts';
import { db } from '@/lib/db';
import { loadEngine } from '@/lib/engineLoader';
import { buildNetwork, type CampaignInput, type Network, type NetworkInput } from './build';

const MAX_SCANS = 500;

async function scans(): Promise<NetworkInput['scans']> {
  try {
    const recs = await db.scans.orderBy('createdAt').reverse().limit(MAX_SCANS).toArray();
    return recs.map((r) => ({ id: r.id, label: r.inputPreview, entities: r.result?.entities }));
  } catch {
    return [];
  }
}

export async function fixtureCases(): Promise<CaseFile[]> {
  const [a, b] = await Promise.all([
    import('@akshi/contracts/fixtures/snow/case-digital-arrest.json'),
    import('@akshi/contracts/fixtures/snow/case-kyc-link.json'),
  ]);
  return [a.default, b.default] as unknown as CaseFile[];
}

async function cases(): Promise<{ cases: CaseFile[]; seeded: boolean }> {
  try {
    const saved = await db.cases.toArray();
    if (saved.length > 0) return { cases: saved, seeded: false };
  } catch {
    // fall through to the fixtures
  }
  return { cases: await fixtureCases(), seeded: true };
}

async function campaign(): Promise<CampaignInput | null> {
  try {
    const engine = await loadEngine();
    return (await engine.loadCampaignSamples()) as unknown as CampaignInput;
  } catch {
    return null;
  }
}

export interface LoadedNetwork extends Network {
  /** the case fixtures stand in for cases (none saved yet) */
  seeded: boolean;
}

export async function loadNetwork(): Promise<LoadedNetwork> {
  const [s, c, camp] = await Promise.all([scans(), cases(), campaign()]);
  const net = buildNetwork({ scans: s, cases: c.cases, indicators: INDICATORS, campaign: camp });
  return { ...net, seeded: c.seeded };
}
