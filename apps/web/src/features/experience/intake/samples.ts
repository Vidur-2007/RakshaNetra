/**
 * Sample inputs for /check (Sample data). Synthetic: the digital-arrest message and QR payload are
 * taken from the case fixture, the screenshot is one of the kit's sample screenshots.
 */
import digitalArrest from '@akshi/contracts/fixtures/snow/case-digital-arrest.json';
import { loadSampleShot, SAMPLE_SHOTS } from '@/lib/sampleShots';
import { detectText, newItemId, type IntakeItem } from './detect';

export const INTAKE_SAMPLES = ['message', 'screenshot', 'case'] as const;
export type IntakeSampleId = (typeof INTAKE_SAMPLES)[number];

const inputs = digitalArrest.inputs as { kind: string; preview?: string }[];
export const SAMPLE_MESSAGE = inputs.find((i) => i.kind === 'text')?.preview ?? '';
export const SAMPLE_QR = inputs.find((i) => i.kind === 'qr')?.preview ?? '';

function textItem(text: string): IntakeItem {
  const d = detectText(text);
  return { id: newItemId(), text, sample: true, ...d };
}

async function shotItem(): Promise<IntakeItem> {
  const shot = SAMPLE_SHOTS.find((s) => s.id.includes('kyc')) ?? SAMPLE_SHOTS[0]!;
  const file = await loadSampleShot(shot);
  return { id: newItemId(), kind: 'message_shot', file, sample: true };
}

/** The items one sample chip adds. */
export async function loadIntakeSample(id: IntakeSampleId): Promise<IntakeItem[]> {
  switch (id) {
    case 'message':
      return [textItem(SAMPLE_MESSAGE)];
    case 'screenshot':
      return [await shotItem()];
    case 'case':
      return [textItem(SAMPLE_MESSAGE), textItem(SAMPLE_QR), await shotItem()];
  }
}
