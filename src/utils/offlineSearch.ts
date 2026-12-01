import {STARTER_QUESTIONS} from '../data/seeratKb';
import type {Article, ChatMessage} from '../types';

const STOP = new Set(
  'কি কী কে কেন কেমন কোথায় কখন কত কিভাবে কীভাবে কোন কোনো সম্পর্কে বলুন বলো বল জানতে চাই আমি আমরা উনার উনি উনাকে তিনি তাঁর তার এর ও এবং আর হয় হয়েছিল ছিল ছিলেন করেন করে থেকে জন্য যে যা এই সেই একটি একটা কিছু কতটুকু সময়টা বিশেষ বিষয়ে ব্যাপারে আমাকে একটু দয়া করে দাও দিন তো না নয়'.split(
    ' '
  )
);

const ALIAS: Array<[RegExp, string]> = [
  [
    /পরিচয়|পরিচিতি|তিনি কে|নাম কী|কে তিনি/,
    'তিনি কে মুরশিদ ক্বিবলা সুলত্বানুন নাছীর উম্মুল উমাম ছাহেবযাদা আওলাদ বংশধর মুফাসসিরে কুরআন ফক্বীহ',
  ],
  [
    /পিতা|মাতা|বাবা|মা|বংশ|আওলাদ|সন্তান|ছাহেবজাদা|সাহেবজাদা/,
    'পিতৃ মাতৃ সুলত্বানুন নাছীর উম্মুল উমাম ছাহেবযাদা আওলাদ বংশধর আল হাসানী আল হুসাইনী সাইয়্যিদ',
  ],
  [
    /চেহারা|গঠন|দেখতে|রঙ|রং|চুল|দাড়ি|দাড়ি|চোখ|হাত|পা|নাক|হুলিয়া|অবয়ব|স্বভাব|চরিত্র|গুণ/,
    'তিনি কেমন হুলিয়া অবয়ব জিসিম মুবারক নূরানী গন্দম চুল দাড়ি চেহারা গাল চক্ষু নাসিকা হাত পা গাম্ভীর্যতা দৃঢ়চিত্ততা',
  ],
  [
    /শিশুকাল|শৈশব|ছোটবেলা|ছোট বেলা|মাদরাসা|মাদ্রাসা|কবুতর|খরগোশ|খোরগোশ|সাইকেল|আকীকা|আকিকা|তাহনীক|তাজীন/,
    'শিশুকাল রাজারবাগ শরীফ বিলাদত শরীফ সুন্নতী জামে মসজিদ কুরআন শরীফের সবক পাগড়ী মুহম্মদিয়া জামিয়া শরীফ কবুতর খোরগোশ সাইকেল',
  ],
  [
    /জন্ম|বিলাদত|আগমন|৯ই রমজান|৯ রমজান|রমাদ্বান|তারিখ|শানদার|মহিয়ান|ক্বসিম|কাসিম|হাসান/,
    'আগমনী তারিখ ৯ই রমাদ্বান শরীফ রাত ৯টা লাইলাতুল ইছনাইনিল আযীম শানদার মহিয়ান হযরত ক্বসিম হযরত হাসান ২ তারিখ ১৫ তারিখ হাবীবী দীদার',
  ],
  [
    /কৈশোর|কিশোর|পড়াশোনা|পড়াশোনা|শিক্ষা|লাইব্রেরী|লাইব্রেরি|তাহাজ্জুদ|তাকবীরে উলা|তাসাউফ|তাছাউফ|জুমুয়া|খুতবা/,
    "কৈশোর ইলম তা'লীম রিয়াদ্বত বাজামায়াত তাকবীরে উলা তাছাউফ সবক্ব যিকির লাইব্রেরী তাহাজ্জুদ জুমুয়া খুতবা",
  ],
  [
    /সফর|ভ্রমণ|জেলা|বিভাগ|চট্টগ্রাম|কক্সবাজার|রাজশাহী|সিলেট|খুলনা|বরিশাল|২০০০/,
    'দ্বীনি সফর দুই হাজার চট্টগ্রাম কক্সবাজার খাগড়াছড়ি রাঙ্গামাটি বান্দরবান কুমিল্লা রাজশাহী বগুড়া রংপুর খুলনা সিলেট বরিশাল',
  ],
  [
    /বিচরণ|পাগড়ি|পাগড়ী|পাগড়ী|পোশাক|কালো|গণিত|জ্যামিতি|সমকোণ|লম্বকোণ|জীববিজ্ঞান|প্রফেসর|ঢাকা বিশ্ববিদ্যালয়|নিউইয়র্ক|আইসিইউ|রাশেদ|অপারেশন|চিকিৎসক/,
    'কোথায় উনার বিচরণ জাহেরী বাতেনী কালো পাগড়ী ১৪৩৯ ২০০৮ গণিত পরিক্রমা সমকোণ লম্বকোণ ঢাকা বিশ্ববিদ্যালয় জীববিজ্ঞান প্রফেসর নিউইয়র্ক আইসিইউ রাশেদ ছাহেব অপারেশন',
  ],
  [
    /অবদান|কল্যাণ|মুসাফির|৪৮ মাইল|৫৪ মাইল|ফিতরা|ফেতরা|সদকাতুল|ছদক্বাতুল|১৬৫০|১৬৫৭|আটা|ক্যালেন্ডার|পঞ্জিকা|সৌর|তাকউইম|তাক্বউইম|বিজ্ঞান/,
    'উম্মাহর কল্যাণে উনার অবদান মুসাফির ৪৮ মাইল ৫৪ মাইল ছদক্বাতুল ফিতর ১৬৫০ ১৬৫৭ গ্রাম আটা গ্রেগরিয়ান ক্যালেন্ডার তাক্বউইমুশ শামসী সৌর পঞ্জিকা বিজ্ঞানই মুসলমানদের অবদান',
  ],
  [
    /হাকীকত|হাকিকত|হাক্বীক্বত|লকব|লক্বব|ভাইয়া হুযূর|ভাইয়া হুজুর|শাহজাদা|চার ইমাম|মাজহাব|মাযহাব|স্বপ্ন|আলমগীর|ইমদাদুল|জাহিদুল্লাহ/,
    'উনার হাক্বীক্বত ভাইয়া হুযূর শাহজাদা হুযূর খলীফাতুল উমাম দীদার চার মাজহাব চার ইমাম ফায়িজ রাশেদ ছাহেব আলমগীর ছাহেব ইমদাদুল হক্ব উম্মু জাহিদুল্লাহ',
  ],
  [
    /রুটিন|প্রতিদিন|প্রতিটি দিন|ব্যস্ততা|ফ্রান্স|১৪৪২|ছাত্র আনজুমান|যুব আনজুমান|বাংলা ভাষা|নাস্তিক|আইন|চাঁদ দেখা|হেলাল|হিলাল|১২ই শরীফ|বারোই|খানকা/,
    "প্রতিটি দিন ১৪৪২ ফ্রান্স ছাত্র আনজুমান বাংলা ভাষা নাস্তিক আইন মাজলিসু রুইয়াতিল হিলাল চাঁদ দেখা যুব আনজুমান ১২ই শরীফ খানকা শরীফ তা'লীম তালক্বীন",
  ],
  [
    /শুকরিয়া|শুকরিয়া|কৃতজ্ঞতা|বাধ্য|মুহব্বত|আহলে বাইত|উছীলা|উসিলা|রাহবার|ছায়াবৃক্ষ/,
    'উনার শুকরিয়া আদায়ে আমি বাধ্য কেন আল হাসানী আল হুসাইনী আওলাদে রসূল আহলে বাইতে রসূল শায়েখী পরিবার উছীলা রাহবার ছায়াবৃক্ষ',
  ],
  [
    /কতটুকু জানি|কুদরতী জুব্বা|জুব্বা|ওলী|অলি/,
    'আমি কতটুকু জানি কুদরতী জুব্বা ওলীগণ মাহবূব মুহীব লখতে জিগার',
  ],
  [
    /নিসবত|স্বতন্ত্র|সমান্তরাল|মাদারজাদ|আকীদা|আক্বীদাহ|হুসনে যন|অজুদ/,
    'নিসবতের দিকে তিনি কি স্বতন্ত্র ওলীয়ে মাদারজাদ আহলে বাইতে রসূল অজুদ পাক আওলাদে শায়েখ দ্বিমুখী নিসবত সমান্তরাল আক্বীদাহ হুসনে যন',
  ],
  [
    /ইস্তিকামত|দৃঢ়চিত্ততা|দৃঢ়|১৪৪৩|নিরুদ্দেশ|গুম|সাহস|মনোবল|অপেক্ষা/,
    'উনার ইস্তিকামত দৃঢ় চিত্ততা প্রশাসনিক ১৪৪৩ নিরুদ্দেশ গুম জিম্মাদারি কুদরতী হিফাজত সাহস ইত্বমিনান',
  ],
  [
    /আযীমত|আজিমত|রুখসত|শিথিলতা|দর্জি|কোর্তা|পণ্য|ঔষধ|ওষুধ|ডাক্তার|ফার্মাসিস্ট|গান|বাজনা|ছবি|ভিডিও|রুমাল|ছাতা|পর্দা|মাহরাম|নবজাতক/,
    'উনার আযীমত রুখসত সুন্নত কোর্তা দর্জি পণ্য ঔষধ ডাক্তার ফার্মাসিস্ট গান বাজনা ছবি ভিডিও রুমাল ছাতা পর্দা গাইরে মাহরাম নবজাতক',
  ],
  [
    /ইলমের সূক্ষ্মতা|সূক্ষ্মতা|ক্বিবলা|কিবলা|কেবলা|১৪৩৮|৩০ ডিগ্রী|ডিগ্রি|পশ্চিম|সূর্য|জিহাতী|ফায়সালা/,
    'উনার ইলমের সূক্ষ্মতা ফায়সালা সুন্নতী জামে মসজিদ ক্বিবলা জিহাতী ক্বিবলা ১৪৩৮ কাবা শরীফ সূর্যের অবস্থান পশ্চিম ডানে ৩০ ডিগ্রী',
  ],
];

