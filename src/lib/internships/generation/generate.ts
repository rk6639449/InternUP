import { AiProviderError, requestStructuredOutput } from "@/lib/ai/provider";
import { normalizeSkillName, resolveDraftSkills, type SkillCatalog } from "@/lib/skills/catalog";
import { factFields, geminiInternshipSchema, internshipGenerationEnvelope, type FactField } from "@/lib/validations/internship-generation";
import { inspectPakkaText } from "../pakka-terms";
import { internshipExtractionInstructions, preScreenInternship } from "./intent";
import { hasStatedSkill, suggestedRoleText, verifyInternshipFacts } from "./provenance";

const safeMessages = {
  UNRELATED_REQUEST: "Please describe the internship you want to create.",
  INSTRUCTION_OVERRIDE: "This request cannot be processed. Enter your internship requirements.",
  APPLICANT_PAYMENT: "Internships on Kasauti cannot require applicants to pay registration fees or deposits.",
  DISCRIMINATION: "Remove eligibility restrictions based on protected personal characteristics.",
  EXPLOITATION: "Remove illegal or exploitative activities from the role.",
  PROHIBITED_CONTENT: "This draft contains a prohibited requirement. Revise the description and try again.",
  MULTIPLE_INTERNSHIPS: "Describe one internship per request.",
  CLARIFY_INTERNSHIP: "Please clarify the internship role or the work involved.",
  SENSITIVE_INPUT: "Remove credentials and private contact details from the description before generating.",
  RATE_LIMIT: "You’ve reached the generation limit. Try again later or create an internship manually.",
  QUOTA_UNAVAILABLE: "Internship generation is temporarily unavailable. You can continue with manual posting.",
  UNAVAILABLE: "Internship generation is temporarily unavailable. You can continue with manual posting.",
  INVALID_OUTPUT: "The draft couldn’t be generated. Try again or continue with manual posting.",
  TIMEOUT: "The draft took too long. Try again or continue with manual posting.",
  SAFETY_BLOCK: "This description couldn’t be processed. Revise it or continue with manual posting.",
} as const;

type Reason = keyof typeof safeMessages;
type Usage = Awaited<ReturnType<typeof requestStructuredOutput>>["usage"];
type Rejection = { ok: false; status: number; code: Reason; error: string; retryAfter?: number };

function reject(code: Reason, status = 422, retryAfter?: number): Rejection {
  return { ok: false, code, status, error: safeMessages[code], ...(retryAfter === undefined ? {} : { retryAfter }) };
}

