import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { indiaToday } from "../src/features/matching/constraints.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const project = "amocaeukstntldqamvrd";
assert(url === `https://${project}.supabase.co` && process.argv.includes("--hosted-demo"),
  "Run only against the linked InternUP project with --hosted-demo");
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, options);
const read = (result, label) => {
  if (result.error) throw new Error(`${label} failed (${result.error.code ?? result.error.status ?? "unknown"})`);
  return result.data;
};

const { users } = read(await service.auth.admin.listUsers({ perPage: 1000 }), "List synthetic fixture reservations");
const fixture = (predicate) => {
  const user = users.find((row) => row.email_confirmed_at && row.email?.endsWith("@kasauti.test") && predicate(row.app_metadata));
  assert(user, "A protected synthetic account fixture is required");
  return user;
};
const studentFixtures = ["accounts", "limited-hours"].map((key) => fixture((meta) => meta.matching_seed === "kasauti-phase-5" && meta.fixture_key === key));
const owner = fixture((meta) => meta.demo_seed === "kasauti-phase-4-3" && meta.demo_key === "owner-2");
const otherOwner = fixture((meta) => meta.demo_seed === "kasauti-phase-4-3" && meta.demo_key === "owner-1");

async function session(user) {
  const client = createClient(url, publicKey, options);
  const { properties } = read(await service.auth.admin.generateLink({ type: "magiclink", email: user.email }), "Create synthetic sign-in token");
  read(await client.auth.verifyOtp({ type: "magiclink", token_hash: properties.hashed_token }), "Verify synthetic sign-in token");
  return client;
}

const [employer, outsider, ...students] = await Promise.all([owner, otherOwner, ...studentFixtures].map(session));
const membership = read(await service.from("employer_memberships").select("employer_profile_id").eq("user_id", owner.id)
  .eq("is_active", true).eq("membership_role", "owner").single(), "Look up synthetic organization");
const fixtureIds = studentFixtures.map(({ id }) => id);
const [accepted, commitments] = await Promise.all([
  service.from("internship_offers").select("offered_end_date_exclusive").eq("status", "accepted").in("student_profile_id", fixtureIds),
  service.from("internship_commitments").select("ends_on_exclusive").in("status", ["active", "disputed"]).in("student_profile_id", fixtureIds),
]);
const defaultJoining = new Date(Date.parse(`${indiaToday()}T00:00:00Z`) + 21 * 86_400_000).toISOString().slice(0, 10);
const joining = [defaultJoining, ...read(accepted, "Read synthetic placements").map((item) => item.offered_end_date_exclusive),
  ...read(commitments, "Read synthetic commitments").map((item) => item.ends_on_exclusive)].sort().at(-1);
const created = [];
const token = randomUUID().slice(0, 8);

function candidateCode(opening, student) {
  return createHash("sha256").update(`${opening.id}:${student.id}`).digest("hex");
}

async function publish(label, positions) {
  const id = randomUUID();
  const title = `Synthetic Phase 7 ${label} ${token}`;
  const marker = { demoSeed: "kasauti-phase-7-verification" };
  read(await service.from("internships").insert({ id, employer_profile_id: membership.employer_profile_id, available_positions: positions }), "Reserve synthetic opening");
  created.push(id);
  read(await employer.rpc("save_internship_draft", { p_internship_id: id, p_available_positions: positions, p_shortlist_quota: 10, p_content: marker }), "Save synthetic draft");
  const version = read(await employer.rpc("publish_internship_draft", { p_internship_id: id, p_terms: {
    title, description: "A fictional internship with a monthly stipend paid on the last working day of each month. No student fees.",
    learning_objectives: ["Practice interpreting sample reports"], responsibilities: ["Review fictional spreadsheet reports"],
    work_mode: "remote", eligible_academic_years: [2, 3, 4, 5, 6, 7, 8], available_positions: positions,
    joining_date: joining, duration_weeks: 4, hours_per_week: 20, earliest_start_date: joining, latest_start_date: joining,
    min_duration_weeks: 4, preferred_duration_weeks: 4, max_duration_weeks: 4,
    min_weekly_hours: 20, preferred_weekly_hours: 20, max_weekly_hours: 20, min_total_hours: 80, max_total_hours: 80,
    paid_status: "paid", guaranteed_stipend_paise: 1000000, stipend_basis: "month", stipend_frequency: "monthly",
    ppo: "not_available", required_skill_ids: [], trainable_skill_ids: [], skill_category_ids: [], additional_terms: marker,
  } }), "Publish synthetic opening through normal workflow");
  return { id, version, title, positions };
}

async function manage(opening, fixture, operation) {
  return read(await service.rpc("manage_private_shortlist", { p_employer: owner.id, p_internship: opening.id,
    p_terms_version: opening.version, p_candidate: candidateCode(opening, fixture), p_operation: operation }), `Synthetic ${operation}`);
}

async function inbox(client, opening) {
  return read(await client.rpc("student_recruitment_inbox"), "Read student inbox").find((item) => item.title === opening.title);
}

async function stats(opening) {
  return read(await employer.rpc("employer_recruitment_stats"), "Read employer seats").find((item) => item.internship_id === opening.id);
}

