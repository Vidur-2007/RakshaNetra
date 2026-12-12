/**
 * The planner: hashes every input into Evidence, decides what each one is and which agents have
 * work (docs/SPEC_A_AGENTS.md §3.3).
 */
import {
  sha256Hex,
  type AgentId,
  type Evidence,
  type EvidenceKind,
  type Finding,
} from '@akshi/contracts';
import {
  fileKind,
  hasEmailHeaders,
  imageKind,
  textKind,
  urlsInText,
  type TextKind,
} from './classify';
import { chatChunks, looksLikeChat, parseChat, readable } from './chat/parse';
import {
  addSource,
  AGENT_NAMES,
  checkEach,
  plural,
  runAgent,
  skip,
  type FileItem,
  type RunContext,
  type Work,
} from './context';

/** Evidence.label is the first 60 characters of a text (docs/SPEC.md §7.1) */
const MAX_LABEL = 60;

/** A label that was cut mid-word ends at the last whole word in the case title. */
export const shorten = (label: string) =>
  label.length < MAX_LABEL || !label.includes(' ')
    ? label
    : `${label.replace(/[\s.,;:!?।-]+\S*$/u, '')}…`;

async function textEvidence(ctx: RunContext, kind: EvidenceKind, text: string): Promise<Evidence> {
  return {
    id: crypto.randomUUID(),
    kind,
    label: text.replace(/\s+/g, ' ').trim().slice(0, MAX_LABEL),
    sha256: await sha256Hex(text),
    capturedAt: ctx.tools.now().toISOString(),
    sizeBytes: new TextEncoder().encode(text).length,
    preview: text.slice(0, 200),
  };
}

async function fileEvidence(ctx: RunContext, kind: EvidenceKind, file: File): Promise<Evidence> {
  return {
    id: crypto.randomUUID(),
    kind,
    label: file.name || kind,
    sha256: await sha256Hex(file),
    capturedAt: ctx.tools.now().toISOString(),
    sizeBytes: file.size,
    ...(file.type ? { mime: file.type } : {}),
  };
}

const TEXT_EVIDENCE: Record<TextKind, EvidenceKind> = {
  message: 'text',
  chat: 'text',
  email: 'text',
  url: 'url',
  upi_id: 'upi_id',
  phone: 'phone',
  qr: 'qr',
};

/** One input after classification: its evidence, and where its content goes. */
interface Classified {
  evidence: Evidence;
  route(w: Work): void;
}

async function classifyText(ctx: RunContext, text: string): Promise<Classified> {
  const kind = textKind(text);
  const evidence = await textEvidence(
    ctx,
    hasEmailHeaders(text) ? 'email_headers' : TEXT_EVIDENCE[kind],
    text,
  );
  return {
    evidence,
    route(w) {
      const qr = kind === 'qr' ? { qrPayload: text.trim() } : {};
      w.texts.push({ evidenceId: evidence.id, text, kind, ...qr });
      w.corpus.push(text);
    },
  };
}

async function classifyImage(ctx: RunContext, file: File): Promise<Classified> {
  const { tools, input } = ctx;
  const payload = await tools.decodeQr(file).catch(() => null);
  ctx.signal?.throwIfAborted();
  if (payload) {
    const evidence = await fileEvidence(ctx, 'qr', file);
    return {
      evidence,
      route(w) {
        w.texts.push({ evidenceId: evidence.id, text: payload, kind: 'qr', qrPayload: payload });
        w.corpus.push(payload);
      },
    };
  }
  // when OCR fails, the image can still be checked as a photo
  const text = await tools.ocrImage(file, input.lang).then(
    (r) => r.text,
    () => '',
  );
  const kind = imageKind(text);
  const evidence = await fileEvidence(
    ctx,
    kind === 'payment' ? 'payment_screenshot' : 'image',
    file,
  );
  const item: FileItem = { evidenceId: evidence.id, file };
  return {
    evidence,
    route(w) {
      if (kind === 'payment') w.payments.push(item);
      if (kind === 'photo') w.photos.push(item);
      if (kind === 'screenshot') {
        w.screenshots.push(item);
        w.texts.push({ evidenceId: evidence.id, text, kind: 'message' });
        w.corpus.push(text);
      }
    },
  };
}

/**
 * A WhatsApp export: its evidence is the file as given (.txt or .zip); the messages people wrote
 * go to the message agent in pieces, so every link, UPI ID and phone in it is found.
 */
