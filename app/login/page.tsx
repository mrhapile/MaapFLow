import Link from "next/link";
import { signIn } from "@/app/actions";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{error?:string}> }) {
  const { error } = await searchParams;
  const configured = Boolean(getSupabasePublicConfig());
  return <main className="login-shell"><section className="login-card">
    <Link className="brand" href="/">maap<span>flow</span></Link><p className="eyebrow">FIELD MEASUREMENTS, CLEARLY RECORDED</p>
    <h1>Sign in to your workspace</h1><p className="muted">Use your assigned MaapFlow account.</p>
    {!configured && <div className="notice" role="status">Supabase is not configured yet. Add the public project URL and anon key to your local environment to enable sign-in.</div>}
    {error && <div className="error" role="alert">{error === "invalid" ? "Email or password is incorrect." : error === "setup" ? "Supabase setup is required." : "Enter your email and password."}</div>}
    <form action={signIn} className="stack"><label>Email<input name="email" type="email" autoComplete="email" required /></label><label>Password<input name="password" type="password" autoComplete="current-password" required /></label><button disabled={!configured}>Sign in</button></form>
    <p className="fine-print">Accounts and project roles are provisioned by your project administrator.</p>
  </section></main>;
}
