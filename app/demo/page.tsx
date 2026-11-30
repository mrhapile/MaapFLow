import { notFound } from "next/navigation";
import { isDemoAvailable } from "@/lib/supabase/demo-config";
import DemoWorkspace from "./workspace";

export const dynamic = "force-dynamic";

export default function DemoPage() {
  if (!isDemoAvailable()) notFound();
  return <DemoWorkspace />;
}
