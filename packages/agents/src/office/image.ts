/**
 * AI labels inside an image file (PNG, JPEG, WebP), read from the bytes: the IPTC digital source
 * type that AI tools and Content Credentials write (trainedAlgorithmicMedia and the composite
 * form), the prompt and settings that AI image tools save as PNG text, and AI tool names in the
 * creator-tool fields. Laptop C's image check reads the camera EXIF and the signed Content
 * Credentials; this reader adds the labels those leave out.
 *
 * A label is evidence that the file passed through that tool; none is not evidence of a camera:
 * most AI pictures carry no label, and messaging apps and screenshots remove metadata. Metadata
 * text is untrusted: it is matched, never quoted, never followed.
 */
import type { Finding } from '@akshi/contracts';
import { unzlibSync, zlibSync } from 'fflate';

export type ImageFormat = 'png' | 'jpeg' | 'webp';
export type ImageLabelId =
  | 'image.ai_source_type'
  | 'image.ai_composite'
  | 'image.ai_prompt'
  | 'image.ai_tool'
  | 'image.content_credentials'
  | 'image.no_ai_label';

export type ImageRead =
  | { ok: true; format: ImageFormat; findings: Finding[] }
  | { ok: false; problem: 'too_big' | 'not_image' };

export const MAX_IMAGE_BYTES = 30 * 1024 * 1024;
/** Each compressed PNG text entry is inflated into at most this much. */
const MAX_TEXT_BYTES = 1024 * 1024;

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const startsWith = (d: Uint8Array, sig: readonly number[], at = 0) =>
  sig.every((b, i) => d[at + i] === b);
const ascii = (d: Uint8Array, at: number, n: number) =>
  String.fromCharCode(...d.subarray(at, at + n));

export function imageFormat(d: Uint8Array): ImageFormat | null {
  if (startsWith(d, PNG)) return 'png';
  if (d[0] === 0xff && d[1] === 0xd8 && d[2] === 0xff) return 'jpeg';
  if (ascii(d, 0, 4) === 'RIFF' && ascii(d, 8, 4) === 'WEBP') return 'webp';
  return null;
}

interface PngText {
  key: string;
  text: string;
}

const latin1 = new TextDecoder('latin1');
const utf8 = new TextDecoder('utf-8', { fatal: false });

function inflate(data: Uint8Array): Uint8Array | null {
  try {
    // a fixed output buffer: a crafted entry cannot grow past it
    const out = unzlibSync(data, { out: new Uint8Array(MAX_TEXT_BYTES) });
    return out;
  } catch {
    return null;
  }
}

/** PNG tEXt, zTXt and iTXt entries, and whether a caBX (Content Credentials) chunk exists. */
function pngChunks(d: Uint8Array): { texts: PngText[]; c2pa: boolean } {
  const view = new DataView(d.buffer, d.byteOffset, d.byteLength);
  const texts: PngText[] = [];
  let c2pa = false;
  let at = 8;
  while (at + 12 <= d.length && texts.length < 64) {
    const len = view.getUint32(at);
    const type = ascii(d, at + 4, 4);
    const start = at + 8;
    const end = start + len;
    if (end + 4 > d.length) break;
    const body = d.subarray(start, end);
    const nul = body.indexOf(0);
    if (type === 'caBX') c2pa = true;
    if ((type === 'tEXt' || type === 'zTXt' || type === 'iTXt') && nul > 0) {
      const key = latin1.decode(body.subarray(0, nul));
      let text: string | null = null;
      if (type === 'tEXt') text = latin1.decode(body.subarray(nul + 1, nul + 1 + MAX_TEXT_BYTES));
      else if (type === 'zTXt') {
        const raw = inflate(body.subarray(nul + 2));
        text = raw && latin1.decode(raw);
      } else {
        const compressed = body[nul + 1] === 1;
        let p = nul + 3;
        const lang = body.indexOf(0, p); // language tag
        const tkey = lang < 0 ? -1 : body.indexOf(0, lang + 1); // translated keyword
        if (tkey >= 0) {
          p = tkey + 1;
          const raw = compressed ? inflate(body.subarray(p)) : body.subarray(p, p + MAX_TEXT_BYTES);
          text = raw && utf8.decode(raw);
        }
      }
      if (text !== null) texts.push({ key, text });
    }
    if (type === 'IEND') break;
    at = end + 4;
  }
  return { texts, c2pa };
}

