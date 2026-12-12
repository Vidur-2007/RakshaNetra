/**
 * "SMS Backup & Restore" XML files: <smses><sms address="…" body="…" date="…" type="1" …/></smses>.
 * A small attribute reader (no DOM, so it runs anywhere). The messages are untrusted data: they are
 * read, never followed.
 */

export const MAX_BACKUP_BYTES = 30 * 1024 * 1024;
/** the most messages read from one backup, newest first */
export const MAX_BACKUP_MESSAGES = 2000;

export interface BackupSms {
  /** sender (received) or recipient (sent): a number or an SMS header */
  address: string;
  body: string;
  /** milliseconds since 1970, from the phone */
  date: number;
  /** 1 received, 2 sent, others drafts, outbox, failed or queued */
  type: number;
  /** the name the phone had for the sender, if any */
  contactName?: string;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

export function decodeXml(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === '#') {
      const n =
        code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return Number.isFinite(n) && n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole;
    }
    return ENTITIES[code.toLowerCase()] ?? whole;
  });
}

const SMS_TAG = /<sms\b([^>]*?)\/?>/g;
const ATTR = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

function attributes(raw: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of raw.matchAll(ATTR)) out.set(m[1]!.toLowerCase(), decodeXml(m[2] ?? m[3] ?? ''));
  return out;
}

/** True when the text looks like an SMS Backup & Restore file. */
export function looksLikeSmsBackup(text: string): boolean {
  return /<smses\b/i.test(text.slice(0, 4096)) || /<sms\s[^>]*\bbody=/i.test(text.slice(0, 65_536));
}

/** Every <sms> in the file, newest first, at most `max`. MMS entries are skipped. */
export function parseSmsBackup(xml: string, max = MAX_BACKUP_MESSAGES): BackupSms[] {
  const out: BackupSms[] = [];
  for (const m of xml.matchAll(SMS_TAG)) {
    const a = attributes(m[1] ?? '');
    const body = a.get('body');
    const address = a.get('address')?.trim();
    if (body === undefined || !address) continue;
    const date = Number(a.get('date'));
    const type = Number(a.get('type') ?? '1');
    const contact = a.get('contact_name')?.trim();
    out.push({
      address,
      body,
      date: Number.isFinite(date) ? date : 0,
      type: Number.isFinite(type) ? type : 1,
      ...(contact && contact !== '(Unknown)' && contact !== 'null' ? { contactName: contact } : {}),
    });
  }
  return out.sort((x, y) => y.date - x.date).slice(0, max);
}

/** Received messages only: the ones someone else wrote. */
export const received = (list: readonly BackupSms[]) => list.filter((s) => s.type === 1);
