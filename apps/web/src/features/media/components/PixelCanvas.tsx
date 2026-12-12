import { useEffect, useRef } from 'react';

/** Draws a raw RGBA buffer onto a canvas, sized to its own pixels. */
export function PixelCanvas({
  data,
  width,
  height,
  className,
  style,
}: {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx?.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
  }, [data, width, height]);
  return <canvas ref={ref} className={className} style={style} />;
}