/** PNG text keys AI image tools save their prompt and settings under. */
const PROMPT_KEYS: Readonly<Record<string, string>> = {
  parameters: 'the Stable Diffusion web UI',
  prompt: 'ComfyUI',
  workflow: 'ComfyUI',
  invokeai_metadata: 'InvokeAI',
  'sd-metadata': 'InvokeAI',
  Dream: 'InvokeAI',
};

/** AI image tools, as they name themselves in creator-tool and software fields. */
const AI_TOOLS: readonly [RegExp, string][] = [
  [/midjourney/i, 'Midjourney'],
  [/dall[\s·.-]?e/i, 'DALL·E'],
  [/firefly/i, 'Adobe Firefly'],
  [/stable[\s-]?diffusion|\bsdxl\b/i, 'Stable Diffusion'],
  [/comfyui/i, 'ComfyUI'],
  [/novelai/i, 'NovelAI'],
  [/leonardo\.?ai/i, 'Leonardo.Ai'],
  [/ideogram/i, 'Ideogram'],
  [/\bimagen\b/i, 'Google Imagen'],
  [/\bgemini\b/i, 'Google Gemini'],
  [/meta ai\b/i, 'Meta AI'],
  [/bing image creator|image creator from (?:microsoft )?designer/i, 'Microsoft Image Creator'],
  [/\bflux(?:\.1)?\b/i, 'FLUX'],
  [/chatgpt|gpt-4o|openai/i, 'OpenAI'],
];

