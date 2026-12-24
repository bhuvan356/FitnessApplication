import { getServerSession, isAdminRole } from "@/lib/auth-guards";
import { AppNav } from "@/components/app-nav";

export async function AppHeader() {
  const session = await getServerSession();
  const user = session
    ? {
        name: session.user.name,
        email: session.user.email,
        isAdmin: isAdminRole(session.user.role),
      }
    : null;

  return <AppNav user={user} />;
}
