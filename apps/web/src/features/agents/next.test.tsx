import { CaseFileSchema } from '@akshi/contracts';
import fixture from '@akshi/contracts/fixtures/snow/case-digital-arrest.json';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { safeLocalStorage } from '@/lib/safeStorage';
import { useAppStore } from '@/lib/store';
import { NextSteps, readLost, toMoneyLost } from './case/NextSteps';

const sample = CaseFileSchema.parse(fixture);
const order = () =>
  [...document.querySelectorAll('[data-draft]')].map((e) => e.getAttribute('data-draft'));

beforeAll(() => initI18n());
beforeEach(() => {
  useAppStore.setState({ lang: 'en' });
  safeLocalStorage.removeItem(`agents.moneyLost.${sample.id}`);
});
afterEach(() => vi.restoreAllMocks());

describe('next steps', () => {
  it('offers drafts first for an attempt, and 1930 first once money is lost', () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    render(<NextSteps c={sample} />);
    expect(order()).toEqual(['chakshu', 'family_warning', 'complaint_1930', 'bank_dispute']);

    fireEvent.click(screen.getByRole('switch', { name: 'Did money leave your account?' }));
    expect(order()[0]).toBe('call_1930');
    expect(screen.getByRole('link', { name: /Call 1930 now/ }).getAttribute('href')).toBe(
      'tel:1930',
    );
    expect(screen.getByRole('timer').textContent).toMatch(/minutes? since the money left/);
    expect(readLost(sample.id).on).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('fills drafts from the case and keeps what the person types', () => {
    render(<NextSteps c={sample} />);
    const box = document.querySelector<HTMLTextAreaElement>('[data-draft="chakshu"] textarea')!;
    for (const upi of sample.entities.upiIds) expect(box.value).toContain(upi);
    expect(box.value).toContain('Sample data');
    fireEvent.change(box, { target: { value: 'my own words' } });
    expect(box.value).toBe('my own words');
    fireEvent.click(screen.getByRole('button', { name: 'Undo my changes' }));
    expect(box.value).toContain('Suspected fraud communication');
  });

  it('reads the amount and time the person gave', () => {
    expect(toMoneyLost({ on: false, amount: '500', at: '' })).toBeNull();
    expect(toMoneyLost({ on: true, amount: '₹1,250', at: '' })).toEqual({ amount: 1250, at: null });
    expect(toMoneyLost({ on: true, amount: 'abc', at: 'nonsense' })).toEqual({
      amount: null,
      at: null,
    });
  });
});
