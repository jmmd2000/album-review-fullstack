import { useRef } from "react";
import { XIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import styles from "./ColourSwatches.module.css";

import type { ExtractedColor } from "@shared/types";

const MAXIMUM_COLOURS = 5;

interface ColourSwatchesProps {
  colours: ExtractedColor[];
  onChange: (colours: ExtractedColor[]) => void;
}

/** The cover colours as swatches. Clicking a swatch opens the colour picker, and up to five can be kept. */
export function ColourSwatches({ colours, onChange }: ColourSwatchesProps) {
  const replace = (index: number, hex: string) => onChange(colours.map((colour, position) => (position === index ? { hex } : colour)));
  const swatchesRef = useRef<HTMLDivElement>(null);

  const remove = (index: number) => {
    // The next colour moves into this one's place and keeps the focus. The last colour has no next one, so the focus moves back one, or to the add button.
    const isLast = index === colours.length - 1;
    if (isLast) swatchesRef.current?.querySelectorAll<HTMLButtonElement>("button")[index === 0 ? 1 : index - 1]?.focus();
    onChange(colours.filter((_, position) => position !== index));
  };

  return (
    <div ref={swatchesRef} className={styles.swatches}>
      {colours.map((colour, index) => (
        <span key={index} className={styles.swatch}>
          <span className={styles.colour} style={{ backgroundColor: colour.hex }}>
            <input type="color" value={colour.hex} aria-label={`Colour ${index + 1}, ${colour.hex}`} onChange={event => replace(index, event.currentTarget.value)} />
          </span>
          <button type="button" className={styles.remove} aria-label={`Remove colour ${index + 1}`} onClick={() => remove(index)}>
            <XIcon weight="bold" aria-hidden="true" />
          </button>
        </span>
      ))}
      {colours.length < MAXIMUM_COLOURS && (
        <Button type="button" className={styles.add} onClick={() => onChange([...colours, { hex: "#808080" }])}>
          Add a colour
        </Button>
      )}
    </div>
  );
}
