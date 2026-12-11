import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import {
  MAX_APK_BYTES,
  ManifestError,
  readApk,
  readManifest,
  sampleApk,
  writeManifest,
  type ApkRead,
  type ManifestSpec,
} from '../src/apk';

const P = 'android.permission.';
const SPEC: ManifestSpec = {
  package: 'com.example.kyc.update',
  versionName: '2.1',
  versionCode: 21,
  permissions: [
    `${P}INTERNET`,
    `${P}SYSTEM_ALERT_WINDOW`,
    `${P}READ_SMS`,
    `${P}RECEIVE_SMS`,
    `${P}READ_SMS`,
    'com.example.permission.C2D',
  ],
  services: [
    { name: '.Helper', permission: `${P}BIND_ACCESSIBILITY_SERVICE` },
    { name: '.Notes', permission: `${P}BIND_NOTIFICATION_LISTENER_SERVICE` },
    { name: '.Job', permission: `${P}BIND_JOB_SERVICE` },
  ],
};

function report(read: ApkRead) {
  if (!read.ok) throw new Error(read.problem);
  return read.report;
}

describe('readManifest', () => {
  for (const utf8 of [false, true])
    it(`reads a ${utf8 ? 'UTF-8' : 'UTF-16'} string pool`, () => {
      const info = readManifest(writeManifest({ ...SPEC, utf8 }));
      expect(info.package).toBe('com.example.kyc.update');
      expect(info.versionName).toBe('2.1');
      expect(info.versionCode).toBe(21);
      expect(info.permissions).toEqual([
        `${P}INTERNET`,
        `${P}SYSTEM_ALERT_WINDOW`,
        `${P}READ_SMS`,
        `${P}RECEIVE_SMS`,
        'com.example.permission.C2D',
      ]);
      expect(info.services.map((s) => s.name)).toEqual(['.Helper', '.Notes', '.Job']);
    });

  it('names attributes by resource id when a packer blanks their names', () => {
    const info = readManifest(writeManifest({ ...SPEC, blankNames: true }));
    expect(info.permissions).toContain(`${P}READ_SMS`);
    expect(info.services[0]).toEqual({
      name: '.Helper',
      permission: `${P}BIND_ACCESSIBILITY_SERVICE`,
    });
  });

  it('reads non-ASCII strings', () => {
    for (const utf8 of [false, true])
      expect(
        readManifest(writeManifest({ ...SPEC, package: 'com.example.ऐप', utf8 })).package,
      ).toBe('com.example.ऐप');
  });

  it('throws ManifestError on broken files, never RangeError or a hang', () => {
    const good = writeManifest(SPEC);
    const broken = [
      new Uint8Array(0),
      new TextEncoder().encode('<manifest package="x"/>'),
      good.slice(0, 40),
      good.slice(0, good.length - 30),
    ];
    // a chunk that claims size 0 would loop forever without the size check
    const zero = good.slice();
    new DataView(zero.buffer).setUint32(12, 0, true);
    broken.push(zero);
    // a string offset far past the end
    const far = good.slice();
    new DataView(far.buffer).setUint32(8 + 28, 0x7fffffff, true);
    broken.push(far);
    for (const b of broken) expect(() => readManifest(b)).toThrow(ManifestError);
  });

  it('survives every truncation and single-byte change', () => {
    const good = writeManifest(SPEC);
    for (let n = 0; n < good.length; n += 7) {
      const bad = good.slice();
      bad[n] = bad[n]! ^ 0xff;
      for (const b of [good.slice(0, n), bad]) {
        try {
          readManifest(b);
        } catch (e) {
          expect(e).toBeInstanceOf(ManifestError);
        }
      }
    }
  });
});

describe('readApk', () => {
  const apk = (files: Record<string, Uint8Array>) => zipSync(files);
  const dex = new Uint8Array([0x64, 0x65, 0x78, 0x0a]);

  it('lists watched permissions first, in order, and the two risky services', () => {
    const r = report(
      readApk(apk({ 'AndroidManifest.xml': writeManifest(SPEC), 'classes.dex': dex })),
    );
    expect(r.outcome).toBe('watched');
    expect(r.permissions.map((p) => p.watched)).toEqual([
      'READ_SMS',
      'RECEIVE_SMS',
      'SYSTEM_ALERT_WINDOW',
      null,
      null,
    ]);
    expect(r.permissions.slice(3).map((p) => p.name)).toEqual([
      `${P}INTERNET`,
      'com.example.permission.C2D',
    ]);
    expect(r.services).toEqual([
      { name: '.Helper', kind: 'accessibility' },
      { name: '.Notes', kind: 'notifications' },
    ]);
    expect(r.fromBundle).toBe(false);
  });

  it('does not watch a look-alike permission from another namespace', () => {
    const m = writeManifest({ package: 'a.b', permissions: ['com.evil.READ_SMS', `${P}INTERNET`] });
    const r = report(readApk(apk({ 'AndroidManifest.xml': m })));
    expect(r.outcome).toBe('none_watched');
    expect(r.permissions.every((p) => p.watched === null)).toBe(true);
  });

  it('reports an app that asks for nothing', () => {
    const r = report(
      readApk(apk({ 'AndroidManifest.xml': writeManifest({ package: 'a.b', permissions: [] }) })),
    );
    expect(r.outcome).toBe('no_permissions');
  });

  it('reads stored (uncompressed) manifests and bare binary manifests', () => {
    const m = writeManifest(SPEC);
    const stored = zipSync({ 'AndroidManifest.xml': [m, { level: 0 }] });
    expect(report(readApk(stored)).package).toBe(SPEC.package);
    expect(report(readApk(m)).package).toBe(SPEC.package);
  });

  it('opens base.apk inside an .apks or .xapk bundle', () => {
    const inner = apk({ 'AndroidManifest.xml': writeManifest(SPEC) });
    const bundle = zipSync({
      'manifest.json': new TextEncoder().encode('{}'),
      'base.apk': [inner, { level: 0 }],
    });
    const r = report(readApk(bundle));
    expect(r.fromBundle).toBe(true);
    expect(r.package).toBe(SPEC.package);
  });

  it('names each problem', () => {
    expect(readApk(new TextEncoder().encode('hello'))).toEqual({ ok: false, problem: 'not_zip' });
    expect(readApk(new Uint8Array([0x50, 0x4b, 3, 4, 0, 0]))).toEqual({
      ok: false,
      problem: 'not_zip',
    });
    expect(readApk(apk({ 'classes.dex': dex }))).toEqual({ ok: false, problem: 'no_manifest' });
    expect(
      readApk(apk({ 'AndroidManifest.xml': new TextEncoder().encode('<manifest/>') })),
    ).toEqual({
      ok: false,
      problem: 'bad_manifest',
    });
  });

  it('reads the page sample as a watched app with both services', () => {
    const r = report(readApk(sampleApk()));
    expect(r.outcome).toBe('watched');
    expect(r.permissions.filter((p) => p.watched).length).toBe(6);
    expect(r.services.map((s) => s.kind)).toEqual(['accessibility', 'notifications']);
  });

  it('refuses files over 100 MB before reading them', () => {
    const big = { byteLength: MAX_APK_BYTES + 1 } as Uint8Array;
    expect(readApk(big)).toEqual({ ok: false, problem: 'too_big' });
  });
});
