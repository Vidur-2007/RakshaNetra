/** Fake social profile check: weights and bands. */
import { describe, expect, it } from 'vitest';
import { PROFILE_SIGN_IDS, profileRisk } from '../src/profile';

describe('profileRisk', () => {
  it('nothing ticked is the lowest band', () => {
    expect(profileRisk([])).toEqual({ score: 0, band: 'none', signs: [] });
  });

  it('a stranger who writes first alone stays low', () => {
    expect(profileRisk(['dm_first']).band).toBe('none');
  });

  it('a copied friend asking for money is in the highest band', () => {
    const r = profileRisk(['dm_first', 'duplicate', 'asks_money']);
    expect(r.band).toBe('many');
    expect(r.signs).toEqual(['asks_money', 'duplicate', 'dm_first']);
  });

  it('an unverified "official" account with an odd username is in the middle band', () => {
    expect(profileRisk(['unverified_official', 'handle_odd']).band).toBe('some');
  });

  it('caps at 100 and ignores repeats', () => {
    expect(profileRisk([...PROFILE_SIGN_IDS, ...PROFILE_SIGN_IDS]).score).toBe(100);
  });
});
