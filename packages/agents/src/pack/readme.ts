/**
 * README.txt of an evidence pack: English first, then the person's language. Plain text, so it
 * opens anywhere. Commands are the same in every language.
 */
import { BRAND, type CaseFile, type Lang } from '@akshi/contracts';
import type { Manifest } from './index';

interface ReadmeText {
  heading: string;
  what: string;
  contents: string;
  caseJson: string;
  manifestJson: string;
  evidenceDir: string;
  notIncluded: string;
  verifyHeading: string;
  verifyIntro: string;
  windows: string;
  mac: string;
  compare: string;
  reportHeading: string;
  report: string;
  generated: string;
}

const TEXT: Record<Lang, ReadmeText> = {
  en: {
    heading: 'Evidence pack',
    what: 'This folder holds the evidence you added to a case in {{app}}, exactly as you added it, with a SHA-256 hash of each file. A hash is a fingerprint: if a single byte of a file changes, its hash changes. You can give this pack to the police or your bank.',
    contents: 'Contents',
    caseJson: 'case.json      the case: what each check found, the verdict and the summary',
    manifestJson: 'manifest.json  every file with its size, SHA-256 hash and the time it was added',
    evidenceDir: 'evidence/      the original files',
    notIncluded: 'Not included (no stored copy on the device):',
    verifyHeading: 'How to check that a file has not changed',
    verifyIntro: 'Open a terminal in this folder and run the command for your computer:',
    windows: 'Windows (Command Prompt):',
    mac: 'macOS or Linux (Terminal):',
    compare:
      'The long code it prints must be the same as the "sha256" for that file in manifest.json.',
    reportHeading: 'If you lost money',
    report:
      'Call 1930 (National Cyber Crime Helpline) at once, and report at https://cybercrime.gov.in/. Tell your bank too. The sooner you report, the better the chance of stopping the money.',
    generated: 'Made on {{date}} for case {{id}}.',
  },
  hi: {
    heading: 'सबूत पैक',
    what: 'इस फ़ोल्डर में वे सबूत हैं जो आपने {{app}} में एक केस में जोड़े थे, ठीक वैसे ही जैसे जोड़े थे, और हर फ़ाइल का SHA-256 हैश। हैश एक फ़िंगरप्रिंट है: फ़ाइल का एक भी बाइट बदले तो हैश बदल जाता है। आप यह पैक पुलिस या अपने बैंक को दे सकते हैं।',
    contents: 'इसमें क्या है',
    caseJson: 'case.json      केस: हर जाँच में क्या मिला, नतीजा और सारांश',
    manifestJson: 'manifest.json  हर फ़ाइल, उसका आकार, SHA-256 हैश और जोड़ने का समय',
    evidenceDir: 'evidence/      मूल फ़ाइलें',
    notIncluded: 'शामिल नहीं (डिवाइस पर कॉपी नहीं थी):',
    verifyHeading: 'कैसे जाँचें कि फ़ाइल बदली नहीं है',
    verifyIntro: 'इस फ़ोल्डर में टर्मिनल खोलें और अपने कंप्यूटर वाला कमांड चलाएँ:',
    windows: 'Windows (Command Prompt):',
    mac: 'macOS या Linux (Terminal):',
    compare: 'जो लंबा कोड दिखे, वह manifest.json में उस फ़ाइल के "sha256" जैसा ही होना चाहिए।',
    reportHeading: 'अगर पैसे गए हैं',
    report:
      'तुरंत 1930 (राष्ट्रीय साइबर अपराध हेल्पलाइन) पर कॉल करें और https://cybercrime.gov.in/ पर शिकायत करें। अपने बैंक को भी बताएँ। जितनी जल्दी शिकायत, पैसा रुकने की उतनी अच्छी संभावना।',
    generated: '{{date}} को केस {{id}} के लिए बनाया गया।',
  },
  te: {
    heading: 'సాక్ష్యాల ప్యాక్',
    what: 'ఈ ఫోల్డర్‌లో మీరు {{app}}లో ఒక కేసుకు జోడించిన సాక్ష్యాలు, మీరు జోడించినట్లే, ప్రతి ఫైల్ SHA-256 హ్యాష్‌తో ఉన్నాయి. హ్యాష్ ఒక వేలిముద్ర లాంటిది: ఫైల్‌లో ఒక్క బైట్ మారినా హ్యాష్ మారుతుంది. ఈ ప్యాక్‌ను పోలీసులకు లేదా మీ బ్యాంకుకు ఇవ్వవచ్చు.',
    contents: 'ఇందులో ఏముంది',
    caseJson: 'case.json      కేసు: ప్రతి తనిఖీలో ఏం కనిపించింది, ఫలితం, సారాంశం',
    manifestJson: 'manifest.json  ప్రతి ఫైల్, దాని పరిమాణం, SHA-256 హ్యాష్, జోడించిన సమయం',
    evidenceDir: 'evidence/      అసలు ఫైళ్లు',
    notIncluded: 'చేర్చలేదు (పరికరంలో కాపీ లేదు):',
    verifyHeading: 'ఫైల్ మారలేదని ఎలా తనిఖీ చేయాలి',
    verifyIntro: 'ఈ ఫోల్డర్‌లో టెర్మినల్ తెరిచి, మీ కంప్యూటర్‌కు సరిపడే కమాండ్ నడపండి:',
    windows: 'Windows (Command Prompt):',
    mac: 'macOS లేదా Linux (Terminal):',
    compare: 'వచ్చే పొడవైన కోడ్ manifest.jsonలో ఆ ఫైల్ "sha256"తో సరిగ్గా సరిపోవాలి.',
    reportHeading: 'డబ్బు పోయి ఉంటే',
    report:
      'వెంటనే 1930 (జాతీయ సైబర్ క్రైమ్ హెల్ప్‌లైన్)కు కాల్ చేసి, https://cybercrime.gov.in/లో ఫిర్యాదు చేయండి. మీ బ్యాంకుకూ చెప్పండి. ఎంత త్వరగా ఫిర్యాదు చేస్తే, డబ్బు ఆగే అవకాశం అంత ఎక్కువ.',
    generated: '{{date}}న కేసు {{id}} కోసం తయారు చేశారు.',
  },
  bn: {
    heading: 'প্রমাণের প্যাক',
    what: 'এই ফোল্ডারে আছে {{app}}-এ একটি কেসে আপনার যোগ করা প্রমাণ, ঠিক যেমন যোগ করেছিলেন, আর প্রতিটি ফাইলের SHA-256 হ্যাশ। হ্যাশ একটা আঙুলের ছাপের মতো: ফাইলের একটি বাইট বদলালেও হ্যাশ বদলে যায়। এই প্যাকটি পুলিশ বা আপনার ব্যাংককে দিতে পারেন।',
    contents: 'এতে কী আছে',
    caseJson: 'case.json      কেস: প্রতিটি যাচাইয়ে কী পাওয়া গেছে, ফলাফল ও সারাংশ',
    manifestJson: 'manifest.json  প্রতিটি ফাইল, তার আকার, SHA-256 হ্যাশ ও যোগ করার সময়',
    evidenceDir: 'evidence/      মূল ফাইলগুলো',
    notIncluded: 'যোগ করা হয়নি (ডিভাইসে কপি ছিল না):',
    verifyHeading: 'ফাইল বদলায়নি তা কীভাবে যাচাই করবেন',
    verifyIntro: 'এই ফোল্ডারে টার্মিনাল খুলে আপনার কম্পিউটারের কমান্ডটি চালান:',
    windows: 'Windows (Command Prompt):',
    mac: 'macOS বা Linux (Terminal):',
    compare: 'যে লম্বা কোডটি দেখাবে, তা manifest.json-এ সেই ফাইলের "sha256"-এর সঙ্গে হুবহু মিলতে হবে।',
    reportHeading: 'টাকা খোয়া গেলে',
    report:
      'এখনই 1930 (জাতীয় সাইবার ক্রাইম হেল্পলাইন)-এ ফোন করুন এবং https://cybercrime.gov.in/-এ অভিযোগ করুন। আপনার ব্যাংককেও জানান। যত তাড়াতাড়ি অভিযোগ, টাকা আটকানোর সম্ভাবনা তত বেশি।',
    generated: '{{date}} তারিখে কেস {{id}}-এর জন্য তৈরি।',
  },
};

