/**
 * What the headers of an email say about its sender (docs/SPEC_A_AGENTS.md §8.1). Pure functions.
 * A passed check proves the domain, not the honesty of its owner; a failed one can also come from
 * ordinary forwarding. The texts say so.
 */
import type { Finding, IntelDnsResponse } from '@akshi/contracts';
import { foreignBrands, siteOf } from '@akshi/engine';
import { parseAddress, parseHeaders, type Address, type EmailHeaders } from './headers';
import { readBody } from './body';

/** reject and quarantine tell other mail servers to refuse forged mail; none only watches. */
export type DmarcPolicy = 'reject' | 'quarantine' | 'none' | 'missing' | 'unknown';

/**
 * - problems: at least one warning
 * - notes: only smaller points
 * - confirmed: a check ties the email to the sender's domain, and nothing speaks against it
 * - unchecked: the pasted text has no results to judge
 * - no_sender: there is no From line, so this is not an email with its headers
 */
export type EmailOutcome = 'problems' | 'notes' | 'confirmed' | 'unchecked' | 'no_sender';

export interface EmailCheck {
  headers: Pick<EmailHeaders, 'from' | 'replyTo' | 'returnPath' | 'subject' | 'checkedBy' | 'auth'>;
  policy: DmarcPolicy;
  findings: Finding[];
  outcome: EmailOutcome;
  /** the sender lines and the readable body for the message check; null without a body */
  message: string | null;
}

/** `dns` is for the From domain; null when it was not looked up. */
export function dmarcPolicy(from: Address | null, dns: IntelDnsResponse | null): DmarcPolicy {
  // the lookup answers null both for "no record" and for "no answer"; an answer about the mail
  // servers shows that the domain could be looked up
  if (!dns || (dns.dmarc === null && dns.mx === null)) return 'unknown';
  if (dns.dmarc === null) return 'missing';
  const tag = (name: string) =>
    new RegExp(`(?:^|;)\\s*${name}\\s*=\\s*(reject|quarantine|none)\\b`, 'i')
      .exec(dns.dmarc ?? '')?.[1]
      ?.toLowerCase();
  const isSubdomain = !!from && from.host !== from.domain;
  const policy = (isSubdomain ? tag('sp') : undefined) ?? tag('p');
  return policy === 'reject' || policy === 'quarantine' ? policy : 'none';
}

function findingsOf(h: EmailHeaders, policy: DmarcPolicy): Finding[] {
  const { from, replyTo, returnPath, auth } = h;
  const out: Finding[] = [];
  const add = (id: string, level: Finding['level'], title: string, detail?: string) =>
    out.push({
      id: `email.${id}`,
      level,
      title,
      ...(detail ? { detail } : {}),
      evidenceIds: [],
    });
  if (!from) return out;

  const named = from.name ?? '';
  const site = siteOf(from.host);
  const brands = site ? foreignBrands(named, site) : [];
  if (brands.length)
    add(
      'brand_mismatch',
      'critical',
      'The sender name uses a known brand, but the address is not theirs',
      `It says ${brands.map((b) => b.name).join(', ')}. The address is at ${from.domain}.`,
    );
  const inName = parseAddress(named.includes('@') ? named : null);
  if (inName && inName.domain !== from.domain)
    add(
      'name_is_address',
      'warning',
      'The sender name shows a different email address',
      `It shows ${inName.address}. The real sender address is ${from.address}.`,
    );

  const proven = auth.dmarc.result === 'pass';
  if (auth.dmarc.result === 'fail')
    add(
      'dmarc_fail',
      'warning',
      'The sender address could not be confirmed (DMARC failed)',
      `Anyone can write ${from.domain} as the sender. This email did not prove that it came from there.`,
    );
  if (auth.spf.result === 'fail' || (auth.spf.result === 'weak' && !proven))
    add(
      'spf_fail',
      auth.spf.result === 'fail' && !proven ? 'warning' : 'notice',
      'It was sent from a server that the domain does not list (SPF)',
      'Forwarded emails can also show this.',
    );
  if (auth.dkim.result === 'fail')
    add(
      'dkim_fail',
      proven ? 'notice' : 'warning',
      'Its digital signature does not match (DKIM failed)',
      'The email was changed on the way, or the signature is not genuine.',
    );
  if (
    !proven &&
    auth.dmarc.result !== 'fail' &&
    [auth.spf, auth.dkim].every((c) => c.result === 'none')
  )
    add(
      'unconfirmed',
      'notice',
      'Nothing confirms the sender address',
      `${from.domain} did not set up any of the three checks for this email.`,
    );

  if (replyTo && replyTo.domain !== from.domain)
    add(
      'reply_to_mismatch',
      'warning',
      'Replies go to a different domain than the sender',
      `It came from ${from.domain}, but your reply would go to ${replyTo.address}.`,
    );
  if (returnPath && returnPath.domain !== from.domain)
    add(
      'return_path_mismatch',
      'notice',
      'It was sent through another domain (Return-Path)',
      `That domain is ${returnPath.domain}. Newsletters often do this, so it is only a small sign.`,
    );

  if (policy === 'missing')
    add(
      'no_dmarc',
      'notice',
      'The sender domain has no DMARC record',
      `Other mail servers are not told what to do with forged emails from ${from.domain}.`,
    );
  if (policy === 'none')
    add(
      'weak_dmarc',
      'notice',
      'The sender domain does not ask to block forged emails',
      `The DMARC policy of ${from.domain} only watches (p=none).`,
    );
  return out;
}

/** Everything that can be said without the DNS lookup; call again with its answer. */
export function checkEmail(raw: string, dns: IntelDnsResponse | null = null): EmailCheck {
  const h = parseHeaders(raw);
  const policy = dmarcPolicy(h.from, dns);
  const findings = findingsOf(h, policy);
  const { from, replyTo, returnPath, subject, checkedBy, auth } = h;
  const serious = findings.some((f) => f.level === 'warning' || f.level === 'critical');
  const judged = Object.values(auth).some((c) => c.result !== 'unknown');
  const tied =
    auth.dmarc.result === 'pass' ||
    (auth.dkim.result === 'pass' &&
      !!auth.dkim.domain &&
      siteOf(auth.dkim.domain)?.registrableDomain === from?.domain);

  const { text, attachments } = readBody(h);
  const show = (a: Address) => `${a.name ? `${a.name} ` : ''}<${a.address}>`;
  const lines = [
    from && `From: ${show(from)}`,
    replyTo && `Reply-To: ${show(replyTo)}`,
    subject && `Subject: ${subject}`,
    ...attachments.map((name) => `Attachment: ${name}`),
  ];
  return {
    headers: { from, replyTo, returnPath, subject, checkedBy, auth },
    policy,
    findings,
    outcome: !from
      ? 'no_sender'
      : serious
        ? 'problems'
        : !judged
          ? 'unchecked'
          : findings.length
            ? 'notes'
            : tied
              ? 'confirmed'
              : 'unchecked',
    message: text || attachments.length ? `${lines.filter(Boolean).join('\n')}\n\n${text}` : null,
  };
}