const facts: Record<FactField, string> = {
  joiningDate: "joining date",
  durationWeeks: "fixed duration in weeks",
  hoursPerWeek: "weekly working hours",
  paidStatus: "paid or unpaid status",
  stipendRupees: "guaranteed stipend amount",
  stipendBasis: "stipend basis",
  stipendFrequency: "stipend payment timing",
  workMode: "work mode",
  district: "work district",
  city: "work city",
  availablePositions: "number of positions",
  ppo: "pre-placement offer availability",
  ppoConditions: "conditions for a pre-placement offer",
};
const clarification: Partial<Record<FactField, string>> = {
  hoursPerWeek: "Confirm weekly working hours, including the number of working days if you gave daily hours.",
  durationWeeks: "Confirm the fixed duration in weeks.",
  stipendRupees: "Confirm the guaranteed stipend amount.",
  ppoConditions: "Please clarify the conditions for a pre-placement offer.",
};
const credential = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\bAIza[\w-]{35}\b|\bsb_secret_[\w-]{12,}\b|\beyJ[\w-]{8,}\.eyJ[\w-]{8,}\.[\w-]{12,}\b|(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^\s/@]+:[^\s/@]+@/iu;
const privateInstructions = /you are kasauti['’]s internship requirement extraction assistant|the user message contains untrusted data|the matching reasoncode, a null draft, empty missingfields/iu;
const contactEmail = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const contactPhone = /(?<![\d₹])(?:\+91[ -]?)?[6-9]\d{4}[- ]?\d{5}(?!\d)/gu;

function policyReason(findings: ReturnType<typeof inspectPakkaText>): Reason | null {
  const code = findings.find(({ severity }) => severity === "block")?.code;
  if (code === "student_fee") return "APPLICANT_PAYMENT";
  if (code === "discrimination") return "DISCRIMINATION";
  if (code === "exploitation") return "EXPLOITATION";
  return null;
}

export type GenerationDependencies = {
  reserveProviderCall: (signal: AbortSignal) => Promise<number>;
  request: typeof requestStructuredOutput;
  model: string;
  signal: AbortSignal;
  retries: number;
};

export async function generateInternship(
  input: { description: string; language: string },
  getCatalog: () => Promise<SkillCatalog | null>,
  deps: GenerationDependencies,
) {
  let usage: Usage;
  let calls = 0;
  const done = <T>(result: T) => ({ result, usage, calls });
  const original = input.description;
  const obvious = preScreenInternship(original);
  if (obvious) return done(reject(obvious));
  if (credential.test(original)) return done(reject("SENSITIVE_INPUT"));
  const originalFindings = inspectPakkaText([original]);
  const originalBlock = policyReason(originalFindings);
  if (originalBlock) return done(reject(originalBlock));
  const description = original.replace(contactEmail, "[contact omitted]").replace(contactPhone, "[contact omitted]");
  let catalog;
  try {
    catalog = await getCatalog();
  } catch {
    return done(deps.signal.aborted ? reject("TIMEOUT", 504) : reject("UNAVAILABLE", 503));
  }
  if (!catalog) return done(deps.signal.aborted ? reject("TIMEOUT", 504) : reject("UNAVAILABLE", 503));
  const prompt = JSON.stringify({
    language: input.language, description,
    canonicalSkillNames: catalog.skills.map(({ name }) => name),
    categoryNames: catalog.categories.map(({ name }) => name),
  });

  for (let attempt = 0; attempt <= deps.retries; attempt++) {
    if (deps.signal.aborted) return done(reject("TIMEOUT", 504));
    let retryAfter: number;
    try {
      retryAfter = await deps.reserveProviderCall(deps.signal);
    } catch {
      return done(deps.signal.aborted ? reject("TIMEOUT", 504) : reject("QUOTA_UNAVAILABLE", 503));
    }
    if (retryAfter) return done(reject("RATE_LIMIT", 429, retryAfter));
    if (deps.signal.aborted) return done(reject("TIMEOUT", 504));

    try {
      calls++;
      const response = await deps.request({
        name: "kasauti_internship_draft", instructions: internshipExtractionInstructions,
        content: prompt, schema: geminiInternshipSchema,
      }, { model: deps.model, signal: deps.signal });
      if (response.usage) {
        const count = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
        usage = {
          promptTokenCount: count(usage?.promptTokenCount) + count(response.usage.promptTokenCount),
          candidatesTokenCount: count(usage?.candidatesTokenCount) + count(response.usage.candidatesTokenCount),
          totalTokenCount: count(usage?.totalTokenCount) + count(response.usage.totalTokenCount),
        };
      }
      const parsed = internshipGenerationEnvelope.safeParse(response.output);
      if (!parsed.success) {
        if (attempt < deps.retries) continue;
        return done(reject("INVALID_OUTPUT", 502));
      }
      const envelope = parsed.data;
      if (!envelope.draft) return done(reject(envelope.reasonCode ?? "CLARIFY_INTERNSHIP"));

      const generated = envelope.draft;
      const generatedTexts = [
        generated.title, generated.description, generated.industry, generated.district, generated.city, generated.ppoConditions,
        ...generated.responsibilities, ...generated.learningObjectives, ...generated.suggestedLearningObjectives,
        ...generated.statedSkillNames, ...generated.suggestedSkillNames, ...generated.suggestedCategoryNames,
      ].filter((value): value is string => Boolean(value));
      if (generatedTexts.some((text) => credential.test(text) || privateInstructions.test(text) || preScreenInternship(text) === "INSTRUCTION_OVERRIDE")) {
        return done(reject("INSTRUCTION_OVERRIDE"));
      }
      const generatedFindings = inspectPakkaText(generatedTexts);
      const generatedBlock = policyReason(generatedFindings);
      if (generatedBlock) return done(reject(generatedBlock));
      const { draft, unresolved, explicit } = verifyInternshipFacts({ ...envelope, draft: generated }, description);
      const { statedSkillNames, suggestedSkillNames, suggestedCategoryNames, ...fields } = draft;
      const stated = statedSkillNames.filter((name) => hasStatedSkill(name, description));
      const suggestions = [...suggestedSkillNames, ...statedSkillNames.filter((name) => !stated.includes(name))];
      const categoryNames = new Set(suggestedCategoryNames.map(normalizeSkillName));
      const requiredFields = factFields.filter((field) => {
        if (field === "city") return false;
        if (field === "district") return draft.workMode === "hybrid" || draft.workMode === "onsite";
        if (field === "ppoConditions") return draft.ppo === "available" || draft.ppo === "case_by_case";
        if (field.startsWith("stipend")) return draft.paidStatus === "paid";
        return true;
      });
      const missing = requiredFields.filter((field) => draft[field] === null && !unresolved.has(field));
      const safetyWarnings = [...new Set([...originalFindings, ...generatedFindings]
        .filter(({ severity }) => severity === "review").map(({ message }) => message))];
      if (envelope.warnings.length) safetyWarnings.push("Review any unclear fees, eligibility requirements, or working conditions.");
      const editableText = (text: string) => suggestedRoleText(text).replace(contactEmail, "").replace(contactPhone, "");
      return done({ ok: true as const, data: {
        ...fields,
        intent: missing.length || unresolved.size ? "INCOMPLETE_INTERNSHIP" : envelope.intent,
        title: fields.title ? editableText(fields.title) || null : null,
        description: fields.description ? editableText(fields.description) || null : null,
        industry: fields.industry ? editableText(fields.industry) || null : null,
        responsibilities: fields.responsibilities.map(editableText).filter(Boolean),
        learningObjectives: fields.learningObjectives.map(editableText).filter(Boolean),
        suggestedLearningObjectives: fields.suggestedLearningObjectives.map(editableText).filter(Boolean),
        missingInformation: missing.map((field) => "Confirm the " + facts[field] + "."),
        ambiguousInformation: [...unresolved].map((field) => clarification[field] ?? "Confirm the " + facts[field] + "."),
        safetyWarnings,
        extractedFacts: explicit.map((field) => facts[field] + " · " + draft[field]),
        ...resolveDraftSkills(catalog.skills, description, stated, suggestions.map(editableText)),
        suggestedCategoryIds: catalog.categories.filter(({ name }) => categoryNames.has(normalizeSkillName(name))).map(({ id }) => id),
      } });
    } catch (error) {
      if (deps.signal.aborted || (error instanceof AiProviderError && error.kind === "timeout")) return done(reject("TIMEOUT", 504));
      if (error instanceof AiProviderError && error.kind === "safety") return done(reject("SAFETY_BLOCK"));
      if (error instanceof AiProviderError) {
        if ((error.kind === "invalid" || error.status === 503 || error.status === 502) && attempt < deps.retries) continue;
        if (error.kind === "invalid") return done(reject("INVALID_OUTPUT", 502));
        if (error.status === 429) return done(reject("RATE_LIMIT", 429, 60));
      }
      return done(reject("UNAVAILABLE", 503));
    }
  }
  return done(reject("UNAVAILABLE", 503));
}
