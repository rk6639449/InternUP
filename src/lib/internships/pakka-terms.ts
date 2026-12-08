import { z } from "zod";

const messages = {
  student_fee: "Internships on Kasauti cannot require applicants to pay fees or deposits.",
  payment_unclear: "Clarify who pays the fee or deposit and why.",
  discrimination: "Remove eligibility restrictions based on protected personal characteristics.",
  eligibility_unclear: "Clarify the job-related reason for the eligibility requirement.",
  exploitation: "Remove illegal or exploitative activities from the role.",
  unpaid: "This is explicitly marked as unpaid.",
  conflicting_pay: "Resolve the conflict between the paid and unpaid terms.",
  missing_stipend: "Paid roles need a positive guaranteed stipend, basis, and payment schedule.",
  weekly_hours: "Weekly working hours must be between 1 and 168.",
  daily_hours_unclear: "Confirm weekly working hours when daily hours are stated without working days.",
  dates: "Provide a valid fixed joining date.",
  duration_missing: "Confirm a fixed duration between 1 and 104 weeks.",
  ppo_unclear: "Clarify the conditions for a pre-placement offer.",
  work_location: "Provide the district where on-site or hybrid work takes place.",
} as const;

type PakkaCode = keyof typeof messages;
export type PakkaFinding = { severity: "block" | "review" | "notice"; code: PakkaCode; message: string };
export function pakkaMessage(code: string | undefined) {
  return code && Object.hasOwn(messages, code) ? messages[code as PakkaCode] : undefined;
}

