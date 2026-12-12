/**
 * Running and stored cases. A run belongs to this module, not to a page, so it goes on while the
 * person moves from /case/new to /case/:id or anywhere else in the app. Every update is kept in
 * memory and saved to db.cases; without IndexedDB (private windows) the memory copy is enough for
 * this tab.
 */
import type { CaseInput } from '@akshi/agents';
import { CaseFileSchema, sha256Hex, type CaseFile, type Evidence } from '@akshi/contracts';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { saveTrace } from './trace';

const loadDb = async () => (await import('@/lib/db')).db;
const loadAgents = () => import('@akshi/agents');

// ───────────── live copies ─────────────

const live = new Map<string, CaseFile>();
const running = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function keep(c: CaseFile): void {
  live.set(c.id, c);
  version++;
  for (const l of listeners) l();
}

/** True while this tab is still checking the case. */
export const isRunning = (id: string) => running.has(id);

// ───────────── storage ─────────────

// one after another, so an older version never lands on top of a newer one
let writes: Promise<unknown> = Promise.resolve();

function save(c: CaseFile): void {
  writes = writes.then(async () => (await loadDb()).cases.put(c)).catch(() => undefined);
}

/** C's and A's report pages open by id, so reports made in a case are stored there too. */
async function saveReports(c: CaseFile): Promise<void> {
  try {
    const db = await loadDb();
    await Promise.all([
      db.mediaReports.bulkPut(c.media),
      db.voiceReports.bulkPut(c.voice),
      db.paymentReports.bulkPut(c.payments),
    ]);
  } catch {
    /* the case itself still holds the reports */
  }
}

const blobs = new Map<string, Blob>();

async function keepBlob(caseId: string, evidenceId: string, blob: Blob): Promise<void> {
  blobs.set(evidenceId, blob);
  try {
    await (await loadDb()).evidenceBlobs.put({ id: evidenceId, caseId, blob });
  } catch {
    /* memory copy only */
  }
}

/** The stored original of an input (this tab's copy without IndexedDB); null when not kept. */
export async function readBlob(evidenceId: string): Promise<Blob | null> {
  try {
    const stored = await (await loadDb()).evidenceBlobs.get(evidenceId);
    if (stored) return stored.blob;
  } catch {
    /* fall through to this tab's copy */
  }
  return blobs.get(evidenceId) ?? null;
}

export type HashCheck = 'match' | 'mismatch' | 'missing';

/** Hashes the stored original again and compares it with the hash taken when it was added. */
export async function verifyEvidence(e: Pick<Evidence, 'id' | 'sha256'>): Promise<HashCheck> {
  const blob = await readBlob(e.id);
  if (!blob) return 'missing';
  return (await sha256Hex(blob)) === e.sha256 ? 'match' : 'mismatch';
}

// ───────────── starting a case ─────────────

