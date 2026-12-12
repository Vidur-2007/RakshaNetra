import { describe, expect, it } from 'vitest';
import {
  ELA_BLOCK_SIZE,
  blockStats,
  diffHeatmap,
  elaSignal,
  hotspotClusters,
} from '../../src/image/ela';

function solidRgba(width: number, height: number, value: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    out[i * 4] = value;
    out[i * 4 + 1] = value;
    out[i * 4 + 2] = value;
    out[i * 4 + 3] = 255;
  }
  return out;
}

/** 10x10 blocks of 16px (160x160). A 2x2 cluster of blocks differs sharply from a flat background. */
function buildEditedRegionFixture() {
  const size = 160; // 10 blocks of 16px
  const original = solidRgba(size, size, 10);
  const recompressed = solidRgba(size, size, 10);
  const affectedBlocks: [number, number][] = [
    [3, 3],
    [3, 4],
    [4, 3],
    [4, 4],
  ];
  for (const [bx, by] of affectedBlocks) {
    for (let y = by * ELA_BLOCK_SIZE; y < (by + 1) * ELA_BLOCK_SIZE; y++) {
      for (let x = bx * ELA_BLOCK_SIZE; x < (bx + 1) * ELA_BLOCK_SIZE; x++) {
        const p = (y * size + x) * 4;
        recompressed[p] = 250;
        recompressed[p + 1] = 250;
        recompressed[p + 2] = 250;
      }
    }
  }
  return { original, recompressed, size };
}

describe('diffHeatmap', () => {
  it('is zero where the pixels are identical', () => {
    const a = solidRgba(4, 4, 10);
    const b = solidRgba(4, 4, 10);
    const heatmap = diffHeatmap(a, b, 4, 4);
    expect(Array.from(heatmap.slice(0, 12))).toEqual([0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255]);
  });

  it('scales the difference by ELA_SCALE and clamps to 255', () => {
    const a = solidRgba(1, 1, 10);
    const b = solidRgba(1, 1, 30); // diff 20 x 15 = 300, clamps to 255
    const heatmap = diffHeatmap(a, b, 1, 1);
    expect(heatmap[0]).toBe(255);
    expect(heatmap[3]).toBe(255); // alpha always opaque
  });
});

describe('blockStats', () => {
  it('flags only the blocks that actually differ as hotspots', () => {
    const { original, recompressed, size } = buildEditedRegionFixture();
    const blocks = blockStats(original, recompressed, size, size);
    const hotspotKeys = new Set(blocks.filter((b) => b.hotspot).map((b) => `${b.bx},${b.by}`));
    expect(hotspotKeys).toEqual(new Set(['3,3', '3,4', '4,3', '4,4']));
  });

  it('flags nothing when the image did not change at all', () => {
    const flat = solidRgba(64, 64, 100);
    const blocks = blockStats(flat, flat, 64, 64);
    expect(blocks.every((b) => !b.hotspot)).toBe(true);
    expect(blocks.every((b) => b.z === 0)).toBe(true);
  });
});

describe('hotspotClusters', () => {
  it('groups adjacent hotspot blocks into one box and reports coverage', () => {
    const { original, recompressed, size } = buildEditedRegionFixture();
    const blocks = blockStats(original, recompressed, size, size);
    const nb = size / ELA_BLOCK_SIZE;
    const { boxes, coverage } = hotspotClusters(blocks, nb, nb);
    expect(boxes).toHaveLength(1);
    expect(boxes[0]).toEqual({ x: 3 * ELA_BLOCK_SIZE, y: 3 * ELA_BLOCK_SIZE, w: 2 * ELA_BLOCK_SIZE, h: 2 * ELA_BLOCK_SIZE });
    expect(coverage).toBeCloseTo(4 / (nb * nb), 5);
  });

  it('drops a lone hotspot block below the minimum cluster size', () => {
    const size = 160;
    const original = solidRgba(size, size, 10);
    const recompressed = solidRgba(size, size, 10);
    for (let y = 0; y < ELA_BLOCK_SIZE; y++) {
      for (let x = 0; x < ELA_BLOCK_SIZE; x++) {
        const p = (y * size + x) * 4;
        recompressed[p] = 250;
        recompressed[p + 1] = 250;
        recompressed[p + 2] = 250;
      }
    }
    const blocks = blockStats(original, recompressed, size, size);
    const nb = size / ELA_BLOCK_SIZE;
    const { boxes } = hotspotClusters(blocks, nb, nb);
    expect(boxes).toHaveLength(0);
  });
});

describe('elaSignal', () => {
  it('fires when coverage clears the floor and a cluster qualifies', () => {
    expect(elaSignal(0.04, true)?.id).toBe('ELA_HOTSPOTS');
  });

  it('stays silent below the coverage floor', () => {
    expect(elaSignal(0.001, true)).toBeNull();
  });

  it('stays silent with no qualifying cluster, even with enough raw coverage', () => {
    expect(elaSignal(0.04, false)).toBeNull();
  });
});
