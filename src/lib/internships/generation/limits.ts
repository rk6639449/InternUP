import "server-only";

function limit(name: string, fallback: number, min: number, max: number) {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
}

export function internshipGenerationLimits() {
  const minChars = limit("INTERNSHIP_AI_MIN_CHARS", 10, 1, 100);
  return {
    minChars,
    maxChars: limit("INTERNSHIP_AI_MAX_CHARS", 3_000, minChars, 6_000),
    recordingSeconds: limit("INTERNSHIP_AI_RECORDING_SECONDS", 120, 10, 120),
    perMinute: limit("INTERNSHIP_AI_PER_MINUTE", 5, 1, 5),
    perDay: limit("INTERNSHIP_AI_PER_DAY", 50, 1, 50),
    timeoutMs: limit("INTERNSHIP_AI_TIMEOUT_MS", 30_000, 3_000, 30_000),
    retries: limit("INTERNSHIP_AI_RETRIES", 1, 0, 1),
  };
}
