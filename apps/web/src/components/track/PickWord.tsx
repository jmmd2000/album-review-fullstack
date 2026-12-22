import styles from "./PickWord.module.css";

interface PickWordProps {
  pick: "best" | "worst";
}

/** Marks an album's best or worst track with a small coloured word. */
export function PickWord({ pick }: PickWordProps) {
  return (
    <span className={styles.word} data-pick={pick}>
      {pick === "best" ? "Best" : "Worst"}
    </span>
  );
}
