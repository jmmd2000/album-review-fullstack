import { describe, expect, it } from "vitest";
import { areCrowded, findTappedPoint } from "@/lib/tappedPoint";

describe("findTappedPoint", () => {
  const points = [
    { x: 100, y: 100 },
    { x: 111, y: 100 },
  ];

  it("picks the closest of two points that are both within reach", () => {
    expect(findTappedPoint(points, { x: 104, y: 100 })).toBe(0);
    expect(findTappedPoint(points, { x: 107, y: 100 })).toBe(1);
  });

  it("picks nothing more than 22px away", () => {
    expect(findTappedPoint(points, { x: 78, y: 100 })).toBe(0);
    expect(findTappedPoint(points, { x: 77, y: 100 })).toBeNull();
  });
});

describe("areCrowded", () => {
  it("is true once two neighbours are less than 44px apart", () => {
    expect(
      areCrowded([
        { x: 0, y: 0 },
        { x: 44, y: 0 },
      ])
    ).toBe(false);
    expect(
      areCrowded([
        { x: 0, y: 0 },
        { x: 43, y: 0 },
      ])
    ).toBe(true);
    expect(areCrowded([{ x: 0, y: 0 }])).toBe(false);
  });
});
