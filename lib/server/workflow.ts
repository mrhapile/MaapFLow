import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";

export const uuid = z.string().uuid();

export function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function workflowSession() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { failure: fail("Supabase is not configured.", 503) };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { failure: fail("Authentication required.", 401) };
  return { supabase, user };
}

type Session = Extract<Awaited<ReturnType<typeof workflowSession>>, { user: unknown }>;

export async function projectRole({ supabase, user }: Session, projectId: string) {
  const { data } = await supabase.from("project_memberships").select("role").eq("project_id", projectId).eq("user_id", user.id).maybeSingle();
  return data?.role;
}

export async function change({ supabase }: Session, operation: string, args: Json) {
  const { data, error } = await supabase.rpc("change_workflow", { operation, args });
  if (!error) return NextResponse.json(data);
  if (/^PT(401|403|409|422|429)$/.test(error.code)) return fail(error.message, Number(error.code.slice(2)));
  if (error.code === "PGRST202") return fail("The review and export migration has not been applied.", 503);
  return fail("Could not complete this operation. Try again.", 500);
}
