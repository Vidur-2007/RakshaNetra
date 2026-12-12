import { FAQ } from '@akshi/content';
import { describe, expect, it } from 'vitest';
import { createFaqSearch } from '../src/ask/faq';

describe('offline FAQ answers', () => {
  it('finds the PIN answer in English', () => {
    const ask = createFaqSearch(FAQ, 'en');
    const hit = ask('Do I need my UPI PIN to receive a refund?');
    expect(hit?.id).toBe('faq-pin-sends-money');
    expect(hit?.answer).toMatch(/only ever used to send money/);
  });

  it('answers in the person’s language', () => {
    const hit = createFaqSearch(FAQ, 'hi')('पैसे पाने के लिए UPI PIN डालना पड़ता है?');
    expect(hit?.id).toBe('faq-pin-sends-money');
    expect(hit?.answer).toMatch(/UPI PIN/);
    expect(hit?.answer).toMatch(/[\u0900-\u097f]/);
  });

  it('says nothing for questions the FAQ does not cover', () => {
    expect(createFaqSearch(FAQ, 'en')('zebra quantum lasagna')).toBeNull();
  });
});
