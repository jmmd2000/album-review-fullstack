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
  /** Runs after a login, before the form leaves the page */
  onLogin?: () => void;
}

/** The admin's password field and its Log in button. */
export function LoginForm({ autoFocus, onLogin }: LoginFormProps) {
  const { login } = useAuth();
  const passwordID = useId();
  const errorID = useId();
  const { mutate, isPending, isError, error } = useMutation({
    mutationFn: (password: string) => login(password),
    onSuccess: onLogin,
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const password = new FormData(form).get("password");
    if (typeof password !== "string" || password === "") return;
    mutate(password, {
      onSuccess: () => form.reset(),
      // The Log in button loses the focus while it is disabled
      onError: () => form.querySelector("input")?.focus(),
    });
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <label className={styles.label} htmlFor={passwordID}>
        Password
      </label>
      <Input
        id={passwordID}
        className={styles.control}
        name="password"
        type="password"
        autoComplete="current-password"
        autoFocus={autoFocus}
        aria-invalid={isError || undefined}
        aria-describedby={isError ? errorID : undefined}
      />
      <Button type="submit" variant="primary" className={styles.control} disabled={isPending}>
        Log in
      </Button>
      {isError && (
        <p id={errorID} className={styles.error} role="alert">
          {error instanceof ApiError ? error.message : "Login failed"}
        </p>
      )}
    </form>
  );
}
