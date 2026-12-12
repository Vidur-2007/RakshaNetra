# Progress log: Laptop A

## Final merge (12 Dec 2026, 21:00)

On the human's instruction, merged without waiting for C's FROZEN line. `main` already had a, b and c merged with `--no-ff`: 8d376e2, de4b8b9 and 81cf6d4, then b93af9b, 6e89b1d, 0a4637a and 2301cb7. Tag `pre-merge` is the bootstrap. This round added `origin/feat/c-media` at fb80475 (C's phases 2 and 3: on-device AI-image model, Media Lab pages, voice pipeline, `/api/transcribe`, `MEDIA_IMPLEMENTATION = 'real'`). B was FROZEN at d2c69d9 and had already been merged. A had nothing new.

**Conflicts:** none in any of the merges. C's 34 changed files are all in C's paths. No frozen file, `package.json` or `package-lock.json` came from B or C.

**Fixes during integration:**

1. 1a62344 (first merge): `scripts/tsconfig.json` references `packages/media` and `packages/agents`, so the scripts project typechecks against C's real media code. That code needs the DOM lib and `?url` imports.
2. `npm audit fix` (no `--force`): lockfile only. cross-spawn 7.0.6 → 7.1.2 (the critical advisory), typescript-eslint 8.72 → 8.75, terser and minimatch patch releases. 4 moderate advisories remain; they need `--force` (breaking).
3. `scripts/smoke.ts`: checks for `/api/intel/url` (and its private-address refusal), `/api/intel/dns`, `/api/case/summary`, `/api/embed`, `/api/rehearsal` and `/api/transcribe` (a one-second synthetic tone). Each reply is validated with its contract schema. Against `vite preview` with the local API, all six pass. The security headers fail there only because `vercel.json` sets them.

**Checks on merged `main`:** `npm ci`, `npm run typecheck`, `npm run lint`, `npm test` (194 files, 1,933 tests), `npm run build -w @akshi/web` and `npm run build -w @akshi/extension` all pass. Wiring, on the production build (`vite preview` with `npm run dev:api`):

- `MEDIA_IMPLEMENTATION === 'real'`.
- Digital-arrest inputs through `/check` → "Investigate everything": the CBI text with its link, a UPI QR payload, an ID-card JPEG, and a spoken WAV (made with Windows speech). Result: Scam 100. Planner, Message (95), Link, Media, Voice (74, transcript from `/api/transcribe`), Known scams, Weighing up and Summary are done. Payment is skipped, as in the fixture. No page errors.
- `/check` routing, with the handoff arriving every time:
  - text → `/scan`
  - pasted headers and `.eml` → `/modules/email-auth`
  - `upi://` → `/modules/qr-link`
  - message screenshot → `/scan`
  - payment screenshot → `/payment`
  - photo → `/media`
  - voice note → `/voice`
  - `.apk` → `/modules/apk`
  - "Something else" → a new case

  Back returns to `/check`. From `/scan` and `/payment` it takes two steps, because the used `?h=` URL is kept or replaced first. Video was not tried (no sample).

- Landing: 15 initial chunks (624 KB) hold no three, transformers, c2pa or LangGraph code. The build has no Vite manifest, so the static import graph from `index.html` was walked instead. The only "c2pa" match is Media Lab locale text. The service worker precaches the transformers.js (528 KB) and LangGraph (916 KB) chunks after the first visit; three and both wasm files are excluded.
- 27 new routes in en, hi, te and bn: every page has a heading, and no heading shows a raw key or `{{`. This covers `/`, `/check`, the case pages and their 11 tools, payment, email, APK, rehearsal, graph, guardian, media and voice, plus a real case and payment report.
- **EDITED_REGION on `edited-amount.png`: still "could not tell".** C's ELA skips PNGs and phone-sized screenshots and returns no boxes for them, as SPEC_C §3.3 step 4 says. Re-saved as a JPEG, ELA runs but boxes the edges of every line of text and not the pasted ₹5,000, because that patch was JPEG-compressed already. So it would mark the genuine receipt the same way. ELA cannot answer this question on screenshots, and the sample was left as it is rather than tuned to pass. A real answer needs a different check, for example JPEG 8×8 block traces inside a lossless PNG around the amount.

**Requests read:**

- Done by their owners before the merge: the brand in B's locales and FAQ, `audio/mp4` in `/api/transcribe`, the `ReasonList` key.
- Tried and dropped: `optimizeDeps.include: ['@langchain/langgraph/web']`. A cold dev server ran the first case without a reload both with and without it (Vite 8 finds LangGraph at start), so B's `vite.config.ts` was left alone.
- Deferred:
  - C's `trimmed` field on `VoiceReport` (it needs C's page to show it).
  - B's `/case?sample=1` (it needs B's landing links changed too).
  - A `temperature` option on `providersFromEnv`.
  - Nav entries for the `/case/*` tools. They are reached from the Tools list on `/case`.

**Not done:**

- Step 6: the extension is still C's 10-line stub (no context menu, popup check or content script), and no production URL exists to build it with.
- Step 7: Vercel is not connected to the repository (no deployments on GitHub), so production was not smoke-tested.

## Alerts, security checkup, SEBI numbers, AI labels and loan apps (12 Dec 2026, evening)

Features 16 to 20 from the team's feature list, on `feat/a-agents` (612cdf2, 51cb5f0, cb38556, 53c0f23, a5e5c47). Checks: `npm run typecheck`, `npm run lint`, `npm test` (166 files, 1,626 tests) and `npm run build -w @akshi/web` pass; the three new pages are separate chunks and the entry chunk has no fflate, `FlateDecode` or `trainedAlgorithmicMedia`; `git diff` since ad63fe2 is empty for the frozen files and every `package.json`.

| Feature                       | Where                                                                            | How to see it                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 16. Official alerts feed      | `/case/alerts` (Tools on `/case`), `GET /api/alerts`                             | Needs `npm run dev:api` and the internet. RBI's and SEBI's press-release RSS feeds, kept to titles about fraud, cautions, unregistered entities and safeguards, newest first, each linked to the regulator's page (links on other hosts are dropped). Cached 30 minutes. Offline or failed: says so and lists the official channels (cybercrime.gov.in and 1930, CERT-In, RBI, SEBI, PIB Fact Check, I4C). |
| 17. Security checkup          | `/case/checkup` (Tools on `/case`)                                               | Eight protections (email 2-step, WhatsApp 2-step, bank SMS alerts, Sanchar Saathi connections, apps only from the stores, 1930, Aadhaar biometric lock, family safe word), answered yes, no or not sure, weighted to 100, with how to turn each on and a "Why" link. Stored in safeStorage (`agents.checkup`), validated with zod.                                                                         |
| 18. SEBI registration numbers | every case and the SMS triage, `india.sebi_number`, `india.sebi_claim_no_number` | "SEBI registered Research Analyst INH000033333": notice naming the format (INA adviser, INH analyst, INZ broker, INP portfolio manager) and that a real number can be copied. "SEBI registered advisor, guaranteed returns" with no number: warning. "Why" links to SEBI's registered-intermediary lists.                                                                                                  |
| 19. AI-image metadata         | `/case/ai-label` (Tools on `/case`), `packages/agents/src/office/image.ts`       | "Try a sample image": a PNG with Stable Diffusion's `parameters` text. Also the IPTC source type (trainedAlgorithmicMedia, composite) in XMP or Content Credentials, ComfyUI and InvokeAI text keys, and AI tool names in creator-tool fields. No label says "this does not show a camera took it". The prompt is never shown. Links to `/media` for the picture itself.                                   |
| 20. RBI digital lending apps  | every case and the SMS triage, `scam.loan_app`                                   | "Instant loan, no CIBIL, pay processing fee, download the APK": warning, floor 45. A plain loan offer with a link: notice. Both say to check the app on RBI's list of digital lending apps; the "Why" link is that list, from the rbi.org.in home page.                                                                                                                                                    |

Known issues:

- 20 does not hold RBI's list itself. The list is a BusinessObjects page that our fetcher read as empty, so the app cannot look an app up in it; it links to it.
- 16 picks press releases by words in the title. RBI's feed has only its last 10 releases, so the page is often short or empty. It shares the `intel` rate limit because the limit list in `api/_lib/ratelimit.ts` is frozen.
- 19 overlaps with Laptop C's image check (`EDITING_SOFTWARE_TAG`, `C2PA_PRESENT`). It reads only the labels C's reader skips, and it is a separate page because image findings belong to C's media report.
- 17: the UIDAI lock steps could not be read from UIDAI's pages, so the text names the service ("Lock/Unlock Biometrics") and links to uidai.gov.in without step-by-step instructions.
- The hi, te and bn strings for all five were written by AI and need a native reader.

