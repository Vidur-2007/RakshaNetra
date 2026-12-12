import { describe, expect, it } from 'vitest';
import type { InputKind } from '@/lib/engine';
import {
  classifyFile,
  detectImage,
  detectText,
  IMAGE_KINDS,
  itemLabel,
  kindChoices,
} from './detect';

const engine = (kind: InputKind) => () => ({ kind });

describe('detectText (SPEC_B_EXPERIENCE.md §3)', () => {
  it.each([
    ['message', 'message'],
    ['chat', 'chat'],
    ['email', 'email'],
    ['url', 'url'],
    ['upi_id', 'upi_id'],
    ['phone', 'phone'],
    ['collect_request', 'message'],
  ] as const)('engine kind %s → text item labelled %s', (engineKind, label) => {
    expect(detectText('anything', engine(engineKind))).toEqual({ kind: 'text', textKind: label });
  });

  it('raw email headers go to the email check, before the engine is asked', () => {
    const headers = 'Received: from mail.example (10.0.0.1)\nAuthentication-Results: spf=fail\nFrom: a@b.c';
    expect(detectText(headers, engine('email')).kind).toBe('email_headers');
    expect(detectText('authentication-results: dkim=none', engine('message')).kind).toBe('email_headers');
  });

  it('"Received" in the middle of a sentence is not a header', () => {
    expect(detectText('I Received: your parcel', engine('message')).kind).toBe('text');
  });

  it('a upi:// payload is a QR code even before the engine loads', () => {
    const upi = 'upi://pay?pa=court.fine@paytm&am=49000';
    expect(detectText(upi)).toEqual({ kind: 'qr', qrPayload: upi });
    expect(detectText(`  ${upi}  `, engine('qr'))).toEqual({ kind: 'qr', qrPayload: upi });
  });

  it('without the engine a text is a message', () => {
    expect(detectText('Your KYC expires today')).toEqual({ kind: 'text', textKind: 'message' });
  });
});

describe('classifyFile', () => {
  it.each([
    [{ name: 'shot.png', type: 'image/png' }, 'image'],
    [{ name: 'IMG_1.HEIC', type: '' }, 'image'],
    [{ name: 'note.ogg', type: 'audio/ogg' }, 'audio'],
    [{ name: 'voice-note.m4a', type: '' }, 'audio'],
    [{ name: 'clip.mp4', type: 'video/mp4' }, 'video'],
    [{ name: 'notice.eml', type: '' }, 'email'],
    [{ name: 'x', type: 'message/rfc822' }, 'email'],
    [{ name: 'app.apk', type: '' }, 'apk'],
    [{ name: 'chat.txt', type: 'text/plain' }, 'text'],
    [{ name: 'doc.pdf', type: 'application/pdf' }, null],
    [{ name: 'archive.zip', type: '' }, null],
  ] as const)('%o → %s', (file, cls) => {
    expect(classifyFile(file)).toBe(cls);
  });
});

describe('detectImage', () => {
  const file = new Blob(['x'], { type: 'image/png' });
  it('a QR code is decoded first', async () => {
    await expect(detectImage(file, async () => 'upi://pay?pa=a@b')).resolves.toEqual({
      kind: 'qr',
      qrPayload: 'upi://pay?pa=a@b',
    });
  });
  it('no QR code: the question starts at "Screenshot of a message"', async () => {
    await expect(detectImage(file, async () => null)).resolves.toEqual({ kind: 'message_shot' });
  });
  it('a decoder failure counts as no QR code', async () => {
    await expect(detectImage(file, () => Promise.reject(new Error('x')))).resolves.toEqual({
      kind: 'message_shot',
    });
  });
});

describe('kind choices and labels', () => {
  const png = new File(['x'], 'a.png', { type: 'image/png' });
  it('a picture offers the four answers; a QR picture adds QR code first', () => {
    expect(kindChoices({ kind: 'message_shot', file: png })).toEqual([...IMAGE_KINDS]);
    expect(kindChoices({ kind: 'qr', file: png, qrPayload: 'upi://x' })).toEqual(['qr', ...IMAGE_KINDS]);
    expect(kindChoices({ kind: 'photo', file: png, qrPayload: 'upi://x' })[0]).toBe('qr');
  });
  it('text switches between text and email headers; audio cannot change', () => {
    expect(kindChoices({ kind: 'text' })).toEqual(['text', 'email_headers']);
    expect(kindChoices({ kind: 'audio' })).toEqual(['audio']);
    expect(kindChoices({ kind: 'qr' })).toEqual(['qr']);
  });
  it('labels a file by name and a text by its first 60 characters', () => {
    expect(itemLabel({ file: png })).toBe('a.png');
    expect(itemLabel({ text: 'a  b\n c' })).toBe('a b c');
    const long = itemLabel({ text: 'x'.repeat(100) });
    expect(long).toHaveLength(60);
    expect(long.endsWith('…')).toBe(true);
  });
});
