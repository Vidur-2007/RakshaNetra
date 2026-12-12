/**
 * Fake social profile check: the person answers questions about a profile (nothing is fetched),
 * and each "yes" is a warning sign with a weight. Warning signs, not proof: a real person can tick
 * some of them, and a careful fake can tick none.
 */
export type ProfileSign =
  | 'asks_money'
  | 'moves_chat'
  | 'offer'
  | 'duplicate'
  | 'unverified_official'
  | 'handle_odd'
  | 'new_account'
  | 'few_posts'
  | 'photo_reused'
  | 'dm_first';

/** Weight of each sign; heavier signs first (the order the page asks in). */
export const PROFILE_SIGNS: Readonly<Record<ProfileSign, number>> = {
  asks_money: 45,
  moves_chat: 20,
  offer: 25,
  duplicate: 35,
  unverified_official: 30,
  handle_odd: 20,
  new_account: 15,
  few_posts: 10,
  photo_reused: 30,
  dm_first: 10,
};

export const PROFILE_SIGN_IDS = Object.keys(PROFILE_SIGNS) as ProfileSign[];

export type ProfileBand = 'none' | 'some' | 'many';

export interface ProfileResult {
  /** 0 to 100 */
  score: number;
  band: ProfileBand;
  /** the signs ticked, heaviest first */
  signs: ProfileSign[];
}

/** Same lines as the rest of the app: 40 suspicious, 70 scam-like. */
export function profileRisk(ticked: Iterable<ProfileSign>): ProfileResult {
  const signs = [...new Set(ticked)]
    .filter((s) => s in PROFILE_SIGNS)
    .sort((a, b) => PROFILE_SIGNS[b] - PROFILE_SIGNS[a]);
  const score = Math.min(
    100,
    signs.reduce((sum, s) => sum + PROFILE_SIGNS[s], 0),
  );
  return { score, band: score >= 70 ? 'many' : score >= 40 ? 'some' : 'none', signs };
}
