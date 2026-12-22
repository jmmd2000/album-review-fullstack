import { useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";

/**
 * Measures an element and follows its height as it changes.
 * It is read before the browser paints, so styles that depend on it are right the first time a new page shows.
 *
 * @returns The ref to put on the element, and its height in pixels. The height is null on the server and until the page is connected.
 */
export function useElementHeight<Element extends HTMLElement>(): [RefObject<Element | null>, number | null] {
  const elementRef = useRef<Element>(null);
  const [height, setHeight] = useState<number | null>(null);

  // Measures again after each new height, because the styles that use it can change the element's width and so its height
  useLayoutEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    const measure = () => setHeight(element.offsetHeight);
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [height]);

  return [elementRef, height];
}
