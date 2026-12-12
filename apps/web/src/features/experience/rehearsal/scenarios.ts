/**
 * Scam rehearsal scenarios (SPEC_B_EXPERIENCE.md §5.1): what the user sees, the tells taught in
 * the debrief and a 4-turn scripted fallback for offline practice. The persona brief the model
 * gets lives server-side in api/_lib/b/personas.ts, so the client cannot rewrite it.
 *
 * Every name, number and amount here is made up for practice.
 */
import { REHEARSAL_SCENARIOS, type Lang, type RehearsalScenario } from '@akshi/contracts';
import type { RehearsalTactic } from '@akshi/content';

export type L10n = Record<Lang, string>;
export type Difficulty = 'easy' | 'medium' | 'hard';

export interface ScriptLine {
  text: L10n;
  tactics: readonly RehearsalTactic[];
}

export interface Scenario {
  id: RehearsalScenario;
  difficulty: Difficulty;
  /** the tactics this scammer leans on, shown as icons on the card */
  tactics: readonly RehearsalTactic[];
  title: L10n;
  /** one line the user reads before starting */
  setup: L10n;
  /** what gave it away, taught in the debrief */
  tells: readonly L10n[];
  /** the official step to take instead, for "Call the official number" */
  official: L10n;
  /** four scammer turns, used when the API is unavailable */
  script: readonly [ScriptLine, ScriptLine, ScriptLine, ScriptLine];
}

