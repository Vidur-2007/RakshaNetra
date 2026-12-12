/**
 * Wording of the response drafts in four languages. Slots in braces are filled from the case;
 * square brackets are for the person to fill in. hi, te and bn were written by AI and need a
 * native reader.
 */
import type { Lang, Verdict } from '@akshi/contracts';

export interface Texts {
  verdict: Record<Verdict, string>;
  title: Record<'complaint_1930' | 'chakshu' | 'bank_dispute' | 'family_warning', string>;
  complaint: { lost: string; attempt: string; money: string; body: string };
  chakshu: string;
  bank: string;
  family: string;
  label: { phones: string; upiIds: string; domains: string; emails: string };
  slot: {
    amount: string;
    lostAt: string;
    findings: string;
    facts: string;
    contacts: string;
    beneficiary: string;
    evidence: string;
  };
  check: Record<string, string>;
  more: string;
  sampleNote: string;
}

const en: Texts = {
  verdict: { scam: 'Scam', suspicious: 'Suspicious', no_signs: 'No warning signs found' },
  title: {
    complaint_1930: 'Complaint for 1930 or cybercrime.gov.in',
    chakshu: 'Report the number on Chakshu (Sanchar Saathi)',
    bank_dispute: 'Email to your bank',
    family_warning: 'Warn your family on WhatsApp',
  },
  complaint: {
    lost: 'I want to report a cyber fraud in which I lost money.',
    attempt: 'I want to report an attempted cyber fraud. I have not lost money.',
    money:
      'When the money left my account: {lostAt}\nAmount: {amount}\nSent to: {beneficiary}\nTransaction reference (UTR): [12-digit UTR from your bank app]',
    body: 'What happened:\n[In your own words: how they contacted you and what they asked for.]\n\nWarning signs found by {app} on {checkedAt} (result: {verdict}, risk {score} of 100):\n{findings}\n\nNumbers, IDs and websites they used:\n{facts}\n\nEvidence kept on my phone, with SHA-256 fingerprints:\n{evidence}{sample}',
  },
  chakshu:
    'Suspected fraud communication.\nMedium: [Call / SMS / WhatsApp]\nFrom: {contacts}\nReceived on: [date and time]\nCategory: [for example: KYC update, posing as police or a government officer, job offer]\n\nWhat it said or asked for:\n{topFindings}\n\nNumbers, IDs and websites in it:\n{facts}{sample}',
  bank: 'Subject: Unauthorised transaction: please block and raise a dispute\n\nDear Sir or Madam,\n\nOn {lostAt}, {amount} left my account [account number, last 4 digits only]. This transaction is a fraud.\nSent to: {beneficiary}\nTransaction reference (UTR): [12-digit UTR]\n\nI have reported it on the national helpline 1930 or cybercrime.gov.in. Acknowledgement number: [number].\n\nPlease:\n- block further debits, and my card or UPI if needed,\n- ask the receiving bank to hold the money,\n- raise a dispute and send me its reference number.\n\nRegards,\n[your name]\n[your registered mobile number]{sample}',
  family:
    'Please be careful. I got a message that {app} marked as: {verdict}. The warning signs:\n{topFindings}\n\nIf anyone contacts you from {contacts}, do not pay, do not share any OTP or PIN, and do not open their links. Police and banks do not ask for money or codes on a call or a chat.\nIf you lose money, call 1930 at once.{sample}',
  label: {
    phones: 'Phone numbers',
    upiIds: 'UPI IDs',
    domains: 'Websites',
    emails: 'Email addresses',
  },
  slot: {
    amount: '[amount]',
    lostAt: '[date and time]',
    findings: '[what they said or asked for]',
    facts: '[numbers, UPI IDs or websites they used]',
    contacts: '[their number or UPI ID]',
    beneficiary: '[UPI ID or account it went to]',
    evidence: '[screenshots you have]',
  },
  check: {
    when: 'Date and time the money left',
    amount: 'Amount lost',
    utr: 'Transaction reference (UTR) from your bank app',
    contacts: 'Their phone numbers or UPI IDs',
    links: 'Websites or links they sent',
    evidence: 'Screenshots and files (kept in this case)',
    account: 'Your bank and account number',
    id: 'Your name, address and ID for the complaint',
  },
  more: '+ {n} more',
  sampleNote: 'Sample data: this case is made up.',
};

