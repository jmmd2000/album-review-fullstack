import { useState } from "react";
import { Navigate, useRouter } from "@tanstack/react-router";
import { useAuth } from "@/auth/useAuth";

import type { ReactNode } from "react";

interface AdminOnlyProps {
  /** Keeps the children on the page when the login ends, for a form that would lose what was typed. The form asks to log in again itself. */
  keepOpen?: boolean;
  children: ReactNode;
}

/** Shows its children only to admin. Visitors go to the login page, and nothing shows while the login is checked. */
export function AdminOnly({ keepOpen = false, children }: AdminOnlyProps) {
  const { isAdmin, isPending } = useAuth();
  const [wasAdmin, setWasAdmin] = useState(isAdmin);
  if (isAdmin && !wasAdmin) setWasAdmin(true);

  if (isPending) return null;
  if (!isAdmin && !(keepOpen && wasAdmin)) return <ToLogin />;
  return children;
}

/** Opens the login page in place of this one, with this page as the one to return to. */
function ToLogin() {
  const router = useRouter();
  // Read once, because the router's location becomes the login page before this one leaves
  const [returnTo] = useState(() => router.state.location.href);

  return <Navigate to="/login" search={{ returnTo }} replace />;
}
