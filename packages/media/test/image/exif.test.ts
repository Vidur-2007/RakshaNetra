import { describe, expect, it } from 'vitest';
import { buildExifSignals, type ExifContext } from '../../src/image/exif';

const ctx = (overrides: Partial<ExifContext> = {}): ExifContext => ({
  format: 'jpeg',
  gpsPresent: false,
  originalWidth: 4032,
  originalHeight: 3024,
  ...overrides,
});

function ids(result: ReturnType<typeof buildExifSignals>) {
  return result.signals.map((s) => s.id);
}

describe('buildExifSignals', () => {
  it('flags no metadata at all', () => {
    const result = buildExifSignals(undefined, ctx());
    expect(ids(result)).toEqual(['METADATA_STRIPPED']);
    expect(result.exif.GPSPresent).toBe('no');
  });

  it('flags a jpeg with no camera make or model, but tags present', () => {
    const result = buildExifSignals({ ImageWidth: 4032, ImageHeight: 3024 }, ctx());
    expect(ids(result)).toContain('NO_CAMERA_METADATA');
    expect(ids(result)).not.toContain('METADATA_STRIPPED');
  });

  it('does not flag NO_CAMERA_METADATA when Make and Model are present', () => {
    const result = buildExifSignals({ Make: 'Google', Model: 'Pixel 8' }, ctx());
    expect(ids(result)).not.toContain('NO_CAMERA_METADATA');
    expect(result.exif.Make).toBe('Google');
    expect(result.exif.Model).toBe('Pixel 8');
  });

  it('flags editing or generator software by name', () => {
    for (const software of ['Adobe Photoshop 25.0', 'GIMP 2.10', 'Midjourney v6', 'Stable Diffusion XL']) {
      const result = buildExifSignals({ Make: 'x', Model: 'y', Software: software }, ctx());
      expect(ids(result)).toContain('EDITING_SOFTWARE_TAG');
    }
  });

  it('does not flag ordinary camera firmware as editing software', () => {
    const result = buildExifSignals({ Make: 'Apple', Model: 'iPhone 15', Software: '17.4.1' }, ctx());
    expect(ids(result)).not.toContain('EDITING_SOFTWARE_TAG');
  });

  it('flags a modify date well after the original date', () => {
    const result = buildExifSignals(
      {
        Make: 'Apple',
        Model: 'iPhone 15',
        DateTimeOriginal: new Date('2026-01-01T00:00:00Z'),
        ModifyDate: new Date('2026-01-01T00:05:00Z'),
      },
      ctx(),
    );
    expect(ids(result)).toContain('METADATA_DATES_MISMATCH');
  });

  it('does not flag dates within 60 seconds of each other', () => {
    const result = buildExifSignals(
      {
        Make: 'Apple',
        Model: 'iPhone 15',
        DateTimeOriginal: new Date('2026-01-01T00:00:00Z'),
        ModifyDate: new Date('2026-01-01T00:00:30Z'),
      },
      ctx(),
    );
    expect(ids(result)).not.toContain('METADATA_DATES_MISMATCH');
  });

  it('flags a png as screenshot-likely', () => {
    const result = buildExifSignals({}, ctx({ format: 'png' }));
    expect(ids(result)).toContain('SCREENSHOT_LIKELY');
  });

  it('flags a jpeg at a common phone resolution with no camera tags as screenshot-likely', () => {
    const result = buildExifSignals({}, ctx({ format: 'jpeg', originalWidth: 1080, originalHeight: 1920 }));
    expect(ids(result)).toContain('SCREENSHOT_LIKELY');
  });

  it('does not flag a camera-tagged jpeg at a phone resolution as screenshot-likely', () => {
    const result = buildExifSignals(
      { Make: 'Apple', Model: 'iPhone 15' },
      ctx({ format: 'jpeg', originalWidth: 1080, originalHeight: 1920 }),
    );
    expect(ids(result)).not.toContain('SCREENSHOT_LIKELY');
  });

  it('never stores GPS coordinates, only presence', () => {
    const result = buildExifSignals({ Make: 'x', Model: 'y' }, ctx({ gpsPresent: true }));
    expect(result.exif.GPSPresent).toBe('yes');
    for (const key of Object.keys(result.exif)) {
      expect(key.toLowerCase()).not.toContain('latitude');
      expect(key.toLowerCase()).not.toContain('longitude');
    }
  });

  it('keeps the exif record at or under the 30-key contract limit', () => {
    const result = buildExifSignals(
      {
        Make: 'Apple',
        Model: 'iPhone 15',
        LensModel: 'Main',
        Software: '17.4.1',
        ImageWidth: 4032,
        ImageHeight: 3024,
        Orientation: 1,
        ColorSpace: 1,
      },
      ctx(),
    );
    expect(Object.keys(result.exif).length).toBeLessThanOrEqual(30);
  });
});
