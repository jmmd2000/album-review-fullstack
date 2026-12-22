import { useId } from "react";
import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/auth/useAuth";
import { ApiError } from "@/lib/client";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import styles from "./LoginForm.module.css";

import type { FormEvent } from "react";

interface LoginFormProps {
  autoFocus?: boolean;
}

/** The admin's password field and its Log in button. */
export function LoginForm({ autoFocus }: LoginFormProps) {
  const { login } = useAuth();
  const passwordID = useId();
  const { mutate, isPending, isError, error } = useMutation({
    mutationFn: (password: string) => login(password),
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const password = new FormData(form).get("password");
    if (typeof password !== "string" || password === "") return;
    mutate(password, { onSuccess: () => form.reset() });
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <label className={styles.label} htmlFor={passwordID}>
        Password
      </label>
      <Input id={passwordID} name="password" type="password" autoComplete="current-password" autoFocus={autoFocus} />
      <Button type="submit" variant="primary" disabled={isPending}>
        Log in
      </Button>
      {isError && (
        <p className={styles.error} role="alert">
          {error instanceof ApiError ? error.message : "Login failed"}
        </p>
      )}
    </form>
  );
}
