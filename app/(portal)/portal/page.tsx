import { redirect } from "next/navigation";
import { getSession, roleHome } from "@/lib/auth";

export default async function PortalIndexPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal");
  redirect(roleHome(session.role));
}
