/** The tap area a point on a chart needs on a touch screen, in pixels */
const TAP_SIZE = 44;

interface Point {
  x: number;
  y: number;
}

const distanceBetween = (first: Point, second: Point) => Math.hypot(first.x - second.x, first.y - second.y);

/** Whether any two points next to each other are too close to each have a tap area of their own. */
export function areCrowded(points: Point[]): boolean {
  return points.some((point, index) => index > 0 && distanceBetween(point, points[index - 1]) < TAP_SIZE);
}

/** The position of the point closest to a tap, or null when none is within reach. */
export function findTappedPoint(points: Point[], tap: Point): number | null {
  let closest: number | null = null;
  let closestDistance = TAP_SIZE / 2;
  points.forEach((point, index) => {
    const distance = distanceBetween(point, tap);
    if (distance > closestDistance) return;
    closest = index;
    closestDistance = distance;
  });
  return closest;
}
