import Link from "next/link";
import { WORK_MODES } from "@/features/matching/types";
import type { loadMatchingSettings } from "@/features/matching/settings";

const input = "mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2.5";
const displayModes = { remote: "Remote", onsite: "On-site", hybrid: "Hybrid" };

export function MatchingSettingsFields({ settings, visible }: {
  settings: Awaited<ReturnType<typeof loadMatchingSettings>>;
  visible: boolean;
}) {
  if (!settings) return <p role="alert" className="text-sm text-rose-700">Matching settings could not load. Refresh to edit them.</p>;
  const { window, windows, preferences: p } = settings;
  const extra = p?.non_negotiable_requirements;
  const requirements = extra && typeof extra === "object" && !Array.isArray(extra) ? extra : {};
  return <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4">
    <input type="hidden" name="saveMatchingSettings" value="yes" />
    <input type="hidden" name="windowId" value={window?.id ?? ""} />
    <h2 className="font-semibold">Availability and matching preferences</h2>
    {windows.length > 0 && <div className="flex flex-wrap gap-2 text-sm">
      {windows.map((item) => <Link key={item.id} href={`/student/onboarding?window=${item.id}`}
        aria-current={window?.id === item.id ? "true" : undefined}
        className={`rounded-full border px-3 py-1 ${window?.id === item.id ? "bg-emerald-50 font-semibold" : ""}`}>
        {item.starts_on} to {item.ends_on_exclusive}
      </Link>)}
      <Link href="/student/onboarding?window=new" className="rounded-full border px-3 py-1 text-emerald-900">Add availability window</Link>
    </div>}
    <div className="grid gap-3 sm:grid-cols-2">
      <label>Availability start<input name="availableFrom" type="date" defaultValue={window?.starts_on} className={input} /></label>
      <label>Availability end (exclusive)<input name="availableTo" type="date" defaultValue={window?.ends_on_exclusive} className={input} /></label>
      <label>Maximum weekly hours for this window<input name="weeklyHours" type="number" min="1" max="168" defaultValue={window?.max_weekly_hours} className={input} /></label>
      {window && <label className="flex items-center gap-2 text-sm"><input name="removeWindow" type="checkbox" /> Remove this availability window when saving</label>}
      <label>Maximum weekly hours across all windows<input name="maximumHours" type="number" min="1" max="168" defaultValue={p && p.maximum_weekly_hours !== 168 ? p.maximum_weekly_hours : ""} className={input} /></label>
      <label>Preferred weekly hours<input name="preferredHours" type="number" min="1" max="168" defaultValue={p?.preferred_weekly_hours ?? ""} className={input} /></label>
      <label>Preferred duration (weeks)<input name="durationWeeks" type="number" min="1" max="104" defaultValue={p?.preferred_duration_weeks ?? ""} className={input} /></label>
      <label>Minimum stipend (₹)<input name="minimumStipendRupees" type="number" min="0" defaultValue={p?.minimum_stipend_paise == null ? "" : p.minimum_stipend_paise / 100} className={input} /><span className="text-xs text-slate-600">Enter 0 to explicitly accept unpaid roles.</span></label>
      <label>Preferred stipend (₹)<input name="targetStipendRupees" type="number" min="0" defaultValue={p?.target_stipend_paise == null ? "" : p.target_stipend_paise / 100} className={input} /></label>
      <label>Stipend basis<select name="studentStipendBasis" defaultValue={p?.stipend_basis ?? "month"} className={input}><option value="month">Per month</option><option value="hour">Per hour</option><option value="total">Whole internship</option></select></label>
      <label>PPO preference<select name="ppoPreference" defaultValue={p?.ppo_preference ?? "indifferent"} className={input}>
        <option value="indifferent">No preference</option><option value="preferred">Preferred</option><option value="required">Required</option>
      </select></label>
      <label>Preferred districts<input name="preferredDistricts" placeholder="Lucknow, Kanpur" defaultValue={p?.preferred_districts.join(", ")} className={input} /></label>
      <label>Required districts for in-person work<input name="requiredDistricts" placeholder="Separate districts with commas" defaultValue={Array.isArray(requirements.requiredDistricts) ? requirements.requiredDistricts.join(", ") : ""} className={input} /></label>
      <label>Academic internship hours target (optional)<input name="academicHours" type="number" min="0" max="2000" defaultValue={p?.required_academic_hours || ""} className={input} /></label>
    </div>
    <fieldset>
      <legend className="font-medium">Acceptable work modes</legend>
      <div className="mt-2 flex flex-wrap gap-4">
        {WORK_MODES.map((mode) => <label key={mode} className="flex items-center gap-2 text-sm">
          <input name="acceptableMode" type="checkbox" value={mode} defaultChecked={p?.acceptable_work_modes.includes(mode)} /> {displayModes[mode]}
        </label>)}
      </div>
    </fieldset>
    <fieldset>
      <legend className="font-medium">Preferred work modes</legend>
      <div className="mt-2 flex flex-wrap gap-4">
        {WORK_MODES.map((mode) => <label key={mode} className="flex items-center gap-2 text-sm">
          <input name="preferredMode" type="checkbox" value={mode} defaultChecked={p?.preferred_work_modes.includes(mode)} /> {displayModes[mode]}
        </label>)}
      </div>
    </fieldset>
    <label className="flex items-center gap-2 text-sm"><input name="matchVisibility" type="checkbox" defaultChecked={visible} /> Include my anonymized profile in employer recommendations</label>
  </div>;
}
