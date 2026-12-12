<div align="center">

# RakshaNetra — रक्षानेत्र · రక్షానేత్ర · রক্ষানেত্র

### _Check it before it costs you._

**"The protecting eye": one place to check anything suspicious that reaches an Indian phone (a message, a link, a screenshot, a photo, a voice note, a QR code, a payment screenshot, an email or an Android app). Named investigation agents show their work step by step, then give a verdict, the evidence, and what to do next, in English, Hindi, Telugu and Bengali.**

**SnowCode 2026 · Problem 3: Cybersecurity & Deepfakes**

[**How the AI works**](#4-how-the-ai-works) · [**Measured results**](#5-measured-results) · [**Screenshots**](#8-screenshots) · [**Run it**](#9-run-it-locally) · [**Demo walkthrough**](#10-demo-walkthrough) · [**What we reused**](#13-built-on-our-earlier-project-full-disclosure) · [**Master spec**](docs/SPEC.md)

![TypeScript](https://img.shields.io/badge/Code-TypeScript%20strict-3178C6?logo=typescript&logoColor=white)
![LangGraph](https://img.shields.io/badge/Agents-LangGraph.js-1C3C3C)
![React](https://img.shields.io/badge/UI-React%2019%20PWA-61DAFB?logo=react&logoColor=black)
![On device](https://img.shields.io/badge/OCR%20·%20ELA%20·%20C2PA%20·%20APK-on%20the%20device-0F766E)
![Offline](https://img.shields.io/badge/Text%20checks-work%20offline-0F766E)
![Languages](https://img.shields.io/badge/Languages-English%20·%20Hindi%20·%20Telugu%20·%20Bengali-2F6B4F)
![Tests](https://img.shields.io/badge/Tests-1%2C933%20passing-brightgreen)
![Cost](<https://img.shields.io/badge/Cost-%E2%82%B90%20(free%20tiers%20only)-brightgreen>)

![RakshaNetra landing page: "Check it before it costs you." over a wireframe shield, with the name in Latin, Devanagari, Telugu and Bengali scripts](docs/readme/landing.jpg)

_The landing page. The 3D shield loads after the first paint, and never on low-end devices or with reduced motion._

</div>

---

## Deliverables

> [!IMPORTANT]
> **SnowCode 2026 deliverables.**
>
> |     | Deliverable                            | Where                                                                                                                                                                                             |
> | --- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
> | 💻  | **Source code**                        | This repository: [github.com/Vidur-2007/RakshaNetra](https://github.com/Vidur-2007/RakshaNetra), tag [`submission`](https://github.com/Vidur-2007/RakshaNetra/tree/submission)                    |
> | 🌐  | **Live site**                          | _Link added after the Vercel deploy_                                                                                                                                                              |
> | 🎬  | **Demo video**                         | _To be added_                                                                                                                                                                                     |
> | 📚  | **Specifications and build logs**      | [`docs/SPEC.md`](docs/SPEC.md), one spec per laptop, and the progress logs in [`docs/progress/`](docs/progress)                                                                                   |
> | ♻️  | **The earlier project this builds on** | [github.com/Vidur-2007/AkshiRakshak](https://github.com/Vidur-2007/AkshiRakshak). [Section 13](#13-built-on-our-earlier-project-full-disclosure) lists every module we reused and what we changed |

---

## The challenge: objectives, constraints and real-world uses

**Problem statement (SnowCode 2026, problem 3, verbatim):** _"Cybersecurity & Deepfakes. Detect scams, phishing, fake media and UPI/online fraud before users get hurt."_

**Constraints:** 24 hours; free APIs only, no paid services; mobile responsive; works on Chrome and Edge.

### Every part of the problem, and how RakshaNetra meets it

| Part of the problem         | How RakshaNetra meets it                                                                                                                                                                                                                                                                                                                                                               | See it in                                                                          |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **Scams**                   | Rules in English, Hindi, Telugu and Bengali (with Hinglish and romanised Telugu and Bengali), rules only for Marathi, Tamil, Kannada, Malayalam and Gujarati, an on-device scam model, 19 scam categories, tactics and an attack story. Inside a case, new India-specific patterns: money mules, sextortion, "new number" family, task groups, crypto payments, loan apps, SEBI claims | `/check`, `/scan`, every case                                                      |
| **Phishing**                | A Link agent: redirect chain, domain age, Google Safe Browsing, first certificate seen, DNS, and the page itself (password forms, brand names on a site that is not the brand's, copy-and-run tricks). An email check reads SPF, DKIM and DMARC from headers. A look-alike website hunter finds registered domains that imitate a brand                                                | every case, `/modules/email-auth`, `/case/lookalikes`                              |
| **Fake media**              | A Media Lab: camera metadata, Content Credentials (C2PA), an error-level heatmap and a frequency view, plus an optional on-device AI-image model. It reports **signals, never "fake" or "real"**                                                                                                                                                                                       | `/media`, every case                                                               |
| **Deepfake voices**         | A Voice check judges **what the voice asks for**: a transcript, then money, secrecy, authority and "new number" flags, and a family safe-word prompt. It never claims to detect a cloned voice                                                                                                                                                                                         | `/voice`, every case                                                               |
| **UPI fraud**               | UPI URI, QR and collect-request checks; a payment screenshot checker (reference format, amounts, time, status text); a shop QR sticker guard; known scam UPI IDs                                                                                                                                                                                                                       | `/payment`, `/modules/qr-link`, every case                                         |
| **Online fraud**            | An APK permission reader, an Office and PDF attachment check, caller and SMS sender checks, SMS inbox triage, and official RBI and SEBI alerts                                                                                                                                                                                                                                         | `/modules/apk`, `/case/office`, `/case/caller`, `/case/sms-triage`, `/case/alerts` |
| **"Before users get hurt"** | One drop zone that answers in seconds; text checks offline; a scam rehearsal to practise saying no; a family guardian with "pause and ask"; ready drafts for 1930, cybercrime.gov.in, Chakshu, the bank and family                                                                                                                                                                     | `/check`, `/rehearsal`, `/guardian`, every Scam case                               |

### The judging criteria, and where we score

| Criterion                          | Where to look                                                                                                                                                                                                                  |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Innovation and creativity**      | Investigation agents with a live, explained timeline; a scam rehearsal where an LLM plays the scammer; a payment screenshot checker; a 3D scam network; a robustness lab that disguises a message 30 ways and checks every one |
| **Technical implementation**       | LangGraph.js running in the browser; on-device OCR, error-level analysis, C2PA and an AI-image model; Whisper; Louvain and PageRank; a binary Android manifest parser; BM25 + embeddings; 1,933 tests                          |
| **Real-world impact**              | Digital arrest, KYC, task-job and UPI scams; four Indian languages; 1930 and Chakshu; elder mode; family guardian                                                                                                              |
| **User experience**                | One drop zone; phone-first; day and night; motion that respects reduced motion; loading, offline and error states for every async step                                                                                         |
| **Completeness and functionality** | Every feature listed as working in [section 3](#3-features) runs in the merged build; the ones that do not are listed as not built                                                                                             |
| **Presentation quality**           | One demo story across every input type ([section 10](#10-demo-walkthrough))                                                                                                                                                    |

### Real-world uses

| Who                                                            | How they would use RakshaNetra                                                                                                                                                                                 |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Someone who just got a suspicious message**                  | Paste or share it to `/check` and decide in seconds. The verdict names the warning signs in their language and tells them what to do, including calling 1930 if money has already left.                        |
| **An older parent and the family member who looks after them** | Elder mode makes the verdict full-screen and simple. The guardian page stores a family safe word and a trusted contact; "Pause and ask" opens WhatsApp to them before money moves.                             |
| **A small seller who hears "I've paid, see the screenshot"**   | Check the screenshot on `/payment`. Save the shop's own QR once and check the counter sticker for a swapped UPI ID. Every payment report ends with "Confirm the money in your bank app, not in a screenshot."  |
| **Someone told to install an app "for KYC" or a "court fine"** | Drop the `.apk` on `/modules/apk` before installing: it lists permissions such as reading SMS or using accessibility, and explains what each lets the app do.                                                  |
| **Someone who lost money**                                     | The recovery tracker shows what to do in the first hour (1930), the bank's window, and the complaint. The case's drafts are ready to copy, and the evidence pack keeps the original files with SHA-256 hashes. |
| **Anyone who wants to be ready**                               | The rehearsal plays six common scams in their language. The security checkup scores eight protections such as 2-step verification and the Sanchar Saathi connection check.                                     |

---

## Team

Three laptops, one shared specification ([`docs/SPEC.md`](docs/SPEC.md)), one branch each, and a single merge at the end:

| Laptop                      | Built by (commit author) | Branch              | What                                                                                                                 |
| --------------------------- | ------------------------ | ------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **A · Agents and platform** | Vidur-2007               | `feat/a-agents`     | Contracts, the investigation agents, link intel, payments, email, APK, the API platform, integration and this README |
| **B · Experience**          | geddam satya             | `feat/b-experience` | Rebrand, the earlier project's UI, unified intake, landing, scam rehearsal, 3D network, guardian                     |
| **C · Media and voice**     | anugnya                  | `feat/c-media`      | Image and voice analysis, the Media Lab and Voice pages, transcription                                               |

Each laptop wrote only in the paths it owned ([SPEC §6.1](docs/SPEC.md)) and coded against shared zod contracts and fixtures, so nobody waited for anybody. The three branches merged into `main` with no conflicts.

---

## Table of contents

**Start here:** [The challenge](#the-challenge-objectives-constraints-and-real-world-uses)

1. [The problem](#1-the-problem)
2. [Our approach](#2-our-approach)
3. [Features](#3-features)
4. [How the AI works](#4-how-the-ai-works)
5. [Measured results](#5-measured-results)
6. [Architecture](#6-architecture)
7. [Tech stack](#7-tech-stack)
8. [Screenshots](#8-screenshots)
9. [Run it locally](#9-run-it-locally)
10. [Demo walkthrough](#10-demo-walkthrough)
11. [Privacy, safety and responsible AI](#11-privacy-safety-and-responsible-ai)
12. [AI tools used](#12-ai-tools-used)
13. [Built on our earlier project: full disclosure](#13-built-on-our-earlier-project-full-disclosure)
14. [Limitations](#14-limitations)
15. [Repository structure](#15-repository-structure)
16. [Future scope](#16-future-scope)

---

## 1. The problem

A scam today rarely arrives as one message. A "digital arrest" attempt, for example, can come as:

- a WhatsApp message with a link;
- a photo of a "police ID card";
- a voice note demanding a transfer;
- a QR code "to clear your name".

Each piece looks different, and most checkers look at one kind of input only:

- **Text checkers miss the photo and the voice note.** The pressure in a scam is often spoken, not written.
- **Link checkers say "unknown" for a domain registered three days ago.** Age, certificates and what the page asks for matter more than a blocklist that has not caught up.
- **A payment screenshot is not a payment.** Sellers hand over goods on the strength of a picture.
- **"Is this photo fake?" has no honest yes or no.** A detector that says "real" gives false comfort.
- **Most tools are in English, need the internet, and send your messages to a server.**
- **Knowing about a scam is not the same as resisting one under pressure.**

People need one place to put everything they received, an answer they can read in their own language, the reasons behind it, and the next step, without handing their private messages to anyone.

---

## 2. Our approach

RakshaNetra runs **one flow, end to end: Drop → Investigate → Explain → Act → Practise.**

| Step            | What happens                                                                                                                                                                                                   | Where you see it          |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| **Drop**        | Paste, drop, photograph, record or upload anything. RakshaNetra detects what each item is (message, screenshot, payment screenshot, photo, voice note, QR, email headers, APK) and sends it to the right check | `/check`                  |
| **Investigate** | "Investigate everything" opens a Case File. A planner picks the agents; each one runs, in parallel where it can, and every tool call is traced                                                                 | `/case/:id`               |
| **Explain**     | A fixed set of rules turns the agents' scores into one case score, and "Why this score" shows every step of the sum. An optional AI summary describes the findings and never changes the score                 | `/case/:id`               |
| **Act**         | Next steps drafted from the case: Chakshu, family on WhatsApp, the 1930 / cybercrime.gov.in complaint, the bank. SOS calls 1930. The evidence pack keeps the originals with hashes                             | `/case/:id`, `/sos`       |
| **Practise**    | A scam rehearsal in your language, a tactics scorecard, and a preparedness score                                                                                                                               | `/rehearsal`, `/guardian` |

The principles we built to (from [SPEC §1.5](docs/SPEC.md)):

1. **Never "safe".** The lowest verdict is **No warning signs found**.
2. **Signals, not proof.** Media checks say _Strong concerns_, _Some concerns_ or _No concerns found_, never "fake" or "real".
3. **Judge what a voice asks for**, not whether it is cloned.
4. **The LLM never decides a verdict.** Rules and our own models compute every score. The AI's share is capped at +15 points in a message check and is zero in a case score.
5. **On the device first.** Text checks, OCR, image analysis and the APK, Office and email readers run in the browser. Only masked text goes to an AI.
6. **Offline for text.** After one visit, message checks and cases work without the internet; everything else shows a clear "needs internet" state.
7. **Sample data is labelled.** Every made-up input says so.
8. **No invented statistics, no invented delays.**
9. **Free only.** No paid API, hosting or trial.

---

## 3. Features

Status at the final merge, 12 Dec 2026. **Working** means it runs in the merged production build and was checked in a browser.

<details open>
<summary><b>Unified intake and the Case File (A and B)</b></summary>

- **One drop zone (`/check`)** for text, links, UPI IDs, email headers, screenshots, photos, voice notes (upload or record), videos, `.eml` files and APKs:
  - detects each item's kind, shows it as a card with a chip you can change, and asks "What is this picture?" for images;
  - sends one item to its check, or several to a new case with **Investigate everything**;
  - accepts `?text=`, `?url=` and the share target.
- **Case File with 9 steps:** planner, Message, Link, Payment, Media, Voice, Known scams, Weighing up, Summary.
  - A live timeline with the time each step took, and a **trace** of every tool call with masked inputs.
  - **Why this score:** a bar per agent, then the base, +10 when agents agree, the media-only cap and the limit of 100.
  - **Evidence:** a SHA-256 hash of every original, kept on the device, with Verify.
  - **Report** (print), **Export as JSON**, and an **evidence pack** (ZIP of the originals, hashes and how to check them), with a verifier at `/case/verify-pack`.
  - **Next steps:** editable drafts for Chakshu (Sanchar Saathi), family on WhatsApp, the 1930 / cybercrime.gov.in complaint (with a checklist of what to have ready) and the bank, in four languages.
  - **Ask about this case:** answers cite the findings they rest on (with the AI second opinion on).
  - **Same campaign:** links to your earlier cases that share a phone, UPI ID or website.
  - **Similar sample scams** from a seeded corpus (BM25, plus embeddings with the AI on).
  - **WhatsApp chat export** (`.txt` or `.zip`) with a timeline of when the chat turned.
  - The summary and drafts in any of the four languages, whatever the app language.

</details>

<details open>
<summary><b>Link, email and Android checks (A)</b></summary>

- **Link intel (`/api/intel/url`):**
  - the redirect chain through an SSRF guard;
  - domain age from RDAP;
  - Google Safe Browsing;
  - the first certificate seen (crt.sh);
  - DNS over HTTPS (resolves, MX, DMARC);
  - a guarded fetch of the page: title, password forms, forms posting to another host, brand names on a site that is not the brand's, bank logos loaded from a bank's site, and pages that put a command on your clipboard.
- **Look-alike website hunter (`/case/lookalikes`):** generates typo and homoglyph variants of a brand's domain and shows which exist now and how young they are.
- **Email check (`/modules/email-auth`):** SPF, DKIM and DMARC from pasted headers or a `.eml`; display-name spoofing; Reply-To and Return-Path mismatches; a live DMARC lookup. Only the top Authentication-Results counts, because any sender can add one lower down.
- **APK reader (`/modules/apk`):** parses the binary `AndroidManifest.xml` inside an `.apk`, `.apks` or `.xapk` (up to 100 MB) on the device. Nine watched permissions (read, receive and send SMS; install other apps; draw over other apps; contacts; call log; phone calls; list installed apps) and the accessibility and notification-listener services, each explained.
- **Office and PDF attachment check (`/case/office`):** macros, remote templates and external links in Word, Excel and PowerPoint files; launch actions, JavaScript, embedded files and forms in PDFs.

</details>

<details open>
<summary><b>Payments and UPI (A, with the earlier project's UPI checks)</b></summary>

- **Payment screenshot checker (`/payment`):** OCR on the device (English first, then your language), then 8 checks:
  - reference number format (12 digits);
  - amounts agree;
  - the time is plausible;
  - the status text (for example "Paid" on top and "Pending" below);
  - a payment app is named;
  - a payee is shown;
  - signs of editing near the amount;
  - file details.

  Every report ends with "Confirm the money in your bank app, not in a screenshot." Four labelled sample receipts. **Add to a case** from any report.

- **Shop QR sticker guard (`/payment?tab=shop`):** save the shop's QR once; a different UPI ID on the counter sticker shows both side by side.
- **From the earlier project:** UPI URI and QR X-ray, the collect-request guard with the PIN explainer.

</details>

<details open>
<summary><b>Media Lab and Voice (C)</b></summary>

- **Media Lab (`/media`):**
  - camera metadata (11 allowed fields; GPS reduced to yes or no), stripped metadata, editing software tags, date mismatches, screenshot detection;
  - Content Credentials (C2PA): present, AI-declared or invalid;
  - an **error-level analysis heatmap** with an opacity slider and hotspot boxes;
  - a **frequency view** (a hand-written FFT), marked Experimental;
  - an **optional on-device AI-image model** (about 37 MB, downloaded only after you agree), marked Experimental;
  - one authenticity panel: _Strong concerns_, _Some concerns_ or _No concerns found_, with "These are signals, not proof."
- **Voice and call shield (`/voice`):**
  - upload or record up to 90 seconds;
  - a Whisper transcript (Groq), or type what was said;
  - the scam engine on the transcript, plus 8 voice flags: asks for money, asks for an OTP or PIN, urgency, secrecy, claims to be family, claims authority, "new number" story, remote-access app;
  - tactics, a spectrogram, and the family safe-word prompt;
  - "This cannot prove whether a voice is real or cloned."

</details>

<details open>
<summary><b>Rehearsal, network, guardian and landing (B)</b></summary>

- **Scam rehearsal (`/rehearsal`):** six scenarios: digital arrest, bank KYC update, part-time task job, delivery OTP, "sent to you by mistake", family emergency.
  - An LLM plays the scammer in your language. **Our rules, not the model, decide whether you gave in** (a code, a UPI ID, "I paid", an install).
  - A debrief: "You got away" or "You gave in", a tactics scorecard, what gave it away and what to do instead.
  - **Offline practice:** if the AI is unavailable, the scenario continues on a script.
- **3D scam network (`/graph`):** phones, UPI IDs, websites, cases and campaigns from your checks and the sample campaigns.
  - Louvain communities, PageRank sizing, type filters, "Only my checks".
  - A side panel per node, and `?case=<id>` frames a case's cluster.
  - A 2D view with reduced motion.
- **Family guardian (`/guardian`):** a safe word (masked, on the device), a guardian contact, and **Pause and ask**, which opens WhatsApp with a message (never the safe word).
- **Preparedness score:** 0–100 from facts on this device (guardian set, safe word, an escaped rehearsal, a real check, a blocked number). Never called "risk" or "safety".
- **Landing:** a scroll story with a 3D shield (React Three Fiber), the sample case's steps lighting up as you scroll, and the native-script names.
- **Rebrand and navigation** across every page from the earlier project, with a frost visual layer, in four languages.

</details>

<details open>
<summary><b>More tools on <code>/case</code> (A)</b></summary>

| Tool                                             | What it does                                                                                                                                                                                                                                                                 |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Caller and SMS sender check** (`/case/caller`) | Reads SMS sender headers (`AX-SBIBNK-P`: operator, sender, and the P / S / T / G suffix for promotional, service, transactional or government) and phone numbers: banks calling from mobiles instead of 1600-series numbers, 140-series telemarketing numbers, foreign codes |
| **SMS inbox triage** (`/case/sms-triage`)        | Checks a whole SMS backup on the device, riskiest first, with filters                                                                                                                                                                                                        |
| **Robustness lab** (`/case/robustness`)          | Disguises a message 30 ways (10 techniques × 3 strengths: homoglyphs, digits for letters, spacing, zero-width characters, Hinglish, case noise, full-width letters, punctuation, and two combinations) and checks each one                                                   |
| **Social profile check** (`/case/profile`)       | A checklist for a suspicious profile, and how to search a profile photo with Google Lens or TinEye (the app does not upload it)                                                                                                                                              |
| **AI labels in image files** (`/case/ai-label`)  | Reads IPTC "trainedAlgorithmicMedia", Stable Diffusion and ComfyUI prompt text and AI tool names from the file, without showing the prompt                                                                                                                                   |
| **Recovery tracker** (`/case/recovery`)          | From when the money left: 1930 in the first hour, the bank's window, the complaint                                                                                                                                                                                           |
| **Security checkup** (`/case/checkup`)           | Eight protections (email and WhatsApp 2-step, bank SMS alerts, Sanchar Saathi, store-only apps, 1930, Aadhaar biometric lock, family safe word) with how to turn each on                                                                                                     |
| **Official alerts** (`/case/alerts`)             | RBI and SEBI press releases about frauds and cautions, plus the official channels to check                                                                                                                                                                                   |
| **Evidence-pack verifier** (`/case/verify-pack`) | Opens an evidence pack and checks every file against its hash                                                                                                                                                                                                                |

**New scam patterns inside every case** (combinations of concepts, never single words):

- money-mule recruitment, family on a "new number", sextortion and loan-recovery threats;
- crypto payment requests (USDT, TRC20), Telegram and WhatsApp task-group invites;
- "our bank details have changed" invoices;
- RBI digital-lending red flags;
- SEBI registration numbers and `@valid` UPI handles.

**More languages in the rules:** Marathi, Tamil, Kannada, Malayalam and Gujarati (about 205 phrases each, loaded only when their script appears), plus Telugu and Bengali typed in Latin letters.

</details>

<details>
<summary><b>Kept from our earlier project, rebranded, still in the app</b></summary>

Quick Scan with a live meter, screenshot check with boxes over risky words, live listen, collect-request guard and PIN explainer, QR X-ray, link anatomy, chat check, statement scan, SOS with 1930 and the evidence report, elder mode, share cards, Dojo drills, Ask (a grounded FAQ assistant), the scam taxonomy network, the Proof page, the 60-second tour, day and night themes. Details in [section 13](#13-built-on-our-earlier-project-full-disclosure).

</details>

### Status by tier

| Tier ([SPEC §2](docs/SPEC.md)) | Feature                             | Status                                                                                                      |
| ------------------------------ | ----------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 1                              | Unified intake                      | ✅ Working                                                                                                  |
| 1                              | Case File with investigation agents | ✅ Working                                                                                                  |
| 1                              | Link intel                          | ✅ Working (Safe Browsing needs its key; crt.sh is often overloaded)                                        |
| 1                              | Payment screenshot checker          | ✅ Working (the edited-area check says "could not tell" on screenshots, see [Limitations](#14-limitations)) |
| 1                              | Media Lab                           | ✅ Working; the AI-image model and frequency view are Experimental                                          |
| 1                              | Voice and call shield               | ✅ Working                                                                                                  |
| 1                              | Scam rehearsal                      | ✅ Working                                                                                                  |
| 1                              | 3D scam network                     | ✅ Working                                                                                                  |
| 1                              | Three.js landing and rebrand        | ✅ Working                                                                                                  |
| 2                              | Email authenticity                  | ✅ Working                                                                                                  |
| 2                              | Similar-scam retrieval              | ✅ Working                                                                                                  |
| 2                              | Family guardian                     | ✅ Working                                                                                                  |
| 2                              | Preparedness score                  | ✅ Working                                                                                                  |
| 2                              | Chrome and Edge extension           | ❌ Not built (a stub only)                                                                                  |
| 3                              | APK permission reader               | ✅ Working                                                                                                  |
| 3                              | Video frame sampling                | ❌ Not built                                                                                                |

---

## 4. How the AI works

### The investigation, step by step

Built with LangGraph.js (`@langchain/langgraph/web`), loaded only when the first case runs. Every score comes from a tool or a rule; the language model only writes the optional summary and answers.

```mermaid
flowchart TD
    I["Inputs from /check or /case/new<br/>text · images · audio · email · QR"] --> P["1. planner<br/>SHA-256 every input · classify:<br/>QR first, then OCR (more than 25 characters = message screenshot),<br/>payment words = payment screenshot, else photo"]
    P --> M["2. Message<br/>engine on text, OCR text and QR payloads<br/>+ India patterns"]
    P --> PA["4. Payment<br/>OCR fields + 8 checks"]
    P --> ME["5. Media<br/>metadata · C2PA · ELA<br/>(model only if allowed)"]
    P --> V["6. Voice<br/>Whisper transcript · engine · 8 flags"]
    M -- "URLs found" --> L["3. Link<br/>intel for up to 5 URLs,<br/>6 s each"]
    M --> K["7. Known scams<br/>blocklist · earlier cases · similar samples"]
    L --> R["8. Weighing up<br/>fixed reconciliation rules"]
    PA --> R
    ME --> R
    V --> R
    K --> R
    R --> S["9. Summary<br/>LLM on masked findings (optional),<br/>else a template; never changes the score"]
```

Agents without work are marked **Skipped** with a reason. The page saves the case after every step, so a reload shows where it got to.

### How a case is scored

Each agent's own score (SPEC_A §3.4):

| Agent       | Score                                                                                                     |
| ----------- | --------------------------------------------------------------------------------------------------------- |
| Message     | the highest engine `riskScore` among its texts (new patterns can set a floor)                             |
| Link        | the highest link-intel `riskScore`                                                                        |
| Payment     | issues found → 75 · no issues → 10 · unreadable → none                                                    |
| Media       | strong concerns → 60 · some concerns → 45 · otherwise 0                                                   |
| Voice       | the engine score on the transcript, +10 if it asks for money **and** claims authority or family (max 100) |
| Known scams | 0, +20 if an entity is on your blocklist or was in an earlier Scam case                                   |

Then the case:

```
base         = max(agent scores)                       (agents with no score are ignored)
corroborated = two or more agents score ≥ 40           → +10
media cap    = if every agent ≥ 40 is Media            → at most 69   (a photo alone never gives "Scam")
case score   = min(100, …)
verdict      = ≥ 70 Scam · 40–69 Suspicious · otherwise No warning signs found
confidence   = 0.5 + 0.1 × min(3, agents with a warning) + 0.1 if corroborated        (0.5 to 0.95)
```

### How a message is scored (the engine, from our earlier project)

```
rules  = noisy-OR of rule weights × (1 + Σ negative weights)       e.g. "do not share your OTP" lowers it
score  = weighted mean of the rules, the on-device model and the link/UPI layer
floors = some signal combinations set a minimum (e.g. asking for a UPI PIN to "receive" money)
AI     = optional second opinion on masked text, blended in but never more than +15 points
```

The rules match against a "disguise-proof" view of the text (homoglyphs, spacing, digits for letters, `_` and `*` inside words are undone) and understand negation.

### How a link is scored

Start from the engine's local link risk (look-alikes, punycode, shorteners, risky TLDs), then:

| Evidence                                                                                                          | Effect                           |
| ----------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Google Safe Browsing match                                                                                        | at least 95                      |
| Domain younger than 30 days                                                                                       | +20                              |
| First certificate less than 30 days ago                                                                           | +10                              |
| Password form on a domain younger than 90 days, or a brand named in the title on a domain that is not the brand's | +20                              |
| A bank's logo loaded from the bank's site on a page that is not the bank's; clipboard tricks                      | findings, with their own weights |

Every adjustment becomes a finding with its evidence. Raw HTML never leaves the server function and never reaches an LLM.

### How media and voice are judged

- **Media:** 15 signal types. _Strong concerns_ when Content Credentials declare AI, or when the AI model scores high **and** another signal agrees. _Some concerns_ when any notice-level signal fires. So the AI-image model alone can only reach _Some concerns_. ELA is skipped on screenshots and PNGs, where it is unreliable, and the page says so.
- **Voice:** the transcript goes through the same engine as a message (as a call). Phrase lists in four languages add the 8 voice flags.

### Similar sample scams

The masked case text is searched against a seeded corpus with **MiniSearch BM25** (on the device, always). With the AI second opinion on, it is also embedded with `gemini-embedding-001` (768 dimensions, stored as int8) and ranked by a hybrid score. Thresholds were tuned on 10 queries: 6 scams (including Hindi and Telugu) and 4 ordinary messages (including Bengali). See [section 5](#5-measured-results).

### Which AI does what

| Task                               | Primary                                                                                                                                            | Fallback                                   |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| **Every score, verdict and check** | **Our rules, models and tools**: the engine, the TF-IDF + logistic regression model, the reconciliation rules, OCR, ELA, the APK and email parsers | Always available, no LLM                   |
| Message second opinion (optional)  | Groq (`openai/gpt-oss-120b` in our setup)                                                                                                          | Gemini, then none                          |
| Case summary (optional)            | Groq                                                                                                                                               | Gemini, then a template in four languages  |
| Ask about this case                | Groq                                                                                                                                               | Gemini; answers must cite findings         |
| Rehearsal scammer                  | Groq (temperature 0.7)                                                                                                                             | Gemini, then the scripted offline practice |
| Voice transcription                | Groq Whisper (`whisper-large-v3-turbo`)                                                                                                            | Type what was said                         |
| Similar-scam embeddings            | Gemini (`gemini-embedding-001`)                                                                                                                    | BM25 only                                  |
| AI-image signal (optional)         | `onnx-community/CommunityForensics-DeepfakeDet-ViT-ONNX`, on the device (transformers.js)                                                          | Not run                                    |

The summary prompt forbids "safe", "fake" and "real" in every language, and a guard rejects an AI summary that calls anything safe, uses those words, or claims something the findings do not support. The template is used instead.

---

## 5. Measured results

Every number below was measured by us on the merged code on 12 Dec 2026, unless it says otherwise. Where the data is synthetic or written by the team, we say so.

### The message engine (offline, no AI)

`npm run eval -w @akshi/eval` on the held-out test split of our **synthetic** dataset: 527 messages generated from templates, split by template family so that no test message shares a template with training.

| Configuration                           |  Precision |     Recall |         F1 |   Accuracy | False-alarm rate |
| --------------------------------------- | ---------: | ---------: | ---------: | ---------: | ---------------: |
| Rules only                              |     95.4 % |     50.2 % |     65.8 % |     75.5 % |            2.1 % |
| Rules + on-device model                 |     96.4 % |     85.4 % |     90.6 % |     91.6 % |            2.9 % |
| **Full system (rules + model + links)** | **96.7 %** | **94.7 %** | **95.7 %** | **96.0 %** |        **2.9 %** |

| Language | Precision |  Recall |      F1 | Messages |
| -------- | --------: | ------: | ------: | -------: |
| English  |    98.8 % |  94.3 % |  96.5 % |      168 |
| Hindi    |   100.0 % |  90.8 % |  95.2 % |      145 |
| Telugu   |    88.1 % |  96.3 % |  92.0 % |      114 |
| Bengali  |   100.0 % | 100.0 % | 100.0 % |      100 |

| Really is ↓ / Verdict → | Scam | Suspicious | No warning signs found |
| ----------------------- | ---: | ---------: | ---------------------: |
| Scam (247)              |  127 |        107 |                     13 |
| Genuine (280)           |    0 |          8 |                    272 |

- **Hard negatives:** a 4.3 % false-alarm rate on 140 genuine bank, OTP and UPI messages.
- **Weak spots:** romance scams (33 % recall, 9 messages), phishing links with little other wording (67 %, 15 messages), and Telugu precision (88 %).
- **Latency:** p50 1.39 ms, p95 6.91 ms per message on a laptop.
- **Caveat:** the data is synthetic, so expect lower numbers on real messages. A message counts as flagged when the verdict is Scam or Suspicious.

The full-system numbers are the same as the ones the earlier project published on its Proof page (18 Nov 2026). Our rule changes moved only the rules-only row, from 49.8 % to 50.2 % recall.

### Cases, end to end

The digital-arrest demo inputs went through `/check` → **Investigate everything** on the production build with the local API:

- the CBI message with a link and a phone number;
- a UPI QR payload;
- an ID-card photo;
- a spoken voice note (made with Windows speech synthesis).

| Step        | Result                                                                                                                                                          |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Planner     | 4 agents: Message, Link, Media, Voice (about 3 s, including hashing)                                                                                            |
| Message     | 95, 7 warning signs (authority claim, legal threat, secrecy, reported before, brand mismatch…)                                                                  |
| Link        | looked up; 0 (the `.example` domain does not resolve)                                                                                                           |
| Payment     | Skipped (no payment screenshot)                                                                                                                                 |
| Media       | the ID photo has more than 25 characters of text, so it was checked as a message screenshot: 2 findings (no metadata, uneven compression), shown but not scored |
| Voice       | 74; Whisper transcript; flags "keep this secret" and "claims to be the police"                                                                                  |
| Known scams | 0                                                                                                                                                               |
| **Case**    | **Scam 100**: base 95, +10 because Message and Voice agree, capped at 100; confidence 80 %                                                                      |

### Similar sample scams (threshold tuning)

`npx tsx scripts/tune-similar.ts`, on 10 hand-written queries:

| Mode                       | Scams                          | Ordinary messages | Threshold |
| -------------------------- | ------------------------------ | ----------------- | --------- |
| Hybrid (BM25 + embeddings) | 0.46 to 0.67                   | at most 0.439     | 0.45      |
| Embedding cosine alone     | 0.866 to 0.936                 | at most 0.794     | –         |
| Words only (BM25)          | 0.265 to 0.483 (English scams) | at most 0.095     | 0.15      |

### Robustness lab

On the sample KYC message, all **30 of 30** disguised versions (10 techniques × 3 strengths) were still flagged (lowest score 55). This is one message, so it shows that the disguise-proof view works, not a general rate.

### APK reader

On a real public F-Droid APK and on generated samples, the reader extracted the package name, version and every permission. A damaged manifest is its own outcome ("could not be read"), with a warning.

### Media and voice (from Laptop C's log)

- **Metadata, C2PA and ELA** were checked in a real browser on a camera photo with its EXIF intact, a screenshot and generated images: the expected signals fired, and ELA was skipped on screenshots.
- **The AI-image model** did **not** clearly separate an AI-generated image from a camera photo in C's tests, even with the preprocessing matched to the model's own recipe. That is why it is opt-in and Experimental.
- **Voice:** live transcription works with a Groq key (used in the case above).

### Tests

| Suite                                           |     Tests | Covers                                                                                                                                                      |
| ----------------------------------------------- | --------: | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web` (Vitest + Testing Library)           |       578 | Every page, intake routing, handoffs, case pages, payment, email, APK, media, voice, rehearsal, graph, guardian, locales, truth-rule wording                |
| `packages/agents`                               |       396 | Agents, the reconciliation table, planner, link, payment, media and voice mapping, APK and Office parsers, email auth, patterns, robustness, similar search |
| `packages/engine`                               |       395 | Rules in every language, negation, disguises, entities, links, UPI, fusion, masking, a 1,000-input fuzz test                                                |
| `api`                                           |       276 | Every route: validation, SSRF guard, rate limits, masking before any AI call, fallbacks                                                                     |
| `packages/media`                                |        88 | Metadata, C2PA, ELA, FFT, aggregation, model thresholds, WAV, spectrogram, voice flags                                                                      |
| `packages/contracts`                            |        62 | Schemas and fixtures                                                                                                                                        |
| `packages/insights`, `content`, `model`, `eval` |       138 | Statement scan, content, model export, evaluation harness                                                                                                   |
| **Total**                                       | **1,933** | all passing on the merged `main`                                                                                                                            |

The Playwright end-to-end tests (desktop Chrome and mobile Chrome; the earlier project's specs plus B's) passed 76 of 76 on Laptop B, and B checked its pages in Edge by hand. On the merged build we also walked all 27 new routes in all four languages (no raw translation keys in any heading) and every `/check` route with its handoff.

---

## 6. Architecture

```mermaid
flowchart LR
    subgraph DEV["Browser · React 19 PWA · phone-first"]
        UI["/check · /case · /payment · /media · /voice<br/>/rehearsal · /graph · /guardian · earlier pages"]
        AG["packages/agents<br/>LangGraph.js (lazy)"]
        EN["packages/engine<br/>rules · model · links · UPI · OCR · masking"]
        MD["packages/media<br/>exifr · c2pa-web · ELA · FFT<br/>transformers.js · Web Audio (lazy)"]
        DB[("IndexedDB (Dexie)<br/>cases · reports · evidence")]
        UI --> AG --> EN
        AG --> MD
        UI --> DB
    end
    subgraph FN["Vercel Functions (Node)"]
        KIT["earlier project: analyze · ai/analyze · ai/vision · ask<br/>expand · domain-age · reports · health"]
        NEW["new: intel/url · intel/dns · intel/lookalikes<br/>case/summary · case/ask · embed · alerts<br/>rehearsal · transcribe"]
    end
    EXT["Groq (LLM, Whisper) · Gemini (LLM, embeddings)<br/>Safe Browsing · crt.sh · dns.google · rdap.org<br/>RBI and SEBI RSS · Upstash (optional)"]
    UI -- "masked text only<br/>(audio for transcription)" --> FN
    FN --> EXT
```

**Key decisions**

- **Contracts first.** Every type that crosses a package or network boundary is a zod schema in `packages/contracts`, with fixtures in `packages/contracts/fixtures/snow/`. B and C built against the fixtures before A's agents existed.
- **Isolation by path.** Each laptop wrote only in its own paths ([SPEC §6.1](docs/SPEC.md)). Five shared files (the feature registry, the handoff, the database, i18n and the routes) were frozen after the bootstrap. Features plug in through a registry, so no laptop had to edit another's files. The single final merge had no conflicts.
- **In-memory handoff.** Pages pass files to each other through `createHandoff` and `?h=<id>`, never through a server.
- **Lazy heavy code.** The landing page's first load (15 chunks, 624 KB) contains none of three, transformers.js, c2pa-web or LangGraph. Each is loaded by the page that needs it, and three and the wasm files are kept out of the service-worker precache.
- **Graceful degradation.** Every network step has a timeout and fails only its own field: no Safe Browsing key → "not checked", crt.sh down → no certificate date, no AI key → template summary, offline → "needs internet".
- **Rate limits and an SSRF guard** on every server route; the guard runs before any URL is fetched. Security headers come from `vercel.json`.

---

## 7. Tech stack

Everything below is free and open source, or used on a free tier.

| Layer                      | Technologies                                                                                                                              |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **Language and checks**    | TypeScript 6 (strict, project references), zod 4, ESLint, Prettier                                                                        |
| **Frontend**               | React 19, React Router, Vite 8 (Rolldown), Tailwind CSS v4, shadcn/ui (Radix), lucide-react, Motion, Lenis, zustand, i18next              |
| **Offline and storage**    | vite-plugin-pwa (Workbox), Dexie (IndexedDB)                                                                                              |
| **Agents**                 | LangGraph.js (`@langchain/langgraph/web`), `@langchain/core`                                                                              |
| **Search**                 | MiniSearch (BM25), Gemini embeddings (int8)                                                                                               |
| **Files**                  | fflate (APK, Office, evidence packs), a hand-written binary AXML parser                                                                   |
| **Images**                 | tesseract.js (self-hosted, 4 languages), exifr, `@contentauth/c2pa-web`, `@huggingface/transformers`, OffscreenCanvas, a hand-written FFT |
| **Audio**                  | Web Audio (decode, resample), MediaRecorder, a hand-written WAV encoder and spectrogram                                                   |
| **3D and graphs**          | three, React Three Fiber, react-force-graph-3d, graphology (Louvain, PageRank)                                                            |
| **Server**                 | Vercel Functions (Node), Vercel AI SDK with Groq and Gemini, undici                                                                       |
| **ML (training, offline)** | Python 3.11, scikit-learn (TF-IDF + logistic regression, exported to JSON), Isolation Forest (statement scan)                             |
| **Testing**                | Vitest (projects), Testing Library, Playwright (Chrome, Edge, mobile Chrome), axe-core                                                    |
| **CI and hosting**         | GitHub Actions, Vercel Hobby                                                                                                              |
| **Fonts**                  | Instrument Serif, Inter Tight, Space Grotesk, Space Mono, Noto Sans (Devanagari, Telugu, Bengali)                                         |

---

## 8. Screenshots

All screenshots are of the merged production build (`vite preview` with the local API), 12 Dec 2026. The case inputs are synthetic.

### Intake and the Case File

|                                                                                                                                                                                                              |                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![/check with four items: the CBI message, a UPI QR, an ID photo chosen as "Photo or ID card", and a voice note](docs/readme/check.jpg) **`/check`: four items, each detected; the picture asks what it is** | ![Case verdict: Scam 100, critical risk, "Digital arrest", confidence 80 %, the summary and the actions](docs/readme/case-verdict.jpg) **The case: Scam 100, the summary in four languages, and what you can do**      |
| ![Why this score: a bar for each agent, the highest agent score, agents agree +10](docs/readme/case-score.jpg) **Why this score: every agent's score and every rule applied**                                | ![Agent timeline: planner, Message 95, Link, Payment skipped, Photo and video, Voice 74, each with its time and trace](docs/readme/case-timeline.jpg) **The agent timeline, with time and a tool-call trace per step** |

![Next steps: drafts for Chakshu, WhatsApp to family, the 1930 complaint and the bank, in four languages](docs/readme/case-next.jpg)

**Next steps: editable drafts for Chakshu, the family, the 1930 / cybercrime.gov.in complaint and the bank.**

### Checks

|                                                                                                                                                                                                      |                                                                                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Payment screenshot: Problems found, the 11-digit reference number fails](docs/readme/payment.jpg) **Payment screenshot: the 11-digit reference fails (UPI references have 12)**                    | ![Media Lab: Some concerns, no metadata, parts of the image compress differently, ELA hotspots on the image](docs/readme/media.jpg) **Media Lab: signals, not proof, with ELA hotspots**                      |
| ![Voice check: Scam 74, tells you to keep this secret, claims to be the police, tactics, transcript](docs/readme/voice.jpg) **Voice: what the caller asks for, the tactics and the transcript**      | ![Email check: the sender name uses a known brand but the address is not theirs, DMARC failed, SPF, Reply-To](docs/readme/email.jpg) **Email: a brand in the name, not in the address; DMARC, SPF, Reply-To** |
| ![APK check: accessibility and notification services; read, receive and send SMS permissions](docs/readme/apk.jpg) **APK: the services and permissions a scam KYC app asks for, read on the device** | ![3D scam network framing the digital-arrest cluster](docs/readme/graph.jpg) **3D scam network: the digital-arrest case's cluster**                                                                           |

### Rehearsal

|                                                                                                                                 |                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Six rehearsal scenarios with difficulty and tactics](docs/readme/rehearsal-list.jpg) **Six scenarios, each with its tactics** | ![Debrief: You got away; the authority, fear and urgency tactics resisted; what gave it away](docs/readme/rehearsal.jpg) **A live session and its debrief** |

### On a phone

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/readme/mobile-landing.jpg" alt="Landing page on a phone" width="200" /><br /><b>Landing</b></td>
    <td align="center" width="25%"><img src="docs/readme/mobile-case.jpg" alt="The sample case on a phone: Scam 100" width="200" /><br /><b>The sample case</b></td>
    <td align="center" width="25%"><img src="docs/readme/mobile-case-hi.jpg" alt="The same case in Hindi" width="200" /><br /><b>The same case in Hindi</b></td>
    <td align="center" width="25%"><img src="docs/readme/mobile-check-hi.jpg" alt="Check anything, in Hindi" width="200" /><br /><b><code>/check</code> in Hindi</b></td>
  </tr>
</table>

---

## 9. Run it locally

> **Fastest way to look around:** `npm ci`, then `npm run dev`, open http://localhost:5173 and choose **Cases → Try the sample case**. No keys are needed for text checks, cases, payment screenshots, the Media Lab, email headers or APKs.

### 9.1 Prerequisites

- Node.js 22 or later, and npm
- Optional free accounts: [Groq](https://console.groq.com), [Google AI Studio](https://aistudio.google.com) (Gemini), a Google Cloud project with the [Safe Browsing API](https://developers.google.com/safe-browsing/v4/get-started), [Upstash](https://upstash.com)
- Python 3.11, only to retrain the scam model

```bash
git clone https://github.com/Vidur-2007/RakshaNetra.git
cd RakshaNetra
npm ci             # all workspaces
npm run dev        # app on http://localhost:5173, API on http://localhost:3001/api
```

### 9.2 Environment variables (optional)

Copy `.env.example` to `.env`. Never commit it.

| Variable                                                     | Needed for                                      | Without it                                               |
| ------------------------------------------------------------ | ----------------------------------------------- | -------------------------------------------------------- |
| `GROQ_API_KEY`, `GROQ_MODEL` (we used `openai/gpt-oss-120b`) | AI second opinion, case summary, Ask, rehearsal | Template summary; the rehearsal runs as offline practice |
| `GROQ_STT_MODEL` (`whisper-large-v3-turbo`)                  | Voice transcription                             | Type what was said                                       |
| `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_VISION_MODEL`      | Fallback LLM                                    | Groq only                                                |
| `GEMINI_EMBED_MODEL` (`gemini-embedding-001`)                | Embeddings for similar scams                    | BM25 only                                                |
| `SAFE_BROWSING_API_KEY`                                      | Google Safe Browsing                            | Links show "not checked", never "clean"                  |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN`                       | Community reports (earlier project)             | Reports off                                              |
| `PORT`                                                       | The local API port                              | 3001                                                     |

### 9.3 Commands

```bash
npm run dev                        # API + web app
npm run typecheck                  # tsc -b across every workspace
npm run lint                       # ESLint
npm test                           # Vitest: 1,933 tests
npm run build -w @akshi/web        # production build in apps/web/dist
npx playwright test -c apps/web    # end to end (Chrome, Edge if installed, mobile Chrome)
npm run eval -w @akshi/eval        # message engine evaluation (section 5)
npm run size                       # bundle-size budget
npm run smoke -- https://<deploy>  # checks every API route on a deploy, including the six new ones
```

To deploy, import the repository into Vercel and set the variables above; `vercel.json` sets the rewrites and security headers.

### 9.4 Rebuilding data (optional)

```bash
npm run snow-fixtures                      # contract fixtures from the real engine
npm run campaign-samples                   # sample scam campaigns for the network
npx tsx scripts/build-payment-samples.ts   # the four sample receipts (needs Playwright's Chromium)
npx tsx scripts/build-embeddings.ts        # embeddings for similar scams (needs GEMINI_API_KEY)
npx tsx scripts/tune-similar.ts            # similar-scam thresholds
npm run ocr-assets                         # self-hosted tesseract.js files
```

To retrain the scam model, see `ml/` (Python 3.11, from the earlier project).

### 9.5 Troubleshooting

| Problem                                                    | What to do                                                                                                                                                                |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci` fails with `EPERM … lightningcss…node` on Windows | A dev or preview server is still running and holds the file. Stop it (or close its terminal) and run `npm ci` again. OneDrive folders make this more likely.              |
| Port 5173, 3001 or 4173 is in use                          | Another dev or preview server is running; stop it first.                                                                                                                  |
| A link says "Safe Browsing: not checked"                   | Expected without `SAFE_BROWSING_API_KEY`.                                                                                                                                 |
| The certificate date is missing                            | crt.sh is often overloaded; we wait 4 s and then leave it blank.                                                                                                          |
| The summary looks like a template                          | Expected without a Groq or Gemini key; the score is the same either way.                                                                                                  |
| Going offline in `npm run dev` breaks pages                | Vite's dev server serves modules on demand. Test offline on the production build (`npm run build -w @akshi/web`, then `npx vite preview` in `apps/web`), after one visit. |
| The engine fuzz test fails on time                         | It allows 1 s per 50 KB input, and a busy machine can go over. Run `npx vitest run --project @akshi/engine` on its own.                                                   |
| Playwright cannot launch a browser                         | `npx playwright install chromium`. The Edge project runs only when Microsoft Edge is installed.                                                                           |

---

## 10. Demo walkthrough

### The 3-minute story

One "digital arrest" attempt across every input type. All inputs are synthetic and labelled Sample data.

| Time      | Screen                 | What you see                                                                                                                                                                                                       |
| --------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0:00–0:30 | `/check`               | Drop the WhatsApp message, the "police ID" photo, the voice note and the QR. Each becomes a card; the photo asks what it is                                                                                        |
| 0:30–1:20 | `/case/:id`            | **Investigate everything.** The timeline runs: Message (authority, legal threat, secrecy), Link, Media (no camera metadata, uneven compression), Voice (transcript, "keep this secret", "claims to be the police") |
| 1:20–1:50 | `/case/:id`            | **Scam 100.** Why this score: Message 95, Voice 74, +10 because they agree. The summary in Hindi                                                                                                                   |
| 1:50–2:10 | `/case/:id` → `/graph` | Next steps and the 1930 draft; "Open in the scam network" frames the case's cluster                                                                                                                                |
| 2:10–3:00 | `/rehearsal`           | A judge plays the victim of the same scam for 30 seconds, then reads the scorecard                                                                                                                                 |

### Try these yourself

1. **The sample case:** `/case` → **Try the sample case**. Switch the summary to తెలుగు or বাংলা.
2. **A payment screenshot:** `/payment` → **11-digit reference** or **Still pending**.
3. **An email:** `/modules/email-auth` → **Bank name, other address**, then **Signed newsletter** to compare.
4. **An app:** `/modules/apk` → **A made-up KYC app**, or drop any `.apk`.
5. **Disguises:** `/case/robustness` → **Use a sample message** → make 30 disguises.
6. **An SMS inbox:** `/case/sms-triage` → **Try a sample inbox**.
7. **A WhatsApp chat:** `/case/new` → **Try a sample WhatsApp chat**, and see where the chat turned.
8. **Offline:** visit once, turn on airplane mode, then check a message on `/check` or start a case.
9. **Languages:** switch to **हि**, **తె** or **বা** in the header; every new page follows.

---

## 11. Privacy, safety and responsible AI

- **On the device:** text checks, OCR, the scam model, image analysis (metadata, C2PA, ELA, FFT, the optional model), the APK and Office readers, email-header parsing, the SMS triage and the evidence hashes.
- **Stored on the device only:** cases, reports and original files (IndexedDB). Nothing is uploaded to keep them.
- **Masked before any AI call, and again on the server:** phone numbers, UPI IDs, emails, card and account numbers, Aadhaar-like numbers, PAN, names after a greeting, and link paths. Gemini's free tier may use prompts to improve Google's products, so only masked text is ever sent.
- **Audio:** a voice note is sent to Groq to be transcribed. Audio cannot be masked, so it is the one input that leaves the device as it is. You can type what was said instead.
- **Links:** fetched by our server through an SSRF guard that refuses private and internal addresses, reads at most 512 KB of HTML, sends no cookies and runs no scripts.
- **Logs:** status codes and timings only, never the content, the link or a key.
- **The LLM never decides.** Scores come from rules and our models. A guard rejects an AI summary that calls anything safe, says "fake" or "real", or goes beyond the findings.
- **Wording rules, enforced by tests:** never "safe"; media never "fake" or "real"; voice never "cloned or not"; payment reports end with the bank-app reminder; Sample data labels; no unsourced statistics; no invented delays.
- **Rate limits** on every API route; request and response bodies validated with zod.
- **Google's terms:** wherever a Safe Browsing result is shown, "Advisory provided by Google" and a note that protection is not perfect.

### What works without the internet or without keys

| Works                                                                                             | Needs a key or the internet                                                 |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Message checks in every language, cases (Link step skipped), similar scams (BM25)                 | Link intel, look-alikes, the email DMARC lookup, official alerts (internet) |
| Payment screenshots, the Media Lab (metadata, C2PA, ELA, FFT), APK, Office and PDF, email headers | The AI-image model (one 37 MB download), Whisper transcription (Groq key)   |
| The rehearsal as scripted offline practice                                                        | The live AI scammer (Groq or Gemini key)                                    |
| Template summaries and drafts in four languages                                                   | AI summaries, Ask about this case, embeddings                               |
| The whole app shell after one visit (PWA)                                                         | Safe Browsing (its key), community reports (Upstash)                        |

---

## 12. AI tools used

**To build the project**

| Tool                        | How we used it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Claude Code** (Anthropic) | Our development tool on all three laptops, one session per laptop. Each followed its own spec and phase prompts under the master [`docs/SPEC.md`](docs/SPEC.md) and the project rules in [`CLAUDE.md`](CLAUDE.md): A [`SPEC_A_AGENTS`](docs/SPEC_A_AGENTS.md) + [`PROMPTS_A_AGENTS`](docs/PROMPTS_A_AGENTS.md), B [`SPEC_B_EXPERIENCE`](docs/SPEC_B_EXPERIENCE.md) + [`PROMPTS_B_EXPERIENCE`](docs/PROMPTS_B_EXPERIENCE.md), C [`SPEC_C_MEDIA`](docs/SPEC_C_MEDIA.md) + [`PROMPTS_C_MEDIA`](docs/PROMPTS_C_MEDIA.md). Each laptop's progress log is in [`docs/progress/`](docs/progress). |

The specs and prompts were written before the build and imported with the reuse kit (commit `1d6580b`). Hindi, Telugu and Bengali text was drafted with AI help and still needs a native reader. All AI-written code was run, tested and reviewed by the team. A commit hook keeps AI attribution lines out of commits.

**Inside the product (runtime)**

| Tool                                                                             | How the product uses it                                             |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| **Our rules engine and TF-IDF + logistic regression model**                      | Every message score, offline (from the earlier project)             |
| **Groq** (`openai/gpt-oss-120b`, Whisper `whisper-large-v3-turbo`)               | Second opinion, case summary, Ask, rehearsal scammer, transcription |
| **Google Gemini**                                                                | Fallback LLM; `gemini-embedding-001` for similar scams              |
| **`onnx-community/CommunityForensics-DeepfakeDet-ViT-ONNX`** via transformers.js | Optional on-device AI-image signal (Experimental)                   |
| **tesseract.js**                                                                 | On-device OCR in English, Hindi, Telugu and Bengali                 |

---

## 13. Built on our earlier project: full disclosure

RakshaNetra is **not** written from scratch. It starts from our own earlier project. This section lists exactly what we reused, what we changed and what is new, so the work done for SnowCode can be judged on its own.

### Where it came from

|                              |                                                                                                                                                                                              |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Earlier project**          | **Akshi Rakshak** ("the eye that protects"), a scam and fraud checker for UPI users in India                                                                                                 |
| **Built for**                | Arthaton 2026 (AI for finance), by the same repository owner                                                                                                                                 |
| **Repository**               | [github.com/Vidur-2007/AkshiRakshak](https://github.com/Vidur-2007/AkshiRakshak) (public), snapshot commit `5817eef`, 22 Nov 2026                                                            |
| **How it entered this repo** | Trimmed into a "reuse kit" and imported as the very first commit, `1d6580b` "chore: import reuse kit and specs" (11 Dec 2026, 21:30 IST). It held 814 files and passed 858 tests in 96 files |
| **Bootstrap**                | `2685653` (tag `bootstrap`, 21:59 IST): contracts for the new features, the five frozen shared files, dependencies and CLAUDE.md. Every branch started from this tag                         |
| **Module map**               | [`REUSE_MAP.md`](REUSE_MAP.md) describes every reused module and the keep or adapt decision for it                                                                                           |
| **History**                  | The earlier project's specs, progress logs, README and 26 screenshots are kept, unchanged, in `reference/` (42 files), for context only                                                      |
| **Licence**                  | MIT. The original notice is kept in [`LICENSE`](LICENSE), with a line for RakshaNetra                                                                                                        |

**Removed from the kit before import:** git history; the Telegram bot (route, library, test, setup script, smoke check and env variable); the Arthaton promo video and feature-list PDF; the old `docs/`, `README.md` and `CLAUDE.md` (moved to `reference/`).

**Kept on purpose:** the internal package scope `@akshi/*` and the Python package `akshi_ml`. Users never see them, and renaming them would touch every import. Code comments that cite `SPEC_A_ENGINE.md §x` refer to the earlier project's specs in `reference/specs/`.

### The numbers

Measured with `git diff 1d6580b HEAD` on the submission commit:

|                                         |                                           Files |
| --------------------------------------- | ----------------------------------------------: |
| Files in the kit when imported          |                                             814 |
| Kit files still byte-for-byte unchanged |                                         **735** |
| Kit files modified                      |                                              79 |
| Kit files deleted                       |                                               0 |
| New files written for SnowCode          |                  362 (1,176 files in total now) |
| Commits after the bootstrap             |                               130 (plus merges) |
| Tests                                   | 858 from the kit, **1,075 new**, 1,933 in total |

### Module by module

"Kit files" counts the module at import. "Changed" and "New" count files modified or added since then. "Lines" is lines added / removed in that module.

| Module                      | What it held in the kit                                                                                                                                                                                                            | Kit files | Changed | New | Lines (+/−)  | What we did to it for SnowCode                                                                                                                                                                                                                                                                                                               |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------: | ------: | --: | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/engine`           | Rules in en, hi, romanised Hindi, te and bn with negation and disguise-proof matching; entity extraction; link look-alikes and punycode; UPI URI, QR and collect checks; fusion with floors; attack story; PII masking; OCR worker |        92 |      11 |  13 | +3,068 / −34 | **Adapted (A).** 7 new lexicons (Marathi, Tamil, Kannada, Malayalam, Gujarati, romanised Telugu and Bengali) loaded by script; language detection for them; `_` and `*` inside words undone; the model skipped for languages it was not trained on; brand list exported for the page scanner; a look-alike domain generator. Nothing removed |
| `packages/model`            | TF-IDF + logistic regression scam model (JSON, 133 KB gz), run in the browser                                                                                                                                                      |        15 |       0 |   0 | –            | **Reused unchanged**                                                                                                                                                                                                                                                                                                                         |
| `packages/insights`         | Statement CSV parser + Isolation Forest                                                                                                                                                                                            |        14 |       0 |   0 | –            | **Reused unchanged**                                                                                                                                                                                                                                                                                                                         |
| `packages/content`          | FAQ, Dojo drills, emergency steps, samples, indicators, campaign samples, the published evaluation                                                                                                                                 |        18 |       2 |   1 | +291 / −24   | **Adapted (B).** FAQ rebranded; rehearsal rules and scenarios added                                                                                                                                                                                                                                                                          |
| `packages/contracts`        | Shared zod schemas                                                                                                                                                                                                                 |        23 |       4 |  12 | +2,104 / −1  | **Extended (A).** `brand.ts` (the one place the name lives), `hash.ts`, and `snow.ts` with every new contract (cases, findings, link intel, media, voice, payment, rehearsal, API bodies), with fixtures for all of them                                                                                                                     |
| `packages/agents`           | –                                                                                                                                                                                                                                  |         0 |       – |  97 | +13,008      | **New (A).** The LangGraph case, every agent, reconciliation, payment checks, email auth, APK and Office readers, similar search, patterns, the robustness lab                                                                                                                                                                               |
| `packages/media`            | –                                                                                                                                                                                                                                  |         0 |       – |  29 | +2,379       | **New (C).** Image and voice analysis                                                                                                                                                                                                                                                                                                        |
| `api/`                      | analyze, ai/analyze, ai/vision, ask, expand (SSRF guard), domain-age (RDAP), reports (Upstash), health; rate limits; security headers                                                                                              |        26 |       4 |  35 | +4,507 / −11 | **Extended.** 9 new routes (A: intel/url, intel/dns, intel/lookalikes, case/summary, case/ask, embed, alerts; B: rehearsal; C: transcribe) and their libraries. Changed: new rate-limit buckets, an SSRF guard export, one test date                                                                                                         |
| `apps/web/src/components`   | Shell (top bar, tab bar, palette, language, theme, elder, SOS), landing pieces, analysis screens, scan, modules, learn, network, SOS                                                                                               |        90 |      17 |   2 | +309 / −89   | **Adapted (B).** Rebranded logo and navigation; the new destinations in the shell; `ReasonList` and `HighlightedText` keys fixed for several AI signals; small landing and dashboard changes                                                                                                                                                 |
| `apps/web/src/pages`        | Every page of the earlier app                                                                                                                                                                                                      |        25 |       7 |   1 | +142 / −107  | **Adapted (B).** New landing; the Scan page takes a handoff; preparedness card on the dashboard                                                                                                                                                                                                                                              |
| `apps/web/src/lib`, `hooks` | db, i18n, scan, risk, motion, session and storage helpers                                                                                                                                                                          |        85 |       5 |   2 | +219 / −33   | **Adapted (A, bootstrap).** Dexie version 4 tables for cases and reports; i18n namespaces for the features; a brand helper                                                                                                                                                                                                                   |
| `apps/web/src/locales`      | en, hi, te, bn base strings (the old name 46 times)                                                                                                                                                                                |         5 |       4 |   1 | +396 / −198  | **Adapted (B).** Rebranded to `{{app}}`; navigation labels for the new pages                                                                                                                                                                                                                                                                 |
| `apps/web/src/styles`       | Design tokens, globals, landing CSS                                                                                                                                                                                                |         6 |       3 |   0 | +127 / −6    | **Adapted (B).** Frost layer                                                                                                                                                                                                                                                                                                                 |
| `apps/web/src/features`     | –                                                                                                                                                                                                                                  |         0 |       – | 142 | +23,585      | **New.** `agents` (A), `experience` (B), `media` (C), the registry and the handoff                                                                                                                                                                                                                                                           |
| `apps/web/public`           | Icons, favicon, samples                                                                                                                                                                                                            |         8 |       5 |   5 | +66 / −1     | Icons redrawn (B); four sample receipts (A)                                                                                                                                                                                                                                                                                                  |
| `apps/web/e2e`              | Playwright smoke, flows, performance                                                                                                                                                                                               |         5 |       3 |   1 | +156 / −13   | B's experience spec; helpers updated for the new landing                                                                                                                                                                                                                                                                                     |
| Other web files             | `index.html`, `package.json`, `vite.config.ts`, routes and their test, tsconfigs, `make-icons.mjs`                                                                                                                                 |         – |       8 |   – | –            | Rebrand; PWA manifest from `brand.ts`; precache exclusions; the new routes                                                                                                                                                                                                                                                                   |
| `scripts/`                  | Dev API, OCR assets, bundle size, smoke test, API build                                                                                                                                                                            |         8 |       2 |   4 | +995 / −5    | Smoke test extended with the 6 new routes; fixture, payment-sample, embedding and tuning scripts                                                                                                                                                                                                                                             |
| `ml/`                       | Template generator, 19 scam types, 3,579 synthetic messages, training                                                                                                                                                              |        28 |       0 |   0 | –            | **Reused unchanged**                                                                                                                                                                                                                                                                                                                         |
| `data/`                     | Training data, indicators                                                                                                                                                                                                          |       272 |       0 |   1 | +156         | Unchanged; one receipt template added                                                                                                                                                                                                                                                                                                        |
| `eval/`                     | Evaluation harness behind the Proof page                                                                                                                                                                                           |        14 |       0 |   0 | –            | **Reused unchanged** (re-run for [section 5](#5-measured-results))                                                                                                                                                                                                                                                                           |
| `.github/`                  | CI workflow                                                                                                                                                                                                                        |         1 |       0 |   0 | –            | Unchanged                                                                                                                                                                                                                                                                                                                                    |
| `reference/`                | The earlier project's docs                                                                                                                                                                                                         |        42 |       0 |   0 | –            | Unchanged, history only                                                                                                                                                                                                                                                                                                                      |
| `apps/extension`            | –                                                                                                                                                                                                                                  |         0 |       – |   8 | +110         | New, but only a stub                                                                                                                                                                                                                                                                                                                         |
| Root                        | `package.json`, lockfile, `tsconfig.json`, `.env.example`                                                                                                                                                                          |         – |       4 |   – | –            | Dependencies added once at the bootstrap (below); new env names                                                                                                                                                                                                                                                                              |

### Dependencies added for SnowCode

All added once, in the bootstrap commit: `@langchain/langgraph`, `@langchain/core`, `minisearch`, `fflate`, `three`, `@react-three/fiber`, `@react-three/drei`, `react-force-graph-3d`, `graphology`, `graphology-communities-louvain`, `graphology-metrics`, `exifr`, `@contentauth/c2pa-web`, `@huggingface/transformers`, `@types/chrome`, `@types/three`. Every other dependency came with the kit. The only later change is a lockfile-only `npm audit fix` at the final merge.

### Third-party assets and models

- **tesseract.js** worker, core and trained data for English, Hindi, Telugu and Bengali (self-hosted, from the kit).
- **`onnx-community/CommunityForensics-DeepfakeDet-ViT-ONNX`**, downloaded from Hugging Face at runtime, only after the user agrees (new, Laptop C).
- **Fonts:** Instrument Serif, Inter Tight, Space Grotesk, Space Mono and Noto Sans (from the kit).
- **Icons:** lucide-react. **UI primitives:** shadcn/ui on Radix (from the kit).

### Reused features, as they appear in the app

| Feature (from Akshi Rakshak)                                              | Route                                                         | Changed for SnowCode?                                 |
| ------------------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------- |
| Quick Scan, screenshot check, Analysis page                               | `/scan`, `/scan/:id`                                          | Rebranded; accepts a handoff from `/check`            |
| Collect-request guard, statement scan, QR X-ray, link anatomy, chat check | `/modules/*`                                                  | Rebranded                                             |
| SOS with 1930, evidence report                                            | `/sos`, `/sos/report`                                         | Rebranded                                             |
| Dojo drills, Ask (grounded FAQ)                                           | `/learn/*`                                                    | Rebranded; Dojo was the base for the new rehearsal    |
| Scam taxonomy network                                                     | `/network`                                                    | Rebranded (the new 3D network is `/graph`)            |
| Dashboard, Proof page, settings, tour, share target                       | `/dashboard`, `/proof`, `/settings`, `/tour`, `/share-target` | Rebranded; the dashboard gained the preparedness card |
| Elder mode, day and night themes, share cards, command palette            | everywhere                                                    | Rebranded                                             |

### Check it yourself

```bash
git show --stat 1d6580b | tail -3                     # the kit import
git diff --stat 1d6580b 2685653 | tail -1             # what the bootstrap changed
git diff --stat 1d6580b HEAD -- packages/engine       # every change to a reused module
git diff --diff-filter=M --name-only 1d6580b HEAD     # every kit file we modified
git log --oneline 2685653..HEAD --no-merges           # every commit made for SnowCode
```

---

## 14. Limitations

- **Edited amounts on payment screenshots.** Error-level analysis is unreliable on screenshots and lossless PNGs, so it is skipped there, and the "signs of editing near the amount" check says "could not tell". We tried re-saving the edited sample as a JPEG: ELA then marked the edges of every line of text, not the edited amount, so it would mark a genuine receipt the same way. A real answer needs a different detector (for example JPEG block traces inside a PNG).
- **The AI-image model is not reliable yet.** It is off until the user agrees to the download, it can only raise "Some concerns", and it never decides alone.
- **Photos with a lot of text.** A photo with more than 25 characters of readable text (such as an ID card) is checked as a message screenshot inside a case, so it gets only the quick metadata and ELA check, not the AI-image model.
- **The evaluation data is synthetic.** The engine numbers come from template-generated messages; expect lower numbers on real ones. Romance scams and links with little other wording are the weakest categories.
- **Free-service gaps.** Without a Safe Browsing key, links are "not checked". crt.sh is often overloaded, so the first-certificate date is often missing.
- **Translations.** Hindi, Telugu and Bengali were drafted with AI help and need a native reader; some long Media Lab and Voice text falls back to English. The sample case's title and each agent's one-line summary stay in English.
- **Not built:** the browser extension (a stub) and video frame sampling. There is no sample media in `public/samples/media/` yet.
- **Audit:** `npm audit` reports 4 moderate advisories, all in build tooling (glob and minimatch under workbox-build). Nothing shipped to the browser or the API includes them.

---

## 15. Repository structure

```
RakshaNetra/
├─ apps/web/                      The PWA (React 19 + Vite)
│  ├─ src/features/agents/        Laptop A: cases, payment, email, APK and the /case tools
│  ├─ src/features/experience/    Laptop B: /check, landing, rehearsal, 3D graph, guardian
│  ├─ src/features/media/         Laptop C: Media Lab, Voice
│  ├─ src/features/registry.ts    How features plug in (frozen during the build)
│  ├─ src/features/handoff.ts     In-memory handoff between pages (frozen)
│  ├─ src/components, pages, lib  The earlier project's UI, rebranded
│  ├─ src/locales/                Base strings in en, hi, te, bn
│  ├─ public/samples/             Sample screenshots and receipts (labelled)
│  └─ e2e/                        Playwright
├─ apps/extension/                Browser extension (stub)
├─ packages/contracts/            zod schemas, brand.ts, fixtures (fixtures/snow/ for the new features)
├─ packages/engine/               Rules, entities, links, UPI and QR, fusion, masking, OCR (earlier project, extended)
├─ packages/model/                TF-IDF + logistic regression scam model (earlier project)
├─ packages/agents/               The LangGraph case and every agent; payment, email, APK, Office, similar search
├─ packages/media/                Image and voice analysis
├─ packages/content/              FAQ, drills, rehearsal rules and scenarios, the published evaluation
├─ packages/insights/             Statement scan (earlier project)
├─ api/                           Vercel Functions: the earlier project's routes + 9 new ones
│  └─ _lib/a, _lib/b, _lib/c      Each laptop's server code
├─ scripts/                       Dev API, smoke test, fixtures, samples, embeddings, tuning
├─ ml/, data/, eval/              Training, data and evaluation (earlier project)
├─ reference/                     The earlier project's docs (history only)
└─ docs/                          SPEC.md, a spec and prompts per laptop, progress logs, README screenshots
```

**Contributing.** Issues and pull requests are welcome. Please keep to the rules in [`CLAUDE.md`](CLAUDE.md) and [SPEC §1.5](docs/SPEC.md):

- never "safe";
- signals, not proof;
- the LLM never decides;
- Sample data labelled;
- tests for new logic;
- `npm run typecheck && npm run lint && npm test` passing.

**Credits.**

- Akshi Rakshak, our earlier project, for the engine, model and UI this builds on.
- The open-source projects in [section 7](#7-tech-stack).
- RDAP (rdap.org), crt.sh, Google Public DNS, Google Safe Browsing, Groq, Google Gemini and Hugging Face.
- RBI and SEBI, for their public press-release feeds.
- The Indian Cybercrime Coordination Centre (1930, cybercrime.gov.in) and the Department of Telecommunications (Sanchar Saathi, Chakshu), whose channels the app points people to.

---

## 16. Future scope

**Nothing in this section is built yet.**

| What                                                                     | Why it matters                                                                                                                                                                                                |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **The browser extension**                                                | Check a link or message from WhatsApp Web or Gmail without leaving the page. The design (context menu, a popup with the offline engine, risky-link dots) is in [`docs/SPEC_C_MEDIA.md`](docs/SPEC_C_MEDIA.md) |
| **An edited-region detector that works on screenshots**                  | JPEG block traces, copy-move detection and font-metric checks around the amount, where ELA cannot help                                                                                                        |
| **Evaluation on real messages**                                          | A consented, anonymised set of real scam and genuine messages per language, to replace synthetic-only numbers                                                                                                 |
| **A better AI-image model, measured**                                    | A labelled set of camera photos and AI images, and a model that separates them before it is switched on by default                                                                                            |
| **Video frame sampling**                                                 | The Media Lab on short videos, frame by frame                                                                                                                                                                 |
| **More languages in full**                                               | The rules already cover Marathi, Tamil, Kannada, Malayalam and Gujarati; the interface and the model do not yet                                                                                               |
| **Native-speaker review**                                                | Every Hindi, Telugu and Bengali string                                                                                                                                                                        |
| **Reporting to 1930 and Chakshu directly**, where official APIs allow it | Today the app prepares the drafts and the person sends them                                                                                                                                                   |

---

<div align="center">

Built for **SnowCode 2026** on top of [**Akshi Rakshak**](https://github.com/Vidur-2007/AkshiRakshak).

_RakshaNetra: check it before it costs you._

</div>
