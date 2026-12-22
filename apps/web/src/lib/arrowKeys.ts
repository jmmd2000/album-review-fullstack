interface CellGrid {
  /** How many cells there are, counted along each row in turn */
  count: number;
  /** How many cells are in a row */
  columns: number;
}

/**
 * The cell a key moves to. The arrow keys move one cell and stop at the edges, and Home and End go to the ends of the row.
 *
 * @returns The new cell's position, or null when the key doesn't move between these cells.
 */
export function positionAfterKey(key: string, position: number, { count, columns }: CellGrid): number | null {
  const rowStart = position - (position % columns);
  const rowEnd = Math.min(rowStart + columns, count) - 1;

  switch (key) {
    case "ArrowLeft":
      return Math.max(position - 1, rowStart);
    case "ArrowRight":
      return Math.min(position + 1, rowEnd);
    case "Home":
      return rowStart;
    case "End":
      return rowEnd;
  }

  if (count <= columns) return null;
  if (key === "ArrowUp") return position - columns >= 0 ? position - columns : position;
  if (key === "ArrowDown") return position + columns < count ? position + columns : position;
  return null;
}