const hi: Texts = {
  verdict: { scam: 'स्कैम', suspicious: 'संदिग्ध', no_signs: 'कोई चेतावनी संकेत नहीं मिला' },
  title: {
    complaint_1930: '1930 या cybercrime.gov.in के लिए शिकायत',
    chakshu: 'चक्षु (संचार साथी) पर नंबर की रिपोर्ट',
    bank_dispute: 'अपने बैंक को ईमेल',
    family_warning: 'परिवार को WhatsApp पर सावधान करें',
  },
  complaint: {
    lost: 'मैं एक साइबर धोखाधड़ी की शिकायत करना चाहता/चाहती हूँ जिसमें मेरे पैसे गए।',
    attempt: 'मैं साइबर धोखाधड़ी की एक कोशिश की शिकायत करना चाहता/चाहती हूँ। मेरे पैसे नहीं गए हैं।',
    money:
      'पैसे मेरे खाते से कब गए: {lostAt}\nरकम: {amount}\nकिसे भेजे गए: {beneficiary}\nट्रांज़ैक्शन रेफ़रेंस (UTR): [बैंक ऐप से 12 अंकों का UTR]',
    body: 'क्या हुआ:\n[अपने शब्दों में: उन्होंने कैसे संपर्क किया और क्या माँगा।]\n\n{app} को {checkedAt} पर मिले चेतावनी संकेत (नतीजा: {verdict}, जोखिम 100 में से {score}):\n{findings}\n\nउनके इस्तेमाल किए नंबर, ID और वेबसाइटें:\n{facts}\n\nमेरे फ़ोन में रखे सबूत, SHA-256 फ़िंगरप्रिंट के साथ:\n{evidence}{sample}',
  },
  chakshu:
    'संदिग्ध धोखाधड़ी वाला संदेश या कॉल।\nमाध्यम: [कॉल / SMS / WhatsApp]\nकिससे: {contacts}\nकब मिला: [तारीख और समय]\nश्रेणी: [जैसे: KYC अपडेट, पुलिस या सरकारी अधिकारी बनकर, नौकरी का ऑफ़र]\n\nउसमें क्या कहा या माँगा गया:\n{topFindings}\n\nउसमें नंबर, ID और वेबसाइटें:\n{facts}{sample}',
  bank: 'विषय: बिना अनुमति का ट्रांज़ैक्शन: कृपया रोकें और विवाद दर्ज करें\n\nमहोदय/महोदया,\n\n{lostAt} को मेरे खाते [खाता संख्या, सिर्फ़ आख़िरी 4 अंक] से {amount} गए। यह ट्रांज़ैक्शन धोखाधड़ी है।\nकिसे भेजे गए: {beneficiary}\nट्रांज़ैक्शन रेफ़रेंस (UTR): [12 अंकों का UTR]\n\nमैंने इसकी शिकायत राष्ट्रीय हेल्पलाइन 1930 या cybercrime.gov.in पर कर दी है। पावती संख्या: [संख्या]।\n\nकृपया:\n- आगे के डेबिट रोकें, और ज़रूरत हो तो मेरा कार्ड या UPI भी,\n- पैसे पाने वाले बैंक से रकम रोकने को कहें,\n- विवाद दर्ज करें और उसका रेफ़रेंस नंबर मुझे भेजें।\n\nधन्यवाद,\n[आपका नाम]\n[आपका रजिस्टर्ड मोबाइल नंबर]{sample}',
  family:
    'कृपया सावधान रहें। मुझे एक संदेश मिला जिसे {app} ने यह बताया: {verdict}। चेतावनी संकेत:\n{topFindings}\n\nअगर कोई {contacts} से आपसे संपर्क करे, तो पैसे न दें, कोई OTP या PIN न बताएँ, और उनके लिंक न खोलें। पुलिस और बैंक कॉल या चैट पर पैसे या कोड नहीं माँगते।\nअगर पैसे चले जाएँ, तो तुरंत 1930 पर कॉल करें।{sample}',
  label: { phones: 'फ़ोन नंबर', upiIds: 'UPI ID', domains: 'वेबसाइटें', emails: 'ईमेल पते' },
  slot: {
    amount: '[रकम]',
    lostAt: '[तारीख और समय]',
    findings: '[उन्होंने क्या कहा या माँगा]',
    facts: '[उनके नंबर, UPI ID या वेबसाइटें]',
    contacts: '[उनका नंबर या UPI ID]',
    beneficiary: '[जिस UPI ID या खाते में गए]',
    evidence: '[आपके पास के स्क्रीनशॉट]',
  },
  check: {
    when: 'पैसे जाने की तारीख और समय',
    amount: 'गई हुई रकम',
    utr: 'बैंक ऐप से ट्रांज़ैक्शन रेफ़रेंस (UTR)',
    contacts: 'उनके फ़ोन नंबर या UPI ID',
    links: 'उनकी भेजी वेबसाइटें या लिंक',
    evidence: 'स्क्रीनशॉट और फ़ाइलें (इस केस में रखी हैं)',
    account: 'आपका बैंक और खाता संख्या',
    id: 'शिकायत के लिए आपका नाम, पता और पहचान पत्र',
  },
  more: '+ {n} और',
  sampleNote: 'नमूना डेटा: यह केस बनाया हुआ है।',
};

