/** SEBI registration numbers (feature 18). Every message and number below is made up. */
import { describe, expect, it } from 'vitest';
import { claimsSebi, sebiFindings, sebiNumbers, sourceFor } from '../src/india';

const r = (text: string) => ({ text, category: null, signals: [] });

describe('sebiNumbers', () => {
  it('reads each prefix as its registration type', () => {
    expect(
      sebiNumbers('Regn INA000012345, RA ina 000067890 and broker INZ-000011111, PMS INP000022222'),
    ).toEqual([
      { number: 'INA000012345', kind: 'adviser' },
      { number: 'INA000067890', kind: 'adviser' },
      { number: 'INZ000011111', kind: 'broker' },
      { number: 'INP000022222', kind: 'portfolio' },
    ]);
    expect(sebiNumbers('INH000033333')).toEqual([{ number: 'INH000033333', kind: 'analyst' }]);
  });

  it('ignores other codes and wrong lengths', () => {
    expect(sebiNumbers('IFSC SBIN0001234, INR 500000000, INA12345, XINA000012345')).toEqual([]);
  });
});

describe('claimsSebi', () => {
  it.each([
    'We are SEBI registered experts',
    'SEBI-approved stock tips',
    'registered with SEBI since 2015',
    'सेबी पंजीकृत सलाहकार',
  ])('reads a claim in %s', (text) => expect(claimsSebi(text)).toBe(true));

  it('not when it says it is not registered', () => {
    expect(claimsSebi('We are not SEBI registered, this is education only')).toBe(false);
  });
});

describe('sebiFindings', () => {
  it('warns on a claim with no number in an investment pitch', () => {
    const f = sebiFindings(r('SEBI registered advisor! Join for guaranteed returns on stocks'));
    expect(f).toMatchObject([{ id: 'india.sebi_claim_no_number', level: 'warning' }]);
    expect(sourceFor('india.sebi_claim_no_number')).toMatch(/^https:\/\/www\.sebi\.gov\.in\//);
  });

  it('a quoted number is a notice that says the format is not proof', () => {
    const [f] = sebiFindings(r('SEBI registered Research Analyst INH000033333. Daily stock tips.'));
    expect(f).toMatchObject({ id: 'india.sebi_number', level: 'notice' });
    expect(f?.detail).toContain('INH000033333 (the format for a Research Analyst)');
    expect(f?.detail).toContain('not proof');
  });

  it('stays quiet without a claim or a number', () => {
    expect(sebiFindings(r('Your parcel is waiting'))).toEqual([]);
  });
});
