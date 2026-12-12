/**
 * PDF attachment check, on the device: the file's structure is read as bytes and never rendered.
 * Compressed object streams are inflated (fflate) so hidden actions are seen too. Findings name
 * what was found from a fixed list and never quote the file.
 *
 * Two kinds of warning sign:
 * - risky content: JavaScript, actions that run on opening, Launch, embedded files, forms that
 *   send what you type to a website, encryption;
 * - signs of editing, for "bank statements", "offer letters" and "notices": saved again after it
 *   was made, or made with a general editing tool. Real documents are edited too: notices only.
 */
import type { Finding } from '@akshi/contracts';
import { unzlibSync } from 'fflate';

export type PdfFindingId =
  | 'pdf.launch'
  | 'pdf.javascript'
  | 'pdf.embedded_file'
  | 'pdf.form_submit'
  | 'pdf.encrypted'
  | 'pdf.edited'
  | 'pdf.editor_tool';

const TEXT: Record<PdfFindingId, Omit<Finding, 'id' | 'evidenceIds'>> = {
  'pdf.launch': {
    level: 'critical',
    title: 'Tries to start a program on your computer',
    detail: 'If your PDF reader asks to open or run something, say No and delete the file.',
  },
  'pdf.javascript': {
    level: 'warning',
    title: 'Contains code (JavaScript)',
    detail:
      'Ordinary letters, statements and notices do not need code. Open it only in a browser or a reader with JavaScript turned off.',
  },
  'pdf.embedded_file': {
    level: 'warning',
    title: 'Carries another file inside it',
    detail: 'Do not open attachments inside the PDF. They are a common way to hide malware.',
  },
  'pdf.form_submit': {
    level: 'warning',
    title: 'Has a form that sends what you type to a website',
    detail: 'Never type passwords, OTPs, card or bank details into a PDF form someone sent you.',
  },
  'pdf.encrypted': {
    level: 'notice',
    title: 'Encrypted or locked, so only part of it could be checked',
    detail: 'Be careful with a locked file you did not expect.',
  },
  'pdf.edited': {
    level: 'notice',
    title: 'Saved again after it was first made',
    detail:
      'Real documents are sometimes updated too (signatures, for example), but a "bank statement", "salary slip" or "notice" that was changed after it was made needs checking with whoever is supposed to have issued it, through their official website or branch.',
  },
  'pdf.editor_tool': {
    level: 'notice',
    title: 'Made or changed with a general PDF or design tool',
    detail:
      'Banks, courts and the police issue documents from their own systems. Check a statement, notice or offer letter with the issuer before you act on it.',
  },
};

const finding = (id: PdfFindingId): Finding => ({ id, ...TEXT[id], evidenceIds: [] });

const MAX_INFLATED = 32 * 1024 * 1024;
/** Tools that make or change PDFs by hand; banks' and courts' systems are not on this list. */
const EDITORS =
  /\b(?:canva|ilovepdf|smallpdf|sejda|pdfescape|pdf-xchange|foxit phantompdf|pdffiller|dochub|sodapdf|pdf candy|pdf2go|photoshop|nitro pro|wondershare|pdfelement|abbyy finereader|libreoffice|microsoft(?:®)? word|wps (?:writer|office))\b/i;

const latin1 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000)
    s += String.fromCharCode(...b.subarray(i, Math.min(i + 0x8000, b.length)));
  return s;
};

/** The file as text, plus every Flate stream inflated (object streams hide dictionaries). */
function pdfText(data: Uint8Array): string {
  const raw = latin1(data);
  const parts = [raw];
  let total = 0;
  const STREAM = /\/FlateDecode[^]{0,1000}?>>\s*stream\r?\n/g;
  for (const m of raw.matchAll(STREAM)) {
    const start = m.index + m[0].length;
    const end = raw.indexOf('endstream', start);
    if (end < 0) break;
    try {
      const out = unzlibSync(data.subarray(start, end));
      total += out.length;
      if (total > MAX_INFLATED) break;
      parts.push(latin1(out));
    } catch {
      // not a valid stream: skip it
    }
  }
  return parts.join('\n');
}

export type PdfRead = { ok: true; findings: Finding[] } | { ok: false; problem: 'not_pdf' };

export function readPdf(data: Uint8Array): PdfRead {
  const head = latin1(data.subarray(0, 1024));
  if (!head.includes('%PDF-')) return { ok: false, problem: 'not_pdf' };
  const raw = latin1(data);
  const all = pdfText(data);
  const found = new Set<PdfFindingId>();
  if (/\/Launch\b/.test(all)) found.add('pdf.launch');
  if (/\/(?:JavaScript|JS)\b/.test(all)) found.add('pdf.javascript');
  if (/\/EmbeddedFiles?\b/.test(all)) found.add('pdf.embedded_file');
  if (/\/SubmitForm\b/.test(all)) found.add('pdf.form_submit');
  if (/\/Encrypt\b/.test(raw)) found.add('pdf.encrypted');
  // an incremental save appends another trailer and %%EOF; a linearised file has two by design
  const eofs = raw.match(/%%EOF/g)?.length ?? 0;
  const linearized = /\/Linearized\b/.test(raw.slice(0, 2048));
  if (eofs > (linearized ? 2 : 1)) found.add('pdf.edited');
  const producers = [...all.matchAll(/\/(?:Producer|Creator)\s*\(([^)]{0,200})\)/g)].map(
    (m) => m[1],
  );
  const xmp = [...all.matchAll(/<(?:pdf:Producer|xmp:CreatorTool)>([^<]{0,200})</g)].map(
    (m) => m[1],
  );
  if ([...producers, ...xmp].some((p) => p && EDITORS.test(p))) found.add('pdf.editor_tool');
  const order = Object.keys(TEXT) as PdfFindingId[];
  return { ok: true, findings: order.filter((id) => found.has(id)).map(finding) };
}

/** A made-up PDF with the chosen traits, for tests and the page's sample. Nothing in it runs. */
export function samplePdf(spec: { javascript?: boolean; edited?: boolean; editor?: string } = {}) {
  const js = spec.javascript ? ' /OpenAction << /S /Java' + 'Script /JS (app.alert\\(1\\)) >>' : '';
  const info = spec.editor ? `3 0 obj << /Producer (${spec.editor}) >> endobj\n` : '';
  let s =
    '%PDF-1.7\n1 0 obj << /Type /Catalog /Pages 2 0 R' +
    js +
    ' >> endobj\n2 0 obj << /Type /Pages /Kids [] /Count 0 >> endobj\n' +
    info +
    'trailer << /Root 1 0 R >>\n%%EOF\n';
  if (spec.edited)
    s += '2 0 obj << /Type /Pages /Kids [] /Count 0 >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n';
  return new TextEncoder().encode(s);
}
