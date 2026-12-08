export const instant = false;
import { forgotPasswordAction } from "@/app/actions"; export default async function Page({searchParams}:{searchParams:Promise<{sent?:string}>}){const q=await searchParams;return <main className="mx-auto max-w-lg px-6 py-16"><h1 className="text-3xl font-semibold">Reset password</h1><p className="mt-3">If an account matches, we’ll send recovery instructions.</p>{q.sent&&<p className="mt-3">Check your inbox if the account exists.</p>}<form action={forgotPasswordAction} className="mt-6 space-y-4"><label className="block">Email<input name="email" type="email" required className="mt-1 w-full rounded border p-3"/></label><button className="rounded bg-emerald-800 p-3 text-white">Send recovery email</button></form></main>}