async function classifyChat(ctx: RunContext, file: File, text: string): Promise<Classified> {
  const chat = parseChat(text);
  const evidence = await fileEvidence(ctx, 'text', file);
  const chunks = chatChunks(chat);
  ctx.work.chats.push({
    evidenceId: evidence.id,
    messages: readable(chat).length,
    people: chat.senders.length,
  });
  return {
    evidence,
    route(w) {
      for (const chunk of chunks)
        w.texts.push({ evidenceId: evidence.id, text: chunk, kind: 'chat' });
      if (chunks.length) w.corpus.push(chunks.join('\n'));
    },
  };
}

/** null when no agent can read this type of file. */
async function classifyFile(ctx: RunContext, file: File): Promise<Classified | null> {
  switch (fileKind(file)) {
    case 'image':
      return classifyImage(ctx, file);
    case 'text': {
      const text = await file.text();
      return looksLikeChat(text) ? classifyChat(ctx, file, text) : classifyText(ctx, text);
    }
    case 'archive': {
      // fflate loads only for a zip
      const { readChatExport } = await import('./chat/zip');
      const text = readChatExport(new Uint8Array(await file.arrayBuffer()));
      return text && looksLikeChat(text) ? classifyChat(ctx, file, text) : null;
    }
    case 'audio': {
      const evidence = await fileEvidence(ctx, 'audio', file);
      return { evidence, route: (w) => void w.audio.push({ evidenceId: evidence.id, file }) };
    }
    case 'video': {
      const evidence = await fileEvidence(ctx, 'video', file);
      return { evidence, route: (w) => void w.videos.push({ evidenceId: evidence.id, file }) };
    }
    case 'unsupported':
      return null;
  }
}

/** The parts of the graph that have work after planning. */
export type Branch = 'text' | 'payment' | 'media' | 'voice';

export async function planner(ctx: RunContext): Promise<Branch[]> {
  const { input, work } = ctx;
  const hasMedia = () => work.photos.length + work.screenshots.length + work.videos.length > 0;

  await runAgent(ctx, 'planner', async () => {
    const jobs = [
      ...(input.text?.trim() ? [{ name: 'Text', text: input.text }] : []),
      ...input.files.map((file) => ({ name: file.name || 'File', file })),
    ];
    const { ok } = await checkEach('planner', jobs, (job) =>
      'file' in job ? classifyFile(ctx, job.file) : classifyText(ctx, job.text),
    );
    ctx.signal?.throwIfAborted();

    const inputs: Evidence[] = [];
    const read = new Set<(typeof jobs)[number]>();
    for (const { item, result } of ok) {
      if (!result) continue;
      read.add(item);
      inputs.push(result.evidence);
      result.route(work);
    }
    for (const t of work.texts) {
      for (const u of urlsInText(t.text)) addSource(work.linkSources, u, t.evidenceId);
    }

    const agents: AgentId[] = [];
    if (work.texts.length) agents.push('message');
    if (work.linkSources.size) agents.push('link');
    if (work.payments.length) agents.push('payment');
    if (hasMedia()) agents.push('media');
    if (work.audio.length) agents.push('voice');

    const first = shorten(inputs[0]?.label ?? '') || 'New case';
    const more = inputs.length > 1 ? ` + ${inputs.length - 1} more` : '';
    return {
      summary: agents.length
        ? `${plural(agents.length, 'agent')}: ${agents.map((a) => AGENT_NAMES[a]).join(', ')}.`
        : 'Nothing to check.',
      findings: [
        ...work.chats.map((chat): Finding => ({
          id: 'plan.chat_export',
          level: 'info',
          title: 'WhatsApp chat export',
          detail: `${plural(chat.messages, 'message')} from ${chat.people} ${chat.people === 1 ? 'person' : 'people'}.`,
          evidenceIds: [chat.evidenceId],
        })),
        ...jobs
          .filter((j) => !read.has(j))
          .map((j): Finding => ({
            id: 'plan.unreadable_input',
            level: 'info',
            title: 'One input could not be read',
            detail: j.name,
            evidenceIds: [],
          })),
      ],
      change: () => ({ inputs, title: input.title ?? `${first}${more}` }),
    };
  });

  const branches: Branch[] = [];
  const route = (hasWork: boolean, branch: Branch, agents: AgentId[]) => {
    if (hasWork) branches.push(branch);
    else for (const a of agents) skip(ctx, a);
  };
  // with any text, link stays queued: the message agent may still find a link
  route(work.texts.length > 0, 'text', ['message', 'link']);
  route(work.payments.length > 0, 'payment', ['payment']);
  route(hasMedia(), 'media', ['media']);
  route(work.audio.length > 0, 'voice', ['voice']);
  return branches;
}
