import { zipSync, strToU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import { WHATSAPP_SAMPLE } from '../fixtures/whatsapp-sample';
import {
  chatChunks,
  dateOrder,
  looksLikeChat,
  parseChat,
  readable,
  readChatExport,
  turningPoint,
} from '../src/chat';

const LRM = '\u200e';
const NNBSP = '\u202f';

describe('WhatsApp export parser', () => {
  it('reads Android lines, 12-hour, day first, with multi-line messages and notes', () => {
    const chat = parseChat(WHATSAPP_SAMPLE);
    expect(chat.format).toBe('android');
    expect(chat.dateOrder).toBe('dmy');
    expect(chat.senders).toEqual(['Priya HR', 'You']);
    const [enc, sample, first] = chat.messages;
    expect(enc).toMatchObject({ system: true, sender: null });
    expect(sample).toMatchObject({ system: true, sender: null });
    expect(first).toMatchObject({
      sender: 'Priya HR',
      at: '2026-12-10T19:59:00',
      stamp: '10/12/26, 7:59 pm',
      text: 'Good evening',
      system: false,
    });
    const multi = chat.messages.find((m) => m.text.startsWith('Part-time'));
    expect(multi?.text).toBe(
      'Part-time work from home. You only like YouTube videos and send screenshots.\nYou can do it on your phone in 10 minutes a day.',
    );
    expect(chat.messages.find((m) => m.text === '<Media omitted>')?.media).toBe(true);
    expect(chat.messages.at(-1)).toMatchObject({ media: true, text: 'This message was deleted' });
    expect(readable(chat).every((m) => !m.system && !m.media)).toBe(true);
  });

  it('keeps Hindi text as written', () => {
    const chat = parseChat(WHATSAPP_SAMPLE);
    expect(
      chat.messages.some((m) => m.text === 'नमस्ते, आज का पहला टास्क पूरा करने के बाद आपको इनाम मिलेगा।'),
    ).toBe(true);
    const hi = parseChat('12/10/2026, 21:41 - राहुल: आपका KYC आज बंद हो जाएगा\nअभी लिंक खोलें');
    expect(hi.messages[0]).toMatchObject({
      sender: 'राहुल',
      text: 'आपका KYC आज बंद हो जाएगा\nअभी लिंक खोलें',
      at: '2026-10-12T21:41:00',
    });
  });

  it('reads iPhone lines with seconds, direction marks and narrow spaces', () => {
    const text = [
      `[12/10/26, 9:41:05${NNBSP}PM] Bank Desk: ${LRM}Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them.`,
      `[12/10/26, 9:42:10${NNBSP}PM] Bank Desk: Your KYC expires today: update at http://kyc-update-portal.cyou`,
      `${LRM}[12/10/26, 9:43:00${NNBSP}PM] Bank Desk: ${LRM}image omitted`,
      `[12/10/26, 9:44:00${NNBSP}AM] You: who is this?`,
      `[12/10/26, 12:05:00${NNBSP}AM] You: midnight`,
    ].join('\n');
    const chat = parseChat(text);
    expect(chat.format).toBe('ios');
    expect(chat.messages.map((m) => [m.sender, m.system, m.media])).toEqual([
      [null, true, false],
      ['Bank Desk', false, false],
      ['Bank Desk', false, true],
      ['You', false, false],
      ['You', false, false],
    ]);
    expect(chat.messages[1]?.text).toBe(
      'Your KYC expires today: update at http://kyc-update-portal.cyou',
    );
    expect(chat.messages[1]?.at).toBe('2026-10-12T21:42:10');
    expect(chat.messages[3]?.at).toBe('2026-10-12T09:44:00');
    expect(chat.messages[4]?.at).toBe('2026-10-12T00:05:00');
  });

  it('decides month first when a date can only be month first', () => {
    const text = '12/25/26, 9:41 PM - A: one\n1/2/26, 10:00 PM - B: two';
    const chat = parseChat(text);
    expect(chat.dateOrder).toBe('mdy');
    expect(chat.messages.map((m) => m.at)).toEqual(['2026-12-25T21:41:00', '2026-01-02T22:00:00']);
    expect(dateOrder([{ a: 3, b: 4 }])).toBe('dmy');
    expect(
      dateOrder([
        { a: 3, b: 4 },
        { a: 25, b: 1 },
      ]),
    ).toBe('dmy');
  });

  it('reads 24-hour Android lines with 4-digit years, and Android notes without a sender', () => {
    const text = [
      '01.12.2026, 18:05 - Ravi added Priya',
      '01.12.2026, 18:06 - Priya: hi all',
      '31/04/2026, 18:07 - Priya: impossible date',
    ].join('\n');
    const chat = parseChat(text);
    expect(chat.messages[0]).toMatchObject({
      system: true,
      sender: null,
      text: 'Ravi added Priya',
    });
    expect(chat.messages[1]).toMatchObject({ sender: 'Priya', at: '2026-12-01T18:06:00' });
    expect(chat.messages[2]?.at).toBeNull();
  });

  it('tells a chat from other text', () => {
    expect(looksLikeChat(WHATSAPP_SAMPLE)).toBe(true);
    expect(looksLikeChat('Your KYC expires today. Click http://x.example')).toBe(false);
    expect(looksLikeChat('10/12/26, 8:02 pm - Priya: hello')).toBe(true);
    expect(parseChat('no chat here').messages).toEqual([]);
  });

  it('finds the turning point: the first message at 40 or more', () => {
    expect(turningPoint([0, 12, 39, 40, 90])).toBe(3);
    expect(turningPoint([0, 12])).toBeNull();
    expect(turningPoint([75, 10])).toBe(0);
  });

  it('cuts the chat into pieces the engine can read', () => {
    const chat = parseChat(WHATSAPP_SAMPLE);
    const [one] = chatChunks(chat);
    expect(one).toContain('Priya HR: Pay to task.reward.desk@paytm');
    expect(one).not.toContain('end-to-end');
    const long = parseChat(
      Array.from(
        { length: 50 },
        (_, i) => `10/12/26, 8:${String(i).padStart(2, '0')} pm - A: ${'x'.repeat(100)}`,
      ).join('\n'),
    );
    const parts = chatChunks(long, 1000, 3);
    expect(parts).toHaveLength(3);
    expect(parts.every((p) => p.length <= 1000)).toBe(true);
  });
});

describe('export files', () => {
  it('reads the chat from an iPhone zip and leaves the media alone', () => {
    const zip = zipSync({
      '_chat.txt': strToU8(`\ufeff[12/10/26, 9:41:05 PM] A: hello`),
      '00000012-PHOTO-2026-12-10.jpg': new Uint8Array([0xff, 0xd8, 0xff]),
    });
    expect(readChatExport(zip)).toBe('[12/10/26, 9:41:05 PM] A: hello');
  });

  it('reads an Android zip and a plain .txt', () => {
    const zip = zipSync({ 'WhatsApp Chat with A.txt': strToU8(WHATSAPP_SAMPLE) });
    expect(readChatExport(zip)).toBe(WHATSAPP_SAMPLE);
    expect(readChatExport(strToU8(WHATSAPP_SAMPLE))).toBe(WHATSAPP_SAMPLE);
  });

  it('says null for a zip without a chat or a broken zip', () => {
    expect(readChatExport(zipSync({ 'a.jpg': new Uint8Array([1]) }))).toBeNull();
    const broken = zipSync({ '_chat.txt': strToU8('x'.repeat(500)) }).slice(0, 40);
    expect(readChatExport(broken)).toBeNull();
  });
});
