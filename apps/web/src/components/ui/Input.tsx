import type { ComponentProps } from "react";
import field from "@/styles/field.module.css";
import styles from "./Input.module.css";

interface InputProps extends ComponentProps<"input"> {}

export function Input({ className, ...props }: InputProps) {
  const classes = [field.field, styles.input, className].filter(Boolean).join(" ");
  return <input className={classes} {...props} />;
}