/** What an evidence hash may have been taken of: the text, each file, or a text file's content. */
async function originals(input: CaseInput): Promise<Map<string, Blob>> {
  const out = new Map<string, Blob>();
  const add = async (blob: Blob) => out.set(await sha256Hex(blob), blob);
  if (input.text) await add(new Blob([input.text], { type: 'text/plain' }));
  for (const file of input.files) {
    await add(file);
    if (/^text\/|^message\//.test(file.type) || /\.(?:txt|eml)$/i.test(file.name))
      await add(new Blob([await file.text()], { type: 'text/plain' }));
  }
  return out;
}

async function saveOriginals(c: CaseFile, hashes: Promise<Map<string, Blob>>): Promise<void> {
  const byHash = await hashes.catch(() => new Map<string, Blob>());
  for (const e of c.inputs) {
    const blob = byHash.get(e.sha256);
    if (blob) await keepBlob(c.id, e.id, blob);
  }
}

/**
 * Starts checking and resolves with the new case's id as soon as it exists; the checks go on.
 * Rejects only when the agents could not be loaded.
 */
export async function startCase(
  input: CaseInput,
  opts: { sample?: boolean } = {},
): Promise<string> {
  const [{ runCase, createTrace }, { createToolbox }, earlierCases] = await Promise.all([
    loadAgents(),
    import('../toolbox'),
    listStored(),
  ]);
  const hashes = originals(input);
  hashes.catch(() => undefined); // reported where it is used

  return new Promise<string>((resolve, reject) => {
    let id: string | null = null;
    let blobsSaved: Promise<void> | null = null;
    // every tool call, saved beside the case; the CaseFile itself is unchanged
    const trace = createTrace((entries) => {
      if (id !== null) saveTrace(id, entries);
    });
    const onUpdate = (update: CaseFile) => {
      // made-up inputs, such as the sample chat, keep the Sample data label
      const c = opts.sample ? { ...update, sample: true } : update;
      if (id === null) {
        id = c.id;
        running.add(id);
        resolve(id);
      }
      keep(c);
      save(c);
      // the planner lists every input at once
      if (c.inputs.length) blobsSaved ??= saveOriginals(c, hashes);
    };
    runCase({ ...input, earlierCases }, createToolbox(), onUpdate, undefined, {
      trace: trace.sink,
    })
      .then(saveReports)
      .catch((err: unknown) => {
        console.warn('[case] the run stopped early', err);
        reject(err instanceof Error ? err : new Error('could not start'));
      })
      .finally(() => {
        if (id === null) return;
        running.delete(id);
        version++;
        for (const l of listeners) l();
      });
  });
}

// ───────────── the sample case ─────────────

/** Saves the sample case and returns its id. Its photo and voice note never existed as files. */
export async function openSampleCase(): Promise<string> {
  const fixture = await import('@akshi/contracts/fixtures/snow/case-digital-arrest.json');
  const c = CaseFileSchema.parse(fixture.default);
  keep(c);
  save(c);
  void saveReports(c);
  for (const e of c.inputs) {
    // the text and the QR code are complete in the preview, so their hashes can be checked
    if (e.preview && (await sha256Hex(e.preview)) === e.sha256)
      await keepBlob(c.id, e.id, new Blob([e.preview], { type: 'text/plain' }));
  }
  return c.id;
}

// ───────────── reading ─────────────

async function listStored(): Promise<CaseFile[]> {
  let stored: CaseFile[] = [];
  try {
    stored = await (await loadDb()).cases.toArray();
  } catch {
    /* memory copies only */
  }
  return [...new Map([...stored, ...live.values()].map((c) => [c.id, c])).values()].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

const useVersion = () =>
  useSyncExternalStore(
    subscribe,
    () => version,
    () => version,
  );

/** Every case, newest first; null until storage has answered. */
export function useCases(): CaseFile[] | null {
  const v = useVersion();
  const [cases, setCases] = useState<CaseFile[] | null>(null);
  useEffect(() => {
    let alive = true;
    void listStored().then((list) => alive && setCases(list));
    return () => {
      alive = false;
    };
  }, [v]);
  return cases;
}

/**
 * A case that another page load was checking never finishes: its open steps are shown as stopped
 * instead of running forever.
 */
export function settle(c: CaseFile): CaseFile {
  if (!c.steps.some((s) => s.status === 'queued' || s.status === 'running')) return c;
  return {
    ...c,
    steps: c.steps.map((s) =>
      s.status === 'running'
        ? { ...s, status: 'failed', summary: 'Stopped.' }
        : s.status === 'queued'
          ? { ...s, status: 'skipped', summary: 'Stopped.' }
          : s,
    ),
  };
}

export type CaseLoad =
  | { state: 'loading' }
  | { state: 'missing' }
  | { state: 'ready'; case: CaseFile; running: boolean };

export function useCase(id: string): CaseLoad {
  useVersion();
  const [stored, setStored] = useState<{ id: string; case: CaseFile | null } | null>(null);
  const current = live.get(id);
  const inMemory = current !== undefined;
  useEffect(() => {
    if (inMemory) return;
    let alive = true;
    void loadDb()
      .then((db) => db.cases.get(id))
      .catch(() => undefined)
      .then((c) => alive && setStored({ id, case: c ?? null }));
    return () => {
      alive = false;
    };
  }, [id, inMemory]);

  if (current) {
    const active = isRunning(id);
    return { state: 'ready', case: active ? current : settle(current), running: active };
  }
  if (stored?.id !== id) return { state: 'loading' };
  return stored.case
    ? { state: 'ready', case: settle(stored.case), running: false }
    : { state: 'missing' };
}

/** Tests only. */
export function resetRuns(): void {
  live.clear();
  running.clear();
  blobs.clear();
  version++;
}
/** Tests only: shows a case as if this tab had made it. */
export function seedCase(
  c: CaseFile,
  opts: { running?: boolean; blobs?: Record<string, Blob> } = {},
) {
  if (opts.running) running.add(c.id);
  for (const [id, blob] of Object.entries(opts.blobs ?? {})) blobs.set(id, blob);
  keep(c);
}
