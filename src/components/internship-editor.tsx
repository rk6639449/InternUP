"use client";

import { useEffect, useRef, useState } from "react";
import { publishInternshipAction, saveInternshipDraftAction } from "@/app/actions";
import { SkillSelector } from "@/components/skill-selector";
import { ActionButton } from "@/components/action-button";
import { Icon, Notice } from "@/components/ui";
import type { SkillCatalog } from "@/lib/skills/catalog";
import type { generateInternship } from "@/lib/internships/generation/generate";

type GenerationResult = Awaited<ReturnType<typeof generateInternship>>["result"];
type Generated = Extract<GenerationResult, { ok: true }>["data"];

type SpeechResult = { isFinal: boolean; 0: { transcript: string } };
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((event: { resultIndex: number; results: ArrayLike<SpeechResult> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null; onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
};

const empty = {
  title:"",description:"",responsibilities:"",learningObjectives:"",industry:"",workMode:"",district:"",city:"",
  joiningDate:"",durationWeeks:"",hoursPerWeek:"",
  paidStatus:"",stipendRupees:"",stipendBasis:"",stipendFrequency:"",ppo:"",ppoConditions:"",requiredSkills:"",trainableSkills:"",availablePositions:"",shortlistQuota:"10",additionalNotes:"",
};

function savedIds(value: string | undefined) {
  return [...new Set((value ?? "").split(/[\r\n,]+/).filter(Boolean))];
}

export function InternshipEditor({ catalog, initial, internshipId, verified, inputLimits }: {
  catalog: SkillCatalog | null;
  initial?: Record<string, string>;
  internshipId?: string;
  verified: boolean;
  inputLimits: { minChars: number; maxChars: number; recordingSeconds: number };
}) {
  const [values,setValues]=useState<Record<string,string>>({...empty,...(initial??{} as Record<string,string>) } as Record<string,string>);
  const [confirmedTerms,setConfirmedTerms]=useState(false);
  const [inputMode, setInputMode] = useState<"text" | "voice" | "manual">(initial ? "manual" : "text");
  const [aiDraft, setAiDraft] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState(() => savedIds(values.skillCategoryIds));
  const [suggestedSkills, setSuggestedSkills] = useState<string[]>([]);
  const [unmatchedSkills, setUnmatchedSkills] = useState<string[]>([]);
  const [transcript,setTranscript]=useState("");const [language,setLanguage]=useState("en-IN");const [listening,setListening]=useState(false);const [micError,setMicError]=useState("");const [aiError,setAiError]=useState("");const [generating,setGenerating]=useState(false);
  const [missing,setMissing]=useState<string[]>(String(values.pakkaMissing||"").split(/[\r\n]+/).filter(Boolean));const [ambiguous,setAmbiguous]=useState<string[]>(String(values.pakkaAmbiguities||"").split(/[\r\n]+/).filter(Boolean));const [safety,setSafety]=useState<string[]>(String(values.pakkaWarnings||"").split(/[\r\n]+/).filter(Boolean));const [extracted,setExtracted]=useState<string[]>([]);const [suggestedLearning,setSuggestedLearning]=useState<string[]>([]);const [selectedRequired,setSelectedRequired]=useState<string[]>(String(values.requiredSkills||"").split(/[\r\n,]+/).filter(Boolean));const [selectedTrainable,setSelectedTrainable]=useState<string[]>(String(values.trainableSkills||"").split(/[\r\n,]+/).filter(Boolean));
  const recognition=useRef<Recognition|null>(null);
  const micTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const generationPending = useRef(false);
  const [interim, setInterim] = useState("");
  useEffect(() => () => {
    if (micTimer.current) clearTimeout(micTimer.current);
    recognition.current?.abort();
  }, []);
  function update(key:string,value:string) {
    setConfirmedTerms(false);
    setValues((current) => ({
      ...current, [key]: value,
      ...(key === "paidStatus" && value !== "paid" ? { stipendRupees: "", stipendBasis: "", stipendFrequency: "" } : {}),
      ...(key === "ppo" && value === "not_available" ? { ppoConditions: "" } : {}),
    }));
  }
  function selectionChange(set: (ids: string[]) => void) {
    return (ids: string[]) => {
      setConfirmedTerms(false);
      set(ids);
    };
  }
  function endListening() {
    if (micTimer.current) clearTimeout(micTimer.current);
    micTimer.current = null;
    recognition.current = null;
    setListening(false);
    setInterim("");
  }
  function startMic(){
    if (recognition.current) return;
    setMicError("");
    const speechWindow=window as Window & {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
    const Speech=speechWindow.SpeechRecognition??speechWindow.webkitSpeechRecognition;
    if(!Speech){setMicError("Speech recognition is unavailable in this browser. You can still type in the description box.");return;}
    try {
      const engine = new Speech();
      engine.lang = language;
      engine.continuous = true;
      engine.interimResults = true;
      engine.onresult = (event) => {
        const final: string[] = [];
        const partial: string[] = [];
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          (result.isFinal ? final : partial).push(result[0]?.transcript ?? "");
        }
        if (final.length) setTranscript((current) => [current.trim(), ...final.map((part) => part.trim())]
          .filter(Boolean).join(" ").slice(0, inputLimits.maxChars));
        setInterim(partial.join(" ").trim());
      };
      engine.onerror = (event) => {
        if (recognition.current !== engine) return;
        endListening();
        setMicError(event.error === "not-allowed" ? "Microphone permission was denied. Allow it in your browser or type instead." : "Speech recognition stopped. You can continue by typing.");
      };
      engine.onend = () => { if (recognition.current === engine) endListening(); };
      recognition.current = engine;
      engine.start();
      setListening(true);
      micTimer.current = setTimeout(() => {
        setMicError("Recording limit reached. Review or edit the transcript.");
        stopMic();
      }, inputLimits.recordingSeconds * 1000);
    } catch {
      endListening();
      setMicError("The microphone could not start. You can type instead.");
    }
  }
  function stopMic() {
    if (micTimer.current) clearTimeout(micTimer.current);
    micTimer.current = null;
    recognition.current?.stop();
  }
  async function generate() {
    if (generationPending.current || listening) return;
    const text = transcript.trim();
    if ([...text].length < inputLimits.minChars) {
      setAiError("Add a short description of the internship before generating.");
      return;
    }
    generationPending.current = true;
    setGenerating(true);
    setAiError("");
    try {
      const response = await fetch("/api/ai/internship/generate", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ description: text, language }),
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => null) as { error?: string } | null;
        setAiError(failure?.error ?? "Internship generation is temporarily unavailable. You can continue with manual posting.");
        return;
      }
      const data = await response.json() as Generated;
      setValues((current) => ({
        ...current, title: data.title ?? "", description: data.description ?? "",
        responsibilities: data.responsibilities.join("\n"),
        learningObjectives: [...data.learningObjectives, ...data.suggestedLearningObjectives].join("\n"),
        industry: data.industry ?? "", workMode: data.workMode ?? "", district: data.district ?? "", city: data.city ?? "",
        availablePositions: String(data.availablePositions ?? ""), joiningDate: data.joiningDate ?? "",
        durationWeeks: String(data.durationWeeks ?? ""), hoursPerWeek: String(data.hoursPerWeek ?? ""),
        paidStatus: data.paidStatus ?? "", stipendRupees: String(data.stipendRupees ?? ""),
        stipendBasis: data.stipendBasis ?? "", stipendFrequency: data.stipendFrequency ?? "",
        ppo: data.ppo ?? "", ppoConditions: data.ppoConditions ?? "",
      }));
      const activeSkillIds = new Set(catalog?.skills.map((skill) => skill.id));
      const activeCategoryIds = new Set(catalog?.categories.map((category) => category.id));
      const required = data.requiredSkillIds.filter((id) => activeSkillIds.has(id));
      setSelectedRequired((current) => [...new Set([...current, ...required.filter((id) => !selectedTrainable.includes(id))])].slice(0, 100));
      setSelectedCategories((current) => [...new Set([...current, ...data.suggestedCategoryIds.filter((id) => activeCategoryIds.has(id))])]);
      setSuggestedSkills(data.suggestedSkillIds.filter((id) => activeSkillIds.has(id)));
      setUnmatchedSkills(data.unmatchedSkillNames);
      setAiDraft(true);
      setConfirmedTerms(false);
      setMissing(data.missingInformation);
      setAmbiguous(data.ambiguousInformation);
      setSafety(data.safetyWarnings);
      setExtracted(data.extractedFacts);
      setSuggestedLearning(data.suggestedLearningObjectives);
    } catch {
      setAiError("Internship generation is temporarily unavailable. You can continue with manual posting.");
    } finally {
      generationPending.current = false;
      setGenerating(false);
    }
  }
  const field = (key: string, label: string, type = "text", required = false) => <label className="field-label">
    <span>{label}{required && <span aria-hidden="true" className="ml-1 text-rose-700">*</span>}</span>
    <input name={key} type={type} required={required} value={values[key] ?? ""} onChange={(event) => update(key, event.target.value)} className="field-control" />
  </label>;
  const listField = (key: string, label: string, required = false) => <label className="field-label">
    <span>{label}{required && <span aria-hidden="true" className="ml-1 text-rose-700">*</span>}</span>
    <textarea name={key} required={required} rows={4} value={values[key] ?? ""} onChange={(event) => update(key, event.target.value)}
      placeholder={key === "responsibilities" || key === "learningObjectives" ? "One item per line" : undefined} className="field-control" />
  </label>;
  const select = (key: string, label: string, options: string[], required = false) => <label className="field-label">
    <span>{label}{required && <span aria-hidden="true" className="ml-1 text-rose-700">*</span>}</span>
    <select name={key} required={required} value={values[key] ?? ""} onChange={(event) => update(key, event.target.value)} className="field-control">
      <option value="" disabled={required}>{required ? "Choose an option" : "Not specified"}</option>
      {options.map((option) => <option key={option} value={option}>{option.replaceAll("_", " ")}</option>)}
    </select>
  </label>;
  return <div className="space-y-6">
    <section className="panel p-4 sm:p-5">
      <h2 className="text-lg font-semibold">Start your draft</h2>
      <div role="group" aria-label="Draft input method" className="mt-3 flex flex-wrap gap-1.5">
        {([ ["text", "Type", "text"], ["voice", "Voice", "mic"], ["manual", "Manual", "list"] ] as const).map(([mode, label, icon]) =>
          <button type="button" key={mode} disabled={generating} aria-pressed={inputMode === mode} onClick={() => {
            if (listening && mode !== "voice") stopMic();
            setInputMode(mode);
          }} className={`button ${inputMode === mode ? "button-primary" : "button-secondary"}`}><Icon name={icon} size={16} />{label}</button>)}
      </div>
      {inputMode !== "manual" && <div className="mt-4 space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="field-label w-full sm:w-48">Language<select value={language} onChange={(event) => setLanguage(event.target.value)} className="field-control" disabled={listening}>
            <option value="en-IN">English</option><option value="hi-IN">Hindi</option><option value="hi-Latn">Hinglish</option></select></label>
          {inputMode === "voice" && <button type="button" disabled={generating} onClick={listening ? stopMic : startMic} className={`button ${listening ? "button-danger" : "button-secondary"}`}>
            <Icon name="mic" size={17} />{listening ? "Stop listening" : "Start speaking"}
          </button>}
        </div>
        {inputMode === "voice" && <p role="status" className="text-sm text-muted">{listening ? interim || "Listening…" : "You can edit the transcript before generating. Audio isn’t stored."}</p>}
        {micError && inputMode === "voice" && <Notice tone="warning">{micError}</Notice>}
        <label className="field-label">{inputMode === "voice" ? "Editable transcript" : "Describe the work"}
          <textarea id="internshipTranscript" value={transcript} onChange={(event) => setTranscript(event.target.value)} rows={4} maxLength={inputLimits.maxChars}
            placeholder="Include the work, location, schedule, and stipend." className="field-control" /></label>
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={generate} disabled={generating || listening} className="button button-primary">{generating ? "Generating draft…" : "Generate draft"}</button>
          {transcript && <button type="button" onClick={() => setTranscript("")} className="button button-quiet">Clear description</button>}
        </div>
        {aiError && <Notice tone="error">{aiError}</Notice>}
        {generating && <p role="status" className="text-sm text-muted">Preparing a draft for you to review.</p>}
      </div>}
    </section>
    {aiDraft && <Notice tone="success">Draft ready. Review the details below before saving.</Notice>}
    {(missing.length || ambiguous.length || safety.length || extracted.length) > 0 && <div className="space-y-2">
      {([ ["Needs your input", missing, "warning"], ["Please clarify", ambiguous, "warning"], ["Pakka Terms review", safety, "warning"] ] as const).map(([label, issues, tone]) =>
        issues.length > 0 && <Notice key={label} tone={tone}><h3 className="font-semibold">{label}</h3><ul className="mt-2 list-disc space-y-1 pl-5">{issues.map((issue, index) => <li key={index}>{issue}</li>)}</ul></Notice>)}
      {extracted.length > 0 && <details className="panel p-3.5 text-sm"><summary className="font-semibold">Details from your description</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">{extracted.map((item, index) => <li key={index}>{item}</li>)}</ul>
        {suggestedLearning.length > 0 && <p className="mt-2 text-muted">Review suggested learning objectives before saving.</p>}</details>}
    </div>}
    <form action={saveInternshipDraftAction} className="space-y-6">
      <input type="hidden" name="skillCategoryIds" value={selectedCategories.join(",")} />
      <input type="hidden" name="aiDraft" value={String(aiDraft)} />
      <input type="hidden" name="internshipId" value={internshipId??""}/><input type="hidden" name="confirmTerms" value={confirmedTerms?"true":"false"}/><input type="hidden" name="requiredSkills" value={selectedRequired.join(",")}/><input type="hidden" name="trainableSkills" value={selectedTrainable.join(",")}/><input type="hidden" name="pakkaWarnings" value={safety.join("\n")}/><input type="hidden" name="pakkaAmbiguities" value={ambiguous.join("\n")}/><input type="hidden" name="pakkaMissing" value={missing.join("\n")}/>
      <section className="panel p-4 sm:p-5"><div className="mb-5"><h2 className="mt-1 text-xl font-semibold">Role details</h2></div><div className="grid gap-4 sm:grid-cols-2">{field("title","Internship title","text",true)}{field("industry","Industry / domain","text",true)}<div className="sm:col-span-2">{listField("description","Description",true)}</div><div className="sm:col-span-2">{listField("responsibilities","Responsibilities",true)}</div><div className="sm:col-span-2">{listField("learningObjectives","Learning objectives",true)}</div>{field("availablePositions","Available positions","number",true)}{field("shortlistQuota","Candidate shortlist limit","number",true)}</div></section>
      <section className="space-y-4 panel p-4 sm:p-5">
        <h2 className="text-xl font-semibold">Categories and skills</h2>
        <p className="text-sm text-slate-600">Required skills affect match scores. Students can match with partial coverage.</p>
        <SkillSelector catalog={catalog} maxSkills={100} categoryDropdown
          categories={{ ids: selectedCategories, onChange: selectionChange(setSelectedCategories), label: "Internship categories" }}
          skills={{ ids: selectedRequired, onChange: selectionChange(setSelectedRequired), label: "Required skills" }}
          unavailableSkillIds={selectedTrainable} />
        {catalog && <details open={selectedTrainable.length > 0}>
          <summary className="cursor-pointer text-sm font-semibold text-emerald-900">Trainable skills (optional)</summary>
          <div className="mt-3">
            <SkillSelector catalog={catalog} filterCategoryIds={selectedCategories} maxSkills={100}
              skills={{ ids: selectedTrainable, onChange: selectionChange(setSelectedTrainable), label: "Skills taught during the internship" }}
              unavailableSkillIds={selectedRequired} />
          </div>
        </details>}
        {catalog && suggestedSkills.some((id) => !selectedRequired.includes(id) && !selectedTrainable.includes(id)) && <div>
          <h3 className="text-sm font-semibold">Optional AI suggestions</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {catalog.skills.filter(({ id }) => suggestedSkills.includes(id) && !selectedRequired.includes(id) && !selectedTrainable.includes(id))
              .map(({ id, name }) => <button type="button" key={id} disabled={selectedTrainable.length >= 100}
                onClick={() => selectionChange(setSelectedTrainable)([...selectedTrainable, id])}
                className="rounded-full border border-emerald-200 px-3 py-1 text-sm text-emerald-900 disabled:opacity-50">
                Add {name} as trainable
              </button>)}
          </div>
        </div>}
        {unmatchedSkills.length > 0 && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
          Could not match {unmatchedSkills.join(", ")}. Search for an equivalent skill, leave these out, or mention them in the description.
        </p>}
      </section>
      <section className="panel p-4 sm:p-5"><div className="mb-5"><h2 className="mt-1 text-xl font-semibold">Fixed schedule</h2><p className="mt-1 text-sm text-slate-500">End date and total hours are calculated automatically. The joining date counts as day one.</p></div><div className="grid gap-4 sm:grid-cols-2">{field("joiningDate","Joining date","date",true)}{field("durationWeeks","Duration (weeks)","number",true)}{field("hoursPerWeek","Weekly working hours","number",true)}</div></section>
      <section className="panel p-4 sm:p-5"><div className="mb-5"><h2 className="mt-1 text-xl font-semibold">Stipend and opportunity terms</h2></div><div className="grid gap-4 sm:grid-cols-2">
        {select("paidStatus","Payment status",["paid","unpaid"],true)}
        {values.paidStatus === "paid" && <>
          {field("stipendRupees", "Guaranteed stipend (₹)", "number", true)}
          {select("stipendBasis", "Stipend basis", ["month", "total", "hour"], true)}
          {select("stipendFrequency", "When the stipend is paid", ["weekly", "monthly", "one_time", "end_of_internship"], true)}
        </>}
        {select("ppo","PPO availability",["available","not_available","case_by_case"],true)}
        <div className="sm:col-span-2">{listField("ppoConditions","PPO conditions",["available", "case_by_case"].includes(values.ppo))}</div>
        <div className="sm:col-span-2">{field("additionalNotes","Other terms or notes")}</div>
      </div></section>
      <section className="panel p-4 sm:p-5"><div className="mb-5"><h2 className="mt-1 text-xl font-semibold">Where will the work happen?</h2></div><div className="grid gap-4 sm:grid-cols-2">{select("workMode","Work mode",["remote","hybrid","onsite"],true)}{field("district","District","text",values.workMode!=="remote")}{field("city","City")}</div>{!verified&&<p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">Your organization is still pending verification. You can save this draft now; publishing unlocks after admin approval.</p>}{!verified&&ambiguous.length>0&&<p className="mt-3 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-950">This draft will go to the admin review queue after Pakka Terms checks.</p>}
        <label className="mt-5 flex min-h-11 items-start gap-3 rounded-lg bg-surface-quiet p-4 text-sm"><input type="checkbox" checked={confirmedTerms} onChange={(event) => setConfirmedTerms(event.target.checked)} className="mt-0.5 size-4" /><span>I confirm the role details, skills, and terms are accurate.</span></label>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <ActionButton formNoValidate disabled={generating || (aiDraft && !confirmedTerms)} variant="secondary" pendingLabel="Saving…">Save draft</ActionButton>
          <ActionButton formAction={publishInternshipAction} disabled={generating || !verified || !confirmedTerms} pendingLabel="Submitting…">{safety.length > 0 ? "Submit for review" : "Review and publish"}</ActionButton>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted">{aiDraft && !confirmedTerms ? "Confirm the draft above before saving. " : ""}Fields marked * are required to publish. Mark unpaid roles explicitly. Applicant fees and deposits are prohibited.</p>
      </section>
    </form>
  </div>;
}
