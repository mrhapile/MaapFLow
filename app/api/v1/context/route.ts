import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { data: memberships, error } = await supabase.from("project_memberships").select("role, projects(id,name)").eq("user_id", user.id);
  if (error) return NextResponse.json({ error: "Unable to load assigned project context." }, { status: 500 });
  const projects = (memberships ?? []).flatMap((membership) => {
    const project = Array.isArray(membership.projects) ? membership.projects[0] : membership.projects;
    return project ? [{ id: project.id, name: project.name, role: membership.role }] : [];
  });
  if (projects.length === 0) return NextResponse.json({ projects: [] });
  const projectIds = projects.map((p) => p.id);
  const [locationsResult, itemsResult, linksResult] = await Promise.all([
    supabase.from("locations").select("id,project_id,name").in("project_id", projectIds),
    supabase.from("boq_items").select("id,project_id,code,name").in("project_id", projectIds),
    supabase.from("location_boq_items").select("project_id,location_id,boq_item_id").in("project_id", projectIds)
  ]);
  if (locationsResult.error || itemsResult.error || linksResult.error) return NextResponse.json({ error: "Unable to load assigned project context." }, { status: 500 });
  return NextResponse.json({ projects: projects.map((project) => ({
    ...project,
    locations: (locationsResult.data ?? []).filter((location) => location.project_id === project.id).map((location) => ({
      ...location,
      boqItems: (linksResult.data ?? []).filter((link) => link.location_id === location.id).map((link) => itemsResult.data?.find((item) => item.id === link.boq_item_id)).filter(Boolean)
    }))
  })), roles: memberships?.map((m) => m.role) ?? [] });
}
