import { analyze } from '@akshi/engine';
import { describe, expect, it } from 'vitest';
import {
  caseText,
  decodeXml,
  loadSmsSample,
  looksLikeSmsBackup,
  parseSmsBackup,
  received,
  topRows,
  triageRow,
  type TriageRow,
} from '../src/sms';

const XML = `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?>
<smses count="4">
  <sms protocol="0" address="AX-SBIBNK-P" date="1796961600000" type="1" body="Your KYC expired &amp; account will be &quot;blocked&quot;.&#10;Update now" contact_name="(Unknown)" />
  <sms address="+91 98765 00012" date="1796965200000" type="2" body="Ok, see you" contact_name="Amma" />
  <sms address='+91 98765 00012' date='1796958000000' type='1' body='नमस्ते, घर पहुँच गया' contact_name='Amma' />
  <mms address="12345" date="1" />
  <sms address="" date="1" type="1" body="no sender" />
</smses>`;

describe('parseSmsBackup', () => {
  it('reads every sms, newest first, decoding entities and keeping Hindi', () => {
    const all = parseSmsBackup(XML);
    expect(all.map((s) => [s.address, s.type])).toEqual([
      ['+91 98765 00012', 2],
      ['AX-SBIBNK-P', 1],
      ['+91 98765 00012', 1],
    ]);
    expect(all[1]!.body).toBe('Your KYC expired & account will be "blocked".\nUpdate now');
    expect(all[2]!.body).toBe('नमस्ते, घर पहुँच गया');
    expect(all[2]!.contactName).toBe('Amma');
    expect(all[1]!.contactName).toBeUndefined();
    expect(received(all)).toHaveLength(2);
  });

  it('caps the number of messages', () => {
    const many = `<smses>${Array.from({ length: 50 }, (_, i) => `<sms address="a${i}" date="${i}" type="1" body="m${i}" />`).join('')}</smses>`;
    const capped = parseSmsBackup(many, 10);
    expect(capped).toHaveLength(10);
    expect(capped[0]!.body).toBe('m49');
  });

  it('recognises a backup file and decodes numeric entities', () => {
    expect(looksLikeSmsBackup(XML)).toBe(true);
    expect(looksLikeSmsBackup('[12/12/26, 9:41 PM] A: hi')).toBe(false);
    expect(decodeXml('&#x20B9; 500 &lt;b&gt; &bogus;')).toBe('₹ 500 <b> &bogus;');
  });
});

describe('triage', () => {
  const opts = {
    lang: 'en' as const,
    kind: 'message' as const,
    options: { cloudAI: false, expandLinks: false, domainAge: false },
  };

  async function rows(): Promise<TriageRow[]> {
    const list = received(parseSmsBackup(await loadSmsSample()));
    return Promise.all(
      list.map(async (s, i) => triageRow(i, s, await analyze({ ...opts, text: s.body }))),
    );
  }

  it('ranks the sample: scams on top, the family message out of the top', async () => {
    const all = await rows();
    const top = topRows(all);
    expect(top.length).toBeLessThanOrEqual(20);
    expect(top[0]!.risk).toBeGreaterThanOrEqual(top.at(-1)!.risk);
    const sbi = all.find((r) => r.sms.address === 'AX-SBIBNK-P')!;
    expect(sbi.findings.map((f) => f.id)).toContain('india.promo_header_sensitive');
    const tips = all.find((r) => r.sms.address === 'JD-STKTIP-P')!;
    expect(tips.findings.map((f) => f.id)).toContain('india.investment_not_valid_handle');
    const rbi = all.find((r) => r.sms.address === '+91 98765 00071')!;
    expect(rbi.findings.map((f) => f.id)).toContain('india.bank_from_mobile');
    const family = all.find((r) => r.sms.body.startsWith('Reached home'))!;
    expect(family.findings).toEqual([]);
    expect(
      topRows(all, { verdict: 'scam', senderWarnings: false }).every((r) => r.verdict === 'scam'),
    ).toBe(true);
    expect(
      topRows(all, { verdict: 'all', senderWarnings: true }).every((r) => r.findings.length > 0),
    ).toBe(true);
  }, 30_000);

  it('opens a case with the sender on a From: line', () => {
    expect(caseText({ address: 'AX-SBIBNK-P', body: 'Update KYC' })).toBe(
      'From: AX-SBIBNK-P\nUpdate KYC',
    );
  });
});
