/**
 * Android binary XML (AXML), as AndroidManifest.xml is stored inside an APK. Reads only the string
 * pool, the resource map and element starts and ends: enough for the package name, the requested
 * permissions and the services. Every offset is bounds-checked; a broken file throws ManifestError.
 */

export class ManifestError extends Error {}

/** Chunk types (frameworks/base/libs/androidfw/include/androidfw/ResourceTypes.h). */
export const CHUNK = {
  xml: 0x0003,
  stringPool: 0x0001,
  resourceMap: 0x0180,
  startNamespace: 0x0100,
  endNamespace: 0x0101,
  startElement: 0x0102,
  endElement: 0x0103,
} as const;

/** android:* attribute resource ids, used when a packer blanks the attribute name strings. */
export const ATTR = {
  name: 0x01010003,
  permission: 0x01010006,
  versionCode: 0x0101021b,
  versionName: 0x0101021c,
} as const;

export const UTF8_FLAG = 0x100;
const NO_INDEX = 0xffffffff;
const TYPE_STRING = 0x03;
const TYPE_INT_DEC = 0x10;
const TYPE_INT_HEX = 0x11;
/** More strings or attributes than this is not a manifest. */
const MAX_STRINGS = 200_000;
const MAX_ATTRS = 1_000;
const MAX_DEPTH = 64;

export interface ManifestService {
  name: string | null;
  permission: string;
}

export interface ManifestInfo {
  package: string | null;
  versionName: string | null;
  versionCode: number | null;
  /** In file order, without repeats. */
  permissions: string[];
  /** Services that a permission protects, such as BIND_ACCESSIBILITY_SERVICE. */
  services: ManifestService[];
}

const utf8 = new TextDecoder('utf-8');
const utf16 = new TextDecoder('utf-16le');

function check(ok: boolean, what: string): asserts ok {
  if (!ok) throw new ManifestError(what);
}

function readStringPool(view: DataView, start: number, size: number): string[] {
  check(size >= 28, 'string pool header');
  const count = view.getUint32(start + 8, true);
  const flags = view.getUint32(start + 16, true);
  const stringsStart = view.getUint32(start + 20, true);
  check(count <= MAX_STRINGS && 28 + count * 4 <= size, 'string count');
  check(stringsStart <= size, 'string offset');
  const isUtf8 = (flags & UTF8_FLAG) !== 0;
  const end = start + size;
  const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  const strings: string[] = [];
  for (let i = 0; i < count; i++) {
    let at = start + stringsStart + view.getUint32(start + 28 + i * 4, true);
    check(at < end, 'string offset');
    if (isUtf8) {
      // the length in UTF-16 units, then the length in bytes; each one or two bytes
      at += view.getUint8(at) & 0x80 ? 2 : 1;
      let len = view.getUint8(at++);
      if (len & 0x80) len = ((len & 0x7f) << 8) | view.getUint8(at++);
      check(at + len <= end, 'string length');
      strings.push(utf8.decode(bytes.subarray(at, at + len)));
    } else {
      let len = view.getUint16(at, true);
      at += 2;
      if (len & 0x8000) {
        len = ((len & 0x7fff) << 16) | view.getUint16(at, true);
        at += 2;
      }
      check(at + len * 2 <= end, 'string length');
      strings.push(utf16.decode(bytes.subarray(at, at + len * 2)));
    }
  }
  return strings;
}

interface Attr {
  name: string;
  id: number | undefined;
  value: string | number | null;
}

