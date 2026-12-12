/** AI labels inside image files (feature 19). Every sample is built here; none is a real photo. */
import { zlibSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { sourceFor } from '../src/india';
import { imageFormat, readImageLabels, sampleAiPng } from '../src/office';

const ids = (d: Uint8Array) => {
  const r = readImageLabels(d);
  if (!r.ok) throw new Error(r.problem);
  return r.findings.map((f) => f.id);
};

/** A JPEG-shaped file: SOI, an APP1 XMP segment, EOI. */
function jpegWithXmp(xmp: string): Uint8Array {
  const body = new TextEncoder().encode(`http://ns.adobe.com/xap/1.0/\0${xmp}`);
  const out = new Uint8Array(4 + 2 + body.length + 2);
  out.set([0xff, 0xd8, 0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 0xff]);
  out.set(body, 6);
  out.set([0xff, 0xd9], 6 + body.length);
  return out;
}

describe('readImageLabels', () => {
  it('reads the formats and refuses other files', () => {
    expect(imageFormat(sampleAiPng())).toBe('png');
    expect(imageFormat(jpegWithXmp(''))).toBe('jpeg');
    expect(readImageLabels(new TextEncoder().encode('%PDF-1.7'))).toEqual({
      ok: false,
      problem: 'not_image',
    });
  });

  it('finds the Stable Diffusion settings text in a PNG, without quoting the prompt', () => {
    const r = readImageLabels(sampleAiPng({ prompt: true }));
    expect(r.ok && r.findings.map((f) => f.id)).toEqual(['image.ai_prompt']);
    const detail = r.ok ? r.findings[0]!.detail : '';
    expect(detail).toContain('"parameters"');
    expect(detail).not.toContain('police officer');
    expect(sourceFor('image.ai_prompt')).toContain('#png-info');
  });

  it('reads the IPTC source type in PNG XMP and in JPEG XMP', () => {
    expect(ids(sampleAiPng({ sourceType: 'trainedAlgorithmicMedia' }))).toEqual([
      'image.ai_source_type',
    ]);
    expect(ids(sampleAiPng({ sourceType: 'compositeWithTrainedAlgorithmicMedia' }))).toEqual([
      'image.ai_composite',
    ]);
    expect(
      ids(
        jpegWithXmp(
          '<x:xmpmeta><rdf:Description Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"/></x:xmpmeta>',
        ),
      ),
    ).toEqual(['image.ai_source_type']);
  });

  it('names an AI tool in the creator-tool field as a notice', () => {
    const r = readImageLabels(jpegWithXmp('<xmp:CreatorTool>Midjourney v6</xmp:CreatorTool>'));
    expect(r.ok && r.findings).toMatchObject([{ id: 'image.ai_tool', level: 'notice' }]);
    expect(ids(jpegWithXmp('<xmp:CreatorTool>Adobe Photoshop 25.0</xmp:CreatorTool>'))).toEqual([
      'image.no_ai_label',
    ]);
  });

  it('notes Content Credentials, and says a missing label proves nothing', () => {
    const r = readImageLabels(jpegWithXmp('jumb....c2pa manifest'));
    expect(r.ok && r.findings.map((f) => f.id)).toEqual([
      'image.content_credentials',
      'image.no_ai_label',
    ]);
    expect(r.ok && r.findings[1]!.detail).toMatch(/does not show that a camera took it/);
  });

  it('reads a compressed iTXt entry and survives a broken chunk list', () => {
    const png = sampleAiPng({});
    const text = new TextEncoder().encode('parameters\0\x01\x00\0\0');
    const data = zlibSync(new TextEncoder().encode('a cat, Steps: 30'));
    const body = new Uint8Array(text.length + data.length);
    body.set(text);
    body.set(data, text.length);
    const chunk = new Uint8Array(12 + body.length);
    new DataView(chunk.buffer).setUint32(0, body.length);
    chunk.set(new TextEncoder().encode('iTXt'), 4);
    chunk.set(body, 8);
    const file = new Uint8Array(png.length + chunk.length);
    file.set(png.subarray(0, 33));
    file.set(chunk, 33);
    file.set(png.subarray(33), 33 + chunk.length);
    expect(ids(file)).toContain('image.ai_prompt');
    expect(readImageLabels(png.subarray(0, 20)).ok).toBe(true);
  });
});