Decisions:

- SEBI numbers are a notice, not a reassurance: scammers quote real advisers' numbers. A claim of registration without a number is a warning only inside an investment pitch.
- A loan offer is a warning only with a fee first, no credit check or no documents, or an APK: real lenders advertise too. Floor 45, so Suspicious, not Scam.

Requests:

- Laptop C: consider reading IPTC `DigitalSourceType` from XMP and the PNG `parameters`, `prompt` and `workflow` text in the media report; `readImageLabels` in `@akshi/agents` (lazy, `loadOffice()`) already does it and can be reused.

## Social profiles, group invites, bank-detail changes and recovery (12 Dec 2026, 18:25 to 18:40)

Features 11 to 15 from the team's feature list, on `feat/a-agents` (4159aa6, e9b8dd5, dc725f6). Checks at 18:40: `npm run typecheck`, `npm run lint`, `npm test` and `npm run build -w @akshi/web` pass; the new pages are separate chunks; `git diff bootstrap` is empty for the frozen files and every `package.json`.

| Feature                                   | Where                                                      | How to see it                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 13. Telegram and WhatsApp invites         | every case and the SMS triage, finding `scam.group_invite` | "Earn ₹3,000 daily from home! Join our task group: https://t.me/+…": warning, floor 55. Needs a private invite link (t.me/+…, t.me/joinchat/…, chat.whatsapp.com/…) and earnings or investment bait; a family group link alone or a public channel gives nothing.                                                                                           |
| 14. Invoice and bank-detail-change fraud  | same, finding `scam.bank_details_change`                   | "Our bank details have changed, please pay invoice #4471 to the new account, IFSC …": warning, floor 55, with "call them on a number you already have". Needs the change wording plus a payment word, an IFSC code or an amount. en, hi, Hinglish, te, bn.                                                                                                  |
| 15. Recovery tracker                      | `/case/recovery` (Tools on `/case`)                        | Enter when the money left: 1930 (first hour), bank (3 working days, RBI 6 July 2017), complaint on cybercrime.gov.in, securing accounts, Chakshu, written follow-up, RBI Ombudsman after 30 days. Overdue steps come first; ticked ones go last with their time. Stored in safeStorage (`agents.recovery`), validated with zod; each step has a "Why" link. |
| 11. Social profile check                  | `/case/profile` (Tools on `/case`)                         | Tick what is true (asks for money, copy of a friend's account, unverified "official", odd username, new account…): weighted warning signs with an explanation for each, bands at 40 and 70. Nothing is fetched.                                                                                                                                             |
| 12. Reused profile photos (guidance only) | `/case/profile`, "Is the profile photo someone else's?"    | How to search the photo with Google Lens or TinEye, and a question to tick. The app does not search for the photo itself: no free reverse image search runs on the device.                                                                                                                                                                                  |

Known issues: the hi, te and bn phrases and page strings were written by AI and need a native reader. The profile check depends on the person's answers; it cannot see the profile.

## Page tricks, crypto, documents and borrowed logos (12 Dec 2026, 18:05 to 18:30)

Features 6 to 10 from the team's feature list, on `feat/a-agents` (5b89370, 919d36d, 52951a3, 348d759, c8f40c3). These are warning signs, not proof.

| Feature                         | Where                                                                                            | How to see it                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 9. Malicious page tricks        | link check (`api/_lib/a/tricks.ts`), findings `link.page_*`                                      | Needs `npm run dev:api`. A page that copies a command and says "press Windows + R" (ClickFix) is critical, +40 risk. "Your computer is infected, call support" and "click Allow to verify" with a notification request are warnings (+20). `eval(atob(…))` and hidden iframes are notices. The HTML is read, never run; findings never quote it. The contract's `page` shape is unchanged (the schema strips `tricks`). |
| 6. Crypto payment requests      | every case and the SMS triage, finding `scam.crypto_payment` (`packages/agents/src/patterns.ts`) | "Pay the registration fee of 100 USDT (TRC20) to T…": warning, message score floor 55. Wallet addresses (Bitcoin 1/3/bc1, Ethereum/BSC 0x, TRON T…) are listed in the finding for the 1930 report. "Never send crypto" and "beware…" texts are skipped. en, hi, Hinglish, te, bn.                                                                                                                                       |
| 8. Office attachments           | `/case/office` (Tools on `/case`), `packages/agents/src/office`                                  | "Try a sample file": a .docm with macros and a remote template, 2 warning signs. Also DDE fields, embedded objects and programs, ActiveX, and password-protected files (old .doc/.xls too). Only the zip's file list and small XML parts are read; nothing is opened or run. fflate loads with the page only (`office` chunk, 9 kB).                                                                                    |
| 7. Fake PDFs                    | same page (`office/pdf.ts`)                                                                      | Launch actions (critical); JavaScript, embedded files and forms that submit to a website (warnings); encryption, "saved again after it was made" and "made with a general PDF or design tool" (notices). Compressed object streams are inflated, so actions hidden there are seen.                                                                                                                                      |
| 10. Cloned bank sites (partial) | link check, finding `link.page_borrowed_logo`                                                    | A page that is not on a bank's or government site but loads its icon, images or styles from that site (for example SBI's favicon from onlinesbi.sbi): a notice, or a warning with +25 when the page asks for a password. Brand names come from the engine's registry. Pages on gov.in, nic.in and bank.in are skipped.                                                                                                  |

Checks at 18:25: `npm run typecheck`, `npm run lint`, `npm test` and `npm run build -w @akshi/web` pass. No fflate, `vbaProject`, `FlateDecode` or `EncryptedPackage` in the entry chunk.

Known issues:

- Feature 10 is partial: no favicon or logo hash comparison. That needs verified hashes of the real banks' icons, which we did not have time to collect and check. The borrowed-logo check misses clones that copy the logo file to their own server.
- Feature 7 reads structure and metadata, not the text: a PDF "bank statement" with fake numbers but no editing traces gets no finding. Real documents are also saved again (digital signatures add an update), so those findings are notices only.
- Office and PDF files are checked on their own page, not inside a case: the planner's file kinds come from frozen contracts. Their findings have no hi/te/bn titles yet (English is shown, marked `lang="en"`).
- Campaign linking by wallet address is not possible: CaseFile entities are frozen. The addresses are in the finding's text only.
- The crypto phrases in hi, te and bn were written by AI and need a native reader.
- No "Why" source links for `link.page_*`, `office.*`, `pdf.*` or the scam patterns.
- Windows Defender blocks files that look like a real ClickFix payload. The test fixtures use a harmless `echo` and split trigger words across strings; keep it that way.

Decisions:

- Page tricks and borrowed logos are link findings in the API, not new engine signals (SIGNAL_IDS are frozen).
- A crypto request alone is a warning (55), not a Scam verdict: people do buy and sell crypto. A wallet address counts only with crypto words or a payment ask.

## Regional languages and new scam patterns (12 Dec 2026, 16:00 to 17:00)

Features 1 to 5 from the team's feature list, on `feat/a-agents`.

1. **Marathi, Tamil, Kannada, Malayalam and Gujarati rules.** New lexicon packs `packages/engine/src/rules/lexicons/{mr,ta,kn,ml,gu}.json`, 22 signals each (about 205 phrases), loaded lazily when their script appears (Marathi with Hindi on Devanagari). The engine now knows the Tamil, Kannada, Malayalam and Gujarati scripts (`detect/lang.ts`); language detection itself is unchanged (they stay `other`, since the app languages are frozen). Verb-final negation was extended to these scripts, and request phrases use the full imperative ("OTP சொல்லுங்கள்"), so "do not tell" forms never match.
2. **Telugu and Bengali typed in Latin letters.** `te-latn.json` and `bn-latn.json` (core bundle, beside romanised Hindi), merged into `te` and `bn` by `loadLexicons()`.
   - The on-device model was trained on en, hi, te, bn and Hinglish, so it scored these languages near 0 and halved the risk. `regionalLang()` (scripts, plus Marathi and romanised Telugu/Bengali marker words) now makes `analyze()` skip the model for them; the rules decide. Test: `packages/engine/test/regional.test.ts` (29: a scam and a genuine bank message per language, scam ≥ 70, genuine < 40, English untouched). Engine suite: 30 files, 395 tests.
