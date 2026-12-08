import { z } from "zod";
import { WORK_MODES } from "./types";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;
const optionalInteger = (min: number, max: number) => z.preprocess(
  (value) => value === null || value === "" ? undefined : Number(value),
  z.number().int().min(min).max(max).optional(),
);
const optionalDate = z.union([z.iso.date(), z.literal("")]);
const modes = z.array(z.enum(WORK_MODES)).max(3);
const districts = z.string().max(1000).transform((value) => [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))]);

const matchingSettingsSchema = z.object({
  windowId: z.union([z.uuid(), z.literal("")]),
  start: optionalDate, end: optionalDate, windowHours: optionalInteger(1, 168),
  preferredWeeks: optionalInteger(1, 104), preferredHours: optionalInteger(1, 168), maximumHours: optionalInteger(1, 168),
  minimumRupees: optionalInteger(0, 1_000_000_000), targetRupees: optionalInteger(0, 1_000_000_000),
  stipendBasis: z.enum(["month", "hour", "total"]),
  acceptableModes: modes, preferredModes: modes,
  preferredDistricts: districts, requiredDistricts: districts,
  ppo: z.enum(["indifferent", "preferred", "required"]),
  academicHours: optionalInteger(0, 2000),
  visible: z.boolean(), removeWindow: z.boolean(),
}).refine((v) => (
  ((v.removeWindow && !!v.windowId) || ((!v.start && !v.end && v.windowHours === undefined && !v.windowId) ||
    (!!v.start && !!v.end && v.start < v.end && v.windowHours !== undefined))) &&
  v.preferredModes.every((mode) => v.acceptableModes.includes(mode)) &&
  (v.targetRupees === undefined || v.minimumRupees === undefined || v.targetRupees >= v.minimumRupees) &&
  (v.preferredHours === undefined || v.maximumHours === undefined || v.preferredHours <= v.maximumHours)
));

export function parseMatchingSettings(form: FormData) {
  const value = (name: string) => form.get(name) ?? "";
  return matchingSettingsSchema.safeParse({
    windowId: value("windowId"), start: value("availableFrom"), end: value("availableTo"), windowHours: value("weeklyHours"),
    preferredWeeks: value("durationWeeks"), preferredHours: value("preferredHours"), maximumHours: value("maximumHours"),
    minimumRupees: value("minimumStipendRupees"), targetRupees: value("targetStipendRupees"),
    stipendBasis: value("studentStipendBasis") || "month",
    acceptableModes: form.getAll("acceptableMode"), preferredModes: form.getAll("preferredMode"),
    preferredDistricts: value("preferredDistricts"), requiredDistricts: value("requiredDistricts"), ppo: value("ppoPreference") || "indifferent",
    academicHours: value("academicHours"),
    visible: form.get("matchVisibility") === "on", removeWindow: form.get("removeWindow") === "on",
  });
}

export async function loadMatchingSettings(client: Client, userId: string, windowId?: string) {
  const [windows, preferences] = await Promise.all([
    client.from("student_availability").select("id,starts_on,ends_on_exclusive,max_weekly_hours")
      .eq("student_profile_id", userId).order("starts_on").order("id"),
    client.from("student_preferences").select("*").eq("student_profile_id", userId).maybeSingle(),
  ]);
  if (windows.error || preferences.error) return null;
  return {
    window: windowId === "new" ? undefined : windows.data.find((row) => row.id === windowId) ?? windows.data[0],
    windows: windows.data,
    preferences: preferences.data,
  };
}

export async function saveMatchingSettings(client: Client, userId: string, input: z.infer<typeof matchingSettingsSchema>) {
  const previous = await client.from("student_preferences").select("non_negotiable_requirements").eq("student_profile_id", userId).maybeSingle();
  if (previous.error) return previous.error;
  if (input.removeWindow || (input.start && input.end && input.windowHours !== undefined)) {
    const current = input.windowId && !input.removeWindow
      ? await client.from("student_availability").select("preferred_weekly_hours").eq("id", input.windowId)
        .eq("student_profile_id", userId).maybeSingle()
      : null;
    if (current?.error) return current.error;
    const priorPreference = current?.data?.preferred_weekly_hours;
    const range = { starts_on: input.start, ends_on_exclusive: input.end, max_weekly_hours: input.windowHours };
    const operation = input.removeWindow
      ? client.from("student_availability").delete().eq("id", input.windowId).eq("student_profile_id", userId)
      : input.windowId
        ? client.from("student_availability").update({
          ...range,
          preferred_weekly_hours: priorPreference != null && priorPreference <= (input.windowHours ?? 0) ? priorPreference : null,
        })
          .eq("id", input.windowId).eq("student_profile_id", userId)
        : client.from("student_availability").upsert({ student_profile_id: userId, ...range }, {
          onConflict: "student_profile_id,starts_on,ends_on_exclusive",
        });
    const { data, error } = await operation.select("id").maybeSingle();
    if (error || !data) return error ?? new Error("Availability window was unavailable");
  }
  const stored = previous.data?.non_negotiable_requirements;
  const extra = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  const { error } = await client.from("student_preferences").upsert({
    student_profile_id: userId,
    preferred_work_modes: [...new Set(input.preferredModes)],
    acceptable_work_modes: [...new Set(input.acceptableModes)], preferred_districts: input.preferredDistricts,
    minimum_stipend_paise: input.minimumRupees === undefined ? null : input.minimumRupees * 100,
    target_stipend_paise: input.targetRupees === undefined ? null : input.targetRupees * 100,
    stipend_basis: input.stipendBasis, ppo_preference: input.ppo,
    preferred_duration_weeks: input.preferredWeeks ?? null, preferred_weekly_hours: input.preferredHours ?? null,
    maximum_weekly_hours: input.maximumHours ?? 168, required_academic_hours: input.academicHours ?? 0,
    non_negotiable_requirements: { ...extra, requiredDistricts: input.requiredDistricts },
  });
  return error;
}