const normalizeBn = (t: string): string =>
  t
    .replace(/[\u200c\u200d]/g, '')
    .replace(/\u09CD\u09AC/g, '')
    .replace(/\u09BC/g, '')
    .replace(/[ছশষ]/g, 'স')
    .replace(/[যজ]/g, 'জ')
    .replace(/ণ/g, 'ন')
    .replace(/ী/g, 'ি')
    .replace(/ূ/g, 'ু')
    .replace(/[ড়ঢ়]/g, 'র')
    .replace(/ঁ/g, '')
    .toLowerCase();

const tokenize = (t: string): string[] =>
  t
    .replace(/[^\u0980-\u09FFa-zA-Z0-9\s]/g, ' ')
    .replace(/[\u200c\u200d]/g, '')
    .split(/\s+/)
    .filter(Boolean);

const buildGrams = (ws: string[]): Set<string> => {
  const g = new Set<string>();
  ws.forEach((w) => {
    const x = normalizeBn(w);
    if (!x) return;
    g.add('W:' + x);
    if (x.length < 3) {
      g.add(x);
      return;
    }
    for (let i = 0; i <= x.length - 3; i++) {
      g.add(x.slice(i, i + 3));
    }
  });
  return g;
};

interface IndexedParagraph {
  idx: number;
  sec: number;
  title: string;
  p: string;
  g: Set<string>;
  hg: Set<string>;
}

