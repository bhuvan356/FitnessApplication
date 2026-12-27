import { getServerSession } from "@/lib/auth-guards";
import { getUserAccessState } from "@/lib/subscriptions";
import { AppNav } from "@/components/app-nav";

export async function AppHeader() {
  const session = await getServerSession();
  if (!session) {
    return <AppNav user={null} />;
  }

  const access = await getUserAccessState(session.user.id);

  return (
    <AppNav
      user={{
        name: session.user.name,
        email: session.user.email,
        isAdmin: access.isAdmin,
        isTrainer: access.isTrainer,
        hasMemberAccess: access.hasMemberAccess,
        effectiveRole: access.effectiveRole,
      }}
    />
  );
}
