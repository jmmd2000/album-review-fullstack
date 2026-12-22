import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { announce, subscribeToAnnouncements, currentAnnouncement } from "@/lib/announcer";

describe("announce", () => {
  const heard: string[] = [];
  let unsubscribe: () => void;

  beforeEach(() => {
    vi.useFakeTimers();
    heard.length = 0;
    unsubscribe = subscribeToAnnouncements(() => {
      if (currentAnnouncement() !== "") heard.push(currentAnnouncement());
    });
  });

  afterEach(() => {
    unsubscribe();
    vi.useRealTimers();
  });

  it("reads out only the last of several quick changes", () => {
    announce("Loading");
    announce("12 albums");
    vi.runAllTimers();
    expect(heard).toEqual(["12 albums"]);
  });

  it("reads the same text out again", () => {
    announce("Draft saved");
    vi.runAllTimers();
    announce("Draft saved");
    vi.runAllTimers();
    expect(heard).toEqual(["Draft saved", "Draft saved"]);
  });
});