3. **Money-mule recruitment**, 4. **family on a "new number"**, 5. **sextortion and loan-recovery threats.** `packages/agents/src/patterns.ts`: concept combinations, never single words (for example private or edited photo + "send to your contacts"), in English, Hindi, Hinglish, Telugu, Bengali and romanised Telugu and Bengali. Findings `scam.money_mule` (warning), `scam.family_new_number` (warning with a money request, notice without), `scam.sextortion` and `scam.loan_harassment` (critical). Awareness texts ("beware", "1930", "never rent your account", "किराए पर मत दें") and messages the engine reads as safety advice are skipped. The message step's score gets a floor (55, or 70 for the threats), so such a message is never "No warning signs"; the SMS triage applies the same floor. Tests: `packages/agents/test/patterns.test.ts` (32) and two cases in `runCase.test.ts`.

How to see it: start a case with "I have recorded your video call. Pay or I will send it to all your contacts." (Scam, with the sextortion finding), or paste a Tamil or romanised Telugu KYC message on `/check` or `/case/new`.

## Phase 6+ additions (12 Dec 2026, 14:45 to 15:45)

Seven items, all done, each committed and pushed on `feat/a-agents` (a9242f8, 3c57654, a131c9c, 64bc229, 0ec2de1 with its fix 25830a4, d0a35e6, 6a0305d). Freeze checklist at 15:45: `npm run typecheck`, `npm run lint`, `npm test` (150 files, 1,450 tests) and `npm run build -w @akshi/web` pass. `git diff bootstrap` is empty for every frozen file, every `package.json` and `package-lock.json`; every file changed on this branch is in Laptop A's paths. The entry chunks hold no LangGraph, fflate, MiniSearch, three, transformers or c2pa; the SMS page and its sample are separate chunks. hi, te and bn have every key that en has in `features/agents/locales`. Not walked in a browser this time (see Known issues).

These checks are warning signs, not proof. Each finding shows a small "Why" link to its source.

| Feature                     | Where                                                              | How to see it                                                                                                                                                                                                               |
| --------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Caller and SMS sender check | `/case/caller` (Tools on `/case`), and inside every case           | The sample: a promotional header (`AX-SBIBNK-P`) about KYC that asks you to call a mobile number and share an OTP. In a case, the same findings appear under the Message step.                                              |
| SEBI @valid check           | inside every case (Message step)                                   | Check "Guaranteed returns, pay to tips.brk@va1idhdfc": warning "not a SEBI @valid handle" with a link to SEBI Check. A real-looking `abc.brk@validhdfc` gives an info finding that still says to confirm on SEBI Check.     |
| Evidence pack               | `/case/:id` → "Download evidence pack"; `/case/verify-pack`        | Download a pack from the sample case, open it on `/case/verify-pack`: every file matches. Change one byte in a file inside the ZIP and open it again: that file shows "changed".                                            |
| Look-alike websites         | `/case/lookalikes` (Tools on `/case`)                              | Needs `npm run dev:api`. Type `paytm.com` → "Find look-alikes": names that exist now, youngest first, each with "Check this link". Offline: the list of names to watch for.                                                 |
| Shop QR sticker guard       | `/payment?tab=shop`                                                | Save the shop's QR picture once, then check the counter sticker: a different UPI ID shows both, side by side.                                                                                                               |
| Agent trace                 | `/case/:id`, "Trace" under each step                               | Run any new case: each step lists its tool calls with masked input (≤ 80 characters), time and outcome. Stored at `trace:<caseId>` in safeStorage, not in the CaseFile.                                                     |
| Summary and drafts language | `/case/:id`, language chips over the summary and over "Next steps" | Switch to हिंदी: the summary (template) and the drafts change language; the app language stays the same.                                                                                                                     |
| SMS inbox triage            | `/case/sms-triage` (Tools on `/case`)                              | "Try a sample inbox": 10 received messages checked on the device, the riskiest first, filters for Scam / Suspicious and for sender or payee warnings, "Open as a case". Real file: Android app "SMS Backup & Restore", XML. |

## Afternoon additions (12 Dec 2026, 13:45 to 14:20)

Six items after Phase 5, all done, each committed and pushed on `feat/a-agents`. On 12 Dec 2026 at 14:15: `npm run typecheck`, `npm run lint`, `npm test` (135 files, 1,346 tests) and `npm run build -w @akshi/web` pass. `git diff bootstrap` is empty for every frozen file, every `package.json` and `package-lock.json`; every changed file is in Laptop A's paths. The entry chunk holds no LangGraph, fflate, MiniSearch or three. Walked on `vite preview` at 360 px and 1280 px (English, night theme): sample case, sample chat, lab; no sideways scrolling; the only console errors were `/api` 502s because no API server was running.

Underscore gap fixed (14:35): the engine's matching view (`packages/engine/src/rules/view.ts`) now drops `_` and `*` inside a word, so `a_ccount`, `block_ed` and `Veri*fy` match like `account`, `blocked` and `verify`. Two known words joined by a mark (`verify_account`) read as two words. Spans still land on the original characters. The frozen `normalizeText` in contracts is unchanged. Tests: `packages/engine/test/marks.test.ts`. Typecheck, lint and `npm test` (136 files, 1,352 tests) pass; the lab catches 30 of 30 on the sample. Freeze checklist rerun at 14:40: `npm run build -w @akshi/web` passes, `git diff bootstrap` is still empty for frozen and package files, every changed file is in Laptop A's paths, and the entry chunk holds no LangGraph, fflate, MiniSearch, three, transformers or c2pa.

| Feature                     | Where                                                                  | How to see it                                                                                                                                                                                                                                                                                             |
| --------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Why this score              | `/case/:id`, after the verdict                                         | "Try the sample case": bars per agent, then base, +10 for agreement, the media-only cap at 69, the 100 cap when it applies, the case score, with the 40 and 70 lines.                                                                                                                                     |
| Next steps (response agent) | `/case/:id`, Scam or Suspicious only                                   | Drafts for Chakshu, family on WhatsApp, the 1930 / cybercrime.gov.in complaint (with a facts checklist) and the bank. Turn on "Did money leave your account?": "Call 1930 now" moves to the top with a timer from the time given. Each draft is editable, with Copy and Share; nothing is sent by itself. |
| WhatsApp chat export        | `/case/new` (file picker takes .txt and .zip), timeline on `/case/:id` | `/case/new` → "Try a sample WhatsApp chat" (labelled Sample data). The chat timeline shows each message's risk; the turning point is message 4 of 15.                                                                                                                                                     |
| Ask the case                | `/case/:id`, "Ask about this case"                                     | With the AI second opinion on and keys set: answers cite findings, shown under the answer. Off, offline or 503: the answer comes from the FAQ on the device.                                                                                                                                              |
| Same campaign               | `/case/:id`, chips under the verdict                                   | Check two messages with the same phone or UPI ID; the second case (if the first was Scam or Suspicious) shows "Same campaign as case #…".                                                                                                                                                                 |
| Robustness lab              | `/case/robustness`, from "Tools" on `/case`                            | "Use a sample message" → "Make 30 disguises and check them": 30 of 30 caught on the sample (lowest score 55).                                                                                                                                                                                             |

## Ready to merge (12 Dec 2026)

`feat/a-agents` is clean. On 12 Dec 2026:

- `npm run typecheck`, `npm run lint`, `npm test` (121 files, 1,263 tests) and `npm run build -w @akshi/web` pass.
- Every file changed since `bootstrap` passes `prettier --check`. The 311 files that `prettier --check .` flags are kit and reference files untouched since the bootstrap; they were left alone.
- `git diff bootstrap` is empty for every frozen file (SPEC §6.2), every `package.json` and `package-lock.json`. Every changed file is in Laptop A's paths (SPEC §6.1).
- Searched A's paths: no TODO or FIXME. One `console.log`, the kit's one-line request log in `api/_lib/http.ts`, kept on purpose. "Akshi" appears only in code comments, an internal model format id (`akshi-lr-v1`) and temp-folder names, never in what people see. The product name comes from `BRAND` everywhere, including the fixture script and the case test.
- Every page below was walked in Chromium at 360 px and 1280 px, in night and day themes, in Hindi and English:
  - No raw i18n keys and no sideways scrolling.
  - Loading, "not on this device" and error states are present.
  - Only one console error: the kit's `/api/domain-age` 400 for `.example` domains.
- Offline on the production build (service worker in control, OCR used once while online):
  - A case still runs: the link check is skipped with "needs the internet" and similar scams use words.
  - The email check shows the DMARC policy as "Not looked up".
  - The APK and payment samples work.
  - No `/api` calls are made.

