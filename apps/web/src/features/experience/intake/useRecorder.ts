import { useCallback, useEffect, useRef, useState } from 'react';

/** Voice notes stop on their own at 90 seconds (SPEC_B_EXPERIENCE.md §3). */
export const MAX_RECORD_SEC = 90;

export type RecorderState = 'idle' | 'recording' | 'denied' | 'unsupported' | 'error';

/** First type this browser records; Chrome and Edge give webm/opus, Safari mp4. */
export function pickMimeType(isSupported: (t: string) => boolean): string | undefined {
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) =>
    isSupported(t),
  );
}

export function recordingName(mime: string, at: Date): string {
  const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
  const stamp = at.toISOString().slice(0, 19).replace(/[:T]/g, '-');
  return `voice-note-${stamp}.${ext}`;
}

export function recorderSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.MediaRecorder !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia
  );
}

/** mm:ss for the timer. */
export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Records one voice note with MediaRecorder. `onDone` gets the file when the user stops or the
 * 90-second cap is reached. The microphone is released as soon as recording ends.
 */
export function useRecorder(onDone: (file: File) => void) {
  const [state, setState] = useState<RecorderState>(() => (recorderSupported() ? 'idle' : 'unsupported'));
  const [elapsed, setElapsed] = useState(0);
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<number | null>(null);
  const done = useRef(onDone);
  done.current = onDone;

  const release = useCallback(() => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);

  const stop = useCallback(() => {
    if (rec.current && rec.current.state !== 'inactive') rec.current.stop();
  }, []);

  const start = useCallback(async () => {
    if (!recorderSupported()) {
      setState('unsupported');
      return;
    }
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = media;
      const mime = pickMimeType((t) => MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(media, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
      r.onstop = () => {
        release();
        setState('idle');
        const type = r.mimeType || mime || 'audio/webm';
        if (chunks.length) done.current(new File(chunks, recordingName(type, new Date()), { type }));
      };
      rec.current = r;
      r.start(1000);
      const t0 = Date.now();
      setElapsed(0);
      setState('recording');
      timer.current = window.setInterval(() => {
        const sec = (Date.now() - t0) / 1000;
        setElapsed(Math.min(sec, MAX_RECORD_SEC));
        if (sec >= MAX_RECORD_SEC) stop();
      }, 250);
    } catch (err) {
      release();
      const name = (err as { name?: string } | null)?.name;
      setState(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'error');
    }
  }, [release, stop]);

  // leaving the page mid-recording drops it and frees the microphone
  useEffect(
    () => () => {
      if (rec.current && rec.current.state !== 'inactive') {
        rec.current.onstop = null;
        rec.current.stop();
      }
      release();
    },
    [release],
  );

  return { state, elapsed, start, stop, remaining: MAX_RECORD_SEC - elapsed };
}
