import {
  ArrowRight,
  Camera,
  ClipboardPaste,
  FileUp,
  FolderSearch,
  Mic,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkles,
  Square,
} from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import { createHandoff, takeHandoff } from '@/features/handoff';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useEngine } from '@/lib/engineLoader';
import { MAX_INPUT } from '@/lib/scan';
import { cn } from '@/lib/utils';
import {
  classifyFile,
  detectImage,
  detectText,
  MAX_FILE_BYTES,
  MAX_ITEMS,
  newItemId,
  type IntakeItem,
  type IntakeKind,
} from '../intake/detect';
import { ItemCard, KindChip } from '../intake/ItemCard';
import { DESTINATION_NAV_KEY, queryText, routeFor, routeUrl } from '../intake/route';
import { INTAKE_SAMPLES, loadIntakeSample, type IntakeSampleId } from '../intake/samples';
import { formatClock, MAX_RECORD_SEC, useRecorder } from '../intake/useRecorder';
import { readTransfer, useWindowDrop, type DropContents } from '../intake/useWindowDrop';
import { MagneticButton } from '../ui/Magnetic';

// The kit QR scanner (camera + jsQR) loads when first opened.
const QRScannerSheet = lazy(() =>
  import('@/components/modules/QRScannerSheet').then((mod) => ({ default: mod.QRScannerSheet })),
);

const decodeQr = (file: Blob) => import('@/lib/qr').then((mod) => mod.decodeImageFile(file));

const UPLOAD_ACCEPT = 'image/*,audio/*,video/*,.eml,message/rfc822,.txt,text/plain,.apk';

const toolBtn =
  'relative inline-flex min-h-tap items-center gap-2 rounded-full px-3.5 text-sm text-text-2 transition-colors duration-150 hover:bg-overlay/6 hover:text-text disabled:opacity-50 outline-none focus-visible:outline-2 focus-visible:outline-brand';

