"use client";

import { useRef, useState } from "react";
import { publishInternshipAction, saveInternshipDraftAction } from "@/app/actions";
import { SkillSelector } from "@/components/skill-selector";
import type { SkillCatalog } from "@/lib/skills/catalog";

type SpeechResult = { isFinal: boolean; 0: { transcript: string } };
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((event: { resultIndex: number; results: ArrayLike<SpeechResult> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null; onend: (() => void) | null;
  start(): void; stop(): void;
};

const empty = {
  title:"",description:"",responsibilities:"",learningObjectives:"",industry:"",workMode:"",district:"",city:"",
  joiningDate:"",durationWeeks:"",hoursPerWeek:"",
  paidStatus:"",stipendRupees:"",stipendBasis:"",ppo:"not_available",ppoConditions:"",requiredSkills:"",trainableSkills:"",availablePositions:"",shortlistQuota:"10",additionalNotes:"",
};

function savedIds(value: string | undefined) {
  return [...new Set((value ?? "").split(/[\r\n,]+/).filter(Boolean))];
}

export function InternshipEditor({ catalog, initial, internshipId, verified }: {
  catalog: SkillCatalog | null;
  initial?: Record<string, string>;
  internshipId?: string;
  verified: boolean;
}) {
  const [values,setValues]=useState<Record<string,string>>({...empty,...(initial??{} as Record<string,string>) } as Record<string,string>);
  const [confirmedTerms,setConfirmedTerms]=useState(false);
  const [aiDraft, setAiDraft] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState(() => savedIds(values.skillCategoryIds));
  const [suggestedSkills, setSuggestedSkills] = useState<string[]>([]);
  const [unmatchedSkills, setUnmatchedSkills] = useState<string[]>([]);
  const [transcript,setTranscript]=useState("");const [language,setLanguage]=useState("en-IN");const [listening,setListening]=useState(false);const [micError,setMicError]=useState("");const [aiError,setAiError]=useState("");const [generating,setGenerating]=useState(false);
  const [missing,setMissing]=useState<string[]>(String(values.pakkaMissing||"").split(/[\r\n]+/).filter(Boolean));const [ambiguous,setAmbiguous]=useState<string[]>(String(values.pakkaAmbiguities||"").split(/[\r\n]+/).filter(Boolean));const [safety,setSafety]=useState<string[]>(String(values.pakkaWarnings||"").split(/[\r\n]+/).filter(Boolean));const [extracted,setExtracted]=useState<string[]>([]);const [suggestedLearning,setSuggestedLearning]=useState<string[]>([]);const [selectedRequired,setSelectedRequired]=useState<string[]>(String(values.requiredSkills||"").split(/[\r\n,]+/).filter(Boolean));const [selectedTrainable,setSelectedTrainable]=useState<string[]>(String(values.trainableSkills||"").split(/[\r\n,]+/).filter(Boolean));
  const recognition=useRef<Recognition|null>(null);
  function update(key:string,value:string){setConfirmedTerms(false);setValues((current)=>({...current,[key]:value}));}
  function selectionChange(set: (ids: string[]) => void) {
    return (ids: string[]) => {
      setConfirmedTerms(false);
      set(ids);
    };
  }
  function startMic(){
    setMicError("");
    const speechWindow=window as Window & {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
    const Speech=speechWindow.SpeechRecognition??speechWindow.webkitSpeechRecognition;
    if(!Speech){setMicError("Speech recognition is unavailable in this browser. You can still type in the description box.");return;}
    try{const engine=new Speech();engine.lang=language;engine.continuous=true;engine.interimResults=true;engine.onresult=(event)=>{let finalText="";let partial="";for(let i=event.resultIndex;i<event.results.length;i++){const part=event.results[i][0]?.transcript??"";if(event.results[i].isFinal)finalText+=part;else partial+=part;}if(finalText)setTranscript((current)=>current?`${current.trim()} ${finalText.trim()}`:finalText.trim());if(partial)update("_interim",partial);};engine.onerror=(event)=>{setListening(false);setMicError(event.error==="not-allowed"?"Microphone permission was denied. Allow it in your browser or type instead.":`Microphone recognition failed (${event.error}). You can type instead.`);};engine.onend=()=>setListening(false);recognition.current=engine;engine.start();setListening(true);}catch{setMicError("The microphone could not start. You can type instead.");}
  }
  function stopMic(){recognition.current?.stop();setListening(false);}
  async function generate(){const text=transcript.trim()||values.description?.trim();if(!text){setAiError("Describe the role first, using text or your microphone.");return;}setGenerating(true);setAiError("");try{const response=await fetch("/api/ai/internship/generate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({description:text,language})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Generation failed.");
     setValues((v)=>({...v,title:data.title??v.title,description:data.description??v.description,responsibilities:(data.responsibilities??[]).join("\n"),learningObjectives:[...(data.learningObjectives??[]),...(data.suggestedLearningObjectives??[])].join("\n"),industry:data.industry??v.industry,workMode:data.workMode??v.workMode,district:data.district??v.district,city:data.city??v.city,availablePositions:data.availablePositions??v.availablePositions,joiningDate:data.joiningDate??v.joiningDate,durationWeeks:data.durationWeeks??"",hoursPerWeek:data.hoursPerWeek??"",paidStatus:data.paidStatus??"",stipendRupees:data.stipendRupees??"",stipendBasis:data.stipendBasis??"",ppo:data.ppo??"not_available",ppoConditions:data.ppoConditions??""}));
    const activeSkillIds = new Set(catalog?.skills.map((skill) => skill.id));
    const activeCategoryIds = new Set(catalog?.categories.map((category) => category.id));
    const required = (data.requiredSkillIds as string[]).filter((id) => activeSkillIds.has(id));
    setSelectedRequired((current) => [...new Set([...current, ...required.filter((id) => !selectedTrainable.includes(id))])].slice(0, 100));
    setSelectedCategories((current) => [...new Set([...current, ...(data.suggestedCategoryIds as string[]).filter((id) => activeCategoryIds.has(id))])]);
    setSuggestedSkills((data.suggestedSkillIds as string[]).filter((id) => activeSkillIds.has(id)));
    setUnmatchedSkills(data.unmatchedSkillNames);
    setAiDraft(true);
    setConfirmedTerms(false);
    setMissing(data.missingInformation ?? []);
    setAmbiguous(data.ambiguousInformation ?? []);
    setSafety(data.safetyWarnings ?? []);
    setExtracted(data.extractedFacts ?? []);
    setSuggestedLearning(data.suggestedLearningObjectives ?? []);
  }catch(error){setAiError(error instanceof Error?error.message:"AI is unavailable. Continue with manual entry.");}finally{setGenerating(false);}}
  const field=(key:string,label:string,type="text",required=false)=><label className="block text-sm font-medium text-slate-700">{label}{required&&<span className="ml-1 text-rose-700">*</span>}<input name={key} type={type} required={required} value={values[key]??""} onChange={(event)=>update(key,event.target.value)} className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"/></label>;
  const listField=(key:string,label:string,required=false)=><label className="block text-sm font-medium text-slate-700">{label}{required&&<span className="ml-1 text-rose-700">*</span>}<textarea name={key} required={required} rows={4} value={values[key]??""} onChange={(event)=>update(key,event.target.value)} placeholder="One item per line" className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"/></label>;
  const select=(key:string,label:string,options:string[],required=false)=><label className="block text-sm font-medium text-slate-700">{label}{required&&<span className="ml-1 text-rose-700">*</span>}<select name={key} required={required} value={values[key]??""} onChange={(event)=>update(key,event.target.value)} className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-normal"><option value="" disabled={required}>{required ? "Choose an option" : "Not specified"}</option>{options.map((option)=><option key={option} value={option}>{option.replaceAll("_"," ")}</option>)}</select></label>;
  return <div className="space-y-6">
    <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-800 p-6 text-white shadow-xl sm:p-8"><div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr] lg:items-center"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-200">Voice + AI assisted posting</p><h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Tell us about the work.</h2><p className="mt-2 max-w-xl text-sm leading-6 text-emerald-50/80">Speak in Hindi, English or Hinglish, or type naturally. Kasauti drafts the structure; you review every term before saving.</p></div><div className="flex flex-col items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-5"><div className={`grid size-16 place-items-center rounded-full text-2xl ${listening?"animate-pulse bg-rose-500":"bg-white text-emerald-950"}`} aria-hidden="true">{listening?"●":"🎙"}</div><div className="flex flex-wrap items-center justify-center gap-2"><select value={language} onChange={(e)=>setLanguage(e.target.value)} aria-label="Speech language" className="rounded-lg bg-white px-3 py-2 text-sm text-slate-900"><option value="en-IN">English</option><option value="hi-IN">Hindi</option><option value="hi-Latn">Hinglish (best effort)</option></select><button type="button" onClick={listening?stopMic:startMic} className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-emerald-950">{listening?"Stop listening":"Start speaking"}</button></div><p aria-live="polite" className="text-center text-xs text-emerald-50/70">{listening?"Listening… tap stop when finished.":"Browser support varies. Audio isn’t stored."}</p></div></div>
      <div className="mt-5"><label htmlFor="internshipTranscript" className="text-sm font-semibold">Your description</label><textarea id="internshipTranscript" value={transcript} onChange={(event)=>setTranscript(event.target.value)} placeholder="For example: Need a Hindi-speaking field research intern in Lucknow for 8 weeks..." className="mt-2 min-h-28 w-full rounded-2xl border border-white/15 bg-white/10 p-4 text-white placeholder:text-emerald-100/50 outline-none focus:ring-2 focus:ring-white/60"/>{micError&&<p role="alert" className="mt-2 text-sm text-amber-100">{micError}</p>}<div className="mt-3 flex flex-wrap items-center gap-3"><button type="button" onClick={generate} disabled={generating} className="rounded-xl bg-amber-300 px-5 py-3 text-sm font-bold text-emerald-950 disabled:opacity-60">{generating?"Generating draft…":"Generate with AI ✨"}</button>{transcript&&<button type="button" onClick={()=>setTranscript("")} className="px-3 py-2 text-sm text-emerald-50 underline">Clear transcript</button>}<span className="text-xs text-emerald-50/70">AI drafts suggestions; it will not fill unstated commitments.</span></div>{aiError&&<p role="alert" className="mt-3 rounded-lg bg-white/10 p-3 text-sm text-amber-100">{aiError}</p>}</div>
    </section>
    {(missing.length>0||ambiguous.length>0||safety.length>0||extracted.length>0)&&<section className="grid gap-4 md:grid-cols-2">{missing.length>0&&<div className="rounded-2xl border border-amber-200 bg-amber-50 p-4"><h3 className="font-semibold text-amber-950">Needs your input</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-900">{missing.map((item,i)=><li key={i}>{item}</li>)}</ul></div>}{ambiguous.length>0&&<div className="rounded-2xl border border-orange-200 bg-orange-50 p-4"><h3 className="font-semibold text-orange-950">Please clarify</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-orange-900">{ambiguous.map((item,i)=><li key={i}>{item}</li>)}</ul></div>}{safety.length>0&&<div className="rounded-2xl border border-rose-200 bg-rose-50 p-4"><h3 className="font-semibold text-rose-950">Pakka Terms review</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-rose-900">{safety.map((item,i)=><li key={i}>{item}</li>)}</ul></div>}{extracted.length>0&&<div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4"><h3 className="font-semibold text-emerald-950">From your description</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-emerald-900">{extracted.map((item,i)=><li key={i}>{item}</li>)}</ul>{suggestedLearning.length>0&&<p className="mt-3 text-xs text-emerald-800">Learning objectives are AI suggestions—review before saving.</p>}</div>}</section>}
    <form action={saveInternshipDraftAction} className="space-y-6">
      <input type="hidden" name="skillCategoryIds" value={selectedCategories.join(",")} />
      <input type="hidden" name="aiDraft" value={String(aiDraft)} />
      <input type="hidden" name="internshipId" value={internshipId??""}/><input type="hidden" name="confirmTerms" value={confirmedTerms?"true":"false"}/><input type="hidden" name="requiredSkills" value={selectedRequired.join(",")}/><input type="hidden" name="trainableSkills" value={selectedTrainable.join(",")}/><input type="hidden" name="pakkaWarnings" value={safety.join("\n")}/><input type="hidden" name="pakkaAmbiguities" value={ambiguous.join("\n")}/><input type="hidden" name="pakkaMissing" value={missing.join("\n")}/>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="mb-5"><p className="text-xs font-bold uppercase tracking-widest text-emerald-800">01 · Basics</p><h2 className="mt-1 text-xl font-semibold">Role details</h2></div><div className="grid gap-4 sm:grid-cols-2">{field("title","Internship title","text",true)}{field("industry","Industry / domain","text",true)}<div className="sm:col-span-2">{listField("description","Description",true)}</div><div className="sm:col-span-2">{listField("responsibilities","Responsibilities",true)}</div><div className="sm:col-span-2">{listField("learningObjectives","Learning objectives",true)}</div>{field("availablePositions","Available positions","number",true)}{field("shortlistQuota","Candidate shortlist limit","number",true)}</div></section>
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h2 className="text-xl font-semibold">Categories and skills</h2>
        <p className="text-sm text-slate-600">Leave required skills empty for roles with no prerequisites.</p>
        <SkillSelector catalog={catalog} maxSkills={100}
          categories={{ ids: selectedCategories, onChange: selectionChange(setSelectedCategories), label: "Internship categories" }}
          skills={{ ids: selectedRequired, onChange: selectionChange(setSelectedRequired), label: "Required at joining" }}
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
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="mb-5"><p className="text-xs font-bold uppercase tracking-widest text-emerald-800">03 · Schedule</p><h2 className="mt-1 text-xl font-semibold">Fixed schedule</h2><p className="mt-1 text-sm text-slate-500">End date and total hours are calculated automatically. The joining date counts as day one.</p></div><div className="grid gap-4 sm:grid-cols-2">{field("joiningDate","Joining date","date",true)}{field("durationWeeks","Duration (weeks)","number",true)}{field("hoursPerWeek","Weekly working hours","number",true)}</div></section>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="mb-5"><p className="text-xs font-bold uppercase tracking-widest text-emerald-800">04 · Pakka Terms</p><h2 className="mt-1 text-xl font-semibold">Stipend and opportunity terms</h2></div><div className="grid gap-4 sm:grid-cols-2">{select("paidStatus","Payment status",["paid","unpaid"],true)}{field("stipendRupees","Guaranteed stipend (₹)","number",values.paidStatus==="paid")}{select("stipendBasis","Stipend basis",["month","total","hour"],values.paidStatus==="paid")}<p className="text-sm text-slate-500 sm:col-span-2">Paid internships use a monthly payout unless another timing is clearly stated in the description.</p>{select("ppo","PPO availability",["available","not_available","case_by_case"],true)}<div className="sm:col-span-2">{listField("ppoConditions","PPO conditions (required when PPO is available)",values.ppo==="available")}</div><div className="sm:col-span-2">{field("additionalNotes","Other terms or notes")}</div></div></section>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="mb-5"><p className="text-xs font-bold uppercase tracking-widest text-emerald-800">05 · Location and publish</p><h2 className="mt-1 text-xl font-semibold">Where will the work happen?</h2></div><div className="grid gap-4 sm:grid-cols-2">{select("workMode","Work mode",["remote","hybrid","onsite"],true)}{field("district","District","text",values.workMode!=="remote")}{field("city","City")}</div>{!verified&&<p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">Your organization is still pending verification. You can save this draft now; publishing unlocks after admin approval.</p>}{!verified&&ambiguous.length>0&&<p className="mt-3 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-950">This draft will go to the admin review queue after Pakka Terms checks.</p>}
        <label className="mt-5 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700"><input type="checkbox" checked={confirmedTerms} onChange={(event)=>setConfirmedTerms(event.target.checked)} className="mt-1"/><span>I reviewed the internship details, categories, skills, and terms and confirm they are accurate.</span></label><div className="mt-6 flex flex-wrap gap-3"><button type="submit" formNoValidate disabled={generating || (aiDraft && !confirmedTerms)} className="rounded-xl border border-slate-300 px-5 py-3 font-semibold text-slate-700 disabled:opacity-50">Save draft</button><button type="submit" formAction={publishInternshipAction} disabled={generating || !verified || !confirmedTerms} className="rounded-xl bg-emerald-900 px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{ambiguous.length>0||safety.length>0?"Submit for review":"Review and publish"}</button></div><p className="mt-3 text-xs text-slate-500">{aiDraft && !confirmedTerms ? "Confirm the AI draft above to save it. " : ""}Fields marked * are required to publish. Unpaid roles must be explicitly marked. No applicant fees or deposits are allowed.</p>
      </section>
    </form>
  </div>;
}