const te: Texts = {
  verdict: { scam: 'స్కామ్', suspicious: 'అనుమానాస్పదం', no_signs: 'హెచ్చరిక సంకేతాలు కనిపించలేదు' },
  title: {
    complaint_1930: '1930 లేదా cybercrime.gov.in కోసం ఫిర్యాదు',
    chakshu: 'చక్షు (సంచార్ సాథీ)లో నంబర్‌ను రిపోర్ట్ చేయండి',
    bank_dispute: 'మీ బ్యాంకుకు ఈమెయిల్',
    family_warning: 'WhatsAppలో కుటుంబాన్ని హెచ్చరించండి',
  },
  complaint: {
    lost: 'నేను డబ్బు పోగొట్టుకున్న సైబర్ మోసాన్ని రిపోర్ట్ చేయాలనుకుంటున్నాను.',
    attempt: 'నేను సైబర్ మోసం ప్రయత్నాన్ని రిపోర్ట్ చేయాలనుకుంటున్నాను. నా డబ్బు పోలేదు.',
    money:
      'నా ఖాతా నుండి డబ్బు వెళ్ళిన సమయం: {lostAt}\nమొత్తం: {amount}\nఎవరికి పంపబడింది: {beneficiary}\nలావాదేవీ రిఫరెన్స్ (UTR): [బ్యాంక్ యాప్‌లోని 12 అంకెల UTR]',
    body: 'ఏమి జరిగింది:\n[మీ మాటల్లో: వారు మిమ్మల్ని ఎలా సంప్రదించారు, ఏమి అడిగారు.]\n\n{checkedAt}న {app} కనుగొన్న హెచ్చరిక సంకేతాలు (ఫలితం: {verdict}, ప్రమాదం 100కి {score}):\n{findings}\n\nవారు వాడిన నంబర్లు, IDలు, వెబ్‌సైట్లు:\n{facts}\n\nనా ఫోన్‌లో ఉంచిన సాక్ష్యం, SHA-256 వేలిముద్రలతో:\n{evidence}{sample}',
  },
  chakshu:
    'మోసం అని అనుమానించే సందేశం లేదా కాల్.\nమాధ్యమం: [కాల్ / SMS / WhatsApp]\nఎవరి నుండి: {contacts}\nఎప్పుడు వచ్చింది: [తేదీ, సమయం]\nవర్గం: [ఉదా: KYC అప్‌డేట్, పోలీసు లేదా ప్రభుత్వ అధికారిగా నటించడం, ఉద్యోగ ఆఫర్]\n\nఅందులో ఏమి చెప్పారు లేదా అడిగారు:\n{topFindings}\n\nఅందులోని నంబర్లు, IDలు, వెబ్‌సైట్లు:\n{facts}{sample}',
  bank: 'విషయం: అనుమతి లేని లావాదేవీ: దయచేసి నిలిపివేసి వివాదం నమోదు చేయండి\n\nఅయ్యా/అమ్మా,\n\n{lostAt}న నా ఖాతా [ఖాతా సంఖ్య, చివరి 4 అంకెలు మాత్రమే] నుండి {amount} వెళ్ళింది. ఈ లావాదేవీ మోసం.\nఎవరికి పంపబడింది: {beneficiary}\nలావాదేవీ రిఫరెన్స్ (UTR): [12 అంకెల UTR]\n\nనేను దీనిని జాతీయ హెల్ప్‌లైన్ 1930 లేదా cybercrime.gov.inలో రిపోర్ట్ చేశాను. రసీదు సంఖ్య: [సంఖ్య].\n\nదయచేసి:\n- ఇకపై డెబిట్లను, అవసరమైతే నా కార్డ్ లేదా UPIని నిలిపివేయండి,\n- డబ్బు అందుకున్న బ్యాంకును ఆ మొత్తాన్ని ఆపమని కోరండి,\n- వివాదం నమోదు చేసి దాని రిఫరెన్స్ నంబర్ నాకు పంపండి.\n\nధన్యవాదాలు,\n[మీ పేరు]\n[మీ రిజిస్టర్డ్ మొబైల్ నంబర్]{sample}',
  family:
    'దయచేసి జాగ్రత్తగా ఉండండి. నాకు వచ్చిన ఒక సందేశాన్ని {app} ఇలా గుర్తించింది: {verdict}. హెచ్చరిక సంకేతాలు:\n{topFindings}\n\n{contacts} నుండి ఎవరైనా మిమ్మల్ని సంప్రదిస్తే, డబ్బు చెల్లించకండి, OTP లేదా PIN చెప్పకండి, వారి లింకులు తెరవకండి. పోలీసులు, బ్యాంకులు కాల్ లేదా చాట్‌లో డబ్బు లేదా కోడ్‌లు అడగవు.\nడబ్బు పోతే, వెంటనే 1930కి కాల్ చేయండి.{sample}',
  label: { phones: 'ఫోన్ నంబర్లు', upiIds: 'UPI IDలు', domains: 'వెబ్‌సైట్లు', emails: 'ఈమెయిల్ చిరునామాలు' },
  slot: {
    amount: '[మొత్తం]',
    lostAt: '[తేదీ, సమయం]',
    findings: '[వారు ఏమి చెప్పారు లేదా అడిగారు]',
    facts: '[వారు వాడిన నంబర్లు, UPI IDలు లేదా వెబ్‌సైట్లు]',
    contacts: '[వారి నంబర్ లేదా UPI ID]',
    beneficiary: '[డబ్బు వెళ్ళిన UPI ID లేదా ఖాతా]',
    evidence: '[మీ దగ్గర ఉన్న స్క్రీన్‌షాట్లు]',
  },
  check: {
    when: 'డబ్బు వెళ్ళిన తేదీ, సమయం',
    amount: 'పోయిన మొత్తం',
    utr: 'బ్యాంక్ యాప్ నుండి లావాదేవీ రిఫరెన్స్ (UTR)',
    contacts: 'వారి ఫోన్ నంబర్లు లేదా UPI IDలు',
    links: 'వారు పంపిన వెబ్‌సైట్లు లేదా లింకులు',
    evidence: 'స్క్రీన్‌షాట్లు, ఫైళ్లు (ఈ కేసులో ఉన్నాయి)',
    account: 'మీ బ్యాంక్, ఖాతా సంఖ్య',
    id: 'ఫిర్యాదు కోసం మీ పేరు, చిరునామా, గుర్తింపు పత్రం',
  },
  more: '+ ఇంకా {n}',
  sampleNote: 'నమూనా డేటా: ఈ కేసు కల్పితం.',
};

