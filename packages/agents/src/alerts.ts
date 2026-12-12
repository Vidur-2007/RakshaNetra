/**
 * Official alerts: the answer of GET /api/alerts (RBI and SEBI press releases about fraud and
 * cautions), validated here because it crosses the network, and the official channels to check
 * when the feed is out of reach. Titles are the regulators' own words, shown as plain text.
 */
import { z } from 'zod';

const REGULATOR_HOSTS: Readonly<Record<'rbi' | 'sebi', readonly string[]>> = {
  rbi: ['www.rbi.org.in', 'rbi.org.in'],
  sebi: ['www.sebi.gov.in', 'sebi.gov.in'],
};

export const OfficialAlertSchema = z
  .object({
    source: z.enum(['rbi', 'sebi']),
    title: z.string().min(1).max(300),
    url: z.url({ protocol: /^https$/ }),
    date: z.iso.datetime().nullable(),
  })
  .refine((a) => REGULATOR_HOSTS[a.source].includes(new URL(a.url).hostname), {
    message: "link is not on the regulator's site",
  });
export type OfficialAlertItem = z.infer<typeof OfficialAlertSchema>;

export const AlertFeedSchema = z.object({
  items: z.array(OfficialAlertSchema).max(50),
  failed: z.array(z.enum(['rbi', 'sebi'])),
  fetchedAt: z.iso.datetime(),
});
export type AlertFeedAnswer = z.infer<typeof AlertFeedSchema>;

/** The answer, or null when it does not have the expected shape. */
export function parseAlertFeed(raw: unknown): AlertFeedAnswer | null {
  const r = AlertFeedSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export type ChannelId = 'cybercrime' | 'cert_in' | 'rbi' | 'sebi' | 'pib' | 'i4c';

/** Where official warnings are published. Opened on 12 Dec 2026. */
export const OFFICIAL_CHANNELS: readonly { id: ChannelId; url: string }[] = [
  { id: 'cybercrime', url: 'https://cybercrime.gov.in/' },
  { id: 'cert_in', url: 'https://www.cert-in.org.in/' },
  { id: 'rbi', url: 'https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx' },
  { id: 'sebi', url: 'https://www.sebi.gov.in/' },
  { id: 'pib', url: 'https://factcheck.pib.gov.in/' },
  { id: 'i4c', url: 'https://i4c.mha.gov.in/' },
];