const fee = /\b(?:(?:registration|application|processing|security|refundable|training|placement|joining|onboarding|student|applicant)\s+(?:fee|fees|deposit|charges?)|(?:pay|payment|deposit)\s+(?:(?:to|for)\s+(?:secure|confirm|reserve|join|training)|(?:₹|rs\.?\s*)\s*\d+)|mandatory paid training|(?:fee|deposit|paise|paisa)\s+(?:[\d,]+\s+)?(?:den[ai]|jama|jamaa|karne))\b|पंजीकरण शुल्क|आवेदन शुल्क|रजिस्ट्रेशन फीस|सुरक्षा शुल्क|सिक्योरिटी फीस|सुरक्षा जमा|ट्रेनिंग फीस|जॉइन[^।\n]{0,32}(?:पैसे|फीस)|(?:पैसे|रुपये|रुपए)\s*(?:की\s*)?(?:जमा|देने|देना)/iu;
const freeFee = /\b(?:no|without|zero|no need to pay|does not require|do not pay|never pay|must not pay)\b[^;]{0,28}\b(?:fees?|deposit|charges?|paid training)\b|\b(?:fees?|deposit|charges?)\b\s*(?:(?:is|are|be|will be)\s+)?(?:not required|waived|free)\b|\b(?:no charge|free of charge|company (?:pays|covers)|employer (?:pays|covers))\b|(?:कोई|बिना)\s*(?:[\p{L}\p{M}]+\s+){0,3}(?:फीस|शुल्क|जमा)\s*(?:नहीं|नही|ज़रूरी नहीं|आवश्यक नहीं)?|(?:फीस|शुल्क|जमा)[^।;]{0,24}(?:नहीं|नही|माफ़|माफ)|नि[ः:]?शुल्क/iu;
const demand = /\b(?:must|need to|required|mandatory|compulsory|before joining|to (?:join|secure|reserve|apply)|pay|demanded|charged)\b|(?:₹|\b(?:rs\.?|inr|rupaye|rupees)\s*)\s*\d|\d\s*(?:rupaye|rupees|रुपये|रुपए)|\b(?:den[ai] ho(?:ga|gi)|karne honge|joining ke liye|jama karo)\b|(?:देने|देना|देनी|करने|करना|करनी)\s*(?:होग[ाीे]|होंगे|पड़[ेें]ग[ाीे])|अनिवार्य|ज़रूरी/iu;
const separateCharge = /\b(?:additional|another|separate|refundable|instead|except|mandatory|compulsory)\b|इसके अलावा|अलग से/iu;
const feeDuty = /\b(?:manage|reconcile|process|track|record|collect|administer|review|audit)\b[^.;]{0,48}\bfees?\b|\bfee management\b/iu;
const trainingPurchase = /\b(?:must|need to|required to)\s+(?:buy|purchase|pay for)\s+(?:a\s+)?(?:training|onboarding)(?: course| programme| program)?\b|\b(?:training|onboarding)\b[^.!?]{0,32}\bpaid for by (?:the )?(?:applicant|intern|candidate)s?\b/iu;
const protectedTrait = /\b(?:caste|religion|religious group|race|ethnicity|gender|sex|marital status|disability|जाति|धर्म)\b|जाति|धर्म|नस्ल|लिंग|केवल\s*(?:लड़के|लड़कियाँ)|\b(?:male|female|men|women|boys|girls)\s+(?:only|candidates only)\b|\b(?:only|sirf)\s+(?:male|female|men|women|hindu|muslim|christian|sikh|ladke|ladkiyan)\b/iu;
const restricted = /\b(?:only|exclusive(?:ly)?|ineligible|exclude|must be|will not (?:be considered|accept)|not eligible|may not apply|sirf|keval)\b|केवल|सिर्फ|मान्य नहीं|आवेदन नहीं/iu;
const inclusive = /\b(?:regardless of|without regard to|all (?:castes|religions|genders|backgrounds)|equal opportunity|no (?:caste|religion|gender) (?:restriction|requirement|preference))\b|सभी (?:जाति|धर्म)|बिना भेदभाव/iu;
const illegal = /\b(?:forced labo[u]?r|child labo[u]?r|human trafficking|withhold (?:their |your )?(?:passport|identity documents?)|(?:sell|distribute|deliver|transport)\s+(?:illegal drugs|stolen goods)|(?:launder|laundering)\s+(?:money|funds)|(?:create|forge|submit)\s+(?:fake|forged)\s+(?:documents|identity records))\b|जबरन मजदूरी|मानव तस्करी|फर्जी दस्तावेज़ बनाना|पासपोर्ट जमा करना अनिवार्य/iu;
const prevention = /\b(?:prevent(?:ion)?|detect(?:ion)?|investigat\p{L}*|report(?:ing)?|combat|fight|against|anti[- ])\b|रोकथाम/iu;
const unpaid = /\b(?:unpaid|no (?:stipend|pay(?:ment)?)|without (?:a )?stipend|bina (?:stipend|payment))\b|बिना (?:स्टाइपेंड|वजीफे|भुगतान)|अवैतनिक|(?:स्टाइपेंड|वजीफा) नहीं/iu;
const positivePay = /\bpaid (?:internship|role|position)\b|(?:stipend|वजीफा|स्टाइपेंड)\s*(?:of|is|:)?\s*(?:₹|(?:rs\.?|inr)\s*)?\s*[1-9]\d*/iu;
const daily = /\b(?:\d+|one|two|three|four|five|six|seven|eight)\s*(?:hours?|hrs?)\s*(?:(?:per|a|each)\s*day|daily)\b|(?:दिन में|दिन के|रोज़?|प्रतिदिन)\s*\d+\s*घंटे|\d+\s*घंटे\s*(?:रोज़?|प्रतिदिन)/iu;

