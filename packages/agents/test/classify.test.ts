import payment from '@akshi/contracts/fixtures/snow/payment-edited.json';
import { describe, expect, it } from 'vitest';
import { fileKind, imageKind, textKind, urlKey, urlsInText } from '../src/classify';

describe('textKind', () => {
  it.each([
    ['Your account will be blocked today, update KYC now', 'message'],
    ['https://kyc-update-portal.cyou/login', 'url'],
    ['court.fine.payment@paytm', 'upi_id'],
    ['98765 00021', 'phone'],
    ['upi://pay?pa=court.fine.payment@paytm&am=100', 'qr'],
    ['Received: from mail.example (10.0.0.1)\nSubject: Refund', 'email'],
    ['Delivered-To: me\nAuthentication-Results: mx.example; spf=fail', 'email'],
  ])('%j → %s', (text, kind) => {
    expect(textKind(text)).toBe(kind);
  });

  it('a message that mentions the word "received" is not an email', () => {
    expect(textKind('I received: 500 rupees')).toBe('message');
  });
});

describe('imageKind', () => {
  it.each([
    ['', 'photo'],
    ['CBI', 'photo'],
    ['x'.repeat(25), 'photo'],
    ['x'.repeat(26), 'screenshot'],
    ['Your parcel is held. Pay the customs fee of ₹500 today.', 'screenshot'],
    ['Pay ₹500 first, then send me the UTR number quickly', 'screenshot'],
    ['Paid ₹5,000 to Asha Store 000012345678', 'payment'],
    ['₹ ५०० ०००१२३४५६७८९', 'payment'],
    ['Payment successful UTR: 00001234567', 'payment'],
    ['UPI Ref No 000012345678', 'payment'],
    ['Aadhaar 0000 1234 5678 verify on this number today please', 'screenshot'],
    [payment.ocrText, 'payment'],
  ])('%j → %s', (text, kind) => {
    expect(imageKind(text)).toBe(kind);
  });
});

describe('fileKind', () => {
  it.each([
    ['a.png', 'image/png', 'image'],
    ['PTT-01.opus', 'audio/ogg; codecs=opus', 'audio'],
    ['clip.webm', 'video/webm', 'video'],
    ['mail.eml', 'message/rfc822', 'text'],
    ['PTT-01.OPUS', '', 'audio'],
    ['photo.JPG', '', 'image'],
    ['note.ogg', 'application/octet-stream', 'audio'],
    ['app.apk', 'application/vnd.android.package-archive', 'unsupported'],
    ['file', '', 'unsupported'],
  ])('%s (%s) → %s', (name, type, kind) => {
    expect(fileKind({ name, type })).toBe(kind);
  });
});

describe('links', () => {
  it('finds links without the punctuation around them', () => {
    expect(urlsInText('Go to https://a.example/x?y=1. Or (www.b.example)!')).toEqual([
      'https://a.example/x?y=1',
      'www.b.example',
    ]);
  });

  it('treats spellings of one page as the same', () => {
    expect(urlKey('www.B.example')).toBe(urlKey('http://www.b.example/'));
    expect(urlKey('https://a.example/x')).not.toBe(urlKey('https://a.example/y'));
  });
});
