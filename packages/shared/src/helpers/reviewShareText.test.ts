import { describe, expect, it } from "vitest";

import { reviewPlainText, reviewShareText } from "./reviewShareText";

describe("reviewPlainText", () => {
  it("keeps the words of formatted text and album links without the marks", () => {
    const review = "**Huge** record. It's *so* __good__, {color:#fb2c36}red hot{color}, better than {album:4yP0hdKOZPNshxUOjY0cZj}Bleeds{album}.";
    expect(reviewPlainText(review)).toBe("Huge record. It's so good, red hot, better than Bleeds.");
  });

  it("leaves no marks when they sit inside, cross or never close", () => {
    expect(reviewPlainText("**Loud *and {album:4yP0hdKOZPNshxUOjY0cZj}Bleeds{album}***")).toBe("Loud and Bleeds");
    expect(reviewPlainText("{color:#fb2c36}red **and{color} loud**")).toBe("red and loud");
    expect(reviewPlainText("__under *both__ slanted*")).toBe("under both slanted");
    expect(reviewPlainText("**Better than {album:4yP0hdKOZPNshxUOjY0cZj}Bleeds** though{album}")).toBe("Better than Bleeds though");
    expect(reviewPlainText("{album:4yP0hdKOZPNshxUOjY0cZj}Bleeds is great")).toBe("Bleeds is great");
  });

  it("keeps asterisks that aren't marks", () => {
    expect(reviewPlainText("A 5* record")).toBe("A 5* record");
    expect(reviewPlainText("*As good as {album:4yP0hdKOZPNshxUOjY0cZj}F*CK LOVE{album}*, a 5* record")).toBe("As good as F*CK LOVE, a 5* record");
  });

  it("turns line breaks and runs of spaces into single spaces", () => {
    expect(reviewPlainText("  First line.\n\nSecond   line.  ")).toBe("First line. Second line.");
  });
});

describe("reviewShareText", () => {
  it("gives only the first sentence", () => {
    expect(reviewShareText("**Huge** record. Every track lands. Ten out of ten.")).toBe("Huge record.");
    expect(reviewShareText("Is this the best album of the year? Maybe.")).toBe("Is this the best album of the year?");
  });

  it.each([
    "Dr. Dre built this record.",
    "This feat. Mr. Hudson is the best one.",
    "J. Cole at his best.",
    "The Notorious B.I.G. never missed.",
    "Loud, e.g. on the opener.",
    "Prince vs. everyone else.",
  ])("doesn't stop at the abbreviation in: %s", sentence => {
    expect(reviewShareText(`${sentence} The rest is fine.`)).toBe(sentence);
  });

  it("still stops after a short word, a decade or an ellipsis", () => {
    expect(reviewShareText("I wish it didn't. It did.")).toBe("I wish it didn't.");
    expect(reviewShareText("Straight out of the 90s. Lovely.")).toBe("Straight out of the 90s.");
    expect(reviewShareText("What a feat! Lovely.")).toBe("What a feat!");
    expect(reviewShareText("And yet... Lovely.")).toBe("And yet...");
  });

  it("keeps a closing quote with the sentence it ends", () => {
    expect(reviewShareText('She sings "it\'s over." Then it starts again.')).toBe('She sings "it\'s over."');
  });

  it("gives the whole text when it has no sentence ending", () => {
    expect(reviewShareText("a short note with no full stop")).toBe("a short note with no full stop");
  });

  it("cuts a sentence longer than 155 characters at the last whole word, with an ellipsis", () => {
    const longSentence = `${"word ".repeat(40).trim()}.`;
    const shareText = reviewShareText(longSentence);

    expect(shareText.length).toBeLessThanOrEqual(155);
    expect(shareText.endsWith("word…")).toBe(true);
  });

  it("gives an empty string for a review with no text", () => {
    expect(reviewShareText("")).toBe("");
  });
});
