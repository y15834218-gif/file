import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/components/dashboard";

export const Route = createFileRoute("/app/")({
  head: () => ({ meta: [{ title: "Dashboard · TaskFlow" }] }),
  component: Dashboard,
});
