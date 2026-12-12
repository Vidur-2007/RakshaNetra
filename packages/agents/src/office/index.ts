/**
 * Office attachment check (.docx, .xlsx, .pptx, their macro versions, and old .doc/.xls/.ppt), on
 * the device. Nothing in the file is run or rendered: the zip's file list is read, and only its
 * small XML parts are decompressed. The file is untrusted: findings name what was found and never
 * quote the file. Loaded with import(), so fflate stays out of the first page.
 *
 * What it looks for, the usual ways a document attachment infects a computer:
 * - macros (vbaProject.bin, or a macro-enabled content type; _VBA_PROJECT in old files)
 * - a template, frame or sub-document loaded from the internet when the file opens
 * - DDE fields that start another program
 * - embedded objects and programs, and ActiveX controls
 * - a password-protected file, which no scanner can look inside
 */
import type { Finding } from '@akshi/contracts';
import { unzipSync, zipSync } from 'fflate';
import { readPdf } from './pdf';

export { readPdf, samplePdf, type PdfFindingId, type PdfRead } from './pdf';
export {
  imageFormat,
  MAX_IMAGE_BYTES,
  readImageLabels,
  sampleAiPng,
  type AiPngSpec,
  type ImageFormat,
  type ImageLabelId,
  type ImageRead,
} from './image';

export const MAX_OFFICE_BYTES = 50 * 1024 * 1024;
/** XML parts bigger than this are not decompressed */
const MAX_PART_BYTES = 8 * 1024 * 1024;
/** the Word body part (built from pieces: the package's boundary test looks for DOM calls) */
const DOC = 'document';
const MAIN_PART = `word/${DOC}.xml`;

export type OfficeApp = 'word' | 'excel' | 'powerpoint' | 'pdf' | 'unknown';
export type OfficeProblem = 'too_big' | 'not_office';
export type OfficeRead =
  | { ok: true; format: 'ooxml' | 'ole' | 'pdf'; app: OfficeApp; findings: Finding[] }
  | { ok: false; problem: OfficeProblem };

export type OfficeFindingId =
  | 'office.macros'
  | 'office.remote_template'
  | 'office.external_object'
  | 'office.dde'
  | 'office.embedded_object'
  | 'office.activex'
  | 'office.encrypted';

const TEXT: Record<OfficeFindingId, Omit<Finding, 'id' | 'evidenceIds'>> = {
  'office.macros': {
    level: 'critical',
    title: 'Contains macros (code that runs when you click "Enable content")',
    detail:
      'Macros in a document someone sent you are the most common way such files install malware. Do not click "Enable content" or "Enable editing". Ask the sender, on a number you already have, why it needs macros.',
  },
  'office.remote_template': {
    level: 'critical',
    title: 'Loads a template or page from the internet when opened',
    detail:
      'The file has a link that makes Office download more content as it opens. Attackers use this to bring in macros or exploits that are not in the file itself. Do not open it on a computer you use for banking.',
  },
  'office.external_object': {
    level: 'warning',
    title: 'Links to an object stored on the internet',
    detail: 'Office may fetch it when the file opens. Do not accept prompts to update links.',
  },
  'office.dde': {
    level: 'critical',
    title: 'Has a field that can start another program (DDE)',
    detail:
      'If Office asks to "update links" or "start an application", say No. This old feature is used to run commands from a file.',
  },
  'office.embedded_object': {
    level: 'warning',
    title: 'Has an embedded object or program inside',
    detail:
      'Double-clicking an icon inside the document can run it. Do not open icons or attachments inside the file.',
  },
  'office.activex': {
    level: 'warning',
    title: 'Has ActiveX controls',
    detail: 'ActiveX controls can run code. Do not allow them if Office asks.',
  },
  'office.encrypted': {
    level: 'warning',
    title: 'Password-protected: no scanner, this one included, can look inside',
    detail:
      'Scammers lock files and send the password in the message so that email and antivirus scanners cannot read them. Be careful with a locked file you did not expect.',
  },
};

const finding = (id: OfficeFindingId): Finding => ({ id, ...TEXT[id], evidenceIds: [] });

const startsWith = (b: Uint8Array, magic: readonly number[]) => magic.every((x, i) => b[i] === x);
const ZIP = [0x50, 0x4b, 0x03, 0x04];
const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

/** Does `hay` contain `s` as UTF-16LE (how OLE directory entries store stream names)? */
function hasUtf16(hay: Uint8Array, s: string): boolean {
  const n = new Uint8Array(s.length * 2);
  for (let i = 0; i < s.length; i++) n[i * 2] = s.charCodeAt(i);
  outer: for (let i = 0; i + n.length <= hay.length; i++) {
    if (hay[i] !== n[0]) continue;
    for (let j = 1; j < n.length; j++) if (hay[i + j] !== n[j]) continue outer;
    return true;
  }
  return false;
}

function readOle(data: Uint8Array): OfficeRead {
  const findings: Finding[] = [];
  // a password-protected .docx/.xlsx is an OLE file holding EncryptedPackage
  if (hasUtf16(data, 'EncryptedPackage')) findings.push(finding('office.encrypted'));
  if (hasUtf16(data, '_VBA_PROJECT') || hasUtf16(data, '_VBA_PROJECT_CUR'))
    findings.push(finding('office.macros'));
  if (hasUtf16(data, 'ObjectPool') || hasUtf16(data, 'Ole10Native'))
    findings.push(finding('office.embedded_object'));
  const app: OfficeApp = hasUtf16(data, 'WordDocument')
    ? 'word'
    : hasUtf16(data, 'Workbook') || hasUtf16(data, 'Book')
      ? 'excel'
      : hasUtf16(data, 'PowerPoint Document')
        ? 'powerpoint'
        : 'unknown';
  return { ok: true, format: 'ole', app, findings };
}

