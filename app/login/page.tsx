import { signIn } from "@/app/actions";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { isDemoAvailable } from "@/lib/supabase/demo-config";
import { Brand, Icon } from "@/app/ui/presentation";
import Image from "next/image";
import illustration from "./construction-illustration.png";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const configured = Boolean(getSupabasePublicConfig());
  const demoAvailable = isDemoAvailable();
  return <main className="login-shell">
    <section className="login-card">
      <div className="login-branding">
        <Brand />
        <div className="login-intro">
          <strong>Construction measurement, from capture to approval</strong>
          <p className="muted">Dictate site measurements, verify quantities, and send them for review.</p>
        </div>
        <Image className="login-art" src={illustration} alt="" sizes="(max-width: 670px) 1px, 565px" />
      </div>
      <div className="login-form">
        <h1>Sign in to your workspace</h1>
        <p className="muted">Use your assigned MaapFlow account.</p>
        {!configured && <p className="notice" role="status">{demoAvailable ? "Explore Riverside Tower without an account." : "Sign-in is unavailable until Supabase is configured."}</p>}
        {error && <p className="error" role="alert">{error === "invalid" ? "Email or password is incorrect." : error === "setup" ? "Supabase setup is required." : "Enter your email and password."}</p>}
        <form action={signIn} className="stack">
          <label>Email<input name="email" type="email" autoComplete="email" placeholder="Enter your email" required /></label>
          <label>Password<input name="password" type="password" autoComplete="current-password" placeholder="Enter your password" required /></label>
          <button disabled={!configured}>Sign in</button>
        </form>
        {demoAvailable && <form action="/demo" className="demo-entry"><button className="button-secondary"><Icon name="key" />Try demo mode</button></form>}
        <p className="fine-print">Your project administrator assigns accounts and project roles.</p>
      </div>
    </section>
  </main>;
}
