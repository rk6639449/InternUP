import { z } from "zod";
import { factFields, normalizeInternshipInput, type FactField, type GenerationEnvelope } from "@/lib/validations/internship-generation";

type Draft = NonNullable<GenerationEnvelope["draft"]>;
type Value = number | string;
type Check = (value: Value, quote: string, clause: string) => boolean;

const numberWords: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90, hundred: 100,
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, saat: 7, aath: 8, dus: 10, das: 10,
  एक: 1, दो: 2, तीन: 3, चार: 4, पाँच: 5, पांच: 5, छह: 6, सात: 7, आठ: 8, नौ: 9, दस: 10, बीस: 20, तीस: 30, चालीस: 40,
};
const digits = "०१२३४५६७८९";
const quantity = "(?:\\d{1,3}(?:,\\d{2,3})+|\\d+)(?:\\.\\d+)?|(?:" + Object.keys(numberWords).join("|") + ")(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?";
const numberBoundary = "(?<![\\p{L}\\p{M}\\p{N}+\\-−])";
const wordEnd = "(?![\\p{L}\\p{M}\\p{N}])";
const format = (text: string) => normalizeInternshipInput(text).replace(/\s+/gu, " ").toLowerCase().replace(/[०-९]/gu, (digit) => String(digits.indexOf(digit)));

function interpretNumber(token: string) {
  if (/^\d/u.test(token)) return Number(token.replaceAll(",", ""));
  if (Object.hasOwn(numberWords, token)) return numberWords[token];
  return token.split(/[- ]/).reduce((sum, word) => sum + (numberWords[word] ?? 0), 0);
}

function amountBefore(text: string, unit: string) {
  const matches = text.matchAll(new RegExp(numberBoundary + "(" + quantity + ")\\s*(?:" + unit + ")" + wordEnd, "gu"));
  return [...new Set([...matches].map((match) => interpretNumber(match[1])))];
}

function one(values: number[], expected: Value) {
  return values.length === 1 && values[0] === expected;
}

const weeks = "weeks?|wks?|haft(?:a|e|on)|haftey|सप्ताह|हफ़्ते?|हफ्ते?";
const months = "months?|महीन[ाेों]|mahine";
const weeklyHours = "(?:hours?|hrs?|घंटे?|ghante?)\\s*(?:(?:per|a|each)\\s+week|/\\s*week|weekly|प्रति\\s*सप्ताह|हर\\s*ह[फ़फ]्ते|hafte?\\s*(?:mein|me))";
const dayHours = "(?:hours?|hrs?|घंटे?|ghante?)\\s*(?:(?:per|a|each)\\s+day|daily|रोज़?|प्रतिदिन|roz)";
const daysPerWeek = "(?:working\\s+)?(?:days?|दिन)\\s*(?:(?:per|a|each)\\s+week|/\\s*week|weekly|प्रति\\s*सप्ताह)";
const uncertainNumber = /\b(?:about|approximately|around|up to|at least|between|minimum|maximum|to be decided|negotiable|tak)\b|लगभग|अधिकतम|कम से कम|\d\s*(?:[-–—]|\bto\b|से)\s*\d/iu;
const uncertainPayout = /\b(?:discuss(?:ed)?|negotiable|subject to discussion|depends|tbd|to be decided|to be discussed|decided later)\b|बाद में|तय होगा|चर्चा|baad mein|baat kar/iu;

function money(text: string) {
  const scaled = [...text.matchAll(new RegExp(numberBoundary + "(" + quantity + ")\\s*(thousand|k|hazaar|hazar|हज़ार|हजार)" + wordEnd, "gu"))]
    .map((match) => interpretNumber(match[1]) * 1000);
  const currency = amountBefore(text, "rupees?|rupaye|रुपए|रुपये|रुपया|रु\\.");
  const leading = [...text.matchAll(new RegExp("(?:₹|\\b(?:rs\\.?|inr|stipend|स्टाइपेंड|वजीफा)\\s*(?:of|is|:)?\\s*)\\s*(" + quantity + ")" + wordEnd + "(?!\\s*(?:thousand|k|hazaar|hazar|हज़ार|हजार))", "gu"))]
    .map((match) => interpretNumber(match[1]));
  const reverse = amountBefore(text, "(?:monthly\\s+)?(?:stipend|स्टाइपेंड|वजीफा)");
  return [...new Set([...scaled, ...currency, ...leading, ...reverse])];
}

