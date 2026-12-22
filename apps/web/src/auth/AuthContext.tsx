import { useCallback, useEffect, type ReactNode } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AuthContext } from "@/auth/context";
import { rememberAdmin } from "@/lib/adminBrowser";
import { ignoreThisBrowser } from "@/lib/analytics";
import { forgetListening } from "@/lib/forgetListening";
import { ApiError, client, handle, handleVoid } from "@/lib/client";
import { queryKeys } from "@/lib/queryKeys";

// Export the Provider component
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { data, isPending } = useQuery({
    queryKey: queryKeys.auth.status,
    queryFn: () => handle(client.api.auth.status.$get()),
    retry: false,
  });

  const loginMutation = useMutation<void, Error, string>({
    mutationFn: password => handleVoid(client.api.auth.login.$post({ json: { password } })),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.auth.status });
    },
  });

  const logoutMutation = useMutation<void, Error, void>({
    mutationFn: () => handleVoid(client.api.auth.logout.$post()),
    onSuccess: async () => {
      // A status request still on its way could answer from before the logout
      await queryClient.cancelQueries({ queryKey: queryKeys.auth.status });
      queryClient.setQueryData(queryKeys.auth.status, { isAdmin: false });
    },
  });

  const isAdmin = data?.isAdmin ?? false;

  // An unknown status, such as while it loads, changes nothing
  useEffect(() => {
    if (data) rememberAdmin(data.isAdmin);
  }, [data]);

  // The setting stays after a logout, so the admin's own visits never count as visitors
  useEffect(() => {
    if (isAdmin) ignoreThisBrowser();
  }, [isAdmin]);

  // The cleanup runs when the login ends, whether by a logout here, a logout in another tab or an expired login
  useEffect(() => {
    if (!isAdmin) return;
    return () => forgetListening(queryClient);
  }, [isAdmin, queryClient]);

  const login = (password: string) => loginMutation.mutateAsync(password);
  const logout = () => logoutMutation.mutateAsync();
  const checkLogin = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 401) void queryClient.invalidateQueries({ queryKey: queryKeys.auth.status });
    },
    [queryClient]
  );

  return <AuthContext.Provider value={{ isAdmin, isPending, login, logout, checkLogin }}>{children}</AuthContext.Provider>;
}
