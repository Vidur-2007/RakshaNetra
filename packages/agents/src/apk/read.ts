/**
 * Reads the permissions an Android app asks for, from its .apk file, on the device. Nothing in the
 * file is run: the zip is opened with fflate and only AndroidManifest.xml is decompressed.
 */
import { unzipSync, type UnzipFileInfo } from 'fflate';
import { ManifestError, readManifest, type ManifestInfo } from './axml';

export const MAX_APK_BYTES = 100 * 1024 * 1024;
/** Real manifests are a few hundred KB at most; more than this is a zip bomb or not a manifest. */
const MAX_MANIFEST_BYTES = 8 * 1024 * 1024;
const MANIFEST = 'AndroidManifest.xml';
const DEFLATE = 8;
const STORED = 0;

/** Permissions that scam apps in India lean on, in the order the page lists them. */
export const WATCHED_PERMISSIONS = [
  'READ_SMS',
  'RECEIVE_SMS',
  'SEND_SMS',
  'REQUEST_INSTALL_PACKAGES',
  'SYSTEM_ALERT_WINDOW',
  'READ_CONTACTS',
  'READ_CALL_LOG',
  'CALL_PHONE',
  'QUERY_ALL_PACKAGES',
] as const;
export type WatchedPermission = (typeof WATCHED_PERMISSIONS)[number];

/** Services that let an app read the screen or every notification, OTPs included. */
export const SERVICE_KINDS = {
  'android.permission.BIND_ACCESSIBILITY_SERVICE': 'accessibility',
  'android.permission.BIND_NOTIFICATION_LISTENER_SERVICE': 'notifications',
} as const;
export type ServiceKind = (typeof SERVICE_KINDS)[keyof typeof SERVICE_KINDS];

export interface ApkPermission {
  /** As the manifest writes it, e.g. android.permission.READ_SMS. */
  name: string;
  /** Set when the permission is one of WATCHED_PERMISSIONS. */
  watched: WatchedPermission | null;
}

export interface ApkService {
  name: string | null;
  kind: ServiceKind;
}

export type ApkOutcome = 'watched' | 'none_watched' | 'no_permissions';

export interface ApkReport {
  package: string | null;
  versionName: string | null;
  versionCode: number | null;
  /** Watched permissions first, in WATCHED_PERMISSIONS order; then the rest by name. */
  permissions: ApkPermission[];
  services: ApkService[];
  outcome: ApkOutcome;
  /** Read from an .apk inside a bundle (.apks or .xapk). */
  fromBundle: boolean;
}

export type ApkProblem = 'too_big' | 'not_zip' | 'no_manifest' | 'bad_manifest';
export type ApkRead = { ok: true; report: ApkReport } | { ok: false; problem: ApkProblem };

const ANDROID_PREFIX = 'android.permission.';

function watchedOf(name: string): WatchedPermission | null {
  if (!name.startsWith(ANDROID_PREFIX)) return null;
  const short = name.slice(ANDROID_PREFIX.length);
  return (WATCHED_PERMISSIONS as readonly string[]).includes(short)
    ? (short as WatchedPermission)
    : null;
}

/** Turns a parsed manifest into what the page shows. */
export function reportOf(info: ManifestInfo, fromBundle = false): ApkReport {
  const order = (p: ApkPermission) =>
    p.watched ? WATCHED_PERMISSIONS.indexOf(p.watched) : WATCHED_PERMISSIONS.length;
  const permissions = info.permissions
    .map((name) => ({ name, watched: watchedOf(name) }))
    .sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
  const services: ApkService[] = [];
  for (const s of info.services) {
    const kind = (SERVICE_KINDS as Record<string, ServiceKind | undefined>)[s.permission];
    if (kind) services.push({ name: s.name, kind });
  }
  const outcome: ApkOutcome =
    services.length || permissions.some((p) => p.watched)
      ? 'watched'
      : permissions.length
        ? 'none_watched'
        : 'no_permissions';
  return {
    package: info.package,
    versionName: info.versionName,
    versionCode: info.versionCode,
    permissions,
    services,
    outcome,
    fromBundle,
  };
}

const readable = (f: UnzipFileInfo) =>
  (f.compression === DEFLATE || f.compression === STORED) && f.originalSize <= MAX_APK_BYTES;

function unzipOne(data: Uint8Array, name: string, limit: number): Uint8Array | null {
  const files = unzipSync(data, {
    filter: (f) => f.name === name && f.originalSize <= limit && readable(f),
  });
  return files[name] ?? null;
}

/** The app inside a bundle: base.apk, or the only .apk at the top. */
function bundledApk(data: Uint8Array): string | null {
  const apks: string[] = [];
  unzipSync(data, {
    filter: (f) => {
      if (/^[^/]+\.apk$/i.test(f.name) && readable(f)) apks.push(f.name);
      return false;
    },
  });
  return apks.find((n) => n.toLowerCase() === 'base.apk') ?? (apks.length === 1 ? apks[0]! : null);
}

/** True for a binary manifest given on its own, without the .apk around it. */
function isBinaryXml(data: Uint8Array): boolean {
  return data.length >= 8 && data[0] === 0x03 && data[1] === 0x00;
}

function isZip(data: Uint8Array): boolean {
  return data.length >= 4 && data[0] === 0x50 && data[1] === 0x4b;
}

/** Reads an .apk (or an .apks/.xapk bundle, or a bare binary AndroidManifest.xml). */
export function readApk(data: Uint8Array): ApkRead {
  if (data.byteLength > MAX_APK_BYTES) return { ok: false, problem: 'too_big' };
  let manifest: Uint8Array | null;
  let fromBundle = false;
  if (isBinaryXml(data)) manifest = data;
  else if (!isZip(data)) return { ok: false, problem: 'not_zip' };
  else {
    try {
      manifest = unzipOne(data, MANIFEST, MAX_MANIFEST_BYTES);
      if (!manifest) {
        const inner = bundledApk(data);
        const apk = inner ? unzipOne(data, inner, MAX_APK_BYTES) : null;
        if (apk && isZip(apk)) {
          manifest = unzipOne(apk, MANIFEST, MAX_MANIFEST_BYTES);
          fromBundle = manifest !== null;
        }
      }
    } catch {
      return { ok: false, problem: 'not_zip' };
    }
    if (!manifest) return { ok: false, problem: 'no_manifest' };
  }
  try {
    return { ok: true, report: reportOf(readManifest(manifest), fromBundle) };
  } catch (e) {
    if (e instanceof ManifestError) return { ok: false, problem: 'bad_manifest' };
    throw e;
  }
}
