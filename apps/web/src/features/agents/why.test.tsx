import { CaseFileSchema } from '@akshi/contracts';
import fixture from '@akshi/contracts/fixtures/snow/case-digital-arrest.json';
import { render, screen, within } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store';
import { WhyScore } from './case/WhyScore';

const sample = CaseFileSchema.parse(fixture);

beforeAll(() => initI18n());
beforeEach(() => useAppStore.setState({ lang: 'en' }));

describe('why this score', () => {
  it('ends on the case score, with the 40 and 70 lines', () => {
    render(<WhyScore c={sample} />);
    const box = screen.getByTestId('why-score');
    expect(within(box).getByText('Suspicious from 40')).toBeTruthy();
    expect(within(box).getByText('Scam from 70')).toBeTruthy();
    const final = within(box).getByText('Case score').closest('li')!;
    expect(final.textContent).toContain(String(sample.riskScore));
    expect(within(box).getByText('Agents agree')).toBeTruthy();
    expect(within(box).getByText('Photo or video alone')).toBeTruthy();
  });

  it('explains a media-only case stopping at 69', () => {
    const c = {
      ...sample,
      steps: sample.steps.map((s) =>
        s.agent === 'media'
          ? { ...s, riskScore: 95 }
          : ['message', 'link', 'voice', 'payment', 'intel'].includes(s.agent)
            ? { ...s, riskScore: 0 }
            : s,
      ),
    };
    render(<WhyScore c={c} />);
    const cap = screen.getByText('Photo or video alone').closest('li')!;
    expect(cap.textContent).toContain('-26');
    expect(screen.getByText('Case score').closest('li')!.textContent).toContain('69');
  });
});
