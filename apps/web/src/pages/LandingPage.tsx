import '@/styles/home.css';
import { useEffect, useState } from 'react';
import { CosmicIntro, shouldPlayCosmic } from '@/components/home/CosmicIntro';
import { ScamDeck } from '@/components/home/ScamDeck';
import { LandingHero } from '@/features/experience/landing/LandingHero';
import {
  AgentsSection,
  InputsSection,
  NetworkPreview,
  RehearsalTeaser,
  SosStrip,
  TruthSection,
} from '@/features/experience/landing/sections';
import { usePageTitle } from '@/hooks/usePageTitle';

/**
 * Landing as a scroll story (SPEC_B_EXPERIENCE.md §4): hero with the 3D shield, then what you can
 * check, a sample case, rehearsal, the network, the kit's scam deck, privacy and truth, and SOS.
 * The kit's particle intro still opens the page once per browser session.
 */
export default function LandingPage() {
  usePageTitle('');
  const [cosmic, setCosmic] = useState(() => shouldPlayCosmic());
  useEffect(() => {
    if (!cosmic) return;
    const root = document.documentElement;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = '';
    };
  }, [cosmic]);

  return (
    <div className="landing">
      {cosmic && <CosmicIntro onDone={() => setCosmic(false)} />}
      <LandingHero />
      <InputsSection />
      <AgentsSection />
      <RehearsalTeaser />
      <NetworkPreview />
      <ScamDeck id="landing-deck" />
      <TruthSection />
      <SosStrip />
    </div>
  );
}
