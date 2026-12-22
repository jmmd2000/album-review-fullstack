import { CheckIcon } from "@phosphor-icons/react";
import styles from "./Checkbox.module.css";

interface CheckboxProps {
  label: string;
  /** What the checkbox is about, such as an artist's name. Screen readers hear it after the label. */
  about?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** A labelled checkbox drawn as the same tick box the genre dropdown uses. */
export function Checkbox({ label, about, checked, onChange }: CheckboxProps) {
  return (
    <label className={styles.checkbox}>
      <input type="checkbox" className={styles.input} aria-label={about && `${label}, ${about}`} checked={checked} onChange={event => onChange(event.currentTarget.checked)} />
      <span className={styles.box} aria-hidden="true">
        <CheckIcon weight="bold" />
      </span>
      {label}
    </label>
  );
}
