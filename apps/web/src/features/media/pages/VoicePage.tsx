import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Ear, Mic, Square, Upload } from 'lucide-react';
import { analyzeVoice, voiceSpectrogram, type Spectrogram } from '@akshi/media';
import type { VoiceReport } from '@akshi/contracts';
import ListenSheet from '@/components/scan/ListenSheet';
import { Button } from '@/components/ui/button';
import { createHandoff } from '@/features/handoff';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useAppStore } from '@/lib/store';
import { SampleChips } from '../components/SampleChips';
import { VoiceResult } from '../components/VoiceResult';
import { hasSafeWord, saveMediaEvidenceBlob, saveVoiceReport } from '../lib/store';
import { useHandoffFile } from '../lib/useHandoffFile';

const MAX_RECORD_SECONDS = 90;

interface Result {
  report: VoiceReport;
  spectrogram: Spectrogram | null;
}

export default function VoicePage() {
  const { t } = useTranslation('media');
  const navigate = useNavigate();
  const lang = useAppStore((s) => s.lang);
  usePageTitle(t('voice.title'));
  const handoffFile = useHandoffFile();

  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [fileForActions, setFileForActions] = useState<Blob | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualText, setManualText] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [listenOpen, setListenOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [safeWordSet, setSafeWordSet] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    void hasSafeWord()
      .then(setSafeWordSet)
      .catch(() => setSafeWordSet(false));
  }, [result]);

  async function run(file: Blob, transcript?: string) {
    setBusy(true);
    setError(null);
    setSaved(false);
    setFileForActions(file);
    try {
      const [report, spectrogram] = await Promise.all([
        analyzeVoice(file, { lang, transcript }),
        voiceSpectrogram(file),
      ]);
      setResult({ report, spectrogram });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (handoffFile) void run(handoffFile);
  }, [handoffFile]);

  function onPick(file: File | undefined) {
    if (file) void run(file);
  }

  function startRecording() {
    setError(null);
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        streamRef.current = stream;
        chunksRef.current = [];
        const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
        const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          stream.getTracks().forEach((track) => track.stop());
          if (timerRef.current != null) window.clearInterval(timerRef.current);
          setRecording(false);
          const blob = new Blob(chunksRef.current, { type: mimeType || 'audio/webm' });
          void run(blob);
        };
        recorderRef.current = recorder;
        recorder.start();
        setRecording(true);
        setRecordSeconds(0);
        timerRef.current = window.setInterval(() => {
          setRecordSeconds((s) => {
            if (s + 1 >= MAX_RECORD_SECONDS) recorder.stop();
            return s + 1;
          });
        }, 1000);
      })
      .catch(() => setError(t('voice.micError')));
  }

  function stopRecording() {
    recorderRef.current?.stop();
  }

  useEffect(
    () => () => {
      if (timerRef.current != null) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  function onTypedSubmit() {
    const text = manualText.trim();
    if (!text) return;
    void run(fileForActions ?? new Blob([], { type: 'audio/wav' }), text);
    setShowManual(false);
    setManualText('');
  }

  async function onSave() {
    if (!result || !fileForActions) return;
    await saveVoiceReport(result.report);
    await saveMediaEvidenceBlob(result.report.evidence.id, fileForActions);
    setSaved(true);
    navigate(`/voice/${result.report.id}`, { replace: true });
  }

  function onAddToCase() {
    if (!fileForActions) return;
    const id = createHandoff({
      files: [new File([fileForActions], 'voice-note', { type: fileForActions.type || 'audio/wav' })],
      source: 'intake',
    });
    navigate(`/case/new?h=${id}`);
  }

  function reset() {
    setResult(null);
    setSaved(false);
    setManualText('');
    setShowManual(false);
  }

  return (
    <section className="mx-auto w-full max-w-2xl space-y-6 px-4 pt-8 sm:px-6 lg:pt-12">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('voice.title')}</h1>
        <p className="mt-2 text-base text-text-2">{t('voice.intro')}</p>
      </div>

      {!result && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            {recording ? (
              <Button variant="danger" onClick={stopRecording}>
                <Square aria-hidden />
                {t('voice.stopRecording', { seconds: recordSeconds })}
              </Button>
            ) : (
              <Button onClick={startRecording} disabled={busy}>
                <Mic aria-hidden />
                {t('voice.record')}
              </Button>
            )}
            <Button variant="outline" onClick={() => setListenOpen(true)} disabled={busy}>
              <Ear aria-hidden />
              {t('voice.listenLive')}
            </Button>
          </div>

          <label className="glass flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-glass-border p-6 text-center">
            <Upload className="size-6 text-text-2" aria-hidden />
            <p className="text-sm text-text-2">{t('voice.uploadHint')}</p>
            <input
              type="file"
              accept="audio/*"
              className="sr-only"
              disabled={busy}
              onChange={(e) => onPick(e.target.files?.[0])}
            />
          </label>

          <SampleChips kind="audio" onPick={onPick} disabled={busy} />

          <div>
            <button
              type="button"
              className="text-sm text-brand underline-offset-4 hover:underline"
              onClick={() => setShowManual((v) => !v)}
            >
              {t('voice.typeInstead')}
            </button>
            {showManual && (
              <div className="mt-2 space-y-2">
                <textarea
                  className="w-full rounded-card border border-glass-border bg-surface-2 p-3 text-sm"
                  rows={4}
                  value={manualText}
                  onChange={(e) => setManualText(e.target.value)}
                  placeholder={t('voice.typePlaceholder')}
                />
                <Button size="sm" onClick={onTypedSubmit} disabled={busy || !manualText.trim()}>
                  {t('voice.checkTyped')}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {busy && (
        <p className="text-sm text-text-2" role="status">
          {t('working')}
        </p>
      )}
      {error && <p className="text-sm text-risk-scam">{error}</p>}

      {result && (
        <VoiceResult
          report={result.report}
          spectrogram={result.spectrogram}
          hasSafeWord={safeWordSet}
          onAddToCase={onAddToCase}
          onSave={onSave}
          saved={saved}
        />
      )}

      {/* SPEC_C_MEDIA.md §4.1 step 4: transcription failed or was offline — ask the user to type it. */}
      {result && result.report.available && !result.report.transcript && (
        <div className="surface space-y-2 p-5">
          <p className="text-sm font-medium">{t('voice.couldNotTranscribe')}</p>
          <textarea
            className="w-full rounded-card border border-glass-border bg-surface-2 p-3 text-sm"
            rows={4}
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder={t('voice.typePlaceholder')}
          />
          <Button size="sm" onClick={onTypedSubmit} disabled={busy || !manualText.trim()}>
            {t('voice.checkTyped')}
          </Button>
        </div>
      )}

      {result && (
        <button
          type="button"
          className="text-sm text-brand underline-offset-4 hover:underline"
          onClick={reset}
        >
          {t('checkAnother')}
        </button>
      )}

      <ListenSheet
        open={listenOpen}
        onOpenChange={setListenOpen}
        onScan={(transcript) => {
          setListenOpen(false);
          void run(new Blob([], { type: 'audio/wav' }), transcript);
        }}
      />
    </section>
  );
}
