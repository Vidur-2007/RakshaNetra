import Dexie from 'dexie';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearHistory, db, deleteEverything, makePreview, toScanRecord } from './db';
import { analyze } from './engine';

describe('db helpers', () => {
  it('makes a one-line preview with an ellipsis', () => {
    expect(makePreview('  hello\n\nworld  ')).toBe('hello world');
    const long = 'a'.repeat(200);
    const p = makePreview(long, 20);
    expect(p).toHaveLength(20);
    expect(p.endsWith('…')).toBe(true);
  });

  it('builds a scan record from an analysis result', async () => {
    const result = await analyze({
      kind: 'message',
      text: 'Your account will be blocked today, update KYC now',
      lang: 'en',
    });
    const rec = toScanRecord(result);
    expect(rec).toMatchObject({
      id: result.id,
      kind: result.kind,
      verdict: result.verdict,
      riskScore: result.riskScore,
    });
    expect(rec.inputPreview.length).toBeLessThanOrEqual(120);
    expect(rec.result).toBe(result);
  });
});

describe('db schema version 4 (docs/SPEC.md §7.5)', () => {
  const KIT = ['scans', 'blocklist', 'statements', 'dojo', 'images', 'feedback'];
  const ADDED = [
    'cases',
    'evidenceBlobs',
    'mediaReports',
    'voiceReports',
    'paymentReports',
    'rehearsals',
    'guardian',
  ];
  afterEach(() => vi.restoreAllMocks());

  function spyOnClears(): string[] {
    const cleared: string[] = [];
    for (const t of db.tables) {
      vi.spyOn(t, 'clear').mockImplementation((() => {
        cleared.push(t.name);
        return Promise.resolve();
      }) as unknown as typeof t.clear);
    }
    return cleared;
  }

  it('has the kit tables and the new ones', () => {
    expect(db.verno).toBe(4);
    expect(db.tables.map((t) => t.name).sort()).toEqual([...KIT, ...ADDED].sort());
  });

  it('"Delete everything" empties every table, then deletes the database', async () => {
    const cleared = spyOnClears();
    const remove = vi.spyOn(Dexie, 'delete').mockResolvedValue(undefined);
    // jsdom logs "not implemented" for the reload at the end
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await deleteEverything();
    expect(cleared.sort()).toEqual([...KIT, ...ADDED].sort());
    expect(remove).toHaveBeenCalledWith(db.name);
  });

  it('clearing history keeps the guardian settings', async () => {
    const cleared = spyOnClears();
    vi.spyOn(db, 'transaction').mockImplementation(((
      _mode: string,
      _tables: unknown,
      run: () => unknown,
    ) => Promise.resolve(run())) as unknown as typeof db.transaction);
    await clearHistory();
    expect(cleared.sort()).toEqual([...KIT, ...ADDED].filter((n) => n !== 'guardian').sort());
  });
});
