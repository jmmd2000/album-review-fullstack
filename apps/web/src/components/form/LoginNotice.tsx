import { focusPageHeading } from "@/lib/pageFocus";
import { LoginForm } from "@/components/admin/LoginForm";
import styles from "./LoginNotice.module.css";

/** The bar over a review form whose login has ended. Logging in from it leaves the form as it is. */
export function LoginNotice() {
  return (
    <div className={styles.notice}>
      <p className={styles.text} role="alert">
        Log in to save this review.
      </p>
      <LoginForm onLogin={focusPageHeading} />
    </div>
  );
}