interface SearchIndex {
  items: IndexedParagraph[];
  idf: (gram: string) => number;
}

let cachedIndex: SearchIndex | null = null;
let cachedSignature = '';

function buildIndex(articles: Article[]): SearchIndex {
  const sig = `${articles.length}:${articles.map((a) => a.t.length + a.x.length).join(',')}`;
  if (cachedIndex && cachedSignature === sig) return cachedIndex;
  cachedSignature = sig;

  const items: IndexedParagraph[] = [];
  const df = new Map<string, number>();

  articles.forEach((art, secIdx) => {
    const ps = art.x
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
    const hg = buildGrams(tokenize(art.t));
    ps.forEach((p, pi) => {
      if (pi === 0 && p.length < 105 && (p.endsWith('?') || p.endsWith('!')) && ps.length > 1) {
        buildGrams(tokenize(p)).forEach((x) => hg.add(x));
        return;
      }
      const g = buildGrams(tokenize(p));
      g.forEach((x) => df.set(x, (df.get(x) || 0) + 1));
      items.push({idx: items.length, sec: secIdx, title: art.t, p, g, hg});
    });
  });

  const N = items.length || 1;
  cachedIndex = {items, idf: (x) => Math.log(1 + N / (df.get(x) || 0.5))};
  return cachedIndex;
}

export function dynamicSuggestions(
  articles: Article[],
  askedSet: Set<string>,
  usedSecs: Set<number>,
  nearSec: number
): string[] {
  const pool = articles.map((a, idx) => {
    const cleanT = a.t.replace(/[?!❓❗]+$/, '').trim();
    const qStr = cleanT.endsWith('?') ? cleanT : `${cleanT}?`;
    return {q: qStr, sec: idx};
  });

  const out: string[] = [];
  const pickedSec = new Set<number>();

  const cands = pool
    .filter((c) => !askedSet.has(c.q) && !usedSecs.has(c.sec))
    .sort((a, b) => Math.abs(a.sec - nearSec) - Math.abs(b.sec - nearSec));

  for (const c of cands) {
    if (out.length < 3 && !pickedSec.has(c.sec)) {
      pickedSec.add(c.sec);
      out.push(c.q);
    }
  }
  for (const sq of STARTER_QUESTIONS) {
    if (out.length < 3 && !askedSet.has(sq) && !out.includes(sq)) {
      out.push(sq);
    }
  }
  return out;
}

