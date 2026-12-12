/**
 * Where each intake goes (SPEC_B_EXPERIENCE.md §3). One item goes to the check made for it; two
 * or more go to a Case File, where every agent looks at everything.
 */
import type { HandoffInput } from '@/features/handoff';
import type { IntakeItem } from './detect';

export type Destination =
  | 'scan'
  | 'email'
  | 'payment'
  | 'media'
  | 'voice'
  | 'qr'
  | 'case'
  | 'apk';

export interface IntakeRoute {
  destination: Destination;
  /** path without the handoff id */
  path: string;
  /** passed with createHandoff; the path then gets ?h=<id> */
  handoff?: HandoffInput;
}

/** The i18n key (base namespace, nav.*) naming each destination. */
export const DESTINATION_NAV_KEY: Record<Destination, string> = {
  scan: 'scan',
  email: 'emailAuth',
  payment: 'payment',
  media: 'media',
  voice: 'voice',
  qr: 'qrLink',
  case: 'case',
  apk: 'apk',
};

const handoffFor = (item: IntakeItem, source: HandoffInput['source']): HandoffInput =>
  item.file ? { files: [item.file], source } : { text: item.text ?? '', source };

function single(item: IntakeItem, source: HandoffInput['source']): IntakeRoute {
  switch (item.kind) {
    case 'text':
      return { destination: 'scan', path: '/scan', handoff: { text: item.text ?? '', source } };
    case 'email_headers':
      return { destination: 'email', path: '/modules/email-auth', handoff: handoffFor(item, source) };
    case 'qr': {
      const payload = item.qrPayload ?? item.text ?? '';
      return { destination: 'qr', path: `/modules/qr-link?value=${encodeURIComponent(payload)}` };
    }
    case 'message_shot':
      return { destination: 'scan', path: '/scan', handoff: handoffFor(item, source) };
    case 'payment_shot':
      return { destination: 'payment', path: '/payment', handoff: handoffFor(item, source) };
    case 'photo':
    case 'video':
      return { destination: 'media', path: '/media', handoff: handoffFor(item, source) };
    case 'audio':
      return { destination: 'voice', path: '/voice', handoff: handoffFor(item, source) };
    case 'apk':
      return { destination: 'apk', path: '/modules/apk', handoff: handoffFor(item, source) };
    case 'other_image':
      // "Something else": the Case File runs every agent on it
      return { destination: 'case', path: '/case/new', handoff: handoffFor(item, source) };
  }
}

/** Everything in one Case File: the texts (and QR payloads) joined, every file attached. */
export function caseHandoff(items: readonly IntakeItem[], source: HandoffInput['source']): HandoffInput {
  const texts = items
    .filter((i) => !i.file)
    .map((i) => (i.kind === 'qr' ? (i.qrPayload ?? i.text) : i.text)?.trim())
    .filter((t): t is string => !!t);
  const files = items.map((i) => i.file).filter((f): f is File => f !== undefined);
  return {
    ...(texts.length ? { text: texts.join('\n\n') } : {}),
    ...(files.length ? { files } : {}),
    source,
  };
}

export function routeFor(
  items: readonly IntakeItem[],
  source: HandoffInput['source'] = 'intake',
): IntakeRoute | null {
  if (items.length === 0) return null;
  if (items.length === 1) return single(items[0]!, source);
  return { destination: 'case', path: '/case/new', handoff: caseHandoff(items, source) };
}

/** The URL to open, with the handoff id when there is one. */
export function routeUrl(route: IntakeRoute, handoffId: string | null): string {
  if (!handoffId) return route.path;
  const sep = route.path.includes('?') ? '&' : '?';
  return `${route.path}${sep}h=${encodeURIComponent(handoffId)}`;
}

/** ?text= and ?url= (browser extension, share links): one text to check, or null. */
export function queryText(params: URLSearchParams): string | null {
  const text = params.get('text')?.trim() ?? '';
  const url = params.get('url')?.trim() ?? '';
  if (!text && !url) return null;
  if (text && url && !text.includes(url)) return `${text}\n${url}`;
  return text || url;
}
