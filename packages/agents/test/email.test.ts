import type { IntelDnsResponse } from '@akshi/contracts';
import { describe, expect, it } from 'vitest';
import { checkEmail, dmarcPolicy } from '../src/email';
import { htmlToText, readBody } from '../src/email/body';
import { parseAddress, parseHeaders } from '../src/email/headers';

/** base64 of the UTF-8 bytes */
const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));

// Made-up senders. Real bank domains appear only as the owner of their own name.

const GOOD = `Delivered-To: ravi@mail.example
Received: by 2002:a05:6402:1 with SMTP id x1;
        Thu, 10 Dec 2026 21:41:00 +0530 (IST)
Return-Path: <alerts@sbi.co.in>
Received-SPF: pass (mx.google.com: domain of alerts@sbi.co.in designates 203.0.113.5 as permitted sender)
Authentication-Results: mx.google.com;
       dkim=pass header.i=@sbi.co.in header.s=s1 header.b=abc;
       spf=pass (google.com: domain of alerts@sbi.co.in designates 203.0.113.5 (ok) as permitted sender) smtp.mailfrom=alerts@sbi.co.in;
       dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=sbi.co.in
DKIM-Signature: v=1; a=rsa-sha256; d=sbi.co.in; s=s1; b=abc
From: "State Bank of India" <alerts@sbi.co.in>
To: ravi@mail.example
Subject: Your monthly statement

Your statement for November is ready in net banking.
`;

const BAD = `Return-Path: <bounce@bulk-sender.example>
Authentication-Results: mx.google.com;
       dkim=none;
       spf=fail smtp.mailfrom=bounce@bulk-sender.example;
       dmarc=fail (p=NONE) header.from=secure-notice.example
From: "SBI Customer Care" <alert@secure-notice.example>
Reply-To: sbi.kyc.desk@freemail.example
Subject: KYC pending

Update your KYC today at http://secure-notice.example/kyc or your account will be blocked.
`;

const ids = (raw: string, dns?: IntelDnsResponse) =>
  checkEmail(raw, dns).findings.map((f) => f.id.replace('email.', ''));
const level = (raw: string, id: string) =>
  checkEmail(raw).findings.find((f) => f.id === `email.${id}`)?.level;
const dns = (dmarc: string | null, mx: boolean | null = true): IntelDnsResponse => ({
  domain: 'sbi.co.in',
  spf: null,
  dmarc,
  mx,
});

describe('headers', () => {
  it('reads folded headers, nested comments and all three results', () => {
    const h = parseHeaders(GOOD);
    expect(h.from).toMatchObject({
      name: 'State Bank of India',
      address: 'alerts@sbi.co.in',
      domain: 'sbi.co.in',
    });
    expect(h.checkedBy).toBe('mx.google.com');
    expect(h.auth).toEqual({
      spf: { result: 'pass', domain: 'sbi.co.in' },
      dkim: { result: 'pass', domain: 'sbi.co.in' },
      dmarc: { result: 'pass', domain: 'sbi.co.in' },
    });
  });

  it('reads Windows line ends, and Outlook results without a server name', () => {
    const h = parseHeaders(
      [
        'Authentication-Results: spf=softfail (sender IP is 203.0.113.9)',
        ' smtp.mailfrom=shop.example; dkim=none (message not signed)',
        ' header.d=none;dmarc=bestguesspass action=none header.from=shop.example;',
        'From: Shop <a@shop.example>',
        '',
        'Hi',
      ].join('\r\n'),
    );
    expect(h.checkedBy).toBeNull();
    expect([h.auth.spf.result, h.auth.dkim.result, h.auth.dmarc.result]).toEqual([
      'weak',
      'none',
      'none',
    ]);
    expect(h.body).toBe('Hi');
  });

  it('believes the provider, not results the sender wrote further down', () => {
    const forged = BAD.replace(
      'From: "SBI',
      'Authentication-Results: mail.evil.example; spf=pass; dkim=pass; dmarc=pass\nFrom: "SBI',
    );
    expect(parseHeaders(forged).auth.dmarc.result).toBe('fail');
    // nor anything in the body
    const inBody = `From: a@b.example\n\n${GOOD}`;
    expect(parseHeaders(inBody).auth.dmarc.result).toBe('unknown');
    expect(parseHeaders(inBody).from?.address).toBe('a@b.example');
  });

  it('uses Received-SPF and the DKIM signature when there are no results', () => {
    const h = parseHeaders(
      'Received-SPF: softfail (x)\nDKIM-Signature: v=1; a=rsa; d=shop.example; b=x\nFrom: a@shop.example',
    );
    expect(h.auth.spf.result).toBe('weak');
    // a signature that nobody checked is not a pass
    expect(h.auth.dkim).toEqual({ result: 'unknown', domain: 'shop.example' });
  });

  it('prefers the DKIM signature of the sender over that of a mailing service', () => {
    const h = parseHeaders(
      'Authentication-Results: mx.x.example; dkim=pass header.d=mailer.example; dkim=pass header.d=shop.example; dkim=fail header.d=old.example\nFrom: a@news.shop.example',
    );
    expect(h.auth.dkim).toEqual({ result: 'pass', domain: 'shop.example' });
  });

  it("reads the table of Gmail's Show original page", () => {
    const table =
      "Message ID\t<1@x>\nCreated at:\tThu, 10 Dec 2026\nFrom:\tShop <a@shop.example>\nSubject:\tHello\nSPF:\tPASS with IP 203.0.113.5 Learn more\nDKIM:\t'PASS' with domain shop.example Learn more\nDMARC:\t'FAIL' Learn more";
    const alone = parseHeaders(table);
    expect(alone.from?.address).toBe('a@shop.example');
    expect(alone.auth).toEqual({
      spf: { result: 'pass', domain: null },
      dkim: { result: 'pass', domain: 'shop.example' },
      dmarc: { result: 'fail', domain: null },
    });
    const both = parseHeaders(`${table}\n\n\n${GOOD}`);
    expect(both.checkedBy).toBe('mx.google.com');
    expect(both.body).toContain('Your statement');
  });

  it('decodes hidden names and takes the real address behind a decoy', () => {
    const name = b64('एसबीआई बैंक');
    expect(parseAddress(`=?UTF-8?B?${name}?= <a@b.example>`)?.name).toBe('एसबीआई बैंक');
    expect(parseAddress('=?utf-8?q?SBI_Care?= =?utf-8?q?_Desk?= <a@b.example>')?.name).toBe(
      'SBI Care Desk',
    );
    expect(parseAddress('"help@sbi.co.in" <x@evil.example>')).toMatchObject({
      name: 'help@sbi.co.in',
      address: 'x@evil.example',
    });
    expect(parseAddress('undisclosed')).toBeNull();
  });
});

