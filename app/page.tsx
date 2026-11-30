import { redirect } from "next/navigation";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import LoginPage from "./login/page";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (getSupabasePublicConfig()) redirect("/workspace");
  return <LoginPage searchParams={searchParams} />;
}
