import { useEffect, useRef, useState } from 'react';

export interface DropContents {
  files: File[];
  text: string;
}

/** Files and text from a drop or paste (all files, not only the first). */
export function readTransfer(dt: Pick<DataTransfer, 'files' | 'getData'>): DropContents {
  const files = Array.from(dt.files ?? []);
  const text = files.length ? '' : dt.getData('text/plain') || dt.getData('text') || '';
  return { files, text };
}

/**
 * Dragging anything onto the page makes the intake the drop target: `active` drives the visible
 * glow, a drop anywhere on the page is caught (so a near miss never opens the file in the tab).
 */
export function useWindowDrop(onDrop: (c: DropContents) => void): boolean {
  const [active, setActive] = useState(false);
  const depth = useRef(0);
  const handler = useRef(onDrop);
  handler.current = onDrop;

  useEffect(() => {
    const carries = (e: DragEvent) =>
      !!e.dataTransfer && [...e.dataTransfer.types].some((t) => t === 'Files' || t.startsWith('text'));
    const enter = (e: DragEvent) => {
      if (!carries(e)) return;
      e.preventDefault();
      depth.current += 1;
      setActive(true);
    };
    const over = (e: DragEvent) => {
      if (!carries(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    };
    const leave = () => {
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setActive(false);
    };
    const drop = (e: DragEvent) => {
      if (!e.dataTransfer) return;
      e.preventDefault();
      depth.current = 0;
      setActive(false);
      const c = readTransfer(e.dataTransfer);
      if (c.files.length || c.text) handler.current(c);
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, []);

  return active;
}
