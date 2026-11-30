import { redirect } from "next/navigation";
import Link from "next/link";
import { signOut } from "@/app/actions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSpeechAdapter } from "@/lib/providers/speech";
import { createLlmExtractionAdapter } from "@/lib/providers/llm";
import CaptureWorkspace from "./workspace-client";

export const dynamic = "force-dynamic";

export default async function WorkspacePage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/login?error=setup");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: memberships } = await supabase.from("project_memberships").select("role").eq("user_id", user.id);
  const roles = Array.from(new Set((memberships ?? []).map((m) => m.role)));
  return <main className="app-shell"><header className="topbar"><Link className="brand" href="/">maap<span>flow</span></Link><div className="account"><span>{user.email}</span><form action={signOut}><button className="button-secondary">Sign out</button></form></div></header>
    <section className="workspace"><div className="welcome"><div><p className="eyebrow">MAAPFLOW WORKSPACE</p><h1>Capture a measurement</h1><p className="muted">Choose the work context, then dictate or type what you measured.</p></div><div className="role-badge">{roles.length ? roles.join(" · ") : "No project role assigned"}</div></div>
      <CaptureWorkspace account={user.id} engineer={roles.includes("engineer")} speechEnabled={createSpeechAdapter().enabled} llmEnabled={createLlmExtractionAdapter().enabled} />
    </section></main>;
}
