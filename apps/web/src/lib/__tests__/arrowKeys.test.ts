import { describe, expect, it } from "vitest";
import { positionAfterKey } from "@/lib/arrowKeys";

describe("positionAfterKey", () => {
  const clock = { count: 168, columns: 24 };
  const bars = { count: 10, columns: 10 };

  it.each([
    ["ArrowRight", 24, 25],
    ["ArrowLeft", 25, 24],
    ["ArrowDown", 5, 29],
    ["ArrowUp", 29, 5],
    ["Home", 30, 24],
    ["End", 30, 47],
  ])("%s moves from cell %i to cell %i", (key, from, to) => {
    expect(positionAfterKey(key, from, clock)).toBe(to);
  });

  it.each([
    ["ArrowLeft", 24],
    ["ArrowRight", 23],
    ["ArrowUp", 3],
    ["ArrowDown", 167],
  ])("%s stays on cell %i at the edge", (key, position) => {
    expect(positionAfterKey(key, position, clock)).toBe(position);
  });

  it("leaves the up and down arrows to the page when there is one row", () => {
    expect(positionAfterKey("ArrowUp", 3, bars)).toBeNull();
    expect(positionAfterKey("ArrowDown", 3, bars)).toBeNull();
    expect(positionAfterKey("End", 3, bars)).toBe(9);
  });

  it("ignores other keys", () => {
    expect(positionAfterKey("Tab", 3, clock)).toBeNull();
  });
});
