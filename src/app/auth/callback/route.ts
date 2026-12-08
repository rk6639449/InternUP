import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const next = url.searchParams.get("next") ?? "/";
  const safe = next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : "/";
  const supabase = await createClient();
  const code = url.searchParams.get("code");
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (safe === "/employer/onboarding") {
        const { error: bootstrapError } = await supabase.rpc("register_employer_user");
        if (bootstrapError) {
          console.error("Employer signup bootstrap failed", { code: bootstrapError.code, message: bootstrapError.message });
          return NextResponse.redirect(new URL("/restricted?error=setup", url.origin));
        }
      }
      return NextResponse.redirect(new URL(safe, url.origin));
    }
    console.error("Supabase auth callback exchange failed", { code: error.code, status: error.status });
  }
  return NextResponse.redirect(new URL("/login?error=callback", url.origin));
}
