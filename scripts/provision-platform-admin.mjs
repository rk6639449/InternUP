import { createClient } from "@supabase/supabase-js";

function argument(name) {
  const prefix = `--${name}=`;
  return process.argv.slice(2).find((value) => value.startsWith(prefix))?.slice(prefix.length) ?? null;
}

const email = argument("email")?.trim().toLowerCase() ?? null;
const userId = argument("user-id")?.trim() ?? null;
const confirmed = process.argv.includes("--confirm-platform-admin-provision");

if (!confirmed || Boolean(email) === Boolean(userId)) {
  process.stderr.write("Provide exactly one target (--email=... or --user-id=...) and the explicit --confirm-platform-admin-provision flag.\n");
  process.exit(2);
}

const projectUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!projectUrl || !serviceRoleKey) {
  process.stderr.write("Set SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY in .env.local.\n");
  process.exit(2);
}

const supabase = createClient(projectUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

let target = null;
if (userId) {
  const { data, error } = await supabase.auth.admin.getUserById(userId);
  if (error) {
    process.stderr.write(`Could not find the Auth user (${error.status ?? "request failed"}).\n`);
    process.exit(1);
  }
  target = data.user;
} else {
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) {
      process.stderr.write(`Could not search Auth users (${error.status ?? "request failed"}).\n`);
      process.exit(1);
    }
    target = data.users.find((user) => user.email?.toLowerCase() === email) ?? null;
    if (target || data.users.length < 1000) break;
  }
}

if (!target) {
  process.stderr.write("No matching Supabase Auth user was found. Create that account first, then rerun this command.\n");
  process.exit(1);
}

const { data: profile, error } = await supabase
  .from("profiles")
  .update({ role: "platform_admin" })
  .eq("id", target.id)
  .select("id")
  .maybeSingle();

if (error || !profile) {
  process.stderr.write(`Could not assign the admin role (${error?.code ?? "profile not found"}). Confirm Phase 1 migrations are applied.\n`);
  process.exit(1);
}

process.stdout.write(`Platform admin provisioned for Auth user ${target.id}.\n`);
