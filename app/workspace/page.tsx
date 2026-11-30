import { redirect } from "next/navigation";
import { Brand } from "@/app/ui/presentation";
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
  return <main className="app-shell">
    <header className="topbar"><Brand /><div className="account"><span>{user.email}</span><form action={signOut}><button className="button-secondary">Sign out</button></form></div></header>
    <section className="workspace">
      <CaptureWorkspace account={user.id} engineer={roles.includes("engineer")} speechEnabled={createSpeechAdapter().enabled} llmEnabled={createLlmExtractionAdapter().enabled} />
    </section>
  </main>;
}
