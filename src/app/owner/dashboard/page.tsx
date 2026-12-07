import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { OwnerShell } from "@/components/owner/OwnerShell";

export default async function OwnerDashboardPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  if (session.role !== "OWNER") {
    redirect("/pos");
  }

  return <OwnerShell initialUser={session} />;
}
