export const instant = false;
import { updatePasswordAction } from "@/app/actions"; export default async function Page({searchParams}:{searchParams:Promise<{error?:string}>}){const q=await searchParams;return <main className="mx-auto max-w-lg px-6 py-16"><h1 className="text-3xl font-semibold">Choose a new password</h1>{q.error&&<p role="alert">The recovery session expired or password was invalid.</p>}<form action={updatePasswordAction} className="mt-6 space-y-4"><label className="block">New password<input name="password" type="password" minLength={12} required className="mt-1 w-full rounded border p-3"/></label><button className="rounded bg-emerald-800 p-3 text-white">Update password</button></form></main>}