/** Textarea grows with its content up to a cap, then scrolls. */
function useAutoGrow(value: string, maxPx = 360) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, maxPx)}px`;
  }, [value, maxPx]);
  return ref;
}

/** /check: one place for anything suspicious (SPEC_B_EXPERIENCE.md §3). */
export default function CheckPage() {
  const { t } = useTranslation('experience');
  const { t: tb } = useTranslation();
  usePageTitle(t('check.title'));
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const engine = useEngine();
  const detectKind = engine?.detectInputKind;

  const [items, setItems] = useState<IntakeItem[]>([]);
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [draft, setDraft] = useState('');
  const [draftKind, setDraftKind] = useState<IntakeKind | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrUsed, setQrUsed] = useState(false);
  const [sampleBusy, setSampleBusy] = useState<IntakeSampleId | null>(null);
  const inputRef = useAutoGrow(draft);
  const uploadRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const noticeId = useId();
  const itemsRef = useRef(items);
  itemsRef.current = items;

  // ── items ─────────────────────────────────────────────────────────────────
  const room = () => MAX_ITEMS - itemsRef.current.length;

  const textItem = useCallback(
    (text: string, extra?: Partial<IntakeItem>): IntakeItem => ({
      id: newItemId(),
      text: text.slice(0, MAX_INPUT),
      ...detectText(text, detectKind),
      ...extra,
    }),
    [detectKind],
  );

  const addItems = useCallback((next: IntakeItem[]) => {
    if (!next.length) return;
    setItems((cur) => [...cur, ...next].slice(0, MAX_ITEMS));
  }, []);

  const addFiles = useCallback(
    async (files: File[]) => {
      let left = room();
      const added: IntakeItem[] = [];
      for (const file of files) {
        if (left <= 0) {
          setNotice(t('check.tooMany', { max: MAX_ITEMS }));
          break;
        }
        const cls = classifyFile(file);
        if (!cls) {
          setNotice(t('check.unsupported', { name: file.name }));
          continue;
        }
        if (file.size > MAX_FILE_BYTES) {
          setNotice(t('check.tooBig', { name: file.name }));
          continue;
        }
        left -= 1;
        if (cls === 'image') {
          const item: IntakeItem = { id: newItemId(), kind: 'message_shot', file };
          added.push(item);
          setPending((p) => new Set(p).add(item.id));
          void detectImage(file, decodeQr).then((d) => {
            setItems((cur) =>
              cur.map((i) =>
                i.id === item.id
                  ? { ...i, kind: d.kind, ...('qrPayload' in d ? { qrPayload: d.qrPayload } : {}) }
                  : i,
              ),
            );
            setPending((p) => {
              const n = new Set(p);
              n.delete(item.id);
              return n;
            });
          });
        } else if (cls === 'email') {
          added.push({ id: newItemId(), kind: 'email_headers', file });
        } else if (cls === 'text') {
          const text = (await file.text()).slice(0, MAX_INPUT);
          if (text.trim()) added.push(textItem(text));
        } else {
          added.push({ id: newItemId(), kind: cls, file });
        }
      }
      addItems(added);
    },
    // room() reads a ref, so it is not a dependency
    [addItems, t, textItem],
  );

  const addContents = useCallback(
    (c: DropContents) => {
      if (c.files.length) void addFiles(c.files);
      else if (c.text.trim()) {
        // dropped text joins the box if it is empty, otherwise becomes its own item
        if (!draft.trim()) setDraft(c.text.slice(0, MAX_INPUT));
        else if (room() > 0) addItems([textItem(c.text)]);
      }
    },
    [addFiles, addItems, draft, textItem],
  );

  const dragging = useWindowDrop(addContents);

  const changeKind = (id: string, kind: IntakeKind) =>
    setItems((cur) => cur.map((i) => (i.id === id ? { ...i, kind } : i)));
  const remove = (id: string) => setItems((cur) => cur.filter((i) => i.id !== id));

  // the text box counts as one more item while it has text
  const draftItem = useMemo<IntakeItem | null>(() => {
    if (!draft.trim()) return null;
    const d = detectText(draft, detectKind);
    return { id: 'draft', text: draft, ...d, ...(draftKind ? { kind: draftKind } : {}) };
  }, [draft, draftKind, detectKind]);
  useEffect(() => {
    if (!draft.trim()) setDraftKind(null);
  }, [draft]);

  const all = useMemo(() => (draftItem ? [...items, draftItem] : items), [items, draftItem]);
  const route = routeFor(all);
  const busy = pending.size > 0;

  const go = (e?: FormEvent) => {
    e?.preventDefault();
    if (!route || busy) return;
    const id = route.handoff ? createHandoff(route.handoff) : null;
    navigate(routeUrl(route, id));
  };

  const commitDraft = () => {
    if (!draftItem || room() <= 0) return;
    addItems([{ ...draftItem, id: newItemId() }]);
    setDraft('');
    inputRef.current?.focus();
  };

  // ── query parameters: ?h= (handoff), ?text= / ?url= (extension) ──────────
  const queryDone = useRef(false);
  useEffect(() => {
    if (queryDone.current) return;
    queryDone.current = true;
    const handoff = takeHandoff(params.get('h'));
    if (handoff) {
      if (handoff.text?.trim()) setDraft(handoff.text.slice(0, MAX_INPUT));
      if (handoff.files?.length) void addFiles(handoff.files);
      return;
    }
    const qt = queryText(params);
    if (qt) {
      // prefill, then start the check straight away (the browser extension opens this link)
      setDraft(qt.slice(0, MAX_INPUT));
      const r = routeFor([{ id: 'query', text: qt, ...detectText(qt) }], 'extension');
      if (r) navigate(routeUrl(r, r.handoff ? createHandoff(r.handoff) : null), { replace: true });
    }
  }, [params, addFiles, navigate]);

  // ── paste: images from the clipboard become items; text goes in the box ───
  const onPaste = (e: ClipboardEvent<HTMLElement>) => {
    const c = readTransfer(e.clipboardData);
    if (c.files.length) {
      e.preventDefault();
      void addFiles(c.files);
    }
  };
  useEffect(() => {
    // pasting with nothing focused (Ctrl+V on the page) still lands here
    const onDocPaste = (e: globalThis.ClipboardEvent) => {
      const el = document.activeElement;
      if (el && el !== document.body) return;
      if (!e.clipboardData) return;
      const c = readTransfer(e.clipboardData);
      if (c.files.length || c.text) {
        e.preventDefault();
        addContents(c);
      }
    };
    document.addEventListener('paste', onDocPaste);
    return () => document.removeEventListener('paste', onDocPaste);
  }, [addContents]);

  const pasteButton = async () => {
    try {
      if (navigator.clipboard?.read) {
        const entries = await navigator.clipboard.read();
        const files: File[] = [];
        for (const entry of entries) {
          const type = entry.types.find((ty) => ty.startsWith('image/'));
          if (type) {
            const blob = await entry.getType(type);
            files.push(new File([blob], `pasted-${Date.now()}.${type.split('/')[1]}`, { type }));
          }
        }
        if (files.length) return void addFiles(files);
      }
      const text = await navigator.clipboard.readText();
      if (text) addContents({ files: [], text });
      inputRef.current?.focus();
    } catch {
      setNotice(t('check.pasteDenied'));
      inputRef.current?.focus();
    }
  };

  // ── voice ─────────────────────────────────────────────────────────────────
  const recorder = useRecorder((file) => void addFiles([file]));
  useEffect(() => {
    if (recorder.state === 'denied') setNotice(t('check.micDenied'));
    else if (recorder.state === 'unsupported') setNotice(null);
    else if (recorder.state === 'error') setNotice(t('check.micError'));
  }, [recorder.state, t]);
  const recording = recorder.state === 'recording';

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(id);
  }, [notice]);

  const pickSample = async (id: IntakeSampleId) => {
    setSampleBusy(id);
    try {
      const next = await loadIntakeSample(id);
      setItems((cur) => [...cur, ...next].slice(0, MAX_ITEMS));
    } catch {
      setNotice(t('check.sampleFailed'));
    } finally {
      setSampleBusy(null);
    }
  };

  const textKindLabel = (item: IntakeItem) =>
    item.textKind ? tb(`kind.${item.textKind}`) : undefined;
  const destLabel = route ? tb(`nav.${DESTINATION_NAV_KEY[route.destination]}`) : '';
  const many = all.length > 1;

  return (
    <section
      aria-labelledby="page-title"
      className="mx-auto w-full max-w-3xl px-4 pt-8 pb-8 sm:px-6 lg:pt-14"
      onPaste={onPaste}
    >
      <h1
        id="page-title"
        className="enter-rise text-[2.5rem] leading-[1.05] tracking-tight sm:text-[3.25rem]"
      >
        <span className="sr-only">{t('check.title')}</span>
        <span aria-hidden>
          {t('check.titleA')} <em className="text-brand italic">{t('check.titleEm')}</em>
        </span>
      </h1>
      <p className="enter-rise mt-3 max-w-xl text-base text-text-2 sm:text-lg">{t('check.sub')}</p>

      <form onSubmit={go} className="mt-7">
        <div
          data-dragging={dragging || undefined}
          className={cn(
            'glass-hero relative rounded-sheet p-3 transition-[box-shadow,border-color] duration-300 focus-within:border-brand/50 sm:p-4',
            dragging &&
              'border-brand/70 shadow-[0_0_0_1px_var(--brand),0_0_60px_-10px_var(--cyan),inset_0_0_80px_-30px_var(--frost-glow)]',
          )}
        >
          {/* visible drop target while dragging anywhere on the page */}
          <AnimatePresence>
            {dragging && (
              <m.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="pointer-events-none absolute inset-2 z-10 flex flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-brand/70 bg-bg/80 text-center backdrop-blur-sm"
                aria-hidden
              >
                <m.span
                  animate={{ y: [0, -6, 0] }}
                  transition={{ repeat: Infinity, duration: 1.4, ease: 'easeInOut' }}
                >
                  <FileUp className="size-9 text-brand" />
                </m.span>
                <span className="font-serif text-2xl text-text">{t('check.dropTitle')}</span>
                <span className="text-sm text-text-2">{t('check.dropSub')}</span>
              </m.div>
            )}
          </AnimatePresence>

          <div className="flex min-h-8 items-center justify-between gap-2 px-1">
            <label htmlFor={inputId} className="text-sm font-medium text-text-2">
              {t('check.inputLabel')}
            </label>
            {draftItem && (
              <KindChip
                item={draftItem}
                label={
                  draftItem.kind === 'text'
                    ? (textKindLabel(draftItem) ?? t('check.kind.text'))
                    : t(`check.kind.${draftItem.kind}`)
                }
                onChange={setDraftKind}
              />
            )}
          </div>
          <textarea
            ref={inputRef}
            id={inputId}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) go();
            }}
            maxLength={MAX_INPUT}
            rows={4}
            placeholder={t('check.placeholder')}
            spellCheck={false}
            autoComplete="off"
            aria-describedby={notice ? noticeId : undefined}
            className="mt-2 block max-h-[360px] min-h-32 w-full resize-none rounded-card bg-surface/80 px-3.5 py-3 text-base leading-relaxed text-text outline-none placeholder:text-text-2/70"
          />

          <div className="mt-3 flex flex-wrap items-center gap-1">
            <button type="button" className={toolBtn} onClick={() => void pasteButton()}>
              <ClipboardPaste className="size-4" aria-hidden />
              {t('check.paste')}
            </button>
            <button type="button" className={toolBtn} onClick={() => cameraRef.current?.click()}>
              <Camera className="size-4" aria-hidden />
              {t('check.camera')}
            </button>
            <button
              type="button"
              className={toolBtn}
              onClick={() => {
                setQrUsed(true);
                setQrOpen(true);
              }}
            >
              <QrCode className="size-4" aria-hidden />
              {t('check.scanQr')}
            </button>
            {recorder.state !== 'unsupported' &&
              (recording ? (
                <button
                  type="button"
                  className={cn(toolBtn, 'bg-risk-scam/10 text-text hover:bg-risk-scam/15')}
                  onClick={recorder.stop}
                >
                  <span className="relative flex size-2.5" aria-hidden>
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-risk-scam opacity-60" />
                    <span className="relative inline-flex size-2.5 rounded-full bg-risk-scam" />
                  </span>
                  <Square className="size-3.5 fill-current" aria-hidden />
                  {t('check.stopRecording')}
                  <span className="font-mono text-xs tabular-nums text-text-2" aria-hidden>
                    {formatClock(recorder.elapsed)} / {formatClock(MAX_RECORD_SEC)}
                  </span>
                </button>
              ) : (
                <button type="button" className={toolBtn} onClick={() => void recorder.start()}>
                  <Mic className="size-4" aria-hidden />
                  {t('check.record')}
                </button>
              ))}
            <button type="button" className={toolBtn} onClick={() => uploadRef.current?.click()}>
              <FileUp className="size-4" aria-hidden />
              {t('check.upload')}
            </button>
            {draftItem && (
              <button
                type="button"
                className={cn(toolBtn, 'ml-auto')}
                onClick={commitDraft}
                title={t('check.addText')}
              >
                <Plus className="size-4" aria-hidden />
                <span className="sr-only sm:not-sr-only">{t('check.addText')}</span>
              </button>
            )}
          </div>

          {recording && (
            <p className="sr-only" role="status">
              {t('check.recording')}, {t('check.recordingLeft', { left: formatClock(recorder.remaining) })}
            </p>
          )}

          <input
            ref={uploadRef}
            type="file"
            multiple
            accept={UPLOAD_ACCEPT}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              void addFiles(Array.from(e.target.files ?? []));
              e.target.value = '';
            }}
          />
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              void addFiles(Array.from(e.target.files ?? []));
              e.target.value = '';
            }}
          />

          {items.length > 0 && (
            <ul className="mt-3 flex flex-col gap-2" aria-label={t('check.items', { count: items.length })}>
              <AnimatePresence initial={false}>
                {items.map((item, i) => (
                  <m.li
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 14, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1, transition: { delay: Math.min(i, 4) * 0.05, type: 'spring', stiffness: 380, damping: 30 } }}
                    exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
                  >
                    <ItemCard
                      item={item}
                      pending={pending.has(item.id)}
                      textKindLabel={textKindLabel(item)}
                      onChange={(k) => changeKind(item.id, k)}
                      onRemove={() => remove(item.id)}
                    />
                  </m.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>

        <div className="min-h-6 px-2 pt-3" aria-live="polite">
          {notice && (
            <p id={noticeId} className="text-sm text-text">
              {notice}
            </p>
          )}
        </div>

        <div className="mt-2 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-5">
          <p className="order-2 px-1 text-sm text-text-2 sm:order-1" aria-live="polite">
            {route
              ? many
                ? t('check.goCaseHint', { count: all.length })
                : t('check.goHint', { dest: destLabel })
              : <span className="hidden sm:inline">{t('check.shortcut')}</span>}
          </p>
          <MagneticButton
            type="submit"
            variant="cyan"
            size="lg"
            disabled={!route || busy}
            className="order-1 w-full sm:order-2 sm:w-auto"
          >
            {many ? (
              <FolderSearch className="size-5" aria-hidden />
            ) : (
              <ArrowRight className="size-5" aria-hidden />
            )}
            {many ? t('check.goCase') : t('check.go')}
          </MagneticButton>
        </div>
      </form>

      <div className="mt-10">
        <h2 className="flex items-center gap-2 text-sm font-semibold tracking-[0.08em] text-text-2 uppercase">
          <Sparkles className="size-4 text-brand" aria-hidden />
          {t('check.samplesTitle')}
          <span className="rounded-full border border-glass-border px-2 py-0.5 text-[0.7rem] font-medium normal-case tracking-normal">
            {t('check.sampleBadge')}
          </span>
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {INTAKE_SAMPLES.map((id) => (
            <button
              key={id}
              type="button"
              disabled={sampleBusy !== null}
              onClick={() => void pickSample(id)}
              className="inline-flex min-h-tap items-center gap-2 rounded-full border border-glass-border bg-surface/60 px-4 text-sm text-text transition-colors hover:border-brand/40 hover:bg-brand/8 disabled:opacity-60 outline-none focus-visible:outline-2 focus-visible:outline-brand"
            >
              {t(`check.sample.${id}`)}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-8 flex items-start gap-2 text-sm text-text-2">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
        {t('check.privacy')}
      </p>

      {qrUsed && (
        <Suspense fallback={null}>
          <QRScannerSheet
            open={qrOpen}
            onOpenChange={setQrOpen}
            onDecoded={(payload) => {
              setQrOpen(false);
              addItems([{ id: newItemId(), kind: 'qr', qrPayload: payload, text: payload }]);
            }}
          />
        </Suspense>
      )}
    </section>
  );
}
