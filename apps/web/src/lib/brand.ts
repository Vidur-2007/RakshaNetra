import { BRAND } from '@akshi/contracts/brand';

/** Lower-case product name for downloaded file names ("rakshanetra-warning-….png"). */
export const FILE_PREFIX = BRAND.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/**
 * The name split where its second word starts ("Raksha" + "Netra"), for display type that sets
 * the second half in italic. A name without an inner capital comes back whole, with an empty tail.
 */
export function brandParts(name: string = BRAND.name): [head: string, tail: string] {
  const m = /^(.+?)(\p{Lu}.*)$/u.exec(name);
  return m ? [m[1]!, m[2]!] : [name, ''];
}