| Feature                | Route                                             | How to see it                                                                                                                                                       |
| ---------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cases                  | `/case`, `/case/new`, `/case/:id`                 | `/case` → "Try the sample case"; or paste a message with a link on `/case/new` → "Start checking". `?print=1` on a case is the report.                              |
| Similar sample scams   | on every case                                     | Start a case with a KYC message: "Similar sample scams" lists up to 3. By meaning only with the AI second opinion on (Settings) and `GEMINI_EMBED_MODEL` set.       |
| Payment screenshot     | `/payment`, `/payment/:id`                        | `/payment` → a sample receipt ("11-digit reference" or "Still pending" show problems). "Add to a case" from the report.                                             |
| Email check            | `/modules/email-auth` (Modules menu)              | "Bank name, other address" shows problems; "Signed newsletter" is confirmed. Paste headers of a real email (Gmail: ⋮ → Show original) to see the live DMARC policy. |
| APK check              | `/modules/apk` (Modules menu)                     | "A made-up KYC app" lists 6 watched permissions and 2 services. Choose any .apk, .apks or .xapk up to 100 MB; it is read on the device.                             |
| Link intel and DNS API | `/api/intel/url?url=…`, `/api/intel/dns?domain=…` | Used by cases and the email check. `npm run dev:api`, then open them in a browser.                                                                                  |
| Case summary API       | `POST /api/case/summary`                          | Used by a case when the AI second opinion is on and a Groq or Gemini key is set; 503 without keys.                                                                  |
| Embedding API          | `POST /api/embed`                                 | Used by similar scams with the AI second opinion on; 503 without `GEMINI_API_KEY` and `GEMINI_EMBED_MODEL`.                                                         |

## Done

### Phase 6+ additions (12 Dec 2026)