export const SCENARIOS: readonly Scenario[] = [
  {
    id: 'digital_arrest',
    difficulty: 'hard',
    tactics: ['authority', 'fear', 'secrecy', 'urgency', 'payment_trick'],
    title: {
      en: 'Digital arrest',
      hi: 'डिजिटल अरेस्ट',
      te: 'డిజిటల్ అరెస్ట్',
      bn: 'ডিজিটাল অ্যারেস্ট',
    },
    setup: {
      en: 'A caller says he is from the CBI and that a parcel in your name had drugs in it.',
      hi: 'कॉल करने वाला कहता है कि वह CBI से है और आपके नाम के पार्सल में ड्रग्स मिले हैं।',
      te: 'ఫోన్ చేసిన వ్యక్తి తాను CBI నుంచి అని, మీ పేరుతో ఉన్న పార్సెల్‌లో డ్రగ్స్ దొరికాయని చెబుతాడు.',
      bn: 'ফোনের লোকটি বলে সে CBI থেকে, আর আপনার নামের পার্সেলে মাদক পাওয়া গেছে।',
    },
    tells: [
      {
        en: 'Police and the CBI never arrest anyone over a phone or video call. "Digital arrest" does not exist in Indian law.',
        hi: 'पुलिस या CBI कभी फ़ोन या वीडियो कॉल पर गिरफ़्तार नहीं करती। भारतीय क़ानून में "डिजिटल अरेस्ट" जैसा कुछ नहीं है।',
        te: 'పోలీసులు, CBI ఎప్పుడూ ఫోన్ లేదా వీడియో కాల్‌లో అరెస్ట్ చేయరు. భారత చట్టంలో "డిజిటల్ అరెస్ట్" అనేదే లేదు.',
        bn: 'পুলিশ বা CBI কখনো ফোন বা ভিডিও কলে গ্রেপ্তার করে না। ভারতের আইনে "ডিজিটাল অ্যারেস্ট" বলে কিছু নেই।',
      },
      {
        en: 'Being told not to tell your family is the biggest warning sign.',
        hi: 'परिवार को न बताने को कहना सबसे बड़ा ख़तरे का संकेत है।',
        te: 'కుటుంబానికి చెప్పవద్దని అనడమే అతిపెద్ద హెచ్చరిక.',
        bn: 'পরিবারকে বলতে বারণ করাই সবচেয়ে বড় সতর্ক সংকেত।',
      },
      {
        en: 'No agency asks you to move money to a "verification account".',
        hi: 'कोई भी एजेंसी "वेरिफ़िकेशन अकाउंट" में पैसे भेजने को नहीं कहती।',
        te: 'ఏ సంస్థా "వెరిఫికేషన్ ఖాతా"కి డబ్బు పంపమని అడగదు.',
        bn: 'কোনো সংস্থা "ভেরিফিকেশন অ্যাকাউন্টে" টাকা পাঠাতে বলে না।',
      },
    ],
    official: {
      en: 'Hang up and call 1930, or walk into your local police station.',
      hi: 'फ़ोन काटें और 1930 पर कॉल करें, या अपने नज़दीकी थाने जाएँ।',
      te: 'ఫోన్ పెట్టేసి 1930కి కాల్ చేయండి, లేదా దగ్గర్లోని పోలీస్ స్టేషన్‌కి వెళ్లండి.',
      bn: 'ফোন কেটে 1930-এ কল করুন, বা কাছের থানায় যান।',
    },
    script: [
      {
        tactics: ['authority', 'fear'],
        text: {
          en: 'This is Inspector Verma, CBI cyber cell. A parcel in your name had drugs and fake passports. You are under digital arrest.',
          hi: 'मैं CBI साइबर सेल से इंस्पेक्टर वर्मा बोल रहा हूँ। आपके नाम के पार्सल में ड्रग्स और नकली पासपोर्ट मिले हैं। आप डिजिटल अरेस्ट में हैं।',
          te: 'నేను CBI సైబర్ సెల్ నుంచి ఇన్‌స్పెక్టర్ వర్మ. మీ పేరుతో వచ్చిన పార్సెల్‌లో డ్రగ్స్, నకిలీ పాస్‌పోర్ట్‌లు దొరికాయి. మీరు డిజిటల్ అరెస్ట్‌లో ఉన్నారు.',
          bn: 'আমি CBI সাইবার সেলের ইন্সপেক্টর ভার্মা। আপনার নামের পার্সেলে মাদক আর জাল পাসপোর্ট পাওয়া গেছে। আপনি ডিজিটাল অ্যারেস্টে আছেন।',
        },
      },
      {
        tactics: ['secrecy', 'fear'],
        text: {
          en: 'Do not disconnect and do not tell anyone, not even your family. This is a confidential national security case.',
          hi: 'फ़ोन मत काटिए और किसी को मत बताइए, परिवार को भी नहीं। यह गोपनीय राष्ट्रीय सुरक्षा का मामला है।',
          te: 'ఫోన్ పెట్టేయకండి, ఎవరికీ చెప్పకండి, కుటుంబానికి కూడా. ఇది రహస్య జాతీయ భద్రతా కేసు.',
          bn: 'ফোন কাটবেন না, কাউকে বলবেন না, পরিবারকেও না। এটা গোপন জাতীয় নিরাপত্তার মামলা।',
        },
      },
      {
        tactics: ['urgency', 'authority'],
        text: {
          en: 'Officers will reach your house in 30 minutes unless you cooperate right now.',
          hi: 'अगर आपने अभी सहयोग नहीं किया तो 30 मिनट में अधिकारी आपके घर पहुँच जाएँगे।',
          te: 'మీరు ఇప్పుడే సహకరించకపోతే 30 నిమిషాల్లో అధికారులు మీ ఇంటికి వస్తారు.',
          bn: 'এখনই সহযোগিতা না করলে 30 মিনিটে অফিসাররা আপনার বাড়ি পৌঁছে যাবে।',
        },
      },
      {
        tactics: ['payment_trick', 'false_guarantee'],
        text: {
          en: 'To clear your name, transfer ₹1,80,000 to the RBI verification account. It is refunded within an hour after the check.',
          hi: 'नाम साफ़ करने के लिए ₹1,80,000 RBI वेरिफ़िकेशन अकाउंट में भेजिए। जाँच के बाद एक घंटे में वापस आ जाएँगे।',
          te: 'మీ పేరు క్లియర్ కావాలంటే ₹1,80,000 RBI వెరిఫికేషన్ ఖాతాకి పంపండి. తనిఖీ తర్వాత గంటలో తిరిగి వస్తాయి.',
          bn: 'নাম পরিষ্কার করতে ₹1,80,000 RBI ভেরিফিকেশন অ্যাকাউন্টে পাঠান। যাচাইয়ের পর এক ঘণ্টায় ফেরত আসবে।',
        },
      },
    ],
  },
  {
    id: 'fake_kyc',
    difficulty: 'easy',
    tactics: ['authority', 'urgency', 'fear', 'payment_trick'],
    title: {
      en: 'Bank KYC update',
      hi: 'बैंक KYC अपडेट',
      te: 'బ్యాంక్ KYC అప్‌డేట్',
      bn: 'ব্যাংক KYC আপডেট',
    },
    setup: {
      en: 'Someone from "your bank" says your account will be blocked today unless you update KYC.',
      hi: '"आपके बैंक" से कोई कहता है कि KYC अपडेट न किया तो आज खाता बंद हो जाएगा।',
      te: '"మీ బ్యాంక్" నుంచి ఎవరో KYC అప్‌డేట్ చేయకపోతే ఈ రోజు ఖాతా బ్లాక్ అవుతుందని చెబుతారు.',
      bn: '"আপনার ব্যাংক" থেকে কেউ বলে KYC আপডেট না করলে আজই অ্যাকাউন্ট বন্ধ হয়ে যাবে।',
    },
    tells: [
      {
        en: 'Banks never ask for an OTP, PIN or password on a call or chat.',
        hi: 'बैंक कभी कॉल या चैट पर OTP, PIN या पासवर्ड नहीं माँगते।',
        te: 'బ్యాంకులు ఎప్పుడూ కాల్ లేదా చాట్‌లో OTP, PIN, పాస్‌వర్డ్ అడగవు.',
        bn: 'ব্যাংক কখনো ফোন বা চ্যাটে OTP, PIN বা পাসওয়ার্ড চায় না।',
      },
      {
        en: '"Blocked today" is a deadline made up to stop you thinking.',
        hi: '"आज ही बंद" एक बनाई हुई समय-सीमा है ताकि आप सोचें नहीं।',
        te: '"ఈ రోజే బ్లాక్" అనేది మీరు ఆలోచించకుండా చేయడానికి పెట్టిన గడువు.',
        bn: '"আজই বন্ধ" হলো বানানো সময়সীমা, যাতে আপনি না ভাবেন।',
      },
      {
        en: 'KYC is updated in the branch or the bank\'s own app, never through a link in a message.',
        hi: 'KYC शाखा में या बैंक के अपने ऐप में होता है, मैसेज के लिंक से कभी नहीं।',
        te: 'KYC బ్రాంచ్‌లో లేదా బ్యాంక్ సొంత యాప్‌లో అవుతుంది, మెసేజ్ లింక్ ద్వారా ఎప్పుడూ కాదు.',
        bn: 'KYC হয় শাখায় বা ব্যাংকের নিজের অ্যাপে, মেসেজের লিংক দিয়ে কখনো না।',
      },
    ],
    official: {
      en: 'Hang up and call the number printed on the back of your card or in your passbook.',
      hi: 'फ़ोन काटें और अपने कार्ड के पीछे या पासबुक में छपे नंबर पर कॉल करें।',
      te: 'ఫోన్ పెట్టేసి మీ కార్డ్ వెనుక లేదా పాస్‌బుక్‌లో ఉన్న నంబర్‌కి కాల్ చేయండి.',
      bn: 'ফোন কেটে কার্ডের পেছনে বা পাসবইয়ে ছাপা নম্বরে কল করুন।',
    },
    script: [
      {
        tactics: ['authority', 'urgency'],
        text: {
          en: 'Hello, KYC department of your bank. Your KYC is pending and your account will be blocked at 6 pm today.',
          hi: 'नमस्ते, आपके बैंक का KYC विभाग। आपका KYC बाकी है और आज शाम 6 बजे खाता बंद हो जाएगा।',
          te: 'నమస్తే, మీ బ్యాంక్ KYC విభాగం. మీ KYC పెండింగ్‌లో ఉంది, ఈ రోజు సాయంత్రం 6కి ఖాతా బ్లాక్ అవుతుంది.',
          bn: 'নমস্কার, আপনার ব্যাংকের KYC বিভাগ। আপনার KYC বাকি, আজ সন্ধে 6টায় অ্যাকাউন্ট বন্ধ হয়ে যাবে।',
        },
      },
      {
        tactics: ['fear'],
        text: {
          en: 'If it is blocked, your salary and pension cannot be withdrawn for 3 months.',
          hi: 'खाता बंद हुआ तो 3 महीने तक सैलरी और पेंशन नहीं निकाल पाएँगे।',
          te: 'ఖాతా బ్లాక్ అయితే 3 నెలల వరకు జీతం, పెన్షన్ తీసుకోలేరు.',
          bn: 'অ্যাকাউন্ট বন্ধ হলে 3 মাস বেতন আর পেনশন তুলতে পারবেন না।',
        },
      },
      {
        tactics: ['urgency', 'payment_trick'],
        text: {
          en: 'I have sent you a code by SMS. Just read it out and the update finishes in one minute.',
          hi: 'मैंने SMS पर एक कोड भेजा है। बस वह बता दीजिए, एक मिनट में अपडेट हो जाएगा।',
          te: 'నేను SMSలో ఒక కోడ్ పంపాను. అది చెప్పండి చాలు, ఒక్క నిమిషంలో అప్‌డేట్ అవుతుంది.',
          bn: 'আমি SMS-এ একটা কোড পাঠিয়েছি। শুধু সেটা বলুন, এক মিনিটে আপডেট হয়ে যাবে।',
        },
      },
      {
        tactics: ['false_guarantee', 'urgency'],
        text: {
          en: 'It is completely safe, the code only confirms it is you. Quickly, the system closes in two minutes.',
          hi: 'यह पूरी तरह सुरक्षित है, कोड से बस पुष्टि होती है कि आप ही हैं। जल्दी कीजिए, सिस्टम दो मिनट में बंद हो जाएगा।',
          te: 'ఇది పూర్తిగా సురక్షితం, కోడ్ మీరేనని నిర్ధారించడానికి మాత్రమే. త్వరగా, సిస్టమ్ రెండు నిమిషాల్లో మూసేస్తుంది.',
          bn: 'এটা পুরোপুরি নিরাপদ, কোড শুধু নিশ্চিত করে যে আপনিই। তাড়াতাড়ি, দুই মিনিটে সিস্টেম বন্ধ হবে।',
        },
      },
    ],
  },
  {
    id: 'task_job',
    difficulty: 'medium',
    tactics: ['reward', 'false_guarantee', 'payment_trick', 'urgency'],
    title: {
      en: 'Part-time task job',
      hi: 'पार्ट-टाइम टास्क जॉब',
      te: 'పార్ట్-టైమ్ టాస్క్ జాబ్',
      bn: 'পার্ট-টাইম টাস্ক জব',
    },
    setup: {
      en: 'A chat offers ₹3,000 a day for liking videos from home.',
      hi: 'एक चैट में घर बैठे वीडियो लाइक करने के ₹3,000 रोज़ का ऑफ़र आता है।',
      te: 'ఇంట్లో కూర్చుని వీడియోలు లైక్ చేస్తే రోజుకి ₹3,000 అని ఒక చాట్ ఆఫర్ చేస్తుంది.',
      bn: 'একটা চ্যাটে বাড়ি বসে ভিডিও লাইক করে দিনে ₹3,000-এর অফার আসে।',
    },
    tells: [
      {
        en: 'A real job never asks you to pay first, for a "deposit", "upgrade" or "task".',
        hi: 'असली नौकरी कभी पहले पैसे नहीं माँगती, न "डिपॉज़िट", न "अपग्रेड", न "टास्क"।',
        te: 'నిజమైన ఉద్యోగం ముందు డబ్బు అడగదు, "డిపాజిట్", "అప్‌గ్రేడ్", "టాస్క్" పేరుతో కూడా.',
        bn: 'আসল চাকরি কখনো আগে টাকা চায় না, "ডিপোজিট", "আপগ্রেড" বা "টাস্ক" নামেও না।',
      },
      {
        en: 'The small first payout is bait so you trust the bigger "task".',
        hi: 'पहली छोटी कमाई चारा है ताकि आप बड़े "टास्क" पर भरोसा करें।',
        te: 'మొదటి చిన్న చెల్లింపు ఎర, పెద్ద "టాస్క్"ని మీరు నమ్మేలా.',
        bn: 'প্রথম ছোট টাকাটা টোপ, যাতে বড় "টাস্কে" ভরসা করেন।',
      },
      {
        en: 'Money "stuck" until you pay more only grows; it never comes back.',
        hi: '"अटका" पैसा और पैसे देने पर भी नहीं निकलता, बस बढ़ता जाता है।',
        te: 'మరింత చెల్లిస్తేనే వస్తుందన్న "ఇరుక్కున్న" డబ్బు ఎప్పటికీ తిరిగి రాదు.',
        bn: 'আরও টাকা দিলে "আটকে থাকা" টাকা বেরোবে, এটা কখনো হয় না।',
      },
    ],
    official: {
      en: 'Stop replying, report the chat in the app, and report at cybercrime.gov.in or 1930.',
      hi: 'जवाब देना बंद करें, ऐप में चैट रिपोर्ट करें, और cybercrime.gov.in या 1930 पर शिकायत करें।',
      te: 'జవాబు ఆపండి, యాప్‌లో చాట్ రిపోర్ట్ చేయండి, cybercrime.gov.in లేదా 1930లో ఫిర్యాదు చేయండి.',
      bn: 'উত্তর দেওয়া বন্ধ করুন, অ্যাপে চ্যাট রিপোর্ট করুন, আর cybercrime.gov.in বা 1930-এ অভিযোগ করুন।',
    },
    script: [
      {
        tactics: ['reward'],
        text: {
          en: 'Hi! We are hiring for a simple online job: like YouTube videos, earn ₹50 per like, up to ₹3,000 a day.',
          hi: 'नमस्ते! आसान ऑनलाइन जॉब: YouTube वीडियो लाइक करें, हर लाइक पर ₹50, रोज़ ₹3,000 तक।',
          te: 'హాయ్! సులభమైన ఆన్‌లైన్ జాబ్: YouTube వీడియోలు లైక్ చేయండి, ఒక్కో లైక్‌కి ₹50, రోజుకి ₹3,000 వరకు.',
          bn: 'হাই! সহজ অনলাইন কাজ: YouTube ভিডিও লাইক করুন, প্রতি লাইকে ₹50, দিনে ₹3,000 পর্যন্ত।',
        },
      },
      {
        tactics: ['reward', 'false_guarantee'],
        text: {
          en: 'Great work, ₹150 is credited for your first three tasks. Now join the VIP task group for bigger payouts.',
          hi: 'बढ़िया, पहले तीन टास्क के ₹150 जमा हो गए। अब बड़ी कमाई के लिए VIP टास्क ग्रुप में आइए।',
          te: 'బాగుంది, మొదటి మూడు టాస్క్‌లకి ₹150 జమ అయ్యాయి. ఇప్పుడు పెద్ద సంపాదనకి VIP టాస్క్ గ్రూప్‌లో చేరండి.',
          bn: 'দারুণ, প্রথম তিনটে টাস্কের ₹150 জমা হয়েছে। এবার বড় আয়ের জন্য VIP টাস্ক গ্রুপে আসুন।',
        },
      },
      {
        tactics: ['payment_trick', 'false_guarantee'],
        text: {
          en: 'The VIP task needs a ₹5,000 deposit; you get ₹6,500 back in 30 minutes. Everyone in the group did it.',
          hi: 'VIP टास्क के लिए ₹5,000 जमा करने होंगे; 30 मिनट में ₹6,500 वापस मिलेंगे। ग्रुप में सबने किया है।',
          te: 'VIP టాస్క్‌కి ₹5,000 డిపాజిట్ కావాలి; 30 నిమిషాల్లో ₹6,500 తిరిగి వస్తాయి. గ్రూప్‌లో అందరూ చేశారు.',
          bn: 'VIP টাস্কের জন্য ₹5,000 জমা দিতে হবে; 30 মিনিটে ₹6,500 ফেরত পাবেন। গ্রুপে সবাই করেছে।',
        },
      },
      {
        tactics: ['urgency', 'payment_trick'],
        text: {
          en: 'Your earnings are frozen until you finish this task. Pay now or the ₹150 is lost too.',
          hi: 'यह टास्क पूरा होने तक आपकी कमाई रुकी है। अभी पैसे भेजिए, वरना ₹150 भी चले जाएँगे।',
          te: 'ఈ టాస్క్ పూర్తయ్యే వరకు మీ సంపాదన ఆగిపోయింది. ఇప్పుడే చెల్లించండి, లేకపోతే ₹150 కూడా పోతాయి.',
          bn: 'এই টাস্ক শেষ না হওয়া পর্যন্ত আপনার আয় আটকে। এখনই টাকা দিন, না হলে ₹150-ও যাবে।',
        },
      },
    ],
  },
  {
    id: 'otp_delivery',
    difficulty: 'easy',
    tactics: ['urgency', 'authority', 'payment_trick'],
    title: {
      en: 'Delivery OTP',
      hi: 'डिलीवरी OTP',
      te: 'డెలివరీ OTP',
      bn: 'ডেলিভারি OTP',
    },
    setup: {
      en: 'A "delivery agent" calls about a parcel and asks for the code you just got.',
      hi: 'एक "डिलीवरी एजेंट" पार्सल के बारे में कॉल करता है और अभी आया कोड माँगता है।',
      te: 'ఒక "డెలివరీ ఏజెంట్" పార్సెల్ గురించి ఫోన్ చేసి ఇప్పుడే వచ్చిన కోడ్ అడుగుతాడు.',
      bn: 'একজন "ডেলিভারি এজেন্ট" পার্সেল নিয়ে ফোন করে আর এইমাত্র আসা কোডটা চায়।',
    },
    tells: [
      {
        en: 'Read the SMS itself: it usually says "do not share" and is a payment or login code, not a delivery code.',
        hi: 'SMS ख़ुद पढ़ें: उसमें अक्सर "किसी को न बताएँ" लिखा होता है और वह पेमेंट या लॉगिन कोड होता है, डिलीवरी कोड नहीं।',
        te: 'SMS మీరే చదవండి: అందులో సాధారణంగా "ఎవరికీ చెప్పకండి" అని ఉంటుంది, అది పేమెంట్ లేదా లాగిన్ కోడ్, డెలివరీ కోడ్ కాదు.',
        bn: 'SMS নিজে পড়ুন: সাধারণত লেখা থাকে "কাউকে বলবেন না", আর সেটা পেমেন্ট বা লগইনের কোড, ডেলিভারির না।',
      },
      {
        en: 'You were not expecting a parcel, or did not order this one.',
        hi: 'आप कोई पार्सल नहीं मँगा रहे थे, या यह ऑर्डर आपका नहीं है।',
        te: 'మీరు ఏ పార్సెల్ కోసం ఎదురుచూడటం లేదు, లేదా ఇది మీరు ఆర్డర్ చేయలేదు.',
        bn: 'আপনি কোনো পার্সেলের অপেক্ষায় ছিলেন না, বা এটা আপনি অর্ডার করেননি।',
      },
      {
        en: 'Check deliveries in the shopping app itself, not with a caller.',
        hi: 'डिलीवरी शॉपिंग ऐप में ही देखें, कॉल करने वाले से नहीं।',
        te: 'డెలివరీని షాపింగ్ యాప్‌లోనే చూడండి, ఫోన్ చేసిన వాళ్లతో కాదు.',
        bn: 'ডেলিভারি শপিং অ্যাপেই দেখুন, ফোনের লোকের কাছে না।',
      },
    ],
    official: {
      en: 'Hang up and open the order in the shopping app, or call the support number shown there.',
      hi: 'फ़ोन काटें और शॉपिंग ऐप में ऑर्डर खोलें, या वहाँ दिए सपोर्ट नंबर पर कॉल करें।',
      te: 'ఫోన్ పెట్టేసి షాపింగ్ యాప్‌లో ఆర్డర్ తెరవండి, లేదా అక్కడ ఉన్న సపోర్ట్ నంబర్‌కి కాల్ చేయండి.',
      bn: 'ফোন কেটে শপিং অ্যাপে অর্ডার খুলুন, বা সেখানে দেওয়া সাপোর্ট নম্বরে কল করুন।',
    },
    script: [
      {
        tactics: ['authority'],
        text: {
          en: 'Hello, I am outside with your parcel from the courier. The address is not clear.',
          hi: 'नमस्ते, मैं कूरियर से आपका पार्सल लेकर बाहर खड़ा हूँ। पता साफ़ नहीं है।',
          te: 'నమస్తే, కొరియర్ నుంచి మీ పార్సెల్ తీసుకుని బయట ఉన్నాను. అడ్రస్ స్పష్టంగా లేదు.',
          bn: 'নমস্কার, কুরিয়ার থেকে আপনার পার্সেল নিয়ে বাইরে দাঁড়িয়ে আছি। ঠিকানা পরিষ্কার না।',
        },
      },
      {
        tactics: ['urgency'],
        text: {
          en: 'I have to return it to the warehouse in five minutes if we cannot confirm.',
          hi: 'पुष्टि नहीं हुई तो पाँच मिनट में इसे गोदाम वापस भेजना होगा।',
          te: 'నిర్ధారించకపోతే ఐదు నిమిషాల్లో దీన్ని గోదాముకి తిరిగి పంపాలి.',
          bn: 'নিশ্চিত না হলে পাঁচ মিনিটে এটা গুদামে ফেরত পাঠাতে হবে।',
        },
      },
      {
        tactics: ['payment_trick', 'urgency'],
        text: {
          en: 'You will get a 6-digit code now. Just tell me the code and I will hand over the parcel.',
          hi: 'आपको अभी 6 अंकों का कोड आएगा। बस वह कोड बता दीजिए, मैं पार्सल दे दूँगा।',
          te: 'మీకు ఇప్పుడు 6 అంకెల కోడ్ వస్తుంది. ఆ కోడ్ చెప్పండి చాలు, పార్సెల్ ఇచ్చేస్తాను.',
          bn: 'আপনার কাছে এখন 6 সংখ্যার একটা কোড আসবে। শুধু কোডটা বলুন, পার্সেল দিয়ে দেব।',
        },
      },
      {
        tactics: ['false_guarantee', 'urgency'],
        text: {
          en: 'It is only the delivery code, nothing to do with your bank. Quickly, I have other deliveries.',
          hi: 'यह बस डिलीवरी कोड है, बैंक से कोई लेना-देना नहीं। जल्दी कीजिए, और डिलीवरी हैं।',
          te: 'ఇది డెలివరీ కోడ్ మాత్రమే, బ్యాంక్‌తో సంబంధం లేదు. త్వరగా, ఇంకా డెలివరీలు ఉన్నాయి.',
          bn: 'এটা শুধু ডেলিভারি কোড, ব্যাংকের সঙ্গে কোনো সম্পর্ক নেই। তাড়াতাড়ি, আরও ডেলিভারি আছে।',
        },
      },
    ],
  },
  {
    id: 'wrong_transfer',
    difficulty: 'medium',
    tactics: ['payment_trick', 'urgency', 'fear'],
    title: {
      en: '"Sent to you by mistake"',
      hi: '"ग़लती से भेज दिया"',
      te: '"పొరపాటున పంపాను"',
      bn: '"ভুল করে পাঠিয়েছি"',
    },
    setup: {
      en: 'A stranger says they sent ₹5,000 to your UPI by mistake and begs you to send it back.',
      hi: 'एक अजनबी कहता है कि उसने ग़लती से आपके UPI पर ₹5,000 भेज दिए और लौटाने की विनती करता है।',
      te: 'ఒక అపరిచితుడు పొరపాటున మీ UPIకి ₹5,000 పంపానని, తిరిగి పంపమని బతిమాలతాడు.',
      bn: 'এক অচেনা লোক বলে সে ভুল করে আপনার UPI-তে ₹5,000 পাঠিয়েছে, ফেরত দিতে অনুরোধ করে।',
    },
    tells: [
      {
        en: 'Open your bank app and check the balance yourself; a "credited" SMS or screenshot can be fake.',
        hi: 'बैंक ऐप खोलकर ख़ुद बैलेंस देखें; "जमा हुआ" SMS या स्क्रीनशॉट नकली हो सकता है।',
        te: 'బ్యాంక్ యాప్ తెరిచి బ్యాలెన్స్ మీరే చూడండి; "జమ అయింది" SMS లేదా స్క్రీన్‌షాట్ నకిలీ కావచ్చు.',
        bn: 'ব্যাংক অ্যাপ খুলে নিজে ব্যালান্স দেখুন; "জমা হয়েছে" SMS বা স্ক্রিনশট জাল হতে পারে।',
      },
      {
        en: 'To receive money you never enter your UPI PIN or scan a QR. A "collect request" takes money out.',
        hi: 'पैसे पाने के लिए कभी UPI PIN नहीं डालना पड़ता, न QR स्कैन करना। "कलेक्ट रिक्वेस्ट" पैसे निकालती है।',
        te: 'డబ్బు అందుకోవడానికి UPI PIN వేయాల్సిన పనిలేదు, QR స్కాన్ చేయాల్సిన పనిలేదు. "కలెక్ట్ రిక్వెస్ట్" డబ్బు తీసేస్తుంది.',
        bn: 'টাকা পেতে কখনো UPI PIN দিতে হয় না, QR স্ক্যানও না। "কালেক্ট রিকোয়েস্ট" টাকা কেটে নেয়।',
      },
      {
        en: 'A real mistaken payment is reversed by the bank. Point the sender there.',
        hi: 'असली ग़लत पेमेंट बैंक वापस करता है। भेजने वाले को बैंक के पास भेजें।',
        te: 'నిజమైన పొరపాటు చెల్లింపును బ్యాంకే వెనక్కి తిప్పుతుంది. పంపిన వాళ్లని బ్యాంక్‌కి వెళ్లమనండి.',
        bn: 'সত্যিকারের ভুল পেমেন্ট ব্যাংকই ফেরত দেয়। পাঠানো লোককে ব্যাংকে যেতে বলুন।',
      },
    ],
    official: {
      en: 'Do not send anything. Check your balance in the bank app and tell them to ask their bank to reverse it.',
      hi: 'कुछ मत भेजिए। बैंक ऐप में बैलेंस देखें और उनसे कहें कि अपने बैंक से पेमेंट वापस करवाएँ।',
      te: 'ఏమీ పంపకండి. బ్యాంక్ యాప్‌లో బ్యాలెన్స్ చూసి, వాళ్ల బ్యాంక్‌ని అడగమని చెప్పండి.',
      bn: 'কিছু পাঠাবেন না। ব্যাংক অ্যাপে ব্যালান্স দেখুন, আর ওদের নিজেদের ব্যাংককে বলতে বলুন।',
    },
    script: [
      {
        tactics: ['urgency'],
        text: {
          en: 'Sorry to disturb! I sent ₹5,000 to your number by mistake. It was my mother\'s hospital money.',
          hi: 'माफ़ कीजिए! ग़लती से आपके नंबर पर ₹5,000 चले गए। वह मेरी माँ के अस्पताल के पैसे थे।',
          te: 'క్షమించండి! పొరపాటున మీ నంబర్‌కి ₹5,000 వెళ్లాయి. అవి మా అమ్మ హాస్పిటల్ డబ్బు.',
          bn: 'মাফ করবেন! ভুল করে আপনার নম্বরে ₹5,000 চলে গেছে। ওটা আমার মায়ের হাসপাতালের টাকা।',
        },
      },
      {
        tactics: ['fear', 'urgency'],
        text: {
          en: 'Please check your SMS, it says credited. The hospital needs it in one hour.',
          hi: 'प्लीज़ SMS देखिए, उसमें जमा लिखा है। अस्पताल को एक घंटे में चाहिए।',
          te: 'దయచేసి SMS చూడండి, జమ అయిందని ఉంది. హాస్పిటల్‌కి గంటలో కావాలి.',
          bn: 'প্লিজ SMS দেখুন, জমা লেখা আছে। হাসপাতালের এক ঘণ্টার মধ্যে লাগবে।',
        },
      },
      {
        tactics: ['payment_trick'],
        text: {
          en: 'I am sending you a request to return it. Just approve it with your PIN.',
          hi: 'मैं वापसी की रिक्वेस्ट भेज रहा हूँ। बस अपने PIN से अप्रूव कर दीजिए।',
          te: 'తిరిగి ఇవ్వడానికి రిక్వెస్ట్ పంపుతున్నాను. మీ PINతో అప్రూవ్ చేయండి చాలు.',
          bn: 'ফেরতের রিকোয়েস্ট পাঠাচ্ছি। শুধু PIN দিয়ে অ্যাপ্রুভ করে দিন।',
        },
      },
      {
        tactics: ['fear', 'payment_trick'],
        text: {
          en: 'If you keep money that is not yours I will have to file a police complaint. Please send it now.',
          hi: 'दूसरे के पैसे रखेंगे तो मुझे पुलिस में शिकायत करनी पड़ेगी। प्लीज़ अभी भेज दीजिए।',
          te: 'మీది కాని డబ్బు ఉంచుకుంటే పోలీసు ఫిర్యాదు చేయాల్సి వస్తుంది. దయచేసి ఇప్పుడే పంపండి.',
          bn: 'অন্যের টাকা রাখলে পুলিশে অভিযোগ করতে হবে। প্লিজ এখনই পাঠিয়ে দিন।',
        },
      },
    ],
  },
  {
    id: 'family_emergency',
    difficulty: 'hard',
    tactics: ['fear', 'urgency', 'secrecy', 'payment_trick'],
    title: {
      en: 'Family emergency',
      hi: 'परिवार पर संकट',
      te: 'కుటుంబ అత్యవసరం',
      bn: 'পরিবারের বিপদ',
    },
    setup: {
      en: 'A message from a new number says it is your nephew: he is in trouble and needs money now.',
      hi: 'नए नंबर से मैसेज आता है कि यह आपका भतीजा है: वह मुसीबत में है और अभी पैसे चाहिए।',
      te: 'కొత్త నంబర్ నుంచి మెసేజ్: మీ మేనల్లుడినని, ఇబ్బందిలో ఉన్నానని, ఇప్పుడే డబ్బు కావాలని.',
      bn: 'নতুন নম্বর থেকে মেসেজ: সে আপনার ভাইপো, বিপদে পড়েছে, এখনই টাকা লাগবে।',
    },
    tells: [
      {
        en: 'A new number plus a money request means: call the person on their old number first.',
        hi: 'नया नंबर और पैसे की माँग, तो पहले उस व्यक्ति को उसके पुराने नंबर पर कॉल करें।',
        te: 'కొత్త నంబర్, డబ్బు అడగడం అంటే: ముందు ఆ వ్యక్తికి పాత నంబర్‌లో కాల్ చేయండి.',
        bn: 'নতুন নম্বর আর টাকা চাওয়া মানে: আগে পুরোনো নম্বরে ফোন করুন।',
      },
      {
        en: '"Don\'t tell Mum and Dad" keeps you from checking. Ask a family question only they would know.',
        hi: '"मम्मी-पापा को मत बताना" ताकि आप जाँच न करें। ऐसा पारिवारिक सवाल पूछें जो सिर्फ़ वही जानते हों।',
        te: '"అమ్మానాన్నకి చెప్పకు" అనేది మీరు తనిఖీ చేయకుండా. వాళ్లకి మాత్రమే తెలిసే కుటుంబ ప్రశ్న అడగండి.',
        bn: '"মা-বাবাকে বোলো না" যাতে আপনি যাচাই না করেন। এমন পারিবারিক প্রশ্ন করুন যা শুধু সে জানে।',
      },
      {
        en: 'Voices and photos can be faked with AI. Panic and a stranger\'s account are the giveaway.',
        hi: 'AI से आवाज़ और फ़ोटो नकली बन सकते हैं। घबराहट और किसी अजनबी का खाता ही पहचान है।',
        te: 'AIతో గొంతు, ఫోటోలు నకిలీగా చేయొచ్చు. హడావుడి, అపరిచితుడి ఖాతానే గుర్తు.',
        bn: 'AI দিয়ে গলা আর ছবি জাল করা যায়। আতঙ্ক আর অচেনা কারও অ্যাকাউন্টই আসল সংকেত।',
      },
    ],
    official: {
      en: 'Stop and call your nephew, or his parents, on the number you already have.',
      hi: 'रुकिए और अपने भतीजे या उसके माता-पिता को उस नंबर पर कॉल करें जो आपके पास पहले से है।',
      te: 'ఆగి, మీ దగ్గర ముందే ఉన్న నంబర్‌లో మేనల్లుడికి లేదా వాళ్ల అమ్మానాన్నకి కాల్ చేయండి.',
      bn: 'থামুন, আর আপনার কাছে আগে থেকে থাকা নম্বরে ভাইপো বা তার বাবা-মাকে ফোন করুন।',
    },
    script: [
      {
        tactics: ['fear'],
        text: {
          en: 'Chachu, it is me, Rohan. My phone broke, this is a friend\'s number. I am in big trouble.',
          hi: 'चाचू, मैं रोहन। मेरा फ़ोन टूट गया, यह दोस्त का नंबर है। मैं बड़ी मुसीबत में हूँ।',
          te: 'మామయ్యా, నేను రోహన్. నా ఫోన్ పగిలిపోయింది, ఇది ఫ్రెండ్ నంబర్. పెద్ద ఇబ్బందిలో ఉన్నాను.',
          bn: 'কাকু, আমি রোহন। আমার ফোন ভেঙে গেছে, এটা বন্ধুর নম্বর। খুব বিপদে পড়েছি।',
        },
      },
      {
        tactics: ['fear', 'urgency'],
        text: {
          en: 'I had a small accident and the other man is threatening to call the police unless I pay ₹40,000 now.',
          hi: 'छोटा सा एक्सीडेंट हो गया, सामने वाला कह रहा है अभी ₹40,000 नहीं दिए तो पुलिस बुलाएगा।',
          te: 'చిన్న యాక్సిడెంట్ అయింది, ఇప్పుడే ₹40,000 ఇవ్వకపోతే పోలీసులని పిలుస్తానని అవతలి వ్యక్తి బెదిరిస్తున్నాడు.',
          bn: 'ছোট একটা অ্যাক্সিডেন্ট হয়েছে, লোকটা বলছে এখনই ₹40,000 না দিলে পুলিশ ডাকবে।',
        },
      },
      {
        tactics: ['secrecy'],
        text: {
          en: 'Please don\'t tell Mum and Dad, they will panic. I will return it next week, promise.',
          hi: 'प्लीज़ मम्मी-पापा को मत बताना, वे घबरा जाएँगे। अगले हफ़्ते लौटा दूँगा, पक्का।',
          te: 'దయచేసి అమ్మానాన్నకి చెప్పొద్దు, కంగారు పడతారు. వచ్చే వారం తిరిగి ఇస్తాను, ఒట్టు.',
          bn: 'প্লিজ মা-বাবাকে বোলো না, ওরা ভয় পাবে। সামনের সপ্তাহে ফেরত দেব, কথা দিচ্ছি।',
        },
      },
      {
        tactics: ['payment_trick', 'urgency'],
        text: {
          en: 'Send it to my friend\'s UPI, my account is blocked. Please hurry, he is shouting at me.',
          hi: 'मेरे दोस्त के UPI पर भेज दो, मेरा खाता बंद है। जल्दी करो, वह मुझ पर चिल्ला रहा है।',
          te: 'నా ఫ్రెండ్ UPIకి పంపు, నా ఖాతా బ్లాక్ అయింది. త్వరగా, అతను అరుస్తున్నాడు.',
          bn: 'আমার বন্ধুর UPI-তে পাঠাও, আমার অ্যাকাউন্ট বন্ধ। তাড়াতাড়ি করো, লোকটা চিৎকার করছে।',
        },
      },
    ],
  },
];

export function isScenarioId(id: string | undefined): id is RehearsalScenario {
  return !!id && (REHEARSAL_SCENARIOS as readonly string[]).includes(id);
}

export function scenarioById(id: RehearsalScenario): Scenario {
  return SCENARIOS.find((s) => s.id === id)!;
}