const fill = (s: string, vars: Record<string, string>) =>
  s.replace(/\{\{(\w+)\}\}/g, (_, k: string) => vars[k] ?? '');

function section(t: ReadmeText, m: Manifest, c: CaseFile, lang: Lang): string {
  const app = lang === 'en' ? BRAND.name : (BRAND.nativeNames[lang] ?? BRAND.name);
  const included = m.files.filter((f) => f.path);
  const missing = m.files.filter((f) => !f.path);
  const first = included[0]?.path ?? 'evidence/<file>';
  const lines = [
    t.heading,
    '='.repeat(Math.max(8, t.heading.length)),
    '',
    fill(t.what, { app }),
    '',
    t.contents,
    `  ${t.caseJson}`,
    `  ${t.manifestJson}`,
    `  ${t.evidenceDir}`,
    ...included.map((f) => `    ${f.path}`),
    ...(missing.length
      ? ['', t.notIncluded, ...missing.map((f) => `    ${f.label} (${f.kind})`)]
      : []),
    '',
    t.verifyHeading,
    t.verifyIntro,
    '',
    `  ${t.windows}`,
    `    certutil -hashfile "${first.replace(/\//g, '\\')}" SHA256`,
    '',
    `  ${t.mac}`,
    `    shasum -a 256 "${first}"`,
    '',
    t.compare,
    '',
    t.reportHeading,
    t.report,
    '',
    fill(t.generated, { date: m.generatedAt, id: c.id }),
  ];
  if (c.sample)
    lines.push('', 'SAMPLE DATA: this case was made from a sample, not a real message.');
  return lines.join('\r\n');
}

export function readme(m: Manifest, c: CaseFile, lang: Lang): string {
  const en = section(TEXT.en, m, c, 'en');
  if (lang === 'en') return `${en}\r\n`;
  return `${en}\r\n\r\n\r\n${section(TEXT[lang], m, c, lang)}\r\n`;
}