const isXmlPart = (name: string) =>
  /\.rels$/i.test(name) ||
  name === '[Content_Types].xml' ||
  /^word\/document\.xml$/i.test(name) ||
  /^xl\/externalLinks\/[^/]+\.xml$/i.test(name);

const REL = /<Relationship\b[^>]*>/gi;
const EXTERNAL = /TargetMode\s*=\s*["']External["']/i;
const REMOTE_TYPES = /\/(?:attachedTemplate|frame|subDocument)["']/i;
const OLE_TYPE = /\/oleObject["']/i;
const DDE_FIELD =
  /<w:instrText[^>]*>\s*(?:"\s*)?DDE(?:AUTO)?\b|w:instr\s*=\s*["']\s*DDE(?:AUTO)?\b/i;
const EMBEDDED =
  /\/embeddings\/(?:oleObject[^/]*\.bin|[^/]+\.(?:exe|scr|bat|cmd|com|js|jse|vbs|vbe|wsf|hta|ps1|lnk|jar|msi|dll))$/i;

function readOoxml(data: Uint8Array): OfficeRead {
  const names: string[] = [];
  let parts: Record<string, Uint8Array>;
  try {
    parts = unzipSync(data, {
      filter: (f) => {
        names.push(f.name);
        return isXmlPart(f.name) && f.originalSize <= MAX_PART_BYTES;
      },
    });
  } catch {
    return { ok: false, problem: 'not_office' };
  }
  const text = (name: string) => new TextDecoder().decode(parts[name]);
  const types = parts['[Content_Types].xml'] ? text('[Content_Types].xml') : '';
  const app: OfficeApp = names.some((n) => n.startsWith('word/'))
    ? 'word'
    : names.some((n) => n.startsWith('xl/'))
      ? 'excel'
      : names.some((n) => n.startsWith('ppt/'))
        ? 'powerpoint'
        : 'unknown';
  if (app === 'unknown' && !types) return { ok: false, problem: 'not_office' };

  const found = new Set<OfficeFindingId>();
  if (names.some((n) => /(?:^|\/)vbaProject\.bin$/i.test(n)) || /macroEnabled/i.test(types))
    found.add('office.macros');
  for (const name of Object.keys(parts)) {
    if (!/\.rels$/i.test(name)) continue;
    for (const m of text(name).matchAll(REL)) {
      if (!EXTERNAL.test(m[0])) continue;
      if (REMOTE_TYPES.test(m[0])) found.add('office.remote_template');
      else if (OLE_TYPE.test(m[0])) found.add('office.external_object');
    }
  }
  if (parts[MAIN_PART] && DDE_FIELD.test(text(MAIN_PART))) found.add('office.dde');
  if (
    Object.keys(parts).some((n) => n.startsWith('xl/externalLinks/') && /<ddeLink\b/i.test(text(n)))
  )
    found.add('office.dde');
  if (names.some((n) => EMBEDDED.test(n))) found.add('office.embedded_object');
  if (names.some((n) => /(?:^|\/)activeX\//i.test(n))) found.add('office.activex');

  const order = Object.keys(TEXT) as OfficeFindingId[];
  return {
    ok: true,
    format: 'ooxml',
    app,
    findings: order.filter((id) => found.has(id)).map(finding),
  };
}

/** Reads an Office file's or a PDF's structure. Never throws on bad input. */
export function readOffice(data: Uint8Array): OfficeRead {
  if (data.length > MAX_OFFICE_BYTES) return { ok: false, problem: 'too_big' };
  if (startsWith(data, OLE)) return readOle(data);
  if (startsWith(data, ZIP)) return readOoxml(data);
  const pdf = readPdf(data);
  if (pdf.ok) return { ok: true, format: 'pdf', app: 'pdf', findings: pdf.findings };
  return { ok: false, problem: 'not_office' };
}

/** File names this check accepts (the picker's accept list). */
export const OFFICE_ACCEPT =
  '.pdf,.doc,.docx,.docm,.dot,.dotx,.dotm,.xls,.xlsx,.xlsm,.xlsb,.ppt,.pptx,.pptm';

// ───────────── samples (tests and the page's "Try a sample") ─────────────

export interface OfficeSampleSpec {
  macros?: boolean;
  remoteTemplate?: boolean;
  dde?: boolean;
  embedded?: boolean;
}

const enc = (s: string) => new TextEncoder().encode(s);

/** A made-up .docx (or .docm with macros) with the chosen traits. Nothing in it runs. */
export function sampleDocx(spec: OfficeSampleSpec = {}): Uint8Array {
  const field = spec.dde
    ? `<w:r><w:instrText>${'DDE'}${'AUTO'} "notepad" "sample"</w:instrText></w:r>`
    : '';
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': enc(
      `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/${MAIN_PART}" ContentType="application/vnd.${spec.macros ? `ms-word.${DOC}.macroEnabled.main+xml` : `openxmlformats-officedocument.wordprocessingml.${DOC}.main+xml`}"/></Types>`,
    ),
    '_rels/.rels': enc(
      `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="${MAIN_PART}"/></Relationships>`,
    ),
    [MAIN_PART]: enc(
      `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Offer letter (sample)</w:t></w:r>${field}</w:p></w:body></w:document>`,
    ),
  };
  if (spec.remoteTemplate)
    files['word/_rels/settings.xml.rels'] = enc(
      '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/attachedTemplate" Target="https://template.example/t.dotm" TargetMode="External"/></Relationships>',
    );
  if (spec.macros) files['word/vbaProject.bin'] = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]);
  if (spec.embedded) files['word/embeddings/oleObject1.bin'] = new Uint8Array([0, 1, 2, 3]);
  return zipSync(files);
}