describe('findings', () => {
  it('finds nothing wrong with a confirmed email, and everything in the spoofed one', () => {
    expect(checkEmail(GOOD, dns('v=DMARC1; p=reject'))).toMatchObject({
      outcome: 'confirmed',
      policy: 'reject',
      findings: [],
    });
    expect(ids(BAD)).toEqual([
      'brand_mismatch',
      'dmarc_fail',
      'spf_fail',
      'reply_to_mismatch',
      'return_path_mismatch',
    ]);
    expect(checkEmail(BAD).outcome).toBe('problems');
    expect(level(BAD, 'brand_mismatch')).toBe('critical');
  });

  it('accepts every official domain of a brand, and brands in any script', () => {
    const from = (line: string) => ids(`From: ${line}\nSubject: x`);
    expect(from('SBI <no-reply@alerts.sbi.bank.in>')).toEqual([]);
    expect(from('एसबीआई <a@secure.example>')).toEqual(['brand_mismatch']);
    expect(from('SBI <a@sbi.co.in.secure.example>')).toEqual(['brand_mismatch']);
    expect(from('Ravi Sample <ravi@mail.example>')).toEqual([]);
    expect(from('"help@sbi.co.in" <x@evil.example>')).toContain('name_is_address');
  });

  it('weighs SPF and DKIM less when DMARC passed, as after forwarding', () => {
    const auth = (results: string) =>
      `Authentication-Results: mx.x.example; ${results}\nFrom: a@shop.example`;
    expect(level(auth('spf=fail; dkim=pass; dmarc=pass'), 'spf_fail')).toBe('notice');
    expect(level(auth('spf=fail; dkim=none; dmarc=none'), 'spf_fail')).toBe('warning');
    expect(ids(auth('spf=softfail; dkim=pass; dmarc=pass'))).toEqual([]);
    expect(level(auth('spf=pass; dkim=fail; dmarc=none'), 'dkim_fail')).toBe('warning');
    expect(ids(auth('spf=none; dkim=none'))).toEqual(['unconfirmed']);
  });

  it('counts a Return-Path on another domain as a small sign only', () => {
    const news = GOOD.replace('<alerts@sbi.co.in>', '<bounce@mailer.example>');
    expect(checkEmail(news).outcome).toBe('notes');
    const sub = GOOD.replace('<alerts@sbi.co.in>', '<bounce@mail.sbi.co.in>');
    expect(ids(sub)).toEqual([]);
  });

  it('reads the DMARC policy of the domain, and of its subdomains', () => {
    const at = (host: string) => parseAddress(`a@${host}`);
    expect(dmarcPolicy(at('sbi.co.in'), dns('v=DMARC1; p=none; sp=reject'))).toBe('none');
    expect(dmarcPolicy(at('x.sbi.co.in'), dns('v=DMARC1; p=none; sp=reject'))).toBe('reject');
    expect(dmarcPolicy(at('x.sbi.co.in'), dns('v=DMARC1; p=quarantine'))).toBe('quarantine');
    expect(dmarcPolicy(at('sbi.co.in'), dns(null))).toBe('missing');
    // no answer at all is not "no record"
    expect(dmarcPolicy(at('sbi.co.in'), dns(null, null))).toBe('unknown');
    expect(dmarcPolicy(at('sbi.co.in'), null)).toBe('unknown');
    expect(ids(GOOD, dns(null))).toEqual(['no_dmarc']);
    expect(ids(GOOD, dns('v=DMARC1; p=none'))).toEqual(['weak_dmarc']);
  });

  it('promises nothing when there is nothing to judge', () => {
    expect(checkEmail('From: a@b.example\nSubject: hi\n\nHello').outcome).toBe('unchecked');
    expect(checkEmail('hello there').outcome).toBe('no_sender');
    expect(checkEmail('').outcome).toBe('no_sender');
    // SPF alone proves the envelope, not the address the person sees
    expect(
      checkEmail('Authentication-Results: mx.x.example; spf=pass\nFrom: a@b.example').outcome,
    ).toBe('unchecked');
  });

  it('never calls a sender safe, genuine or fake', () => {
    for (const raw of [GOOD, BAD])
      for (const f of checkEmail(raw, dns(null)).findings)
        expect(`${f.title} ${f.detail}`).not.toMatch(/\b(?:safe|fake|authentic)\b/i);
  });
});