const yearMonths = [
  "jan(?:uary)?|जनवरी", "feb(?:ruary)?|फ़रवरी|फरवरी", "mar(?:ch)?|मार्च", "apr(?:il)?|अप्रैल",
  "may|मई", "jun(?:e)?|जून", "jul(?:y)?|जुलाई", "aug(?:ust)?|अगस्त",
  "sep(?:t(?:ember)?)?|सितंबर|सितम्बर", "oct(?:ober)?|अक्टूबर", "nov(?:ember)?|नवंबर|नवम्बर", "dec(?:ember)?|दिसंबर|दिसम्बर",
];
const asDate = (year: string, month: string, day: string) => [year, month.padStart(2, "0"), day.padStart(2, "0")].join("-");
function dates(text: string) {
  const matched = new Set([...text.matchAll(/\b(\d{4}-\d{2}-\d{2})\b/gu)].map((m) => m[1]));
  for (const [, first, second, year] of text.matchAll(/\b(\d{1,2})[/.](\d{1,2})[/.](\d{4})\b/gu)) {
    // DD/MM is safe when there is no competing valid month/day reading.
    if (Number(first) > 12 || first === second) matched.add(asDate(year, second, first));
  }
  yearMonths.forEach((names, index) => {
    const month = String(index + 1);
    for (const [, day, year] of text.matchAll(new RegExp(numberBoundary + "(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:" + names + ")\\s*,?\\s*(\\d{4})" + wordEnd, "gu"))) matched.add(asDate(year, month, day));
    for (const [, day, year] of text.matchAll(new RegExp(numberBoundary + "(?:" + names + ")\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s*,?\\s*(\\d{4})" + wordEnd, "gu"))) matched.add(asDate(year, month, day));
  });
  return [...matched].filter((date) => z.iso.date().safeParse(date).success);
}

