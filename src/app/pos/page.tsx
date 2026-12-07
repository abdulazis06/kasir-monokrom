import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { PosWorkspace } from "@/components/pos/PosWorkspace";

export default async function PosPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  return <PosWorkspace initialUser={session} />;
}
