/**
 * Look-alike domain hunter, client side. The names come from the engine (the API uses the same
 * generator); this file adds the schema the page checks the API's answer against.
 */
import { LOOKALIKE_KINDS } from '@akshi/engine';
import { z } from 'zod';

export { LOOKALIKE_KINDS, lookalikeDomains, MAX_LOOKALIKES, splitDomain } from '@akshi/engine';
export type { Lookalike, LookalikeKind } from '@akshi/engine';

/** Mirrors api/_lib/a/lookalikes.ts (the API cannot import this package). */
export const LookalikesResponseSchema = z.object({
  domain: z.string(),
  checkedAt: z.string(),
  total: z.number().int().nonnegative(),
  checked: z.number().int().nonnegative(),
  partial: z.boolean(),
  lookalikes: z.array(
    z.object({
      domain: z.string(),
      display: z.string(),
      kind: z.enum(LOOKALIKE_KINDS),
      resolves: z.boolean().nullable(),
      ageDays: z.number().int().nonnegative().optional(),
      registered: z.string().optional(),
    }),
  ),
});
export type LookalikesResponse = z.infer<typeof LookalikesResponseSchema>;
export type LookalikeResult = LookalikesResponse['lookalikes'][number];

/** Live first, youngest first; then unknown; names that do not exist last. */
export function sortLookalikes(list: readonly LookalikeResult[]): LookalikeResult[] {
  const rank = (r: LookalikeResult) => (r.resolves === true ? 0 : r.resolves === null ? 1 : 2);
  return [...list].sort(
    (a, b) => rank(a) - rank(b) || (a.ageDays ?? Infinity) - (b.ageDays ?? Infinity),
  );
}
