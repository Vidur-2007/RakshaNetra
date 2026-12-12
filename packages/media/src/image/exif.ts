import exifr from 'exifr';
import type { MediaSignal } from '@akshi/contracts';
import { detectFormat, type ImageFormat } from './format';

// SPEC_C_MEDIA.md §3.1: only these keys are ever read. GPS is reduced to a boolean before it
// leaves this file; the coordinates themselves are never stored, logged or returned.
const EXIF_PICK = [
  'Make',
  'Model',
  'LensModel',
  'Software',
  'DateTimeOriginal',
  'CreateDate',
  'ModifyDate',
  'ImageWidth',
  'ImageHeight',
  'Orientation',
  'ColorSpace',
] as const;

const EDITOR_OR_GENERATOR_SOFTWARE = [
  /photoshop/i,
  /gimp/i,
  /canva/i,
  /snapseed/i,
  /picsart/i,
  /lightroom/i,
  /affinity photo/i,
  /pixlr/i,
  /stable diffusion/i,
  /midjourney/i,
  /dall-?e/i,
  /firefly/i,
  /comfyui/i,
];

// Heuristic, refined from the measurement set in Phase 4 (docs/progress/c.md). Normalised so the
// smaller side is listed first; checked in both orientations.
const PHONE_SCREEN_SIZES: [number, number][] = [
  [640, 1136],
  [720, 1280],
  [720, 1600],
  [750, 1334],
  [828, 1792],
  [1080, 1920],
  [1080, 2160],
  [1080, 2220],
  [1080, 2240],
  [1080, 2280],
  [1080, 2340],
  [1080, 2400],
  [1125, 2436],
  [1170, 2532],
  [1179, 2556],
  [1242, 2688],
  [1284, 2778],
  [1440, 2560],
  [1440, 2960],
  [1440, 3040],
  [1440, 3200],
];

export interface ExifContext {
  format: ImageFormat;
  gpsPresent: boolean;
  originalWidth: number;
  originalHeight: number;
}

export interface ExifResult {
  exif: Record<string, string | number>;
  signals: MediaSignal[];
}

/** exifr + GPS-presence check. The only impure part; thin on purpose, see `buildExifSignals`. */
export async function readExifSignals(
  file: Blob,
  dims: { originalWidth: number; originalHeight: number },
): Promise<ExifResult> {
  let tags: Record<string, unknown> | undefined;
  try {
    tags = await exifr.parse(file, { pick: [...EXIF_PICK] });
  } catch {
    tags = undefined;
  }
  let gpsPresent: boolean;
  try {
    const gps = await exifr.gps(file);
    gpsPresent = !!gps && Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude);
  } catch {
    gpsPresent = false;
  }
  return buildExifSignals(tags, {
    format: detectFormat(file.type),
    gpsPresent,
    originalWidth: dims.originalWidth,
    originalHeight: dims.originalHeight,
  });
}

function isPhoneScreenSize(width: number, height: number): boolean {
  const lo = Math.min(width, height);
  const hi = Math.max(width, height);
  return PHONE_SCREEN_SIZES.some(([a, b]) => a === lo && b === hi);
}

function toExifValue(v: unknown): string | number | undefined {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') return v;
  if (v instanceof Date) return v.toISOString();
  return undefined;
}

/** The decision logic, kept pure of exifr and the DOM so it is directly unit-tested. */
export function buildExifSignals(
  tags: Record<string, unknown> | undefined,
  ctx: ExifContext,
): ExifResult {
  const exif: Record<string, string | number> = {};
  const signals: MediaSignal[] = [];
  const hasAnyTag = !!tags && Object.keys(tags).length > 0;

  for (const key of EXIF_PICK) {
    const value = toExifValue(tags?.[key]);
    if (value !== undefined) exif[key] = value;
  }
  exif.GPSPresent = ctx.gpsPresent ? 'yes' : 'no';

  const make = typeof tags?.Make === 'string' ? tags.Make : undefined;
  const model = typeof tags?.Model === 'string' ? tags.Model : undefined;
  const software = typeof tags?.Software === 'string' ? tags.Software : undefined;

  if (!hasAnyTag) {
    signals.push({
      id: 'METADATA_STRIPPED',
      level: 'info',
      note: 'The file carries no metadata at all.',
    });
  } else if (ctx.format === 'jpeg' && !make && !model) {
    signals.push({
      id: 'NO_CAMERA_METADATA',
      level: 'info',
      note: 'No camera make or model. Common for images shared in messaging apps.',
    });
  }

  if (software && EDITOR_OR_GENERATOR_SOFTWARE.some((re) => re.test(software))) {
    signals.push({
      id: 'EDITING_SOFTWARE_TAG',
      level: 'notice',
      note: `The file's metadata names an editing or generating tool: ${software}.`,
    });
  }

  const original = tags?.DateTimeOriginal instanceof Date ? tags.DateTimeOriginal : null;
  const modified = tags?.ModifyDate instanceof Date ? tags.ModifyDate : null;
  if (original && modified && modified.getTime() - original.getTime() > 60_000) {
    signals.push({
      id: 'METADATA_DATES_MISMATCH',
      level: 'notice',
      note: 'The file was modified well after it says it was created.',
    });
  }

  const screenshotLikely =
    ctx.format === 'png' ||
    (isPhoneScreenSize(ctx.originalWidth, ctx.originalHeight) && !make && !model);
  if (screenshotLikely) {
    signals.push({
      id: 'SCREENSHOT_LIKELY',
      level: 'info',
      note: 'This looks like a screenshot rather than a camera photo, which makes the error-level check unreliable.',
    });
  }

  return { exif, signals };
}
