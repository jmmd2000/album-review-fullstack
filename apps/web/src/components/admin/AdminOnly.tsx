import { useState } from "react";
import { useAuth } from "@/auth/useAuth";
import { PageState } from "@/components/ui/PageState";

import type { ReactNode } from "react";

interface AdminOnlyProps {
  /** Keeps the children on the page when the login ends, for a form that would lose what was typed. The form asks to log in again itself. */
  keepOpen?: boolean;
  children: ReactNode;
}

/** Shows its children only to admin. Visitors get a note to log in, and nothing shows while the login is checked. */
export function AdminOnly({ keepOpen = false, children }: AdminOnlyProps) {
  const { isAdmin, isPending } = useAuth();
  const [wasAdmin, setWasAdmin] = useState(isAdmin);
  if (isAdmin && !wasAdmin) setWasAdmin(true);

  if (isPending) return null;
  if (!isAdmin && !(keepOpen && wasAdmin)) return <PageState isWholePage role="status" title="Log in to see this page" detail="Use the lock at the top of the page." />;
  return children;
}
