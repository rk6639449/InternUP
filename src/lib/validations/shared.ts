import { z } from "zod";

export const dateOnlySchema = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}, "Expected a real calendar date in YYYY-MM-DD format");

export const safePaiseSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
export const boundedHoursSchema = z.number().int().min(1).max(168);

export function addDateRangeIssue(
  startsOn: string,
  endsOnExclusive: string,
  context: z.RefinementCtx,
  path: string[] = ["endsOnExclusive"],
) {
  if (startsOn >= endsOnExclusive) {
    context.addIssue({ code: "custom", path, message: "End date must be after the start date" });
  }
}

export function addUniqueValuesIssue<T>(values: T[], context: z.RefinementCtx, path: string[]) {
  if (new Set(values).size !== values.length) {
    context.addIssue({ code: "custom", path, message: "Values must be unique" });
  }
}
