import { useLayoutEffect } from "react";
import { focusPageHeading } from "@/lib/pageFocus";

import type { RefObject } from "react";

/**
 * Keeps the keyboard's place when a button takes its own list item off the page. The focus moves to the same button
 * in the next item, or the one before, or the page's heading when the list is empty.
 */
export function useFocusAfterRemoval(buttonRef: RefObject<HTMLButtonElement | null>) {
  useLayoutEffect(() => {
    const button = buttonRef.current;
    // This cleanup runs while the button is still on the page, so its neighbours can be found
    return () => {
      const item = button?.closest("li");
      if (!button || !item || document.activeElement !== button) return;

      const position = [...item.querySelectorAll("button")].indexOf(button);
      const neighbour = item.nextElementSibling ?? item.previousElementSibling;
      const neighbourButton = neighbour?.querySelectorAll("button")[position];
      if (neighbourButton) neighbourButton.focus();
      else focusPageHeading();
    };
  }, [buttonRef]);
}
