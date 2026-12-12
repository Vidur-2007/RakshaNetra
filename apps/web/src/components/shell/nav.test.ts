import { Circle } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import {
  ALL_DESTINATIONS,
  isLearnPath,
  isModulesPath,
  LEARN,
  matchesPath,
  MODULES,
  navLabelKey,
  orderPrimary,
  PRIMARY,
} from './nav';

describe('main navigation (SPEC_B_EXPERIENCE.md §2.4)', () => {
  it('lists Check, Cases, Media Lab, Voice, Rehearsal, Network in that order', () => {
    expect(PRIMARY.map((n) => n.to)).toEqual([
      '/check',
      '/case',
      '/media',
      '/voice',
      '/rehearsal',
      '/graph',
    ]);
  });

  it('uses the short labels in tight places and the full name elsewhere', () => {
    const check = PRIMARY[0]!;
    expect(navLabelKey(check, true)).toBe('navShort.check');
    expect(navLabelKey(check)).toBe('nav.check');
  });

  it('keeps unknown primary items after the known ones, in registry order', () => {
    const item = (key: string) => ({ to: `/${key}`, key, icon: Circle });
    const out = orderPrimary([item('zeta'), item('graph'), item('alpha'), item('check')]);
    expect(out.map((n) => n.key)).toEqual(['check', 'graph', 'zeta', 'alpha']);
    expect(out.find((n) => n.key === 'zeta')?.shortKey).toBeUndefined();
  });

  it('Modules menu has the kit modules and the registry modules', () => {
    const to = MODULES.map((n) => n.to);
    for (const path of ['/scan', '/modules/collect', '/modules/qr-link', '/payment', '/modules/email-auth', '/modules/apk']) {
      expect(to).toContain(path);
    }
  });

  it('Learn menu has the Dojo, Ask, the taxonomy, Proof and the guardian', () => {
    const to = LEARN.map((n) => n.to);
    expect(to).toEqual(expect.arrayContaining(['/learn/dojo', '/learn/ask', '/network', '/proof', '/guardian']));
  });

  it('every destination is listed once', () => {
    const to = ALL_DESTINATIONS.map((n) => n.to);
    expect(new Set(to).size).toBe(to.length);
  });

  it('highlights the right menu', () => {
    expect(isModulesPath('/modules/qr-link')).toBe(true);
    expect(isModulesPath('/payment/abc')).toBe(true);
    expect(isModulesPath('/check')).toBe(false);
    expect(isLearnPath('/learn/dojo/3')).toBe(true);
    expect(isLearnPath('/network')).toBe(true);
    expect(isLearnPath('/guardian')).toBe(true);
    expect(isLearnPath('/graph')).toBe(false);
  });

  it('matches a page and its sub-pages, never a longer sibling', () => {
    expect(matchesPath('/case', '/case')).toBe(true);
    expect(matchesPath('/case/123', '/case')).toBe(true);
    expect(matchesPath('/cases', '/case')).toBe(false);
  });
});