async function entry(client, opening, fixture) {
  return read(await client.rpc("employer_recruitment_entries"), "Read employer shortlist")
    .find((item) => item.internship_id === opening.id && item.candidate_code === candidateCode(opening, fixture));
}

async function decide(client, invitation, decision) {
  return read(await client.rpc("confirm_recruitment_invitation", { p_invitation: invitation.id, p_decision: decision }), "Answer invitation");
}

async function consent(client, invitation, share) {
  return read(await client.rpc("set_recruitment_contact_consent", { p_invitation: invitation.id, p_share: share }), "Set contact consent");
}

try {
  const seat = await publish("single-seat check", 1);
  const overlap = await publish("overlap check", 2);
  await manage(seat, studentFixtures[0], "shortlist");
  assert.equal(await inbox(students[0], seat), undefined, "Private shortlist must not enter the student inbox");
  assert.equal((await entry(employer, seat, studentFixtures[0])).contact_email, null);
  await manage(seat, studentFixtures[1], "shortlist");
  await manage(seat, studentFixtures[0], "invite");
  await manage(seat, studentFixtures[0], "invite");
  await manage(seat, studentFixtures[1], "invite");
  assert.equal((await stats(seat)).sent_count, 2);
  assert.equal((await stats(seat)).remaining_positions, 1, "Pending invitations must not reserve seats");
  const invitations = await Promise.all(students.map((client) => inbox(client, seat)));
  assert(invitations.every((item) => item.can_accept && item.state === "pending"));
  assert.equal(await consent(students[0], invitations[0], true), false, "Pending invitations cannot authorize contact access");
  assert.equal(await decide(students[1], invitations[0], "accepted"), "unavailable", "Only the invited student can respond");

  const concurrent = await Promise.all(students.map((client, index) => decide(client, invitations[index], "accepted")));
  assert.deepEqual([...concurrent].sort(), ["accepted", "position_filled"]);
  const winnerIndex = concurrent.indexOf("accepted");
  const winner = students[winnerIndex];
  const loser = students[1 - winnerIndex];
  const confirmed = await inbox(winner, seat);
  assert(confirmed.confirmed && confirmed.offer_id && !confirmed.consented && !confirmed.employer_email);
  assert.equal(await decide(winner, confirmed, "accepted"), "accepted", "Acceptance retries are idempotent");
  assert.equal((await stats(seat)).accepted_count, 1);
  assert.equal((await stats(seat)).remaining_positions, 0);
  assert.equal((await inbox(loser, seat)).state, "position_filled");
  assert(!(read(await loser.rpc("fixed_match_openings"), "Read student opportunities")).some(({ id }) => id === seat.id));
  assert.equal(read(await service.from("internship_commitments").select("id").eq("internship_id", seat.id), "Read confirmed commitment").length, 1);

  assert.equal((await entry(employer, seat, studentFixtures[winnerIndex])).contact_email, null);
  assert.equal(await consent(loser, confirmed, true), false);
  assert.equal(await consent(winner, confirmed, true), true);
  assert.equal((await inbox(winner, seat)).employer_email, owner.email);
  assert((await entry(employer, seat, studentFixtures[winnerIndex])).contact_email);
  assert.equal(await entry(outsider, seat, studentFixtures[winnerIndex]), undefined);
  assert.deepEqual(read(await employer.from("internship_offers").select("student_profile_id").eq("id", confirmed.offer_id), "Check raw offer privacy"), []);
  assert.equal(await consent(winner, confirmed, false), true);
  assert.equal((await entry(employer, seat, studentFixtures[winnerIndex])).contact_email, null);

  for (const fixture of studentFixtures) {
    await manage(overlap, fixture, "shortlist");
    await manage(overlap, fixture, "invite");
  }
  const conflicting = await inbox(winner, overlap);
  assert.equal(await decide(winner, conflicting, "accepted"), "conflict");
  assert.equal((await stats(overlap)).remaining_positions, overlap.positions);
  assert.equal(await decide(winner, conflicting, "declined"), "declined");
  assert.equal((await stats(overlap)).declined_count, 1);
  const withdrawal = { p_internship: overlap.id, p_candidate: candidateCode(overlap, studentFixtures[1 - winnerIndex]) };
  assert.equal(read(await outsider.rpc("withdraw_recruitment_invitation", withdrawal), "Check outsider withdrawal"), "unavailable");
  assert.equal(read(await employer.rpc("withdraw_recruitment_invitation", withdrawal), "Withdraw pending invitation"), "withdrawn");
  assert.equal((await inbox(loser, overlap)).state, "withdrawn");
  assert.equal(await decide(loser, await inbox(loser, overlap), "accepted"), "unavailable");
  console.log(JSON.stringify({ singleSeatOpening: seat.id, overlapOpening: overlap.id, concurrent, winner: winnerIndex,
    checks: "Idempotent acceptance, overlaps, private contact consent and revocation, decline, withdrawal, and shortlist visibility" }));
} finally {
  for (const id of created) {
    const { data: opening } = await service.from("internships").select("status").eq("id", id).single();
    if (opening?.status === "published") read(await employer.rpc("employer_change_internship_status", { p_internship_id: id, p_status: "closed" }), "Close synthetic verification opening");
  }
}