const workModes = {
  remote: /\b(?:remote|work from home|wfh|fully virtual)\b|घर से काम|रिमोट|घर से|ghar se/iu,
  onsite: /\b(?:on[- ]?site|in[- ]?person|work from (?:the )?office|office[- ]based)\b|कार्यालय में|ऑनसाइट|ऑफिस में/iu,
  hybrid: /\bhybrid\b|हाइब्रिड|हाइब्रिड मोड/iu,
};
const basis = {
  month: /\b(?:(?:per|a|each) month|monthly|\/month|mahine|mahina)\b|प्रति माह|प्रति महीना|मासिक|महीने की|महीना/iu,
  hour: /\b(?:(?:per|an|each) hour|hourly|\/hour)\b|प्रति घंटा|हर घंटे/iu,
  total: /\b(?:total stipend|stipend total|for (?:the )?(?:entire|full) internship|total amount|lump sum)\b|कुल (?:वजीफा|स्टाइपेंड|राशि)/iu,
};
export const payout = {
  weekly: /\b(?:(?:paid|payable|disbursed|payment|payout)[^\n.!?;]{0,32}(?:weekly|(?:every|each) week)|weekly (?:payment|payout))\b|(?:हर हफ्ते|साप्ताहिक)\\s*(?:भुगतान|दिया)/iu,
  monthly: /\b(?:(?:paid|payable|disbursed|payment|payout)[^\n.!?;]{0,45}(?:monthly|(?:every|each) month|month[- ]end)|monthly (?:payment|payout)|stipend will be paid (?:on|at) [^\n.!?;]{0,45}month)\b|(?:हर महीने|मासिक)\\s*(?:भुगतान|दिया)|(?:bhugtan|payment) har mahine/iu,
  one_time: /\b(?:one[- ]time (?:payment|payout)|paid (?:once|in (?:a )?single payment)|single (?:payment|payout))\b|एक बार\\s*(?:भुगतान|दिया)/iu,
  end_of_internship: /\b(?:(?:paid|payable|payment|payout)[^\n.!?;]{0,24}(?:end of (?:the )?internship|on completion)|(?:at|upon) the end of (?:the )?internship)\b|इंटर्नशिप के अंत में/iu,
};
const unpaid = /\b(?:unpaid|no (?:pay|stipend)|without (?:a )?stipend|bina (?:stipend|payment))\b|अवैतनिक|बिना (?:वजीफा|स्टाइपेंड|भुगतान)|(?:स्टाइपेंड|वजीफा) नहीं/iu;
const stipend = /\b(?:stipend|paid internship|paid intern|guaranteed pay|salary)\b|स्टाइपेंड|वजीफा|मानदेय/iu;
const ppo = /\b(?:ppo|pre[- ]?placement offer)\b|पीपीओ|प्री[- ]प्लेसमेंट/iu;
const conditional = /\b(?:if|depend\p{L}*|based on|case[- ]by[- ]case|possib\p{L}*|subject to|may|considered|performance|agar)\b|के आधार पर|प्रदर्शन|निर्भर|संभव|अगर/iu;
const absentPpo = /\b(?:no|without|(?:don't|do not|will not|never) (?:offer|provide|give))\s+(?:a\s+)?(?:ppo|pre[- ]?placement offer)|\bppo (?:is )?(?:not (?:available|offered)|unavailable)\b|पीपीओ नहीं/iu;

function only(values: Record<string, RegExp>, text: string, expected: Value) {
  const matches = Object.entries(values).filter(([, pattern]) => pattern.test(text));
  return matches.length === 1 && matches[0][0] === expected;
}

const place = /\b(?:district|city|location|based in|office in|intern(?:ship)? in|role in|work in|from our|onsite in|on-site in|hybrid in|at our)\b|जिला|शहर|स्थान|में[^।\n]{0,30}(?:काम|इंटर्न|ऑफिस)|kaam .* mein|ki location/iu;
const evidenceChecks: Record<FactField, Check> = {
  joiningDate: (value, quote, clause) => typeof value === "string"
    && /\b(?:start\p{L}*|join\p{L}*|begin\p{L}*|commenc\p{L}*)\b|शुरू|जॉइन|प्रारंभ|shuru/iu.test(clause)
    && dates(quote).length === 1 && dates(quote)[0] === value && dates(clause).length === 1,
  durationWeeks: (value, quote, clause) => !uncertainNumber.test(clause) && !amountBefore(clause, months).length
    && one(amountBefore(quote, weeks), value) && one(amountBefore(clause, weeks), value)
    && !/\b(?:training|orientation|notice period|trial) (?:duration|lasts|of|for)\b/iu.test(clause),
  hoursPerWeek: (value, quote, clause) => {
    if (uncertainNumber.test(clause)) return false;
    const weekly = amountBefore(quote, weeklyHours);
    const daily = amountBefore(quote, dayHours);
    const days = amountBefore(quote, daysPerWeek);
    return (one(weekly, value) && one(amountBefore(clause, weeklyHours), value)) ||
      (!weekly.length && !amountBefore(clause, weeklyHours).length && daily.length === 1 && days.length === 1 && days[0] <= 7 && daily[0] <= 24 && daily[0] * days[0] === value);
  },
  paidStatus: (value, quote, clause) => value === "unpaid" ? unpaid.test(quote) && !money(clause).some((amount) => amount > 0)
    : !unpaid.test(clause) && !uncertainPayout.test(clause) && stipend.test(clause) &&
      (/\bpaid (?:intern|role|position)|मानदेय दिया|भुगतान किया/iu.test(quote) || money(quote).some((amount) => amount > 0)),
  stipendRupees: (value, quote, clause) => stipend.test(clause) && !unpaid.test(clause) && !uncertainPayout.test(clause)
    && !uncertainNumber.test(clause) && !/\b(?:travel|reimbursement|equipment) allowance\b/iu.test(quote) && one(money(quote), value) && one(money(clause), value),
  stipendBasis: (value, quote, clause) => stipend.test(clause) && !uncertainPayout.test(clause) && only(basis, quote, value) && only(basis, clause, value),
  stipendFrequency: (value, quote, clause) => stipend.test(clause) && !uncertainPayout.test(clause) && only(payout, quote, value) && only(payout, clause, value),
  workMode: (value, quote, clause) => !/\b(?:or|either|may|maybe|optional|prefer)\b|या|वैकल्पिक/iu.test(clause) && only(workModes, quote, value) && only(workModes, clause, value),
  district: (value, quote, clause) => typeof value === "string" && place.test(clause) && quote.includes(format(value)),
  city: (value, quote, clause) => typeof value === "string" && place.test(clause) && quote.includes(format(value)),
  availablePositions: (value, quote, clause) => {
    const vacancies = "vacanc(?:y|ies)|positions?|openings?|seats?|interns?|पद|रिक्तियां|इंटर्न";
    return !uncertainNumber.test(clause) && one(amountBefore(quote, vacancies), value) && one(amountBefore(clause, vacancies), value);
  },
  ppo: (value, quote, clause) => ppo.test(quote) && (value === "not_available" ? absentPpo.test(quote)
    : !absentPpo.test(clause) && (value === "case_by_case" ? conditional.test(quote)
      : !conditional.test(clause) && /\b(?:offered|available|provided|guaranteed|confirmed)\b|उपलब्ध/iu.test(quote))),
  ppoConditions: (value, quote, clause) => typeof value === "string" && ppo.test(clause) && conditional.test(clause)
    && quote.includes(format(value)) && !/^(?:(?:based|depending) on |good )?performance[.!]?$/iu.test(value.trim())
    && !/^(?:प्रदर्शन(?: के आधार पर)?|performance ke basis par)[.!]?$/iu.test(value.trim()),
};

function clauses(text: string) {
  return text.split(/\n|[;!?।]|(?:\.(?=\s|$))|,(?=\s+(?:but|however)\b)|\b(?:but|however|lekin)\b|लेकिन/iu).map(format);
}

export function verifyInternshipFacts(envelope: GenerationEnvelope & { draft: Draft }, transcript: string) {
  const draft = { ...envelope.draft };
  const unresolved = new Set(envelope.ambiguousFields);
  const explicit: FactField[] = [];
  const original = format(transcript);
  const originalClauses = clauses(transcript);
  const provenance = new Map(envelope.fieldProvenance.map((claim) => [claim.field, claim]));

  for (const field of factFields) {
    const value = draft[field];
    const claim = provenance.get(field);
    if (value === null) continue;
    const quote = claim?.evidence ? format(claim.evidence) : "";
    const context = originalClauses.filter((clause) => clause.includes(quote));
    if (unresolved.has(field) || claim?.source !== "explicit" || claim.value !== value || !quote
      || !original.includes(quote) || !context.length || !context.every((clause) => evidenceChecks[field](value, quote, clause))) {
      draft[field] = null;
      unresolved.add(field);
    } else {
      explicit.push(field);
    }
  }
  const conditionalPpo = originalClauses.filter((clause) => ppo.test(clause));
  if (draft.ppo === null && conditionalPpo.length === 1 && conditional.test(conditionalPpo[0]) && !absentPpo.test(conditionalPpo[0])) {
    draft.ppo = "case_by_case";
    unresolved.delete("ppo");
    explicit.push("ppo");
  }
  const payClauses = originalClauses.filter((clause) => stipend.test(clause));
  if (payClauses.length === 1 && !unpaid.test(original) && !uncertainPayout.test(payClauses[0])
    && !uncertainNumber.test(payClauses[0]) && !/\b(?:travel|equipment|reimbursement|allowance|bonus|fee|deposit)\b/iu.test(payClauses[0])) {
    const amounts = money(payClauses[0]);
    const amount = amounts[0];
    if (amounts.length === 1 && Number.isInteger(amount) && amount > 0 && amount <= 1_000_000_000) {
      if (draft.stipendRupees === null) {
        draft.stipendRupees = amount;
        unresolved.delete("stipendRupees");
        explicit.push("stipendRupees");
      }
      if (draft.paidStatus === null) {
        draft.paidStatus = "paid";
        unresolved.delete("paidStatus");
        explicit.push("paidStatus");
      }
    }
  }
  if (draft.paidStatus === "unpaid") {
    draft.stipendRupees = null;
    draft.stipendBasis = null;
    draft.stipendFrequency = null;
  }
  if (!draft.ppo || draft.ppo === "not_available") draft.ppoConditions = null;
  if (draft.ppo === "case_by_case" && !draft.ppoConditions) unresolved.add("ppoConditions");
  if (!draft.durationWeeks && amountBefore(original, months).length) unresolved.add("durationWeeks");
  if (!draft.hoursPerWeek && amountBefore(original, dayHours).length) unresolved.add("hoursPerWeek");
  if (!draft.stipendRupees && stipend.test(original) && uncertainPayout.test(original)) unresolved.add("stipendRupees");

  return { draft, unresolved, explicit: explicit.filter((field) => draft[field] !== null) };
}

const commitment = /\b(?:stipend|payable|salary|unpaid|guaranteed pay|joining date|start date|ppo|pre[- ]?placement offer|vacanc(?:y|ies)|seats? available|will be (?:paid|remote|hybrid|onsite|based in)|work from (?:home|office)|per (?:week|month|hour|day)|(?:hours?|weeks?|months?) of work)\b|₹\\s*\\d|स्टाइपेंड|मानदेय|पीपीओ|जॉइनिंग|पद उपलब्ध/iu;
const workload = new RegExp(numberBoundary + "(?:" + quantity + ")\\s*(?:" + weeks + "|hours?|hrs?|months?|घंटे|महीने)" + wordEnd, "iu");

export function suggestedRoleText(text: string) {
  return text.split(/[\n!?।]+|\.(?=\s|$)/u).map((part) => part.trim())
    .filter((part) => part && !commitment.test(part) && !workload.test(part) && !dates(format(part)).length)
    .join(". ");
}

export function hasStatedSkill(claim: string, transcript: string) {
  const name = format(claim);
  const mandatory = /\b(?:must|require[ds]?|prerequisite|needs? (?:to know|experience)|proficien\p{L}*|familiarity|knowledge of|knows?|aana chahiye|zaroori)\b|जानने वाला|जानना|आना चाहिए|अनिवार्य|ज़रूरी|जरूरी/iu;
  const optional = /\b(?:optional|preferred|nice to have|train\p{L}*|will learn|not required|no (?:\p{L}+\s+){0,3}experience)\b|वैकल्पिक|सिखाया जाएगा|आवश्यक नहीं|ज़रूरी नहीं|zaroori nahi|seekh/iu;
  return Boolean(name) && clauses(transcript).some((clause) => clause.includes(name) && mandatory.test(clause) && !optional.test(clause));
}
