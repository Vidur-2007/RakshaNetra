/**
 * Writes a tiny binary AndroidManifest.xml: for tests and for the page's made-up sample app. It
 * holds only what readManifest reads; it is not a manifest Android would install.
 */
import { zipSync } from 'fflate';
import { ATTR, CHUNK, UTF8_FLAG } from './axml';

export interface ManifestSpec {
  package: string;
  versionName?: string;
  versionCode?: number;
  permissions: readonly string[];
  services?: readonly { name: string; permission: string }[];
  /** Store the strings as UTF-8 (aapt2's default) instead of UTF-16. */
  utf8?: boolean;
  /** Blank the attribute names, as some packers do, so only the resource ids name them. */
  blankNames?: boolean;
}

const ANDROID = 'http://schemas.android.com/apk/res/android';
const NONE = 0xffffffff;

class Out {
  private parts: number[] = [];
  u8(n: number) {
    this.parts.push(n & 0xff);
  }
  u16(n: number) {
    this.u8(n);
    this.u8(n >>> 8);
  }
  u32(n: number) {
    this.u16(n & 0xffff);
    this.u16(n >>> 16);
  }
  bytes(b: Uint8Array) {
    for (const x of b) this.u8(x);
  }
  get length() {
    return this.parts.length;
  }
  done() {
    return Uint8Array.from(this.parts);
  }
}

function stringPool(strings: readonly string[], utf8: boolean): Uint8Array {
  const data = new Out();
  const offsets: number[] = [];
  const enc = new TextEncoder();
  for (const s of strings) {
    offsets.push(data.length);
    if (utf8) {
      const b = enc.encode(s);
      // both lengths stay under 0x80 for these short strings
      data.u8(s.length);
      data.u8(b.length);
      data.bytes(b);
      data.u8(0);
    } else {
      data.u16(s.length);
      for (let i = 0; i < s.length; i++) data.u16(s.charCodeAt(i));
      data.u16(0);
    }
  }
  while (data.length % 4) data.u8(0);
  const stringsStart = 28 + strings.length * 4;
  const out = new Out();
  out.u16(CHUNK.stringPool);
  out.u16(28);
  out.u32(stringsStart + data.length);
  out.u32(strings.length);
  out.u32(0);
  out.u32(utf8 ? UTF8_FLAG : 0);
  out.u32(stringsStart);
  out.u32(0);
  for (const o of offsets) out.u32(o);
  out.bytes(data.done());
  return out.done();
}

export function writeManifest(spec: ManifestSpec): Uint8Array<ArrayBuffer> {
  // the first strings line up with the resource map, as aapt writes them
  const attrNames = ['name', 'permission', 'versionCode', 'versionName'] as const;
  const strings: string[] = attrNames.map((n) => (spec.blankNames ? '' : n));
  const ids = [ATTR.name, ATTR.permission, ATTR.versionCode, ATTR.versionName];
  const index = (s: string) => {
    const i = strings.indexOf(s, attrNames.length);
    if (i >= 0) return i;
    strings.push(s);
    return strings.length - 1;
  };
  const [nameAttr, permAttr, codeAttr, versionAttr] = [0, 1, 2, 3];
  const ns = index(ANDROID);
  const prefix = index('android');

  type A = { ns: number; name: number; str?: string; int?: number };
  const body = new Out();
  const start = (tag: string, attrs: A[]) => {
    body.u16(CHUNK.startElement);
    body.u16(16);
    body.u32(36 + attrs.length * 20);
    body.u32(1);
    body.u32(NONE);
    body.u32(NONE);
    body.u32(index(tag));
    body.u16(20);
    body.u16(20);
    body.u16(attrs.length);
    body.u16(0);
    body.u16(0);
    body.u16(0);
    for (const a of attrs) {
      const s = a.str === undefined ? NONE : index(a.str);
      body.u32(a.ns);
      body.u32(a.name);
      body.u32(s);
      body.u16(8);
      body.u8(0);
      body.u8(a.str === undefined ? 0x10 : 0x03);
      body.u32(a.str === undefined ? (a.int ?? 0) : s);
    }
  };
  const end = (tag: string) => {
    body.u16(CHUNK.endElement);
    body.u16(16);
    body.u32(24);
    body.u32(1);
    body.u32(NONE);
    body.u32(NONE);
    body.u32(index(tag));
  };
  const namespace = (type: number) => {
    body.u16(type);
    body.u16(16);
    body.u32(24);
    body.u32(1);
    body.u32(NONE);
    body.u32(prefix);
    body.u32(ns);
  };

  namespace(CHUNK.startNamespace);
  const manifest: A[] = [{ ns: NONE, name: index('package'), str: spec.package }];
  if (spec.versionCode !== undefined) manifest.push({ ns, name: codeAttr, int: spec.versionCode });
  if (spec.versionName !== undefined)
    manifest.push({ ns, name: versionAttr, str: spec.versionName });
  start('manifest', manifest);
  for (const p of spec.permissions) {
    start('uses-permission', [{ ns, name: nameAttr, str: p }]);
    end('uses-permission');
  }
  start('application', []);
  for (const s of spec.services ?? []) {
    start('service', [
      { ns, name: nameAttr, str: s.name },
      { ns, name: permAttr, str: s.permission },
    ]);
    end('service');
  }
  end('application');
  end('manifest');
  namespace(CHUNK.endNamespace);

  const pool = stringPool(strings, spec.utf8 === true);
  const map = new Out();
  map.u16(CHUNK.resourceMap);
  map.u16(8);
  map.u32(8 + ids.length * 4);
  for (const id of ids) map.u32(id);
  const rest = [pool, map.done(), body.done()];
  const out = new Out();
  out.u16(CHUNK.xml);
  out.u16(8);
  out.u32(8 + rest.reduce((n, b) => n + b.length, 0));
  for (const b of rest) out.bytes(b);
  return out.done();
}

const P = 'android.permission.';

/** The page's made-up sample: a "KYC update" app that asks for what such scam apps ask for. */
export const SAMPLE_APP: ManifestSpec = {
  package: 'com.example.kyc.update',
  versionName: '1.0',
  versionCode: 1,
  permissions: [
    `${P}INTERNET`,
    `${P}READ_SMS`,
    `${P}RECEIVE_SMS`,
    `${P}SEND_SMS`,
    `${P}READ_CONTACTS`,
    `${P}SYSTEM_ALERT_WINDOW`,
    `${P}REQUEST_INSTALL_PACKAGES`,
    `${P}FOREGROUND_SERVICE`,
  ],
  services: [
    { name: '.KycHelperService', permission: `${P}BIND_ACCESSIBILITY_SERVICE` },
    { name: '.OtpListener', permission: `${P}BIND_NOTIFICATION_LISTENER_SERVICE` },
  ],
};

/** A zip holding only a written manifest: no code, nothing Android would install. */
export function sampleApk(spec: ManifestSpec = SAMPLE_APP): Uint8Array<ArrayBuffer> {
  return zipSync({ 'AndroidManifest.xml': writeManifest(spec) });
}