export function smartOfflineAnswer(
  query: string,
  articles: Article[],
  history: ChatMessage[]
): {answer: string; suggestions: string[]} {
  const asked = new Set(history.filter((h) => h.u === 1).map((h) => h.t));
  asked.add(query);
  const wds = tokenize(query);

  if (/(সালাম|আসসালামু|হ্যালো|হাই|hello|hi)/i.test(query) && wds.length <= 4) {
    return {
      answer:
        'ওয়ালাইকুমুস সালাম। সাইয়্যিদুনা হযরত খ্বলীফাতুল উমাম আলাইহিস সালাম উনার সম্পর্কে যা জানতে চান, জিজ্ঞাসা করুন।',
      suggestions: dynamicSuggestions(articles, asked, new Set(), 0),
    };
  }

  const wantDetail = /বিস্তারিত|পুরো|সম্পূর্ণ|সবকিছু|সব কিছু|বিশদ|পুরাটা/.test(query);
  let effectiveQ = query;
  if (wantDetail && wds.length <= 3) {
    const prevUser = [...history].reverse().find((h) => h.u === 1);
    if (prevUser) effectiveQ = `${prevUser.t} বিস্তারিত`;
  }

  const index = buildIndex(articles);
  let extraKw = '';
  for (const [pattern, kw] of ALIAS) {
    if (pattern.test(effectiveQ)) extraKw += ' ' + kw;
  }
  const rawWs = tokenize(effectiveQ).filter((w) => !STOP.has(w));
  const ws = rawWs.concat(tokenize(extraKw));
  if (!ws.length) {
    return {
      answer:
        'দুঃখিত, এ বিষয়ে সংরক্ষিত সীরাত মুবারকে সরাসরি তথ্য পাওয়া যায়নি। অন্যভাবে প্রশ্ন করে দেখুন, অথবা নিচের বিষয়গুলো থেকে বেছে নিন।',
      suggestions: dynamicSuggestions(articles, asked, new Set(), 0),
    };
  }

  const qg = buildGrams(ws);
  const directG = buildGrams(rawWs.length ? rawWs : ws);
  let tot = 0;
  qg.forEach((x) => {
    tot += index.idf(x);
  });

  if (!tot) {
    return {
      answer:
        'দুঃখিত, এ বিষয়ে সংরক্ষিত সীরাত মুবারকে সরাসরি তথ্য পাওয়া যায়নি। অন্যভাবে প্রশ্ন করে দেখুন।',
      suggestions: dynamicSuggestions(articles, asked, new Set(), 0),
    };
  }

  const scored = index.items
    .map((it) => {
      let bodyScore = 0;
      let headScore = 0;
      let directHit = 0;
      qg.forEach((x) => {
        const w = index.idf(x);
        if (it.g.has(x)) bodyScore += w;
        if (it.hg.has(x)) headScore += w;
      });
      directG.forEach((x) => {
        if (x.startsWith('W:') && (it.g.has(x) || it.hg.has(x))) directHit += 1;
      });
      const directBonus = rawWs.length ? (directHit / rawWs.length) * 0.55 : 0;
      const s = bodyScore / tot + 0.55 * (headScore / tot) + directBonus;
      return {it, s, bc: bodyScore / tot, dh: directHit};
    })
    .sort((a, b) => b.s - a.s);

  const best = scored[0];
  if (!best || best.s < 0.18) {
    return {
      answer:
        'দুঃখিত, এ বিষয়ে সংরক্ষিত সীরাত মুবারকে সরাসরি তথ্য পাওয়া যায়নি। অন্যভাবে প্রশ্ন করে দেখুন, অথবা নিচের বিষয়গুলো থেকে বেছে নিন।',
      suggestions: dynamicSuggestions(articles, asked, new Set(), 0),
    };
  }

  const bestSec = best.it.sec;
  const secItems = index.items.filter((x) => x.sec === bestSec);

  let selected: IndexedParagraph[] = [];
  if (wantDetail) {
    selected = secItems;
  } else if (best.bc >= 0.25 && best.dh >= 1) {
    let chars = 0;
    for (const item of scored) {
      if (selected.length >= 2 || (selected.length >= 1 && chars > 380)) break;
      if (item.s >= best.s * 0.72) {
        selected.push(item.it);
        chars += item.it.p.length;
      }
    }
    selected.sort((a, b) => a.idx - b.idx);
  } else {
    let chars = 0;
    for (const it of secItems) {
      if (selected.length >= 3 || (selected.length >= 1 && chars > 450)) break;
      selected.push(it);
      chars += it.p.length;
    }
  }

  const body = selected.map((x) => x.p).join('\n\n');
  const moreHint =
    !wantDetail && secItems.length > selected.length
      ? '\n\n(আরও বিস্তারিত জানতে চাইলে "বিস্তারিত বলুন" লিখুন।)'
      : '';
  const usedSecs = new Set(selected.map((x) => x.sec));

  return {
    answer: body + moreHint,
    suggestions: dynamicSuggestions(articles, asked, usedSecs, bestSec),
  };
}
