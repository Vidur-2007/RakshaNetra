import type { ManifestStore } from '@contentauth/c2pa-types';
import { describe, expect, it } from 'vitest';
import { interpretManifestStore } from '../../src/image/c2pa';

describe('interpretManifestStore', () => {
  it('reports not present for null or empty input', () => {
    expect(interpretManifestStore(null)).toEqual({
      c2pa: { present: false, valid: null, generator: null, aiDeclared: false },
      signals: [],
    });
    expect(interpretManifestStore({} as ManifestStore)).toEqual({
      c2pa: { present: false, valid: null, generator: null, aiDeclared: false },
      signals: [],
    });
  });

  it('reports a present, valid, camera-captured manifest with no AI declaration', () => {
    const store: ManifestStore = {
      active_manifest: 'm1',
      manifests: {
        m1: {
          claim_generator: 'TrueCamera/1.0',
          assertions: [
            {
              label: 'c2pa.actions',
              data: {
                actions: [{ action: 'c2pa.created', digitalSourceType: 'http://cv.iptc.org/newscodes/digitalsourcetype/digitalCapture' }],
              },
            },
          ],
        },
      },
      validation_status: [],
    };
    const result = interpretManifestStore(store);
    expect(result.c2pa).toEqual({ present: true, valid: true, generator: 'TrueCamera/1.0', aiDeclared: false });
    expect(result.signals.map((s) => s.id)).toEqual(['C2PA_PRESENT']);
  });

  it('declares AI generation from a trainedAlgorithmicMedia action', () => {
    const store: ManifestStore = {
      active_manifest: 'm1',
      manifests: {
        m1: {
          claim_generator: 'SomeGenerator/2.0',
          assertions: [
            {
              label: 'c2pa.actions.v2',
              data: {
                actions: [
                  {
                    action: 'c2pa.created',
                    digitalSourceType:
                      'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia',
                  },
                ],
              },
            },
          ],
        },
      },
      validation_status: [],
    };
    const result = interpretManifestStore(store);
    expect(result.c2pa.aiDeclared).toBe(true);
    expect(result.signals.map((s) => s.id)).toEqual(['C2PA_PRESENT', 'C2PA_AI_DECLARED']);
  });

  it('flags an invalid manifest from a failing validation_status entry', () => {
    const store: ManifestStore = {
      active_manifest: 'm1',
      manifests: { m1: { claim_generator: 'x' } },
      validation_status: [{ code: 'assertion.hashedURI.mismatch', success: false }],
    };
    const result = interpretManifestStore(store);
    expect(result.c2pa.valid).toBe(false);
    expect(result.signals.map((s) => s.id)).toContain('C2PA_INVALID');
  });

  it('prefers the explicit validation_state over validation_status when both are present', () => {
    const store: ManifestStore = {
      active_manifest: 'm1',
      manifests: { m1: { claim_generator: 'x' } },
      validation_status: [{ code: 'something', success: false }],
      validation_state: 'Valid',
    };
    const result = interpretManifestStore(store);
    expect(result.c2pa.valid).toBe(true);
  });

  it('leaves valid as null when no validation information is present at all', () => {
    const store: ManifestStore = {
      active_manifest: 'm1',
      manifests: { m1: { claim_generator: 'x' } },
    };
    const result = interpretManifestStore(store);
    expect(result.c2pa.valid).toBeNull();
  });
});
