import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { takeHandoff } from '@/features/handoff';

/** Takes a handoff's files exactly once, even under StrictMode's double effect run (SPEC §7.4). */
export function useHandoffFile(): File | null {
  const [params] = useSearchParams();
  const taken = useRef(false);
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    if (taken.current) return;
    taken.current = true;
    const h = takeHandoff(params.get('h'));
    const f = h?.files?.[0];
    if (f) setFile(f);
  }, [params]);
  return file;
}
