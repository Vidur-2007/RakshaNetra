import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  AGENT_IDS,
  BRAND,
  CaseFileSchema,
  EvidenceSchema,
  LinkIntelSchema,
  MediaReportSchema,
  PaymentScreenshotReportSchema,
  PAYMENT_CHECK_IDS,
  RehearsalSessionSchema,
  VoiceReportSchema,
  sha256Hex,
} from '../src/index';

const DIR = new URL('../fixtures/snow/', import.meta.url);

const SCHEMAS: Record<string, z.ZodType> = {
  'case-digital-arrest': CaseFileSchema,
  'case-kyc-link': CaseFileSchema,
  'media-ai-portrait': MediaReportSchema,
  'media-camera-photo': MediaReportSchema,
  'voice-authority-demand': VoiceReportSchema,
  'payment-edited': PaymentScreenshotReportSchema,
  'link-young-domain': LinkIntelSchema,
  'rehearsal-escaped': RehearsalSessionSchema,
};

const load = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`${name}.json`, DIR), 'utf8'));

describe('snow fixtures (SPEC.md §7.6)', () => {
  it('has exactly the files the spec lists', () => {
    const files = readdirSync(DIR).map((f) => f.replace(/\.json$/, ''));
    expect(files.sort()).toEqual(Object.keys(SCHEMAS).sort());
  });

  it.each(Object.entries(SCHEMAS))('%s parses and has no unknown keys', (name, schema) => {
    const raw = load(name);
    expect(schema.parse(raw)).toEqual(raw);
  });

  it('the digital-arrest case contains the media, voice and link fixtures', () => {
    const c = CaseFileSchema.parse(load('case-digital-arrest'));
    expect(c.media).toEqual([load('media-ai-portrait')]);
    expect(c.voice).toEqual([load('voice-authority-demand')]);
    expect(c.links).toEqual([load('link-young-domain')]);
  });

  it.each(['case-digital-arrest', 'case-kyc-link'])('%s is internally consistent', async (name) => {
    const c = CaseFileSchema.parse(load(name));
    expect(c.sample).toBe(true);
    expect(c.steps.map((s) => s.agent)).toEqual([...AGENT_IDS]);
    const inputs = new Set(c.inputs.map((e) => e.id));
    expect(inputs.size).toBe(c.inputs.length);
    const findings = [...c.steps, ...c.links].flatMap((s) => s.findings);
    expect(findings.length).toBeGreaterThan(0);
    for (const f of findings)
      for (const id of f.evidenceIds) expect(inputs.has(id), f.id).toBe(true);
    for (const r of [...c.media, ...c.voice]) expect(c.inputs).toContainEqual(r.evidence);
    for (const l of c.links) expect(c.entities.domains).toContain(l.domain);
    // short text evidence shows its full text, so its hash can be checked
    for (const e of c.inputs) if (e.preview) expect(await sha256Hex(e.preview)).toBe(e.sha256);
  });

  it('the payment fixture runs every check once', () => {
    const p = PaymentScreenshotReportSchema.parse(load('payment-edited'));
    expect(p.checks.map((c) => c.id).sort()).toEqual([...PAYMENT_CHECK_IDS].sort());
  });
});

describe('sha256Hex', () => {
  const ABC = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';

  it('matches the known vector for every input type', async () => {
    const bytes = new TextEncoder().encode('abc');
    expect(await sha256Hex('abc')).toBe(ABC);
    expect(await sha256Hex(bytes)).toBe(ABC);
    expect(await sha256Hex(bytes.buffer)).toBe(ABC);
    expect(await sha256Hex(new Blob(['abc']))).toBe(ABC);
  });

  it('hashes only the bytes a view covers', async () => {
    const wide = new TextEncoder().encode('xabcx');
    expect(await sha256Hex(wide.subarray(1, 4))).toBe(ABC);
  });
});

describe('contracts', () => {
  it('rejects an uppercase or short hash', () => {
    const e = CaseFileSchema.parse(load('case-kyc-link')).inputs[0];
    expect(EvidenceSchema.safeParse(e).success).toBe(true);
    expect(EvidenceSchema.safeParse({ ...e, sha256: e?.sha256.toUpperCase() }).success).toBe(false);
    expect(EvidenceSchema.safeParse({ ...e, sha256: 'abc' }).success).toBe(false);
  });

  it('keeps the product name in one constant', () => {
    expect(BRAND.name.trim()).not.toBe('');
  });
});