describe('body', () => {
  const read = (raw: string) => readBody(parseHeaders(raw));

  it('hands the sender lines and the text to the message check', () => {
    expect(checkEmail(BAD).message).toBe(
      'From: SBI Customer Care <alert@secure-notice.example>\n' +
        'Reply-To: <sbi.kyc.desk@freemail.example>\nSubject: KYC pending\n\n' +
        'Update your KYC today at http://secure-notice.example/kyc or your account will be blocked.',
    );
    expect(checkEmail('From: a@b.example\nSubject: x').message).toBeNull();
  });

  it('reads encoded parts, keeps link addresses and names attachments', () => {
    const html =
      '<style>p{}</style><p>Pay &amp; win</p><a href="http://evil.example/x">www.sbi.co.in</a><script>bad()</script>';
    const raw = `From: a@b.example
Content-Type: multipart/mixed; boundary="B1"

--B1
Content-Type: multipart/alternative; boundary=B2

--B2
Content-Type: text/plain; charset="utf-8"
Content-Transfer-Encoding: quoted-printable

Pay =E2=82=B9500 to=
day

--B2
Content-Type: text/html; charset=utf-8
Content-Transfer-Encoding: base64

${b64(html)}
--B2--
--B1
Content-Type: application/octet-stream
Content-Disposition: attachment; filename="invoice.apk"

AAAA
--B1--
`;
    const { text, attachments } = read(raw);
    expect(text).toContain('Pay & win');
    expect(text).toContain('http://evil.example/x');
    expect(text).not.toContain('bad()');
    expect(attachments).toEqual(['invoice.apk']);
    expect(checkEmail(raw).message).toContain('Attachment: invoice.apk');
    const plainOnly = raw.replace(/--B2\nContent-Type: text\/html[\s\S]*?(?=--B2--)/, '');
    expect(read(plainOnly).text).toBe('Pay ₹500 today');
  });

  it('survives broken and hostile input', () => {
    const nested = Array.from(
      { length: 40 },
      () => 'Content-Type: multipart/mixed; boundary=x\n\n--x\n',
    );
    for (const raw of [
      `From: a@b.example\n${nested.join('')}`,
      'From: a@b.example\nContent-Transfer-Encoding: base64\n\n%%%not base64%%%',
      'From: =?nope?B?####?= <<>>@@',
      `Authentication-Results: ${'('.repeat(50_000)}\nFrom: ${'<'.repeat(50_000)}`,
      `From: a@b.example\nContent-Type: text/html\n\n${'<a href="'.repeat(20_000)}`,
    ])
      expect(() => checkEmail(raw)).not.toThrow();
    expect(htmlToText('&#x110000;&#0;a')).toBe('a');
  });
});