const bn: Texts = {
  verdict: { scam: 'স্ক্যাম', suspicious: 'সন্দেহজনক', no_signs: 'কোনো সতর্কতার চিহ্ন পাওয়া যায়নি' },
  title: {
    complaint_1930: '1930 বা cybercrime.gov.in-এর জন্য অভিযোগ',
    chakshu: 'চক্ষু (সঞ্চার সাথী)-তে নম্বরটি রিপোর্ট করুন',
    bank_dispute: 'আপনার ব্যাংককে ইমেল',
    family_warning: 'WhatsApp-এ পরিবারকে সতর্ক করুন',
  },
  complaint: {
    lost: 'আমি একটি সাইবার প্রতারণার অভিযোগ জানাতে চাই, যাতে আমার টাকা গেছে।',
    attempt: 'আমি সাইবার প্রতারণার একটি চেষ্টার অভিযোগ জানাতে চাই। আমার টাকা যায়নি।',
    money:
      'আমার অ্যাকাউন্ট থেকে টাকা কখন গেছে: {lostAt}\nপরিমাণ: {amount}\nকাকে পাঠানো হয়েছে: {beneficiary}\nলেনদেনের রেফারেন্স (UTR): [ব্যাংক অ্যাপ থেকে 12 অঙ্কের UTR]',
    body: 'কী ঘটেছে:\n[নিজের ভাষায়: তারা কীভাবে যোগাযোগ করেছে আর কী চেয়েছে।]\n\n{checkedAt}-এ {app} যে সতর্কতার চিহ্ন পেয়েছে (ফল: {verdict}, ঝুঁকি 100-এর মধ্যে {score}):\n{findings}\n\nতাদের ব্যবহার করা নম্বর, ID আর ওয়েবসাইট:\n{facts}\n\nআমার ফোনে রাখা প্রমাণ, SHA-256 ফিঙ্গারপ্রিন্ট সহ:\n{evidence}{sample}',
  },
  chakshu:
    'সন্দেহজনক প্রতারণামূলক বার্তা বা কল।\nমাধ্যম: [কল / SMS / WhatsApp]\nকার কাছ থেকে: {contacts}\nকখন পেয়েছি: [তারিখ ও সময়]\nবিভাগ: [যেমন: KYC আপডেট, পুলিশ বা সরকারি অফিসার সেজে, চাকরির অফার]\n\nতাতে কী বলা বা চাওয়া হয়েছে:\n{topFindings}\n\nতাতে থাকা নম্বর, ID আর ওয়েবসাইট:\n{facts}{sample}',
  bank: 'বিষয়: অননুমোদিত লেনদেন: অনুগ্রহ করে আটকান এবং বিরোধ নথিভুক্ত করুন\n\nমহাশয়/মহাশয়া,\n\n{lostAt}-এ আমার অ্যাকাউন্ট [অ্যাকাউন্ট নম্বর, শুধু শেষ 4 অঙ্ক] থেকে {amount} গেছে। এই লেনদেনটি প্রতারণা।\nকাকে পাঠানো হয়েছে: {beneficiary}\nলেনদেনের রেফারেন্স (UTR): [12 অঙ্কের UTR]\n\nআমি জাতীয় হেল্পলাইন 1930 বা cybercrime.gov.in-এ এটি জানিয়েছি। প্রাপ্তি নম্বর: [নম্বর]।\n\nঅনুগ্রহ করে:\n- আর কোনো ডেবিট আটকান, দরকার হলে আমার কার্ড বা UPI-ও,\n- টাকা পাওয়া ব্যাংককে টাকা আটকে রাখতে বলুন,\n- বিরোধ নথিভুক্ত করে তার রেফারেন্স নম্বর আমাকে পাঠান।\n\nধন্যবাদ,\n[আপনার নাম]\n[আপনার রেজিস্টার্ড মোবাইল নম্বর]{sample}',
  family:
    'দয়া করে সাবধানে থাকুন। আমি একটি বার্তা পেয়েছি, যাকে {app} বলেছে: {verdict}। সতর্কতার চিহ্ন:\n{topFindings}\n\n{contacts} থেকে কেউ যোগাযোগ করলে টাকা দেবেন না, কোনো OTP বা PIN বলবেন না, তাদের লিংক খুলবেন না। পুলিশ বা ব্যাংক কল বা চ্যাটে টাকা বা কোড চায় না।\nটাকা গেলে সঙ্গে সঙ্গে 1930-এ কল করুন।{sample}',
  label: { phones: 'ফোন নম্বর', upiIds: 'UPI ID', domains: 'ওয়েবসাইট', emails: 'ইমেল ঠিকানা' },
  slot: {
    amount: '[পরিমাণ]',
    lostAt: '[তারিখ ও সময়]',
    findings: '[তারা কী বলেছে বা চেয়েছে]',
    facts: '[তাদের নম্বর, UPI ID বা ওয়েবসাইট]',
    contacts: '[তাদের নম্বর বা UPI ID]',
    beneficiary: '[যে UPI ID বা অ্যাকাউন্টে গেছে]',
    evidence: '[আপনার কাছে থাকা স্ক্রিনশট]',
  },
  check: {
    when: 'টাকা যাওয়ার তারিখ ও সময়',
    amount: 'যত টাকা গেছে',
    utr: 'ব্যাংক অ্যাপ থেকে লেনদেনের রেফারেন্স (UTR)',
    contacts: 'তাদের ফোন নম্বর বা UPI ID',
    links: 'তাদের পাঠানো ওয়েবসাইট বা লিংক',
    evidence: 'স্ক্রিনশট ও ফাইল (এই কেসে রাখা আছে)',
    account: 'আপনার ব্যাংক ও অ্যাকাউন্ট নম্বর',
    id: 'অভিযোগের জন্য আপনার নাম, ঠিকানা ও পরিচয়পত্র',
  },
  more: '+ আরও {n}',
  sampleNote: 'নমুনা ডেটা: এই কেসটি বানানো।',
};

export const TEXTS: Record<Lang, Texts> = { en, hi, te, bn };
