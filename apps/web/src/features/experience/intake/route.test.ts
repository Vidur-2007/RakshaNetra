import { describe, expect, it } from 'vitest';
import { createHandoff, takeHandoff } from '@/features/handoff';
import type { IntakeItem, IntakeKind } from './detect';
import { caseHandoff, queryText, routeFor, routeUrl } from './route';

const file = (name: string, type: string) => new File(['x'], name, { type });
const item = (kind: IntakeKind, extra: Partial<IntakeItem> = {}): IntakeItem => ({
  id: kind,
  kind,
  ...extra,
});

describe('routeFor: one item goes to the check made for it', () => {
  const png = file('a.png', 'image/png');
  it.each([
    [item('text', { text: 'KYC expires' }), 'scan', '/scan'],
    [item('email_headers', { text: 'Received: x' }), 'email', '/modules/email-auth'],
    [item('email_headers', { file: file('n.eml', 'message/rfc822') }), 'email', '/modules/email-auth'],
    [item('message_shot', { file: png }), 'scan', '/scan'],
    [item('payment_shot', { file: png }), 'payment', '/payment'],
    [item('photo', { file: png }), 'media', '/media'],
    [item('video', { file: file('c.mp4', 'video/mp4') }), 'media', '/media'],
    [item('audio', { file: file('v.ogg', 'audio/ogg') }), 'voice', '/voice'],
    [item('apk', { file: file('a.apk', '') }), 'apk', '/modules/apk'],
    [item('other_image', { file: png }), 'case', '/case/new'],
  ])('%o → %s', (it_, destination, path) => {
    const r = routeFor([it_])!;
    expect(r.destination).toBe(destination);
    expect(r.path).toBe(path);
    expect(r.handoff?.source).toBe('intake');
    if (it_.file) expect(r.handoff?.files).toEqual([it_.file]);
    else expect(r.handoff?.text).toBe(it_.text);
  });

  it('a QR code opens QR & links with the payload and needs no handoff', () => {
    const r = routeFor([item('qr', { qrPayload: 'upi://pay?pa=a@b&am=1' })])!;
    expect(r.destination).toBe('qr');
    expect(r.handoff).toBeUndefined();
    expect(r.path).toBe('/modules/qr-link?value=upi%3A%2F%2Fpay%3Fpa%3Da%40b%26am%3D1');
  });

  it('nothing to check: no route', () => {
    expect(routeFor([])).toBeNull();
  });
});

describe('two or more items: Investigate everything', () => {
  const shot = file('s.png', 'image/png');
  const note = file('v.ogg', 'audio/ogg');
  const items = [
    item('text', { text: 'CBI notice' }),
    item('qr', { qrPayload: 'upi://pay?pa=x@y' }),
    item('message_shot', { file: shot }),
    item('audio', { file: note }),
  ];
  it('goes to a new Case File with every text and every file', () => {
    const r = routeFor(items)!;
    expect(r.destination).toBe('case');
    expect(r.path).toBe('/case/new');
    expect(r.handoff).toEqual({ text: 'CBI notice\n\nupi://pay?pa=x@y', files: [shot, note], source: 'intake' });
  });
  it('leaves out empty parts', () => {
    expect(caseHandoff([item('photo', { file: shot }), item('audio', { file: note })], 'intake')).toEqual({
      files: [shot, note],
      source: 'intake',
    });
  });
});

describe('handoff ids', () => {
  it('the target route finds the handoff by the id in ?h=', () => {
    const r = routeFor([item('text', { text: 'hello' })])!;
    const id = createHandoff(r.handoff!);
    const url = routeUrl(r, id);
    expect(url).toBe(`/scan?h=${encodeURIComponent(id)}`);
    const h = new URL(url, 'http://x').searchParams.get('h');
    expect(takeHandoff(h)).toEqual({ text: 'hello', source: 'intake' });
    expect(takeHandoff(h)).toBeUndefined();
  });
  it('appends with & when the path has a query already', () => {
    expect(routeUrl({ destination: 'qr', path: '/modules/qr-link?value=a' }, 'id1')).toBe(
      '/modules/qr-link?value=a&h=id1',
    );
    expect(routeUrl({ destination: 'scan', path: '/scan' }, null)).toBe('/scan');
  });
});

describe('queryText (?text= and ?url=)', () => {
  const q = (s: string) => queryText(new URLSearchParams(s));
  it.each([
    ['', null],
    ['text=hello', 'hello'],
    ['url=https%3A%2F%2Fa.example', 'https://a.example'],
    ['text=see&url=https%3A%2F%2Fa.example', 'see\nhttps://a.example'],
    ['text=see%20https%3A%2F%2Fa.example&url=https%3A%2F%2Fa.example', 'see https://a.example'],
    ['text=%20%20', null],
  ])('%s → %s', (query, expected) => {
    expect(q(query)).toBe(expected);
  });
});
