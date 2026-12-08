import { Outlet, createRootRoute, useRouterState } from "@tanstack/react-router";
import { Toaster } from "@/components/ui/sonner";
import { AppShell, isProPath } from "@/app-shell";

export const Route = createRootRoute({ component: Root });

function Root() {
  const pro = useRouterState({ select: (s) => isProPath(s.location.pathname) });
  return (
    <>
      {pro ? (
        <AppShell>
          <Outlet />
        </AppShell>
      ) : (
        <Outlet />
      )}
      <Toaster />
    </>
  );
}
