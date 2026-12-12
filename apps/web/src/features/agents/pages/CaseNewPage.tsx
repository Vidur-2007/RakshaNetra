import { loadChat } from '@akshi/agents';
import { FlaskConical, LoaderCircle, MessagesSquare, Paperclip, ScanSearch, X } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { takeHandoff } from '@/features/handoff';
import { usePageTitle } from '@/hooks/usePageTitle';
import { MAX_INPUT } from '@/lib/scan';
import { useAppStore } from '@/lib/store';
import { startCase } from '../case/runs';
import { PageTitle } from '../case/ui';
import { formatBytes } from '../case/view';

const MAX_FILES = 10;
const MAX_FILE_BYTES = 100 * 1024 * 1024;
const ACCEPT = 'image/*,audio/*,video/*,.txt,.eml,.zip,application/zip';

type Problem = 'failed' | 'expired' | 'tooMany' | 'tooBig';

export default function CaseNewPage() {
  const { t } = useTranslation('agents');
  usePageTitle(t('new.title'));
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const handoffId = params.get('h');
  const [text, setText] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  // with a handoff the checks start at once, so the form would only flash
  const [starting, setStarting] = useState(handoffId !== null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const hint = useId();

  const start = useCallback(
    async (input: { text: string; files: File[] }, sample = false) => {
      setStarting(true);
      setProblem(null);
      try {
        const id = await startCase(
          {
            ...(input.text.trim() ? { text: input.text } : {}),
            files: input.files,
            lang: useAppStore.getState().lang,
          },
          { sample },
        );
        void navigate(`/case/${encodeURIComponent(id)}`, { replace: true });
      } catch {
        // nothing typed or picked is lost
        setText(input.text);
        setFiles(input.files);
        setProblem('failed');
        setStarting(false);
      }
    },
    [navigate],
  );

  // StrictMode runs effects twice, and a handoff can be taken only once
  const taken = useRef<string | null>(null);
  useEffect(() => {
    if (handoffId === null || taken.current === handoffId) return;
    taken.current = handoffId;
    const input = takeHandoff(handoffId);
    if (input?.text?.trim() || input?.files?.length) {
      void start({ text: input.text ?? '', files: input.files ?? [] });
    } else {
      setProblem('expired');
      setStarting(false);
    }
  }, [handoffId, start]);

  const add = (list: FileList | null) => {
    const picked = [...(list ?? [])];
    const fitting = picked.filter((f) => f.size <= MAX_FILE_BYTES);
    const next = [...files, ...fitting];
    setFiles(next.slice(0, MAX_FILES));
    if (fitting.length < picked.length) setProblem('tooBig');
    else setProblem(next.length > MAX_FILES ? 'tooMany' : null);
  };

  const empty = !text.trim() && files.length === 0;
  return (
    <section className="mx-auto w-full max-w-3xl px-4 pt-8 sm:px-6 lg:pt-12">
      <PageTitle>{t('new.title')}</PageTitle>
      {starting ? (
        <p role="status" className="surface mt-6 flex items-center gap-3 p-6 text-text-2">
          <LoaderCircle className="size-5 animate-spin text-brand" aria-hidden />
          {t('new.starting')}
        </p>
      ) : (
        <form
          className="mt-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!empty) void start({ text, files });
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            if (!e.dataTransfer.files.length) return;
            e.preventDefault();
            add(e.dataTransfer.files);
          }}
        >
          <p className="max-w-2xl text-text-2">{t('new.intro')}</p>
          {problem && (
            <p
              role="alert"
              className="mt-4 rounded-card border border-risk-warn/40 bg-risk-warn/10 p-3 text-sm"
            >
              {t(`new.${problem}`, { max: MAX_FILES, size: formatBytes(MAX_FILE_BYTES) })}
            </p>
          )}
          <div className="surface mt-5 flex flex-col gap-4 p-4 sm:p-6">
            <label className="flex flex-col gap-2">
              <span className="font-medium">{t('new.textLabel')}</span>
              <textarea
                value={text}
                maxLength={MAX_INPUT}
                onChange={(e) => setText(e.target.value)}
                placeholder={t('new.textPlaceholder')}
                aria-describedby={hint}
                className="min-h-36 w-full resize-y rounded-card border border-input bg-surface-2 p-3.5 text-base text-text outline-none placeholder:text-text-2 focus-visible:outline-2 focus-visible:outline-brand"
              />
            </label>
            <div>
              <input
                ref={picker}
                type="file"
                multiple
                accept={ACCEPT}
                hidden
                data-testid="case-files"
                onChange={(e) => {
                  add(e.target.files);
                  e.target.value = '';
                }}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => picker.current?.click()}
                disabled={files.length >= MAX_FILES}
              >
                <Paperclip aria-hidden />
                {t('new.addFiles')}
              </Button>
              <p className="mt-2 text-sm text-text-2">{t('new.filesHint')}</p>
              <p className="mt-2 flex items-start gap-2 text-sm text-text-2">
                <MessagesSquare className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>{t('chat.newHint')}</span>
              </p>
            </div>
            {files.length > 0 && (
              <ul className="flex flex-col gap-2">
                {files.map((f, i) => (
                  <li
                    key={`${f.name}-${f.size}-${i}`}
                    className="flex items-center gap-2 rounded-chip border border-glass-border bg-surface-2 pl-3"
                  >
                    <span className="min-w-0 flex-1 truncate text-sm">{f.name}</span>
                    <span className="shrink-0 font-mono text-xs text-text-2">
                      {formatBytes(f.size)}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={t('new.remove', { name: f.name })}
                      onClick={() => setFiles((all) => all.filter((_, at) => at !== i))}
                    >
                      <X aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <Button
              type="submit"
              size="lg"
              disabled={empty}
              className="w-full sm:w-auto sm:self-start"
            >
              <ScanSearch aria-hidden />
              {t('new.start')}
            </Button>
            <p id={hint} className="text-sm text-text-2">
              {t('new.privacy')}
            </p>
            <div className="border-t border-glass-border pt-4">
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  void loadChat()
                    .then((m) => m.loadChatSample())
                    .then((chat) =>
                      start(
                        {
                          text: '',
                          files: [new File([chat], t('chat.sampleFile'), { type: 'text/plain' })],
                        },
                        true,
                      ),
                    )
                    .catch(() => setProblem('failed'))
                }
              >
                <FlaskConical aria-hidden />
                {t('chat.trySample')}
              </Button>
              <p className="mt-1 px-3 text-sm text-text-2">{t('chat.sampleNote')}</p>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
