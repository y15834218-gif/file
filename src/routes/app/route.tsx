import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppShell, PageSkeleton } from "@/components/app-shell";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

export const Route = createFileRoute("/app")({
  component: AppLayout,
});

function AppLayout() {
  const { user, isPending } = useCurrentUserState();
  if (!isPending && !user) return <RedirectToSignIn />;
  return (
    <AppShell>
      {isPending ? <PageSkeleton /> : <Outlet />}
    </AppShell>
  );
}
