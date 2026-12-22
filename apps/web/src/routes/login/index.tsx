import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { useAuth } from "@/auth/useAuth";
import { safeReturnPath } from "@/lib/returnPath";
import { LoginForm } from "@/components/admin/LoginForm";
import { PageHeader } from "@/components/ui/PageHeader";
import styles from "./index.module.css";

const loginSearchSchema = z.object({
  /** The page to open after the login */
  returnTo: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/login/")({
  // Search engines read the head from the server's page
  ssr: true,
  validateSearch: loginSearchSchema,
  component: RouteComponent,
  head: () => ({
    meta: [{ title: "Log in" }, { name: "robots", content: "noindex" }],
  }),
});

function RouteComponent() {
  const { returnTo } = Route.useSearch();
  const { isAdmin, isPending } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAdmin) void navigate({ href: safeReturnPath(returnTo), replace: true });
  }, [isAdmin, returnTo, navigate]);

  if (isPending || isAdmin) return null;

  return (
    <>
      <PageHeader title="Log in" />
      <div className={styles.body}>
        <LoginForm autoFocus />
      </div>
    </>
  );
}
