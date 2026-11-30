import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { data, error } = await supabase.from("captures").select("id, created_at, source, boq_items(name), locations(name)")
    .eq("user_id", user.id).eq("status", "draft").order("created_at", { ascending: false }).limit(30);
  return error ? NextResponse.json({ error: "Unable to load drafts." }, { status: 500 }) : NextResponse.json({ drafts: data });
}