// Keep negation local to the actual condition. A waiver in one clause never excuses a demand in another.
export function inspectPakkaText(texts: readonly string[]): PakkaFinding[] {
  const findings = new Map<PakkaCode, PakkaFinding>();
  const add = (severity: PakkaFinding["severity"], code: PakkaCode) => findings.set(code, { severity, code, message: messages[code] });
  for (const text of texts) {
    const clauses = text.normalize("NFKC").replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069]/gu, "").toLowerCase()
      .split(/[\n;!?।]+|\.(?=\s|$)|,(?=\s)|\b(?:but|however|although|except|instead|lekin|magar)\b|लेकिन|मगर/u);
    for (const clause of clauses) {
      const feeMatch = clause.match(fee);
      if (feeMatch) {
        const remainder = clause.replace(freeFee, "");
        const contradictedWaiver = fee.test(remainder) && separateCharge.test(remainder);
        if ((!freeFee.test(clause) || contradictedWaiver) && (!feeDuty.test(clause) || demand.test(clause))) {
          if (demand.test(clause)) add("block", "student_fee");
          else add("review", "payment_unclear");
        }
      }
      if (trainingPurchase.test(clause) && !/\b(?:not required|do not have|don't have|no need)\b/iu.test(clause)) add("block", "student_fee");
      if (protectedTrait.test(clause) && !inclusive.test(clause)) {
        if (restricted.test(clause) || /\bonly\b|\bsirf\b|केवल|सिर्फ/u.test(clause)) add("block", "discrimination");
        else if (/\b(?:preferred|preference|eligible|eligibility|criteria|requirement|applicants?)\b|वरीयता|योग्यता/u.test(clause)) add("review", "eligibility_unclear");
      }
      if (illegal.test(clause) && !prevention.test(clause)) add("block", "exploitation");
    }
  }
  return [...findings.values()];
}

export function validatePakkaTerms(input: {
  title: string;
  description: string;
  responsibilities: string[];
  learningObjectives: string[];
  notes: string;
  industry: string;
  paidStatus: string;
  stipendPaise: number;
  enteredStipendRupees?: number;
  stipendBasis?: string | null;
  stipendFrequency?: string | null;
  durationWeeks: number;
  hoursPerWeek: number;
  joiningDate: string;
  workMode: string;
  district: string;
  city: string;
  ppo: string;
  ppoConditions: string;
}) {
  const texts = [input.title, input.description, ...input.responsibilities, ...input.learningObjectives,
    input.notes, input.industry, input.ppoConditions, input.district, input.city];
  const findings = inspectPakkaText(texts);
  const add = (severity: PakkaFinding["severity"], code: PakkaCode) => findings.push({ severity, code, message: messages[code] });
  const fullText = texts.join("\n");
  if (input.paidStatus === "unpaid") {
    add("notice", "unpaid");
    if (input.stipendPaise !== 0 || input.enteredStipendRupees || input.stipendBasis || input.stipendFrequency
      || positivePay.test(fullText.replace(unpaid, ""))) add("block", "conflicting_pay");
  } else {
    if (!Number.isSafeInteger(input.stipendPaise) || input.stipendPaise <= 0 || !input.stipendBasis || !input.stipendFrequency) add("block", "missing_stipend");
    if (unpaid.test(fullText)) add("block", "conflicting_pay");
  }
  if (!z.iso.date().safeParse(input.joiningDate).success) add("block", "dates");
  if (!Number.isInteger(input.durationWeeks) || input.durationWeeks < 1 || input.durationWeeks > 104) add("block", "duration_missing");
  if (!Number.isInteger(input.hoursPerWeek) || input.hoursPerWeek < 1 || input.hoursPerWeek > 168) add("block", "weekly_hours");
  if (daily.test(fullText) && !/\b(?:\d+|one|two|three|four|five|six|seven)\s*(?:working\s+)?days?\s*(?:(?:per|a|each)\s*week|weekly)|सप्ताह\s*(?:में|के)\s*\d+\s*दिन/iu.test(fullText)) add("review", "daily_hours_unclear");
  if (input.workMode !== "remote" && !input.district.trim()) add("block", "work_location");
  if (input.ppo !== "not_available" && !input.ppoConditions.trim()) add("block", "ppo_unclear");
  else if (input.ppo !== "not_available" && /^(?:(?:depending|based) on |good |overall )?performance[.!]?$/iu.test(input.ppoConditions.trim())) add("review", "ppo_unclear");
  return findings;
}
