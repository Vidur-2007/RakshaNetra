// Contract test (docs/SPEC_A_AGENTS.md §2.3). Laptop C keeps it passing with the real code.
import {
  MediaReportSchema,
  MediaSignalSchema,
  VoiceReportSchema,
  sha256Hex,
} from '@akshi/contracts';
import { describe, expect, it } from 'vitest';
import {
  MEDIA_IMPLEMENTATION,
  analyzeImage,
  analyzeVideo,
  analyzeVoice,
  elaHotspots,
  quickImageSignals,
} from '../src/index';

// deliberately not decodable: every function must still resolve with a valid report
const file = (name: string, type: string) => new File([`sample bytes of ${name}`], name, { type });

describe('@akshi/media contract', () => {
  it('declares which implementation this is', () => {
    expect(['stub', 'real']).toContain(MEDIA_IMPLEMENTATION);
  });

  it('analyzeImage returns a valid image report with the evidence hash', async () => {
    const f = file('photo.jpg', 'image/jpeg');
    const r = MediaReportSchema.parse(await analyzeImage(f));
    expect(r.kind).toBe('image');
    expect(r.evidence).toMatchObject({
      kind: 'image',
      label: 'photo.jpg',
      mime: 'image/jpeg',
      sizeBytes: f.size,
      sha256: await sha256Hex(f),
    });
    expect(r.available).toBe(false);
    expect(r.level).toBe('not_checked');
  });

  it('analyzeVideo returns a valid video report', async () => {
    const r = MediaReportSchema.parse(await analyzeVideo(file('clip.mp4', 'video/mp4')));
    expect(r.kind).toBe('video');
    expect(r.evidence.kind).toBe('video');
  });

  it('analyzeVoice returns a valid voice report', async () => {
    const f = file('note.ogg', 'audio/ogg');
    const r = VoiceReportSchema.parse(await analyzeVoice(f, { lang: 'en' }));
    expect(r.evidence.kind).toBe('audio');
    expect(r.evidence.sha256).toBe(await sha256Hex(f));
  });

  it('quickImageSignals returns valid signals', async () => {
    const signals = await quickImageSignals(file('photo.jpg', 'image/jpeg'));
    for (const s of signals) MediaSignalSchema.parse(s);
    expect(Array.isArray(signals)).toBe(true);
  });

  it('elaHotspots returns boxes', async () => {
    const boxes = await elaHotspots(file('photo.jpg', 'image/jpeg'));
    for (const b of boxes) {
      for (const n of [b.x, b.y, b.w, b.h]) expect(Number.isFinite(n)).toBe(true);
    }
    expect(Array.isArray(boxes)).toBe(true);
  });
});