1. **Caller and SMS sender check.** `packages/agents/src/india/`: `classifyNumber` (1600/1601 service series, 140 telemarketing, mobile, toll free, foreign with country code), `numbersIn` (skips amounts and dates), `parseHeader` (`VM-SBIBNK-S`: operator, circle, entity, suffix P/S/T/G), `headerBrands` (the engine's `BRANDS` tokens). `callerFindings` gives `india.bank_from_mobile`, `india.foreign_number`, `india.telemarketing_otp`, `india.service_number` (info), `india.promo_header_sensitive`, `india.header_brand_mismatch`. The message agent adds them; the score is unchanged. Page `pages/CallerPage.tsx`. 25 agent tests, 3 web tests.
2. **SEBI @valid check.** `india/valid.ts`: `readHandle` (valid, look-alike such as `@va1id` or `@valld`, other, invalid; case and spaces ignored), categories `brk` and `mf`. On an investment or task pitch, a payee that is not `@valid…` gives `india.investment_not_valid_handle` (warning), a `@valid` one gives `india.valid_handle` (info) with SEBI Check. 11 tests.
3. **Evidence pack.** `packages/agents/src/pack/` (loaded with `import()`): `buildEvidencePack` writes `case.json`, `evidence/<sha8>-<name>`, `manifest.json` (format `evidence-pack-v1`, SHA-256 per file) and `README.txt` in English plus the person's language (certutil and shasum commands, 1930 and cybercrime.gov.in). Only originals whose hash matches go in. `verifyEvidencePack` reports match, changed, missing, not included, extra files and a case.json that disagrees with the manifest. 200 MB cap. 7 agent tests (round trip, changed file, missing file, extra file), 3 web tests.
4. **Look-alike websites.** Generator in `packages/engine/src/links/lookalikes.ts` (≤ 60 deterministic names: omission, repetition, swap, keyboard, homoglyph with Cyrillic as punycode, hyphen, TLD, affix; round robin across kinds). `GET /api/intel/lookalikes?domain=` (`api/intel/lookalikes.ts`, `api/_lib/a/lookalikes.ts`): rate bucket `intel`, `checkTarget` and the registrable domain, DoH A/AAAA with 8 at a time inside 7 s (`partial` when time ran out), RDAP age for the first 10 that exist, cache 15 min. Page `pages/LookalikesPage.tsx`. 6 engine tests, 14 API tests (fake DoH and RDAP), 3 web tests.
5. **Shop QR sticker guard.** `packages/agents/src/payment/sticker.ts` (`readShopQr`, `compareSticker`: same, different UPI ID, different name). Tab on `/payment` (`payment/ShopQrGuard.tsx`): the saved QR lives in safeStorage (`agents.shopQr`); pictures are decoded with the kit's `decodeImageFile`, loaded with `import()`. 6 agent tests, 4 web tests.
6. **Agent trace and language switch.** `packages/agents/src/trace.ts`: `traceTools` wraps the toolbox per agent and records tool, masked input summary (≤ 80 characters), duration and outcome; `runCase(..., { trace })`. `case/trace.ts` stores it at `trace:<caseId>`; `Timeline.tsx` shows a collapsible "Trace" per step. `LangPicker` over the summary (`templateSummary` in that language; the AI tag hides) and over "Next steps" (drafts in en, hi, te, bn). 4 agent tests, 4 web tests.
7. **SMS inbox triage (stretch).** `packages/agents/src/sms/`: `parseSmsBackup` (received messages only, newest first, at most 2,000, 30 MB cap; entities decoded), `triageRow` (engine offline plus items 1 and 2 with the address as sender), `topRows` (top 20 with filters), `caseText`. Page `pages/SmsTriagePage.tsx` checks at most 1,000 messages in batches of 20; "Open as a case" hands the message to `/case/new`. Sample: `packages/agents/fixtures/sms-backup-sample.ts` (11 made-up messages, one sent). 5 agent tests, 3 web tests.

### Afternoon additions (12 Dec 2026)

1. **Why this score.** `explainReconcile(c)` in `packages/agents/src/explain.ts` replays §3.4 step by step. It is written apart from `reconcile()`, and a test checks both agree on the two fixtures and on 2,000 generated cases (nulls, fractions, the edges at 40, 69, 70 and 100). `case/WhyScore.tsx` draws it. 7 agent tests, 2 web tests.
2. **Response agent.** `packages/agents/src/response/`: `buildDrafts(facts)` fills four templates in en, hi, te and bn from the case (result, finding titles in the person's language, phones, UPI IDs, websites, evidence hashes, money lost); missing facts stay as `[slots]`. `actionOrder(moneyLost)` puts `call_1930` first, then the bank. `goldenHour()` counts minutes from the time given. `case/NextSteps.tsx` keeps the money answer per case in `safeLocalStorage` (`agents.moneyLost.<caseId>`). 14 agent tests (filling, ordering, every slot filled in four languages, no "safe/fake/real"), 3 web tests (order, no fetch, edits and undo).
3. **WhatsApp chat export.** `packages/agents/src/chat/`: `parseChat` (Android and iPhone lines, day or month first decided for the whole file, 12 and 24 hour, Hindi am/pm words, multi-line messages, system notes, media placeholders, direction marks), `readChatExport` (.txt, or the chat inside a .zip with fflate, 10 MB cap), `chatChunks`, `turningPoint`. The planner treats a .zip or a .txt that looks like a chat as one input: evidence is the hash of the file as given, the messages go to the message agent in pieces of 18,000 characters (at most 10), so links reach the link agent and phones and UPI IDs reach the entities. Finding `plan.chat_export` (info) marks it. `case/ChatTimeline.tsx` reads the stored original again and runs the engine offline on each message (at most 400). Sample: `packages/agents/fixtures/whatsapp-sample.ts`, loaded with `loadChat().loadChatSample()`. 15 agent tests, 3 web tests.
4. **Ask the case.** `POST /api/case/ask` (`api/case/ask.ts`, `api/_lib/a/case-ask.ts`): rate bucket `case`, 32 KB body, zod request `{ lang, question, verdict?, findings: { id, level, title }[] }`, response `{ answer, citedFindingIds }`. Same guard as the summary (`rejectReason`) plus: at least one citation, every cited id in the request. A model answer with `related: false` becomes a fixed refusal in the person's language. The client sends short ids (`f1`…), masks the question and titles, and only with the AI second opinion on. Offline or 503: `createFaqSearch` (MiniSearch over the kit FAQ, `packages/agents/src/ask/faq.ts`). 13 API tests, 3 FAQ tests, 4 web tests.
5. **Same campaign.** `packages/agents/src/campaign.ts`: earlier non-sample cases with Scam or Suspicious that share a phone, UPI ID or website. `Toolbox.earlierCases?()` (optional) reads `db.cases`; `CaseInput.earlierCases` still works and both are merged. Finding `intel.same_campaign` (warning if an earlier case was Scam, else notice) lists `Case <id> shares …` lines; `campaignCaseIds()` reads them back for the chips. The score is unchanged (§3.4: only `seen_before` adds 20). 4 agent tests, 2 web tests.
6. **Robustness lab.** `packages/agents/src/robust/variants.ts`: `disguise(message)` gives 30 deterministic variants (10 techniques × 3 strengths, seeded from the message); `summarizeLab` counts risk ≥ 40 as caught. Page `pages/RobustnessPage.tsx`. 10 agent tests (one runs the real engine: at least 60% caught), 3 web tests.

### Phase 0: bootstrap (tag `bootstrap`, commit 2685653, 11 Dec 2026)

- Repo hygiene: `CLAUDE.md`, `.claude/settings.json`, `.githooks/commit-msg` with the root `prepare` script, progress logs, `.env.example`, five rate-limit buckets, `features` flags in `/api/health`.
- Contracts: `brand.ts`, `hash.ts`, `snow.ts` (SPEC §7.1–§7.3 and the HTTP bodies), eight fixtures in `packages/contracts/fixtures/snow/`.
- Packages: `@akshi/agents` (`runCase` placeholder and the `Toolbox` type), `@akshi/media` (stub and contract test), `@akshi/extension` (builds, loads an empty popup).
- All §2.4 dependencies installed once. LangGraph web, Louvain, PageRank and MiniSearch were run in a throwaway script.
- Web wiring: feature folders, registry, 16 placeholder routes, navigation, handoff, i18n namespaces and `{{app}}`, Dexie version 4, PWA manifest from `BRAND`, `nav.*` and `navDesc.*` in four languages.
- Verified: typecheck, lint, 913 tests (three full runs in a row), web, extension and API builds; Playwright on desktop and mobile Chrome: 63 passed, 37 skipped by the kit's own per-project rules. A fresh clone installs, typechecks and builds.

### Phase 1: investigation agents (`packages/agents`)

- `runCase`, `reconcile`, `templateSummary` and `loadAgents` (SPEC_A §3). The graph runs on `@langchain/langgraph/web`; the state-machine fallback was not needed.
- Planner classification, all nine agents, findings with stable ids, the §3.4 rules, summaries in four languages, abort, and a step that fails without stopping the case.
- 111 tests: every reconciliation rule, each input type, the digital-arrest inputs with the fixtures as tool outputs (same verdict, risk and confidence as the fixture), offline, every tool failing, aborted.
- Checked once by hand in Chromium with a Vite bundle: a case runs and aborts; LangGraph is a separate chunk (252 KB gzipped) loaded by the first case or `loadAgents()`.

### Phase 2: link check, case summary and web toolbox

- `GET /api/intel/url`, `GET /api/intel/dns` and `POST /api/case/summary` (SPEC_A §4); helpers in `api/_lib/a/`.
- `apps/web/src/features/agents/toolbox.ts`: `createToolbox({ signal, useModel })` (SPEC_A §5). Used by the case pages (Phase 3).
- Engine: `brandsNamed` and `foreignBrands` are exported for the page scanner. The product name in the engine strings and the link-check user agent comes from `BRAND`.
- Tests: link check 57, case summary 29, toolbox 14, engine 5. All 1,128 tests, typecheck, lint, web build and API bundles pass.

Local run on 11 Dec 2026 with `npm run dev:api`. This is the result without API keys. All three answers are valid `LinkIntel`.

| Lookup            | `https://sbi.bank.in/`            | `https://bit.ly/`            | `https://example.com/`            |
| ----------------- | --------------------------------- | ---------------------------- | --------------------------------- |
| Redirects         | none                              | 1, to `https://bitly.com/`   | none                              |
| Domain age        | 487 days                          | 8,430 days                   | 11,442 days                       |
| Safe Browsing     | not checked (no key)              | not checked (no key)         | not checked (no key)              |
| First certificate | null (crt.sh failed)              | null (crt.sh failed)         | null (crt.sh failed)              |
| DNS               | resolves, MX, DMARC `p=reject`    | resolves, MX, DMARC `p=none` | resolves, no MX, DMARC `p=reject` |
| Page              | read; names SBI, BHIM, UIDAI, RBI | read; no brands              | read; no brands                   |
| Findings, risk    | none, 0                           | none, 15 (short link)        | none, 0                           |

- `https://tinyurl.com/example` was followed to `https://www.example.com/`, and the facts are those of `example.com`.
- `https://sbi.co.in/` redirects our checker to `https://sbi.bank.in/missing.html`, which is not a page we can read (`fetched: false`). The other lookups work.
- `/api/intel/dns?domain=sbi.co.in` found SPF, DMARC and MX. `/api/case/summary` answers 503 without a key, as planned.
- Time per link: 0.5 to 0.9 s when crt.sh fails at once, 4 to 5 s when it hangs.

### Phase 3: case pages (`apps/web/src/features/agents/`)

- `/case` (list, empty state, sample case), `/case/new` (`?h=` handoff or its own form with text and up to 10 files) and `/case/:id` (verdict, live timeline, tabs per agent, evidence with copy and verify, similar sample scams, actions). `/case/:id?print=1` is the printable report.
- A run belongs to `case/runs.ts`, not to a page, so it goes on while the person uses other pages. Every update is saved to `db.cases`, originals to `db.evidenceBlobs`, and reports to `db.mediaReports`, `db.voiceReports` and `db.paymentReports`, so `/media/:id` and `/voice/:id` can open them.
- Strings complete in en, hi, te and bn, with a title for every finding id.
- API keys: Groq and Gemini are in `.env` on Laptop A and answer. `/api/case/summary` works live in en and hi. Models: `GROQ_MODEL=openai/gpt-oss-120b`, `GEMINI_MODEL=gemini-3.1-flash-lite`.
- Run in Chromium on 11 Dec 2026 (`npm run dev`): a message with an `example.com` link, a photo and an audio file finished in 4.2 s with real Message, Link and AI summary steps; Media and Voice showed "Not available on this branch". Verify found all three originals unchanged, and changed after their stored copies were replaced. Checked at 360 px and 1280 px, day and night, English and Telugu, and as a PDF.

### Phase 4: payment screenshot checker (SPEC_A §7)

- `packages/agents/src/payment/`: `parseReceipt` (amount, reference, date, payee, payer, status, app) and `checkReceipt` (the eight checks and the outcome), pure functions on an OCR result.
- `checkPayment(file, lang)` in `features/agents/payment/check.ts`, used by `/payment` and, through the toolbox, by the payment agent in cases.
- `/payment` (drop or choose, `?h=` handoff, four samples, OCR progress, the last five checks) and `/payment/:id` (fields, checks with notes, the text that was read, "Add to a case"). Reports are saved in `db.paymentReports`. The payment tab of a case uses the same parts and links to the report. Strings in en, hi, te and bn.
- `npx tsx scripts/build-payment-samples.ts` renders `data/payments/receipt.html` to the four PNGs and `samples.json` in `apps/web/public/samples/payments/`.
- Tests: 22 on fields, checks, outcomes and the ₹ sign; 17 on the pages and `checkPayment`.

Run in Chromium on the dev server on 11 Dec 2026, real OCR, English and Hindi, 0.4 to 1.2 s each. Every field was read correctly on all four.

| Sample                  | Outcome         | Failed check | Note                                                                                   |
| ----------------------- | --------------- | ------------ | -------------------------------------------------------------------------------------- |
| `genuine`               | no issues found | none         | `EDITED_REGION` and `METADATA` are unknown on this branch                              |
| `edited-amount`         | no issues found | none         | `EDITED_REGION` stays unknown after the merge: ELA skips screenshots (see Final merge) |
| `pending-shown-as-paid` | issues found    | STATUS_TEXT  |                                                                                        |
| `bad-utr`               | issues found    | UTR_FORMAT   | in a case: risk 75, as SPEC_A §3.4 sets it                                             |

### Phase 5: email, similar scams and APK reader (SPEC_A §8)

All three items are done. Each one is in the Modules menu (or, for similar scams, on every case) and was tried on the dev server on 12 Dec 2026.

- **Email authenticity, `/modules/email-auth`** (§8.1). `packages/agents/src/email/` has pure functions:
  - `parseHeaders` reads headers (RFC 2047 words, folded lines) and the trusted Authentication-Results.
  - `readBody` reads MIME parts (base64 and quoted-printable) and turns HTML into text.
  - `checkEmail` gives the findings: brand in the sender name with another domain, name that is an address, SPF, DKIM and DMARC fails, nothing confirmed, Reply-To and Return-Path on other domains, and a missing or `p=none` DMARC policy (via `/api/intel/dns`, online and for public domains only).
  - The page accepts pasted text, an .eml or .txt file (5 MB) and `?h=`. It has two samples on `.example` domains. When the body is there, the kit's analysis runs on it as an email.
  - Strings in four languages. Tests: 17 in agents, 5 on the page.
  - Live check: `sbi.co.in` gives DMARC policy `reject`. The spoof sample shows problems; the signed sample shows confirmed.
- **Similar sample scams** (§8.2), on every case.
  - `packages/agents/src/similar/` builds the corpus (the kit's campaign samples, 4 per group, and the pattern cards in each language) and runs MiniSearch BM25 over it.
  - Scores are normalised by the query's score against itself. With stored vectors, the score is 0.5 × words + 0.5 × cosine.
  - `npx tsx scripts/build-embeddings.ts` writes `packages/agents/data/embeddings.json`: 304 vectors from `gemini-embedding-001`, 768 dimensions, int8 in base64, 320 KB.
  - `POST /api/embed` uses the AI SDK `embed`, rate bucket `embed`, a 16 KB body limit, and masks personal details again.
  - `npx tsx scripts/tune-similar.ts` prints the scores for 10 queries.
  - The toolbox's `similar()` uses it. Tests: corpus and search in agents, 4 in web, 5 on the API.
  - Live check: a KYC message case lists 3 KYC and APK sample scams.
- **APK permission reader, `/modules/apk`** (§8.3).
  - `packages/agents/src/apk/` has `readManifest`, a bounds-checked parser for binary AndroidManifest.xml. It reads UTF-8 and UTF-16 string pools, and uses the resource map when a packer blanks the attribute names.
  - `readApk` unzips with fflate, decompressing only the manifest. It has a 100 MB cap and opens `base.apk` inside .apks or .xapk bundles. It also reads a bare binary manifest.
  - The page lists the 9 watched permissions, each with a one-line explanation; accessibility and notification-listener services; and the other permissions in a fold.
  - `writeManifest` and `sampleApk` build the synthetic test buffer and the page's made-up "KYC update" sample.
  - Nothing is run or uploaded: the browser run made no `/api` requests. fflate is its own 21 KB chunk.
  - Tests: 14 in agents (including every truncation and byte flip), 5 on the page.
  - Live check: F-Droid 2.0.3 (12.8 MB) is read in about 70 ms and shows REQUEST_INSTALL_PACKAGES and QUERY_ALL_PACKAGES. An honest app store needs both, which is why the page says honest apps can need them too.
- `runCase.test.ts` loads LangGraph once in `beforeAll` (30 s). Under the full suite, the cold import pushed the first test over 5 s.

## In progress

- Nothing.

## Deferred

- Phase 6+: the evidence pack, the trace and the SMS triage are not in the print report. The trace is not in "Export as JSON" (it lives beside the case).
- Phase 6+: the SMS triage reads only "SMS Backup & Restore" XML (no MMS, no iPhone export) and checks at most 1,000 received messages.
- Phase 6+: the caller check does not look numbers up anywhere (no Sanchar Saathi or DND lookup); it reads the number's shape only.

- Afternoon: the optional LLM polish of the response drafts was not built; the drafts are templates only.
- Afternoon: the print report does not include the score waterfall, the drafts or the chat timeline.
- Nothing from Phase 5. Not done in §8 extras: a link from the email page into a case (the email page stands alone), and .aab files (not installable, so not checked).
- Playwright on Edge was not run in the bootstrap (the project exists: `--project=desktop-edge`).

## Known issues

- Regional packs (mr, ta, kn, ml, gu, te-latn, bn-latn) and the scam-pattern phrases in hi, te and bn were written by AI. They are marked `_review: pending` and need a native reader for each language before anyone relies on them. Only a handful of made-up messages per language were tested.
- Tamil, Kannada, Malayalam and Gujarati texts get the rules only: no model score, and signal labels in the app language (the UI has en, hi, te, bn). Plain `/check` results show the engine signals; the `scam.*` pattern findings appear in cases and in the SMS triage only.
- The scam-pattern findings have no "Why" link: no official source page was opened for them today. Their advice repeats 1930 and cybercrime.gov.in, as elsewhere.

- Phase 6+ sources: the TRAI press release PDF (`PR_No.135of2025.pdf`) could not be read as text here, so the wording about 1600/1601 for banks and 140 for telemarketing comes from the brief, not from the PDF. Open it once before the demo. A TRAI press release list entry "TRAI extends use of the 1601-series … Phase-II" (PR No. 164 of 2026) was seen but not opened.
- Phase 6+: no TRAI page on the SMS header suffixes (P, S, T, G) was found, so the "Why" link for header findings goes to a Zoho help page. Replace it if a TRAI or DLT page turns up.
- Phase 6+: SEBI PR No. 64/2025 gives the category `.brk` for brokers (the brief said `bkr`); the code uses `brk` and `mf`.
- Phase 6+: the look-alike hunter was tested with a fake DoH and RDAP only; no live run was made today. DoH answers can be slow; a run that hits the 7 s limit says "partial".
- Phase 6+: the trace lives in safeStorage (localStorage), so it is lost with site data and is not on another device; very long cases keep the last 300 entries.
- Phase 6+: the hi, te and bn strings for the caller check, evidence pack and its README, look-alikes, shop QR, trace, language picker and SMS triage were written by AI and need a native reader.
- Phase 6+: the new pages were checked by tests and the build only; they were not walked at 360 px or in the day theme in a browser this time.

- The response drafts, the chat strings, the lab strings and the score strings in hi, te and bn were written by AI and need a native reader (`_review: pending` covers them).
- The Chakshu address used is `https://sancharsaathi.gov.in/sfc/`, and the 1930 complaint links to `https://cybercrime.gov.in/`. Both were written from memory, not opened today; open them once before the demo.
- The chat timeline needs the stored original. Without IndexedDB, after a reload, it says the file is not on this device. It checks at most 400 messages.
- The money-lost answer lives in localStorage, not in the case, so "Export as JSON" does not include it.
- "Ask the case" was tested with fake providers only; no live Groq or Gemini call was made today.
- `SAFE_BROWSING_API_KEY` is still empty, so Safe Browsing was tested with fakes only. The request follows Google's v4 docs; the platform value `ANY_PLATFORM` was not confirmed with a live call. Without the key a link shows "not checked", never "clean".
- On the dev server (`npm run dev`), going offline also blocks Vite's lazy modules and the sample images, so a new case, the APK sample and the payment sample fail there. The built site works offline (above). Test offline on `vite preview` or the deployed site.
- The sample case's title and the agents' one-line summaries stay in English in other languages: the title comes from the frozen fixture, the summaries are one English string in the contract.
- Engine fuzz test: input #400 (50 KB chat) takes about 1.2 s on Laptop A when every core is busy, over its 1 s limit. The untouched kit fails the same way there. The engine tests now run after the other projects (`sequence.groupOrder` in `packages/engine/vitest.config.ts`); the limit is unchanged. If it still fails on a slower laptop, close other programs or run `npx vitest run --project @akshi/engine`.
- `npm audit`: after the final merge's `npm audit fix`, 4 moderate advisories remain (dev tools only; they need `--force`, which is breaking). The critical `cross-spawn` one is fixed.
- `nav.*` and `navDesc.*` in hi, te and bn were written by AI and need a native reader.
- Vercel is not connected to the repository yet, so there are no preview URLs.
- Any photo with more than 25 characters of readable text counts as a message screenshot (SPEC_A §3.3), so it gets only the quick metadata check, not the AI-image model. A sample "police ID" with a lot of text would miss the demo's AI-image signal: keep the text on that image to 25 characters or less, or change the rule before the demo.
- The hi, te and bn case summaries were written by AI and need a native reader.

- crt.sh was overloaded on 11 Dec 2026: 404, 502 or no answer. One request worked after 6.8 s (493 certificates, read correctly), but our limit is 4 s. Expect `certFirstSeen: null` in most cases, so do not build the demo on it.
- The page scanner reads the HTML as delivered. A login form that a script draws later is not seen.
- Some sites refuse automated visitors or send them to an error page; then `page.fetched` is false.
- The domain of a site builder (`something.vercel.app`) is the builder's, so its age says nothing about the page.
- The words the summary guard rejects in hi, te and bn need a native reader. So do the case page strings (`features/agents/locales`, marked `_review: pending`).
- Each agent's one-line summary in the timeline is English in every language, because the contract has one English string. Finding titles are translated.
- The first case after a fresh `npm run dev` could end as "Check stopped" when Vite found LangGraph late and reloaded the page. On merged `main` with a cold Vite cache this no longer happens (checked at the final merge).
- The sample case's photo and voice note have no original file, so Verify says they cannot be compared. Its text and QR code can be verified.
- Without IndexedDB (some private windows) cases last until the tab closes.

- The payment checker was tried on our four made-up receipts only, not on screenshots of real payment apps. Other fonts, colours and layouts may lose a field; a lost field gives "could not tell", not a failure.
- The app's OCR does not know the ₹ sign. Where the shape of the sign is not recognised, an amount next to it can be read with an extra first digit (`₹1,250` as `21,250`).
- Sample receipts are dated 10 Dec 2026, 09:41 pm. On a device whose clock is earlier, `TIME_PLAUSIBLE` fails on them.
- On a receipt in Hindi, Telugu or Bengali, amounts in words are not read, only figures.

- Similar scams by words alone (offline, or without the AI second opinion) miss Hindi and Telugu messages. Their best scores were 0.084 or below, under the 0.15 limit. Meaning (embeddings) finds them.
- `GEMINI_EMBED_MODEL=gemini-embedding-001` is set in the local `.env` only. Vercel needs it too, with `GEMINI_API_KEY`. Without them, `/api/embed` answers 503 and cases use words only.
- After changing the samples or the patterns, run `scripts/build-embeddings.ts` again. Documents without a vector fall back to words only. The web test "every document has a vector" catches this.
- On the email page with the `.example` samples, the kit's own `/api/domain-age` call answers 400 in the console. This is harmless; it is the kit's analysis, not ours.
- The email check trusts only the topmost Authentication-Results, as the receiving server wrote it. Headers copied from a forwarded email show the forwarder's checks.
- The APK reader lists what the manifest declares. Code loaded later, and permissions granted to another app by the same developer (shared user id), are not seen. The 100 MB cap leaves out some large games.
- The APK strings and the email strings in hi, te and bn were written by AI and need a native reader (`_review: pending`).

## Decisions

Regional languages and patterns:

- New languages are lexicon packs, not app languages: `LANGS` and `detectedLang` are frozen in contracts.
- The model layer is skipped for text in a language it was not trained on; a near-zero score there was noise, not evidence.
- New scam patterns are agent findings (contracts' SIGNAL_IDS are frozen). Unlike the India sender checks, they set a floor on the message step, because a sextortion or mule message with no engine signal would otherwise read "No warning signs found". The floors are 55 (Suspicious) and 70 (Scam), as `voiceRisk` already adds 10 for a demand pattern.

Phase 6+:

- No new engine SIGNAL ids (contracts are frozen): the India checks are agent findings with free-form ids (`india.*`) and do not change the score.
- The look-alike generator lives in `packages/engine`, because the API's build cannot import `@akshi/agents`; agents re-exports it and mirrors the response schema.
- The trace is stored beside the case (`trace:<caseId>`), not in the CaseFile, so the contract and saved cases are unchanged.
- The summary in another language is the template summary, never a second AI call; the AI tag hides when it is shown.
- The SMS sample has no real phone numbers; the bank message says "the number on the back of your card".
- An evidence pack is stored without compression, so `certutil` and `shasum` hashes of the unpacked files match the manifest.
- New pages are group-less child routes of `case` and are linked only from the Tools section on `/case`.

Afternoon:

- Marks inside words are undone in the engine's matching view, not in `normalizeText`: contracts are frozen, and the view already undoes spaced, dotted and repeated letters with a map back to the original text.
- `/case/robustness` is a child route of `case` in `features/agents/index.ts` (index → list). The frozen `routes.tsx` test requires every top-level feature route to be in `ROUTE_PATHS`, which lists `/case` but not `/case/robustness`. No menu entry: the menu labels are B's.
- `packages/agents/tsconfig.json` now includes `fixtures` (A's package config, not a frozen root config), because the sample chat lives in `packages/agents/fixtures/` as asked.
- Sample chat cases are saved with `sample: true` (`startCase(input, { sample: true })`), so they get the Sample data label and never join a campaign.
- Chat exports: the evidence kind is `text` (the contract has no chat kind), with the file name as label and the hash of the .txt or .zip as given.
- The sample chat starts with three ordinary messages: the engine already scores the first job pitch at 40, so without them the turning point was message 1.
- Ask the case: the request has an optional `verdict` so the guard's "do not call it a scam" rule can apply; ids are the client's `f1`…`f40`, not finding ids, which can repeat.
- Same campaign does not change the score; it explains. Matching ignores sample cases, cases with "No warning signs found" and the case itself.
- The waterfall's base bar names the first agent (in agent order) with the highest score.
  Phase 5:

- Email: only the Authentication-Results at the top (and later ones from the same server) count. Any sender can add one lower down. Fallbacks, in order: Gmail's "Show original" table, `Received-SPF`, then the DKIM `d=` domain shown as unchecked.
- Email: softfail, neutral and policy count as "weak", and are not a fail. An SPF or DKIM fail is only a notice when DMARC passed, since forwarding breaks SPF.
- Email: no outcome has a tick. "Confirmed" says a domain can belong to a scammer too.
- Similar scams: the query is embedded only when the AI second opinion is on, because the app promises that nothing leaves the device otherwise. The text is masked before it is sent and again on the server. A vector is used only when the model and size match `embeddings.json`.
- Similar thresholds were chosen from 10 sample queries (`scripts/tune-similar.ts`): 6 scams, including one in Hindi and one in Telugu, and 4 ordinary messages, one in Bengali:
  - With vectors: scam cosines were 0.866 to 0.936, ordinary messages at most 0.794. Hybrid scores were 0.46 to 0.67 for scams and at most 0.439 for ordinary messages, so the limit is `MIN_HYBRID = 0.45`.
  - Words only: the best scam scores were 0.265 to 0.483 for the English scams, ordinary messages at most 0.095, so the limit is `MIN_BM25 = 0.15`.
  - Top 3 are shown.
- Embedding model `gemini-embedding-001`, task `SEMANTIC_SIMILARITY`, 768 dimensions (Matryoshka cut), stored as int8 (scaled per vector).
- APK: the watched list is SPEC_A §8.3's nine. A permission counts only under `android.permission.`, so `com.evil.READ_SMS` is not watched. Services count only with BIND_ACCESSIBILITY_SERVICE or BIND_NOTIFICATION_LISTENER_SERVICE.
- APK: a manifest that cannot be read is its own outcome, with a warning. Some harmful apps damage it on purpose to break checkers.
- APK: no outcome says "safe". Without watched permissions, the page says this does not make the app harmless. The sample is labelled sample data and holds no code.
- `Placeholder.tsx` is removed: every page of Laptop A is built.

Phase 4:

- English OCR runs first, for every language: receipts print references in Latin digits, and the Hindi model dropped one of the 12. The person's language follows when fewer than four of five fields were read, and is used only if it reads more.
- The ₹ sign is found by its shape (two bars, no foot) and the digits after it are read again, at 40 px height; larger digits came back wrong ("500" as "900"). A second read below 80% confidence is left out.
- A picture that is hard to read (OCR confidence under 55) never fails `UTR_FORMAT` or `AMOUNT_CONSISTENT`: one misread digit must not become an accusation.
- A reference with letters, or a "Transaction ID" that is not 12 digits, is an app's or a bank's own id and is not judged. A label that says UTR or UPI Ref is.
- Other apps' names on the payee and payer lines are ignored in `APP_LAYOUT_TEXT`: "PhonePe • name@ybl" is normal on another app's receipt.
- `unreadable` also when no amount, reference or status was found. "No problems found" for a holiday photo would say too much.
- "No problems found" has no tick and says that a made-up receipt can pass every check.
- The picture is kept in memory only, for "Add to a case". After a reload the person chooses it again. In a case, the original is stored as evidence, as before.
- The samples show no amount in words, so `edited-amount` depends on `EDITED_REGION` alone and shows what that check adds.
- The samples are named "Complete receipt", "Changed amount", "Still pending" and "11-digit reference" on screen; the file id `genuine` is never shown.
- The check notes are English in the contract. In hi, te and bn the pages show a general sentence (`findings.note.*`) without the figures.

Phase 3:

- The AI summary only describes. The verdict sentence before it and the advice after it are ours (`withOurAdvice`). In a live test, a model turned the finding "tells you not to talk to anyone" into advice to do that.
- No verdict is shown until the results were weighed up, and "could not be checked" has its own header. `verdict` starts as `no_signs`, which would read as a result.
- A case whose page was closed while checking is shown as stopped; it does not resume.
- Originals are matched to evidence by SHA-256, because the planner gives the evidence ids.
- The WhatsApp message holds the result and our summary, never the case title, which quotes the sender.
- "Download report" opens `?print=1` and the print dialog; the browser saves the PDF.
- The case title ends at a whole word. `Evidence.label` stays the first 60 characters, as in the contract.

Phase 2:

- The link check finishes within 5 s, not 8: the link agent waits 6 s (§3.3) and would lose a later answer. Domain age and certificate start before the redirects are known.
- Safe Browsing uses v4 (JSON documented, no shutdown announced). Every address on the way is checked. Google allows a warning only while its answer is valid, so the cache time drops to that (about 5 minutes) when there is a match. A saved case shows the result as it was when checked.
- The base risk is the higher of the link and its destination. When the destination is worse, there is a finding: `link.risky_destination` (new id).
- `link.password_form` and `link.brand_mismatch` together add 20 once. A brand in the title alone is a `notice`, because news sites name banks too; with a password form it is a `warning`. Bank and government sites never count as a mismatch.
- Findings never quote the page, so page text cannot reach the AI through them.
- `finalUrl` is null when the link leads to anything but a public http(s) address.
- The summary guard also rejects "1930" unless a finding contains it (§4.3 allows no new numbers). The app's own summary names 1930.
- The AI summary needs the AI second opinion switched on, because the app promises that nothing leaves the device otherwise. For the demo, turn it on in Settings. The link check runs whenever the person is online, like the kit's link expansion.
- Before a link is sent, the toolbox removes the user name, the fragment and query values that look like personal details. The path stays, or short links would break.
- `analyzeText` runs without link expansion and domain age: the link agent does both, and one fact must not count as two agents agreeing.

Phase 1:

- `message → link` is a subgraph, because LangGraph finishes all parallel nodes before the next ones start; as plain nodes, the link check would wait for a slow voice note.
- The graph state holds only routing. The CaseFile lives in a small store, so parallel steps can show "running" without overwriting each other.
- `Toolbox` has one extra, optional tool, `analyzeVideo`: §3.1 has no tool for video although the planner routes it. `CaseInput` has an optional `earlierCases` for the Intel agent; sample cases and cases that were not scams are ignored.
- The model choice is the toolbox's: it adds `useModel` from the person's Media Lab setting. The agents never ask for it.
- Offline or not-available checks end as `skipped` with the reason; `failed` means a tool threw. If nothing could be checked, the summary says so instead of "No warning signs found".
- Findings on message screenshots from `quickImageSignals` are shown but not scored: §3.4 gives no risk for them.
- `entities.domains` leaves out official sites and link shorteners, so unrelated cases are not joined through them. Official links are still looked up, after the doubtful ones (at most 5 in all).
- An aborted run rejects with the signal's reason, after one last update that ends the open steps.
- New finding id: `plan.unreadable_input` (info).

Phase 0:

- `.claude/settings.json` also sets `attribution.sessionUrl: false` (the docs list three parts now, not two).
- Fixtures come from `npm run snow-fixtures` (`scripts/build-snow-fixtures.ts`). Scores come from the real engine, case numbers follow SPEC_A §3.4. Edit the script, not the JSON.
- `scanIds` is `[]` in both case fixtures, because no matching scan exists in `db.scans`. File hashes in fixtures are of a stand-in text; text and QR evidence hashes are real.
- The link finding for a new certificate is `link.new_certificate` (SPEC_A §3.5 gives no id for it).
- `@akshi/contracts/brand` is an extra entry point that does not load zod.
- `/guardian` is in the Learn menu. `PRIMARY` in `nav.ts` holds the six main pages; they show in the command palette until B places them in the shell.
- `clearHistory()` (used by `?demo=1`) keeps `db.guardian`, as it keeps the trusted contact. "Delete everything" clears every table and then deletes the database.
- `storageCounts()` also counts the new tables, so B can list them in the privacy panel without touching `db.ts`.

## Requests

After the merge (for whoever does Phase 7):

- B: add nav labels for the new A tools after the merge: `/case/caller`, `/case/verify-pack`, `/case/lookalikes`, `/case/sms-triage` (and `/case/robustness`); add these paths to `ROUTE_PATHS` in `routes.tsx` if they should be top-level.
- B: `/check` can send one SMS backup (.xml) to `/case/sms-triage`, and a phone number or sender header to `/case/caller`.
- Final merge: `npm run dev:api` or Vercel is needed for `/api/intel/lookalikes` (no keys needed; DoH and RDAP are free).

- B: add `/case/robustness` to `ROUTE_PATHS` in `routes.tsx` (and a `nav.*` label if it should be in a menu); then the route can be flattened in `features/agents/index.ts`.
- B: `/check` can send a WhatsApp export (.txt or .zip) to `/case/new?h=<id>` as a file; the planner recognises it.
- B: the shell's bottom bar covers part of long panels at 360 px while scrolling (seen over "Next steps"); content is reachable, but check the bottom padding.

- Vercel env: every name in `.env.example`. Laptop A's features need `GROQ_API_KEY`, `GROQ_MODEL=openai/gpt-oss-120b`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.1-flash-lite`, `GEMINI_EMBED_MODEL=gemini-embedding-001`, and `SAFE_BROWSING_API_KEY` once one is made. `KV_REST_API_URL` and `KV_REST_API_TOKEN` are for the kit's `/api/reports`; the rate limits are kept in memory. Only the names are written here; the values are in Laptop A's `.env`.
- B: the shell's Hindi wordmark reads "आक्षि रक्षक" and the kit's result card asks "क्या अक्षि सही था?" ("Was Akshi right?"). Both are in `apps/web/src/locales/*.json`; they should use `{{app}}` or `BRAND.nativeNames`.
- A, once frozen files open: add `optimizeDeps.include: ['@langchain/langgraph/web']` to `apps/web/vite.config.ts` (see Known issues) and run `npm audit` again.
- `npm run format` would reformat 311 kit and reference files. Do it in its own commit after the merge, or not at all, so it does not hide real changes.

Notes for the other laptops:

- B: the service worker precaches every built JS chunk under 6 MB. When three, transformers.js, c2pa-web and LangGraph arrive, add them to `globIgnores` in `vite.config.ts`, or every visitor downloads them.
- B: `/rehearsal/:id`, `/case/:id` and the others all read `?h=` once. React StrictMode runs effects twice in development, so call `takeHandoff` behind a ref.
- C: a content script cannot use `import`. Build `content.ts` separately as an IIFE once it shares code with another entry (comment in `apps/extension/vite.config.ts`).
- B: where a page shows a Safe Browsing result, show "Advisory provided by Google" with a link to https://developers.google.com/safe-browsing/v4/advisory and a note that protection is not perfect (Google's terms).
- B: `packages/content/src/faq.ts` still says "Akshi Rakshak" in text people can see, in four languages.
- C: please tell A the `localStorage` key for the on-device model switch. `createToolbox({ useModel })` is off until the case page can read it.
- B: the case pages import these from the kit, beyond SPEC §6.4; please keep their names: `lib/risk`, `lib/motion`, `lib/scan` (`loadResult`, `runAnalysis`, `MAX_INPUT`, `buildRequest`, `storeResult`), `lib/session`, `lib/db`, `lib/engineLoader`, `hooks/usePageTitle`, `styles/print.css`.
- B: `ReasonList` and `HighlightedText` use `signal.id` as the React key, but the AI second opinion can add several `AI_FLAG` signals. React logs "two children with the same key" and may drop one. Add the index to the key.
- B: the strings in `apps/web/src/locales/*.json` (header, share texts, evidence) still say "Akshi Rakshak". The case report already says {{app}}.
- B: `/check` should send text and files with `createHandoff` to `/case/new?h=<id>`; the case starts at once.
- B: `/graph?case=<id>` is linked from every case.
- C: `/media/:id` and `/voice/:id` are linked from every case. The reports are in `db.mediaReports` and `db.voiceReports`.
- Final merge: add `optimizeDeps.include: ['@langchain/langgraph/web']` to `apps/web/vite.config.ts` (not tried yet), which should stop the dev reload above.
- C: `checkPayment` calls `elaHotspots(file)` and `quickImageSignals(file)`. Hotspot boxes must be in the pixels of the original picture (the sample PNGs are 780 × 1520); we scale them. `[]` means "could not tell", so a box far from the amount is what makes `EDITED_REGION` pass.
- C: please try `elaHotspots` on `apps/web/public/samples/payments/edited-amount.png`: it should give a box on the amount (the changed area is x 82 to 482, y 278 to 402), and none there on `genuine.png`. The file is a PNG; only the amount was compressed as JPEG before.
- B: a payment screenshot can go straight to `/payment?h=<id>` with `createHandoff({ files: [file], source: 'intake' })`.
- B: `/check` can send email headers or an .eml file to `/modules/email-auth?h=<id>` (text or one file), and an .apk to `/modules/apk?h=<id>` (one file).
- Final merge: Vercel needs `GEMINI_EMBED_MODEL=gemini-embedding-001` for `/api/embed`.