/** Reads AndroidManifest.xml in its binary form. */
export function readManifest(data: Uint8Array): ManifestInfo {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const info: ManifestInfo = {
    package: null,
    versionName: null,
    versionCode: null,
    permissions: [],
    services: [],
  };
  try {
    check(data.byteLength >= 8 && view.getUint16(0, true) === CHUNK.xml, 'not binary XML');
    const end = Math.min(data.byteLength, Math.max(view.getUint32(4, true), 8));
    let strings: string[] = [];
    let ids: number[] = [];
    const stack: string[] = [];
    const str = (i: number) => (i === NO_INDEX ? null : (strings[i] ?? null));
    let at = view.getUint16(2, true);
    check(at >= 8, 'header size');
    while (at + 8 <= end) {
      const type = view.getUint16(at, true);
      const headerSize = view.getUint16(at + 2, true);
      const size = view.getUint32(at + 4, true);
      check(size >= 8 && headerSize <= size && at + size <= end, 'chunk size');
      if (type === CHUNK.stringPool) strings = readStringPool(view, at, size);
      else if (type === CHUNK.resourceMap) {
        ids = [];
        for (let p = at + headerSize; p + 4 <= at + size; p += 4) ids.push(view.getUint32(p, true));
      } else if (type === CHUNK.startElement) {
        const ext = at + headerSize;
        check(ext + 20 <= at + size, 'element header');
        const name = str(view.getUint32(ext + 4, true)) ?? '';
        const attrStart = view.getUint16(ext + 8, true);
        const attrSize = view.getUint16(ext + 10, true);
        const attrCount = view.getUint16(ext + 12, true);
        check(attrSize >= 20 && attrCount <= MAX_ATTRS, 'attributes');
        check(ext + attrStart + attrCount * attrSize <= at + size, 'attributes');
        const attrs: Attr[] = [];
        for (let k = 0; k < attrCount; k++) {
          const a = ext + attrStart + k * attrSize;
          const nameIndex = view.getUint32(a + 4, true);
          const raw = view.getUint32(a + 8, true);
          const dataType = view.getUint8(a + 15);
          const value = view.getUint32(a + 16, true);
          attrs.push({
            name: str(nameIndex) ?? '',
            id: ids[nameIndex],
            value:
              raw !== NO_INDEX
                ? str(raw)
                : dataType === TYPE_STRING
                  ? str(value)
                  : dataType === TYPE_INT_DEC || dataType === TYPE_INT_HEX
                    ? value
                    : null,
          });
        }
        element(info, stack, name, attrs);
        stack.push(name);
        check(stack.length <= MAX_DEPTH, 'depth');
      } else if (type === CHUNK.endElement) stack.pop();
      at += size;
    }
    check(strings.length > 0, 'no string pool');
  } catch (e) {
    if (e instanceof ManifestError) throw e;
    // DataView reads past the end throw RangeError
    throw new ManifestError('truncated');
  }
  return info;
}

/** An attribute by its android resource id, or by its name when the file keeps no ids. */
function attr(attrs: readonly Attr[], id: number, name: string): Attr['value'] {
  return (
    (attrs.find((a) => a.id === id) ?? attrs.find((a) => a.id === undefined && a.name === name))
      ?.value ?? null
  );
}

function element(info: ManifestInfo, stack: readonly string[], name: string, attrs: Attr[]) {
  const parent = stack.at(-1);
  if (name === 'manifest' && stack.length === 0) {
    const pkg = attrs.find((a) => a.name === 'package')?.value;
    if (typeof pkg === 'string') info.package = pkg;
    const vName = attr(attrs, ATTR.versionName, 'versionName');
    if (typeof vName === 'string') info.versionName = vName;
    const vCode = attr(attrs, ATTR.versionCode, 'versionCode');
    if (typeof vCode === 'number') info.versionCode = vCode;
    else if (typeof vCode === 'string' && /^\d+$/.test(vCode)) info.versionCode = Number(vCode);
  } else if (
    (name === 'uses-permission' || name === 'uses-permission-sdk-23') &&
    parent === 'manifest'
  ) {
    const perm = attr(attrs, ATTR.name, 'name');
    if (typeof perm === 'string' && perm && !info.permissions.includes(perm))
      info.permissions.push(perm);
  } else if (name === 'service' && parent === 'application') {
    const permission = attr(attrs, ATTR.permission, 'permission');
    const service = attr(attrs, ATTR.name, 'name');
    if (typeof permission === 'string' && permission)
      info.services.push({ name: typeof service === 'string' ? service : null, permission });
  }
}
