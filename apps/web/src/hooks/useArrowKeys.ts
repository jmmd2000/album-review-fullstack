import { useState } from "react";
import { positionAfterKey } from "@/lib/arrowKeys";

import type { KeyboardEvent } from "react";

const CELL_SELECTOR = '[role="gridcell"]';

/**
 * Makes a chart one Tab stop. The arrow keys move between its cells, and Tab comes back to the last one used.
 *
 * @param count How many cells the chart has.
 * @param columns How many cells are in a row. A row of bars has only one row.
 * @returns `onKeyDown` for the element around the cells, `tabIndexOf` for each cell's tabIndex, and `setCurrent` to call when a cell gets the focus.
 */
export function useArrowKeys(count: number, columns: number) {
  const [current, setCurrent] = useState(0);
  const tabStop = Math.min(current, count - 1);

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    // With these held, the arrow keys are the browser's own shortcuts
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const next = positionAfterKey(event.key, tabStop, { count, columns });
    if (next === null) return;
    event.preventDefault();
    event.currentTarget.querySelectorAll<HTMLElement>(CELL_SELECTOR)[next]?.focus();
  };

  const tabIndexOf = (position: number) => (position === tabStop ? 0 : -1);

  return { onKeyDown, tabIndexOf, setCurrent };
}