const CREATOR_FIELDS =
  /(?:CreatorTool|softwareAgent|claim_generator|xmp:CreatorTool)(?:>|="|=')([^<"']{1,200})/gi;
const SOURCE_TYPE = /newscodes\/digitalsourcetype\/([A-Za-z]+)/g;
const JUMBF_C2PA = /jumb[\s\S]{0,64}c2pa/;

function toolsIn(text: string): string[] {
  return AI_TOOLS.filter(([re]) => re.test(text)).map(([, name]) => name);
}

/** Reads the AI labels in a PNG, JPEG or WebP file. Never throws on bad input. */
export function readImageLabels(data: Uint8Array): ImageRead {
  if (data.length > MAX_IMAGE_BYTES) return { ok: false, problem: 'too_big' };
  const format = imageFormat(data);
  if (!format) return { ok: false, problem: 'not_image' };

  let png: { texts: PngText[]; c2pa: boolean } = { texts: [], c2pa: false };
  try {
    if (format === 'png') png = pngChunks(data);
  } catch {
    // a broken chunk list: read what the raw bytes still show
  }
  // XMP, Content Credentials and EXIF strings sit in the bytes as text in every format
  const raw = latin1.decode(data);
  const xmpish = [raw, ...png.texts.map((t) => t.text)].join('\n');

  const findings: Finding[] = [];
  const types = new Set([...xmpish.matchAll(SOURCE_TYPE)].map((m) => m[1]!));
  if (types.has('trainedAlgorithmicMedia'))
    findings.push({
      id: 'image.ai_source_type',
      level: 'warning',
      title: 'The file says it was made by AI',
      detail:
        'Its metadata labels the picture "trainedAlgorithmicMedia", the IPTC label for media made by a trained AI model. Treat any person, document or event in it as made up unless you can confirm it another way.',
      evidenceIds: [],
    });
  else if (types.has('compositeWithTrainedAlgorithmicMedia'))
    findings.push({
      id: 'image.ai_composite',
      level: 'warning',
      title: 'The file says parts of it were made or changed with AI',
      detail:
        'Its metadata labels the picture "compositeWithTrainedAlgorithmicMedia", the IPTC label for media that mixes real and AI-made parts. Something in it may have been added, removed or changed.',
      evidenceIds: [],
    });

  const promptTools = [
    ...new Set(png.texts.flatMap((t) => (PROMPT_KEYS[t.key] ? [PROMPT_KEYS[t.key]!] : []))),
  ];
  const promptKeys = [...new Set(png.texts.map((t) => t.key).filter((k) => k in PROMPT_KEYS))];
  if (promptKeys.length)
    findings.push({
      id: 'image.ai_prompt',
      level: 'warning',
      title: 'The file holds the settings used to make it with AI',
      detail: `It has PNG text named ${promptKeys.map((k) => `"${k}"`).join(', ')}, where AI image tools such as ${promptTools.join(' and ')} save the prompt and settings of a generated picture.`,
      evidenceIds: [],
    });

  const creatorText = [
    ...[...xmpish.matchAll(CREATOR_FIELDS)].map((m) => m[1]!),
    ...png.texts.filter((t) => /^(?:software|source|generator)$/i.test(t.key)).map((t) => t.text),
  ].join('\n');
  const tools = toolsIn(creatorText);
  if (tools.length && !findings.some((f) => f.id === 'image.ai_prompt'))
    findings.push({
      id: 'image.ai_tool',
      level: 'notice',
      title: 'The file names an AI image tool',
      detail: `Its metadata names ${tools.join(', ')} as a program that made or edited it. Metadata can be changed, so this is a warning sign, not proof.`,
      evidenceIds: [],
    });

  if (png.c2pa || JUMBF_C2PA.test(raw))
    findings.push({
      id: 'image.content_credentials',
      level: 'info',
      title: 'The file carries Content Credentials',
      detail:
        'A signed record of how it was made and edited (C2PA). The image check in this app reads who signed it and what it declares.',
      evidenceIds: [],
    });

  if (!findings.some((f) => f.level !== 'info'))
    findings.push({
      id: 'image.no_ai_label',
      level: 'info',
      title: 'No AI label in the file',
      detail:
        'Most AI pictures carry no label, and WhatsApp, social media and screenshots remove metadata, so this does not show that a camera took it.',
      evidenceIds: [],
    });

  return { ok: true, format, findings };
}

// ───────────── sample ─────────────

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

const bytes = (s: string) => new TextEncoder().encode(s);

export interface AiPngSpec {
  /** a "parameters" text entry, as the Stable Diffusion web UI writes */
  prompt?: boolean;
  /** an XMP packet with the IPTC digital source type */
  sourceType?: 'trainedAlgorithmicMedia' | 'compositeWithTrainedAlgorithmicMedia';
}

/** A valid 1×1 PNG with made-up AI labels, for the page's sample and the tests. */
export function sampleAiPng(spec: AiPngSpec = { prompt: true }): Uint8Array {
  const ihdr = new Uint8Array(13);
  new DataView(ihdr.buffer).setUint32(0, 1);
  new DataView(ihdr.buffer).setUint32(4, 1);
  ihdr.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  const parts = [Uint8Array.from(PNG), chunk('IHDR', ihdr)];
  if (spec.prompt)
    parts.push(
      chunk(
        'tEXt',
        bytes(
          'parameters\0a police officer holding an ID card, photo\nSteps: 20, Sampler: Euler a, Seed: 1',
        ),
      ),
    );
  if (spec.sourceType)
    parts.push(
      chunk(
        'iTXt',
        bytes(
          `XML:com.adobe.xmp\0\0\0\0\0<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/${spec.sourceType}"/></rdf:RDF></x:xmpmeta>`,
        ),
      ),
    );
  parts.push(chunk('IDAT', zlibSync(Uint8Array.from([0, 200, 120, 40]))));
  parts.push(chunk('IEND', new Uint8Array()));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
